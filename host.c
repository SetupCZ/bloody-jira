#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <unistd.h>
#include <signal.h>
#include <termios.h>
#include <sys/ioctl.h>
#include <poll.h>
#include <errno.h>
#include <string.h>
#include <time.h>
#include <curl/curl.h>

static struct termios original;
static volatile sig_atomic_t resized, stopped;
static void signal_event(int sig) { if(sig==SIGWINCH) resized=1; else stopped=1; }
static void restore(void) {
    tcsetattr(0,TCSANOW,&original);
    fputs("\033[0m\033[?25h\033[?1049l",stdout);
    fflush(stdout);
}
uint64_t lj_open(void) {
    if(tcgetattr(0,&original)) return 0;
    struct termios raw=original;
    cfmakeraw(&raw);
    if(tcsetattr(0,TCSANOW,&raw)) return 0;
    atexit(restore);
    signal(SIGWINCH,signal_event); signal(SIGTERM,signal_event); signal(SIGINT,signal_event); signal(SIGHUP,signal_event);signal(SIGPIPE,SIG_IGN);
    fputs("\033[?1049h\033[?25l",stdout);
    fflush(stdout);
    return 1;
}
uint64_t lj_size(void) {
    struct winsize sz={0}; ioctl(0,TIOCGWINSZ,&sz);
    return sz.ws_col*65536ULL+sz.ws_row;
}
int64_t lj_wall_ns(void) { return (int64_t)time(NULL) * 1000000000; }
uint64_t lj_time(void) {
    struct timespec t; clock_gettime(CLOCK_MONOTONIC,&t);
    return t.tv_sec*1000ULL+t.tv_nsec/1000000;
}

// Keep pointers owned by libcurl out of Blood. No redirects: auth is for one origin.
struct request { CURL *easy; struct curl_slist *headers; char *data; size_t len; uint64_t id; };
static CURLM *multi;
static struct request *completed;
static char keys[4096];
static size_t nkeys;
static long status;
static size_t receive(char *p, size_t size, size_t n, void *ctx) {
    struct request *r=ctx;
    size_t count=size*n;
    if(count > 32*1024*1024-r->len) return 0;
    char *data=realloc(r->data,r->len+count+1);
    if(!data) return 0;
    r->data=data; memcpy(data+r->len,p,count); r->len+=count; data[r->len]=0;
    return count;
}
#define SLICE(var) const char *var, size_t var##_n
static void dispose(struct request *r) {
    curl_easy_cleanup(r->easy); curl_slist_free_all(r->headers); free(r->data); free(r);
}
uint64_t lj_send(uint64_t id, SLICE(url), SLICE(header), SLICE(method), SLICE(body)) {
    if(!multi) {
        multi=curl_multi_init();
        if(!multi) return 0;
        curl_multi_setopt(multi,CURLMOPT_MAX_HOST_CONNECTIONS,6L);
    }
    struct request *r=calloc(1,sizeof *r);
    if(!r) return 0;
    CURL *e=r->easy=curl_easy_init(); r->id=id;
    if(!e){free(r);return 0;}
    char *u=strndup(url,url_n), *h=strndup(header,header_n), *m=strndup(method,method_n);
    curl_easy_setopt(e,CURLOPT_URL,u); curl_easy_setopt(e,CURLOPT_CUSTOMREQUEST,m);
    r->headers=curl_slist_append(NULL,h);
    if(body_n) {
        r->headers=curl_slist_append(r->headers,"Content-Type: application/json");
        curl_easy_setopt(e,CURLOPT_POSTFIELDSIZE,(long)body_n);
        curl_easy_setopt(e,CURLOPT_COPYPOSTFIELDS,body);
    }
    free(u); free(h); free(m);
    curl_easy_setopt(e,CURLOPT_HTTPHEADER,r->headers);
    curl_easy_setopt(e,CURLOPT_ACCEPT_ENCODING,"");
    curl_easy_setopt(e,CURLOPT_TIMEOUT,20L);
    curl_easy_setopt(e,CURLOPT_WRITEFUNCTION,receive); curl_easy_setopt(e,CURLOPT_WRITEDATA,r);
    curl_easy_setopt(e,CURLOPT_PRIVATE,r);
    if(curl_multi_add_handle(multi,e)!=CURLM_OK) { dispose(r);return 0; }
    return 1;
}
uint64_t lj_status(void) {return status;}
uint64_t lj_length(void) {return completed?completed->len:nkeys;}
void lj_copy(char *out,size_t cap) {
    if(completed) {
        if(completed->len && completed->len<=cap) memcpy(out,completed->data,completed->len);
        dispose(completed);completed=NULL;
    } else if(nkeys<=cap) memcpy(out,keys,nkeys);
}
// 0 timer, 1 keyboard, 2 resize, 3 EOF, 4+ completed request id.
uint64_t lj_next(uint64_t wait_ms) {
    if(stopped) return 3;
    if(resized){resized=0;return 2;}
    int ready=0,running=0;
    if(multi) {
        curl_multi_perform(multi,&running);
        int left; CURLMsg *msg;
        while((msg=curl_multi_info_read(multi,&left))) {
            if(msg->msg!=CURLMSG_DONE) continue;
            curl_easy_getinfo(msg->easy_handle,CURLINFO_PRIVATE,&completed);
            curl_easy_getinfo(msg->easy_handle,CURLINFO_RESPONSE_CODE,&status);
            if(msg->data.result!=CURLE_OK) status=0;
            curl_multi_remove_handle(multi,msg->easy_handle);
            return completed->id;
        }
    }
    if(running) {
        struct curl_waitfd input={0,CURL_WAIT_POLLIN,0};
        curl_multi_poll(multi,&input,1,wait_ms<80?(int)wait_ms:80,NULL);ready=input.revents;
    } else {
        struct pollfd input={0,POLLIN,0}; ready=poll(&input,1,(int)wait_ms)>0;
    }
    if(!ready) return 0;
    ssize_t n=read(0,keys,sizeof keys);
    if(n<=0) return 3;
    nkeys=n; return 1;
}
#include <sys/stat.h>
#include <sys/wait.h>
#include <locale.h>
#include <wchar.h>
uint64_t lj_save(SLICE(path), SLICE(text)) {
    char *p=strndup(path,path_n), *tmp=NULL;
    if(asprintf(&tmp,"%s.XXXXXX",p)<0){free(p);return 0;}
    int fd=mkstemp(tmp), ok=0;
    if(fd>=0) {
        ssize_t n=write(fd,text,text_n);
        if(!close(fd) && n==(ssize_t)text_n && !rename(tmp,p)) ok=1;
        if(!ok) unlink(tmp);
    }
    free(tmp); free(p); return ok;
}
uint64_t lj_action(uint64_t action, SLICE(value)) {
    char *v=strndup(value,value_n);
    int pipes[2];
    if(action==1 && pipe(pipes)) { free(v);return 0; }
    if(action==2) restore();
    pid_t pid=fork();
    if(pid==0) {
        if(action==1) { close(pipes[1]);dup2(pipes[0],0);close(pipes[0]);execlp("pbcopy","pbcopy",NULL); }
        if(action==2) execl("/bin/sh","sh","-c","${VISUAL:-${EDITOR:-vi}} \"$1\"","sh",v,NULL);
        if(action==0) execlp("open","open",v,NULL);
        _exit(127);
    }
    if(action==1){close(pipes[0]);if(pid>0) write(pipes[1],v,value_n);close(pipes[1]);}
    int rc=1;
    if(pid>0) while(waitpid(pid,&rc,0)<0 && errno==EINTR) {}
    if(action==2) {struct termios raw=original;cfmakeraw(&raw);tcsetattr(0,TCSANOW,&raw);fputs("\033[?1049h\033[?25l",stdout);fflush(stdout);}
    free(v);return rc==0;
}
void lj_remove(SLICE(path)) { char *p=strndup(path,path_n);unlink(p);free(p); }

#include <sys/socket.h>
#include <sys/un.h>
#include <fcntl.h>
#include <spawn.h>
extern char **environ;

// Each optional extension has its own process. Keep the protocol off the TTY.
struct worker { pid_t pid; int fd; };
static struct worker plugins[32];
static unsigned workers;
static void stop_plugin(struct worker *w) {
    if(!w->pid) return;
    close(w->fd);
    kill(-w->pid,SIGKILL);
    while(waitpid(w->pid,NULL,0)<0 && errno==EINTR) {}
    w->pid=0;
}
static void stop_plugins(void) {
    for(unsigned i=0;i<workers;i++) stop_plugin(&plugins[i]);
}
uint64_t lj_plugin_start(SLICE(runtime)) {
    int pair[2];
    if(workers==32 || socketpair(AF_UNIX,SOCK_STREAM,0,pair)) return 0;
    fcntl(pair[0],F_SETFD,FD_CLOEXEC);
    posix_spawn_file_actions_t actions;
    posix_spawn_file_actions_init(&actions);
    posix_spawn_file_actions_adddup2(&actions,pair[1],0);
    posix_spawn_file_actions_adddup2(&actions,pair[1],1);
    posix_spawn_file_actions_addclose(&actions,pair[1]);
    posix_spawn_file_actions_addopen(&actions,2,"/dev/null",O_WRONLY,0);
    posix_spawnattr_t attr;
    posix_spawnattr_init(&attr);
    posix_spawnattr_setflags(&attr,POSIX_SPAWN_SETPGROUP);
    posix_spawnattr_setpgroup(&attr,0);
    char *source=strndup(runtime,runtime_n);
    char *argv[]={"lua","-E","-e",source,NULL};
    struct worker *w=&plugins[workers];
    int err=posix_spawnp(&w->pid,"lua",&actions,&attr,argv,environ);
    free(source);
    posix_spawnattr_destroy(&attr);
    posix_spawn_file_actions_destroy(&actions);
    close(pair[1]);
    if(err) { close(pair[0]); return 0; }
    if(!workers) { atexit(stop_plugins); signal(SIGPIPE,SIG_IGN); }
    w->fd=pair[0];
    fcntl(w->fd,F_SETFL,O_NONBLOCK);
    return ++workers;
}
uint64_t lj_plugin_call(uint64_t id,SLICE(line),uint64_t timeout) {
    if(!id || id>workers) return 0;
    struct worker *w=&plugins[id-1];
    if(!w->pid) return 0;
    uint64_t end=lj_time()+timeout;
    size_t sent=0;
    nkeys=0;
    while(nkeys<sizeof keys) {
        struct pollfd f={w->fd,sent<line_n?POLLOUT:POLLIN,0};
        uint64_t now=lj_time();
        if(now>=end) break;
        int ready=poll(&f,1,(int)(end-now));
        if(ready<0 && errno==EINTR) continue;
        if(ready<=0) break;
        ssize_t n=sent<line_n ? write(w->fd,line+sent,line_n-sent) :
                               read(w->fd,keys+nkeys,sizeof(keys)-nkeys);
        if(n<0 && (errno==EAGAIN || errno==EINTR)) continue;
        if(n<=0) break;
        if(sent<line_n) sent+=n;
        else {
            nkeys+=n;
            if(keys[nkeys-1]=='\n') { nkeys--; return 1; }
        }
    }
    stop_plugin(w);
    return 0;
}
static int listener=-1;
static struct sockaddr_un address;
static void close_socket(void) { close(listener); unlink(address.sun_path); }
static int socket_at(SLICE(path),struct sockaddr_un *addr) {
    if(!path_n || path_n>=sizeof(addr->sun_path)) return -1;
    addr->sun_family=AF_UNIX; memcpy(addr->sun_path,path,path_n);addr->sun_path[path_n]=0;
    int fd=socket(AF_UNIX,SOCK_STREAM,0);
    if(fd>=0) fcntl(fd,F_SETFD,FD_CLOEXEC);
    return fd;
}
void lj_listen(SLICE(path)) {
    listener=socket_at(path,path_n,&address);
    if(listener<0) return;
    struct stat s;
    if(!lstat(address.sun_path,&s) && S_ISSOCK(s.st_mode) && s.st_uid==getuid()) unlink(address.sun_path);
    if(bind(listener,(void*)&address,sizeof address) || listen(listener,4)) { close(listener);listener=-1;return; }
    chmod(address.sun_path,0600);atexit(close_socket);
}
uint64_t lj_forward(SLICE(path),SLICE(key)) {
    struct sockaddr_un addr={0}; int fd=socket_at(path,path_n,&addr);
    if(fd<0) return 0;
    char buf[10]={0};
    if(!connect(fd,(void*)&addr,sizeof addr)) {
        char *line=NULL;
        if(asprintf(&line,"%.*s\n",(int)key_n,key)>0) {
            write(fd,line,key_n+1); free(line);
            struct pollfd f={fd,POLLIN,0};
            if(poll(&f,1,1600)>0) read(fd,buf,sizeof(buf)-1);
        }
    }
    close(fd);return !strncmp(buf,"ok",2)?1:(!strncmp(buf,"busy",4)?2:0);
}
uint64_t lj_accept(uint64_t busy) {
    if(listener<0) return 0;
    struct pollfd f={listener,POLLIN,0};
    if(poll(&f,1,0)<=0) return 0;
    int fd=accept(listener,NULL,NULL);
    if(fd<0) return 0;
    f.fd=fd;ssize_t n=poll(&f,1,200)>0?read(fd,keys,128):0;
    if(n<=1 || keys[n-1]!='\n') busy=1;
    if(!busy) nkeys=n-1;
    write(fd,busy?"busy":"ok",busy?4:2);close(fd);return !busy;
}
