// ba --session bj-icon script assets/icon.js --root "$PWD" --params '{"style":"tide"}'
// The three folded corners use the proportions of the Jira glyph (Simple Icons v13).
import {Vector} from 'mathutils'
const s=C.scene
const style=params.style||'tide'
const is=name=>style===name
const column=is('column')
const canal=is('canal')||column
const axisZ=column?.505:.355
const arch=is('arch')||canal
const relief=is('relief')||arch
const dark=is('neon')||is('eclipse')
for(const o of Array.from(D.objects)) D.objects.remove(o,{do_unlink:true})
s.render.resolution_x=1024
s.render.resolution_y=1024
s.render.resolution_percentage=100
s.render.film_transparent=true
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.render.engine='CYCLES'
s.cycles.samples=48
s.cycles.use_denoising=true
s.view_settings.view_transform='Khronos PBR Neutral'
s.world=D.worlds.new('Studio')
s.world.color=dark?[.025,.02,.03]:[.16,.16,.17]
function finish(name,base,metal,rough,red){
  const m=D.materials.new(name)
  m.use_nodes=true
  const t=m.node_tree,p=t.nodes.get('Principled BSDF')
  const node=type=>t.nodes.new('ShaderNode'+type)
  const plug=(v,i)=>typeof v==='number'?i.default_value=v:t.links.new(v,i)
  const math=(op,a,b=0)=>{
    const n=node('Math');n.operation=op
    plug(a,n.inputs[0]);plug(b,n.inputs[1]);return n.outputs[0]
  }
  p.inputs['Base Color'].default_value=[...base,1]
  p.inputs['Metallic'].default_value=metal
  p.inputs['Roughness'].default_value=rough
  if(name==='Marrow'){
    const geo=node('NewGeometry')
    function grain(scale,detail){
      const n=node('TexNoise')
      plug(geo.outputs['Position'],n.inputs[0])
      n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail
      return n.outputs[0]
    }
    const z=node('SeparateXYZ')
    plug(geo.outputs['Normal'],z.inputs[0])
    const edge=math('SUBTRACT',1,column?math('ABSOLUTE',z.outputs[2]):z.outputs[2])
    const mottling=math('ADD',math('ADD',grain(5.5,4),arch?-.004:relief?.004:.026),math('MULTIPLY',edge,arch?.094:relief?.14:.37))
    const ramp=node('ValToRGB')
    const stops=ramp.color_ramp.elements
    stops[0].position=.28;stops[0].color=relief?[.73,.65,.53,1]:[1,.94,.82,1]
    stops[1].position=.75;stops[1].color=[.086,.0003,.001,1]
    for(const [at,r,g,b] of [[.49,.89,.76,.61],[.555,.72,.44,.31],[.59,.48,.033,.015],[.616,.5,.002,.003]]){
      const shade=relief&&at<.58?.74:1
      stops.new(at).color=[r*shade,g*shade,b*shade,1]
    }
    plug(mottling,ramp.inputs[0]);plug(ramp.outputs[0],p.inputs['Base Color'])
    const wet=math('MINIMUM',1,math('MAXIMUM',0,math('MULTIPLY',math('SUBTRACT',mottling,.55),20)))
    plug(math('SUBTRACT',.39,math('MULTIPLY',wet,.24)),p.inputs['Roughness'])
    plug(relief?math('ADD',.17,math('MULTIPLY',wet,.8)):wet,p.inputs['Coat Weight']);p.inputs['Coat Roughness'].default_value=relief?.16:.11
    const bump=node('Bump')
    bump.inputs['Strength'].default_value=relief?.51:.35;bump.inputs['Distance'].default_value=.01
    const texture=math('ADD',math('MULTIPLY',grain(145,3),.15),math('ADD',grain(10,2),math('MULTIPLY',wet,.45)))
    if(relief){
      const pores=node('TexVoronoi')
      plug(geo.outputs['Position'],pores.inputs['Vector']);pores.inputs['Scale'].default_value=58
      const pits=math('MAXIMUM',0,math('SUBTRACT',1,math('MULTIPLY',pores.outputs[0],4.6)))
      const dry=math('SUBTRACT',1,wet)
      const detail=math('MULTIPLY',math('MULTIPLY',pits,dry),.65)
      plug(math('SUBTRACT',texture,detail),bump.inputs['Height'])
    }else plug(texture,bump.inputs['Height'])
    plug(bump.outputs[0],p.inputs['Normal'])
  }
  if(name==='Cast iron'||name==='Ivory'){
    const noise=node('TexNoise'),bump=node('Bump')
    noise.inputs['Scale'].default_value=name==='Cast iron'?190:310
    noise.inputs['Detail'].default_value=2
    bump.inputs['Strength'].default_value=name==='Cast iron'?.38:.12
    bump.inputs['Distance'].default_value=.008
    plug(noise.outputs[0],bump.inputs['Height']);plug(bump.outputs[0],p.inputs['Normal'])
  }
  if(red){
    const pos=node('NewGeometry').outputs['Position'],xyz=node('SeparateXYZ')
    plug(pos,xyz.inputs[0])
    const x=xyz.outputs[0],y=xyz.outputs[1]
    const wave=(freq,amp)=>math('MULTIPLY',math('SINE',math('MULTIPLY',x,freq)),amp)
    const depth=math('ADD',math('ADD',y,.035),math('ADD',wave(9,.012),wave(17,.005)))
    const wet=math('LESS_THAN',depth,0)
    const glint=math('POWER',math('MAXIMUM',0,math('ADD',1,math('MULTIPLY',math('ABSOLUTE',depth),-29))),2)
    const mix=(fac,a,b)=>{
      const n=node('MixRGB');plug(fac,n.inputs[0])
      for(const [i,c] of [[1,a],[2,b]]) {
        if(Array.isArray(c)) n.inputs[i].default_value=[...c,1]
        else plug(c,n.inputs[i])
      }
      return n.outputs[0]
    }
    const wine=mix(math('MULTIPLY',depth,-1.12),red,red.map(c=>c*.15))
    plug(mix(glint,mix(wet,base,wine),[.95,.22,.18]),p.inputs['Base Color'])
    plug(math('ADD',rough,math('MULTIPLY',wet,.18-rough)),p.inputs['Roughness'])
    const bump=node('Bump')
    bump.inputs['Strength'].default_value=.65
    bump.inputs['Distance'].default_value=.012
    plug(glint,bump.inputs['Height']);plug(bump.outputs[0],p.inputs['Normal'])
    p.inputs['Coat Weight'].default_value=.32
    p.inputs['Coat Roughness'].default_value=.13
  }
  return m
}
const rim=finish('Gunmetal',[.065,.066,.074],.74,.35)
const trim=finish('Black chrome',[.012,.013,.017],.8,.22)
const face=finish('Onyx and oxblood',[.012,.013,.016],.28,.39,[.24,.002,.006])
const silver=finish('Silver and garnet',[.82,.84,.88],.43,.27,[.98,.024,.021])
function extrude(name,pts,z,half,bevel,material){
  const c=D.curves.new(name,'CURVE')
  c.dimensions='2D';c.fill_mode='BOTH';c.extrude=half;c.bevel_depth=bevel;c.bevel_resolution=8
  const sp=c.splines.new('POLY');sp.points.add(pts.length-1)
  pts.forEach(([x,y],i)=>sp.points[i].co=[x,y,0,1])
  sp.use_cyclic_u=true
  const o=D.objects.new(name,c);s.collection.objects.link(o);o.location.z=z
  c.materials.append(material)
  return o
}
function square(r){
  const f=a=>r*Math.sign(a)*Math.pow(Math.abs(a),.44)
  return Array.from({length:256},(_,i)=>[f(Math.cos(i*Math.PI/128)),f(Math.sin(i*Math.PI/128))])
}
const ink=finish('Cast iron',[.026,.025,.028],.68,.42)
const claret=finish('Glazed crimson',[.49,.001,.006],.32,.19)
const ivory=finish('Ivory',[.82,.74,.62],.04,.34)
const ruby=finish('Candy apple',[.38,.001,.007],.48,.21)
const chrome=finish('Platinum',[.89,.9,.95],.68,.19)
const black=finish('Obsidian',[.006,.005,.009],.48,.3)
function glow(name,color,power){
  const m=finish(name,[.18,.002,.003],.12,.19)
  const p=m.node_tree.nodes.get('Principled BSDF')
  p.inputs['Emission Color'].default_value=[...color,1]
  p.inputs['Emission Strength'].default_value=power
  return m
}
const lava=glow('Lava',[1,.004,.001],is('neon')?6:3)
const hot=glow('Filament',[1,.13,.06],6)
if(is('tide')||is('neon')){
  extrude('Bezel',square(.91),0,.05,.077,rim)
  extrude('Seal',square(.885),.126,.008,.024,trim)
  extrude('Dial',square(.843),.153,.008,.028,is('tide')?face:black)
} else {
  const mat=is('ivory')?ivory:is('ruby')||is('spine')||relief?ruby:is('eclipse')?black:ink
  extrude('Bezel',square(.892),.047,.047,.095,mat)
}
function tube(name,pts,z,r,mat){
  const c=D.curves.new(name,'CURVE')
  c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6
  const sp=c.splines.new('POLY');sp.points.add(pts.length-1)
  pts.forEach(([x,y],i)=>sp.points[i].co=[x,y,z,1])
  sp.use_cyclic_u=true
  const o=D.objects.new(name,c);s.collection.objects.link(o);c.materials.append(mat)
}
function bead(x,y,z,r,mat,ratio=1){
  bpy.ops.mesh.primitive_uv_sphere_add({segments:32,ring_count:16,radius:r,location:[x,y,z]})
  const ob=C.object;ob.name='Enamel bead';ob.scale=[1,ratio,.57]
  ob.data.materials.append(mat);bpy.ops.object.shade_smooth()
}
// A raised graphic with a scalloped, dripping lower edge.
function drip(x,y,length,r,mat=claret,z=.215){
  const c=D.curves.new('Drip','CURVE');c.dimensions='2D';c.fill_mode='BOTH'
  c.extrude=.004;c.bevel_depth=.012;c.bevel_resolution=6;c.resolution_u=18
  const sp=c.splines.new('BEZIER')
  const path=[[-1.85,0],[-.65,.21],[-.55,.64],[-.92,.88],[0,1],[.92,.88],[.55,.64],[.65,.21],[1.85,0],[0,-.09]]
  sp.bezier_points.add(path.length-1)
  path.forEach(([a,b],j)=>{
    const pt=sp.bezier_points[j];pt.co=[x+a*r,y-b*length,0]
    pt.handle_left_type='AUTO';pt.handle_right_type='AUTO'
  })
  sp.use_cyclic_u=true;c.materials.append(mat)
  const o=D.objects.new('Drip',c);s.collection.objects.link(o);o.location.z=z
}
const bone=finish('Marrow',[1,.9,.76],.03,.37)
function centrum(center,width,length,height,radius,material,name){
  bpy.ops.mesh.primitive_cube_add({size:1,location:[center,center,.306],rotation:[0,0,-Math.PI/4]})
  const body=C.object
  body.name=name;body.scale=[width,length,height]
  bpy.ops.object.transform_apply({location:false,rotation:false,scale:true})
  const mod=body.modifiers.new('Rounded endplates','BEVEL')
  mod.width=radius;mod.segments=10
  bpy.ops.object.modifier_apply({modifier:mod.name})
  body.data.materials.append(material)
  bpy.ops.object.shade_smooth()
  return body
}
async function vertebra(name,i){
  const c=D.curves.new(name,'CURVE')
  c.dimensions='2D';c.fill_mode='BOTH';c.extrude=.013;c.bevel_depth=.034;c.bevel_resolution=10;c.resolution_u=16
  const half=[[.225,.225],[.206,.302],[.185,.395],[.214,.487],[.173,.552],[.105,.554],[.031,.618],[-.018,.592],[-.029,.514],[.027,.357],[-.012,.202],[-.023,.091],[.005,.005]]
  const mirror=path=>path.slice(1).reverse().map(([x,y])=>[y,x])
  const hole=[[.05,.05],[.046,.154],[.087,.197],[.154,.154]]
  const offset=.324*i+.012
  // The arch is drawn across the spine, with its crest pointing along local +Y.
  const wing=[[0,.567],[.024,.462],[.068,.3],[.142,.208],[.225,.158],
    [.254,.066],[.332,-.02],[.41,-.059],[.485,-.069],[.508,-.146],
    [.474,-.207],[.405,-.189],[.303,-.172],[.19,-.139],[.09,-.071],[0,-.031]]
  const outline=[...wing,...wing.slice(1,-1).reverse().map(([x,y])=>[-x,y])]
  for(const path of arch?[outline]:[[...half,...mirror(half).slice(1)],[...hole,...mirror(hole).slice(1)].reverse()]){
    const sp=c.splines.new('BEZIER')
    sp.bezier_points.add(path.length-1)
    path.forEach(([a,b],n)=>{
      const pt=sp.bezier_points[n];pt.co=arch?[a,b,0]:[offset-a,offset-b,0]
      pt.handle_left_type='AUTO';pt.handle_right_type='AUTO'
    })
    sp.use_cyclic_u=true
  }
  c.materials.append(bone)
  const o=D.objects.new(name,c);s.collection.objects.link(o);o.location.z=.237
  if(!relief)return
  c.extrude=.036
  o.location.z=.258
  if(arch){
    c.bevel_depth=.023;c.extrude=.021
    const center=(i-1)*.305+.027
    o.location=[center,center,.354]
    o.rotation_euler=[.51,0,-Math.PI/4]
  }
  bpy.ops.object.select_all({action:'DESELECT'})
  o.select_set(true);C.view_layer.objects.active=o
  bpy.ops.object.convert({target:'MESH'})
  const mesh=C.object
  if(canal&&!column){
    // Lift the lamina over the canal, keeping the transverse tips on the tile.
    mesh.data.remesh_voxel_size=.006
    bpy.ops.object.voxel_remesh()
    await ba.mesh.sculpt_strokes({object:name,strokes:[
      {op:'grab',curve:[[0,-.045,0],[0,.58,0]],radius:.345,delta:[0,.072,.13],topology_aware:false}
    ]})
    // Fuse an annular socket into the underside. Its bore runs along the stack.
    const center=(i-1)*.305+.027
    bpy.ops.mesh.primitive_torus_add({major_segments:96,minor_segments:40,major_radius:.119,minor_radius:.046,
      location:[center,center,.355],rotation:[Math.PI/2,0,-Math.PI/4]})
    const socket=C.object
    socket.scale.z=1.94
    socket.data.materials.append(bone)
    mesh.select_set(true);C.view_layer.objects.active=mesh
    bpy.ops.object.join()
  }
  mesh.data.remesh_voxel_size=.005
  bpy.ops.object.voxel_remesh()
  function soften(n){
    const mod=mesh.modifiers.new('Soften','SMOOTH')
    mod.factor=.93;mod.iterations=n
    bpy.ops.object.modifier_apply({modifier:mod.name})
  }
  soften(19)
  const strokes=[]
  if(arch){
    const stroke=(op,radius,strength,...curve)=>strokes.push({op,radius,strength,topology_aware:false,
      ...(curve.length===1?{at:curve[0]}:{curve})})
    for(const side of [-1,1]){
      stroke('inflate',.139,.041,[side*.127,.014,.051],[side*.144,.097,.051])
      stroke('inflate',.096,.036,[side*.451,-.142,.051])
      stroke('inflate',.1,.022,[side*.337,-.097,.051],[side*.25,-.052,.051])
      stroke('ridge',.068,.022,[side*.465,-.12,.083],[side*.33,-.073,.07],[side*.213,-.005,.074],[side*.129,.115,.09])
      stroke('crease',.048,.013,[side*.064,-.048,.068],[side*.065,.05,.077],[side*.076,.137,.075])
      stroke('crease',.043,.009,[side*.393,-.19,.075],[side*.392,-.133,.075],[side*.41,-.09,.076])
    }
    stroke('inflate',.112,.034,[0,.09,.06],[0,.209,.062])
    if(canal){
      stroke('inflate',.11,.031,[0,.112,.166],[0,.272,.164])
      stroke('ridge',.075,.035,[0,.08,.173],[0,.206,.193],[0,.338,.163],[0,.56,.165])
      stroke('inflate',.046,.012,[0,.55,.177],[0,.607,.161])
      for(const side of [-1,1]){
        stroke('ridge',.085,.023,[side*.19,.053,.106],[side*.12,.16,.154],[side*.05,.265,.174])
      }
    }else{
      stroke('ridge',.067,.034,[0,-.012,.052],[0,.15,.092],[0,.257,.081],[0,.412,.052])
      stroke('ridge',.042,.016,[0,.144,.123],[0,.28,.11],[0,.509,.047])
    }
  }else for(const flip of [true,false]){
    const point=([a,b,z=.07])=>[offset-(flip?b:a),offset-(flip?a:b),z]
    const brush=(op,radius,strength,...points)=>strokes.push({
      op,radius,strength,topology_aware:false,
      ...(points.length===1?{at:point(points[0])}:{curve:points.map(point)})
    })
    // Broad condyles, a saddle between them, and a tapered ridge into the arch.
    brush('inflate',.117,.039,[.035,.535])
    brush('inflate',.102,.031,[.148,.484])
    brush('crease',.046,.009,[.105,.56,.091],[.094,.504,.098],[.097,.47,.093])
    brush('inflate',.121,.027,[.104,.415],[.109,.301],[.12,.253])
    brush('ridge',.062,.015,[.122,.475,.095],[.094,.385,.095],[.094,.275,.093],[.135,.232,.088])
    brush('inflate',.073,.022,[.008,.185],[.008,.071],[.03,.026])
    brush('ridge',.04,.009,[.01,.058,.094],[.009,.122,.091],[.028,.187,.091])
    brush('deflate',.03,.008,[.065,.468,.096])
    brush('inflate',.065,.017,[.186,.198],[.157,.217])
  }
  await ba.mesh.sculpt_strokes({object:name,strokes})
  soften(9)
  if(column){
    // Lift the sculpted roof while leaving the ends of the processes low.
    await ba.mesh.sculpt_strokes({object:name,strokes:[
      {op:'grab',curve:[[0,-.08,.04],[0,.6,.04]],radius:.471,delta:[0,.145,.258],topology_aware:false},
      {op:'grab',curve:[[0,.09,.3],[0,.76,.3]],radius:.236,delta:[0,.036,.063],topology_aware:false}
    ]})
    const center=(i-1)*.305+.027
    const body=centrum(center,.441,.362,.235,.073,bone,'Centrum')
    bpy.ops.mesh.primitive_torus_add({major_segments:96,minor_segments:40,major_radius:.18,minor_radius:.061,
      location:[center,center,axisZ],rotation:[Math.PI/2,0,-Math.PI/4]})
    const socket=C.object
    socket.scale.z=2.28
    socket.data.materials.append(bone)
    body.select_set(true);mesh.select_set(true);C.view_layer.objects.active=mesh
    bpy.ops.object.join()
    mesh.data.remesh_voxel_size=.006
    bpy.ops.object.voxel_remesh()
    soften(14)
  }
  if(canal){
    bpy.ops.mesh.primitive_cylinder_add({vertices:96,radius:column?.137:.078,depth:2,location:[.027,.027,axisZ],rotation:[Math.PI/2,0,-Math.PI/4]})
    const bore=C.object
    mesh.select_set(true);C.view_layer.objects.active=mesh
    const cut=mesh.modifiers.new('Vertebral canal','BOOLEAN')
    cut.operation='DIFFERENCE';cut.solver='EXACT';cut.object=bore
    bpy.ops.object.modifier_apply({modifier:cut.name})
    D.objects.remove(bore,{do_unlink:true})
    bpy.ops.object.voxel_remesh()
    soften(7)
  }
  const texture=D.textures.new('Trabeculae','CLOUDS')
  texture.noise_scale=.038;texture.noise_depth=2
  const grain=mesh.modifiers.new('Bone grain','DISPLACE')
  grain.texture=texture;grain.strength=.006;grain.mid_level=.5
  bpy.ops.object.shade_smooth()
}
if(is('spine')||relief){
  const blood=finish('Black cherry',[.18,.0004,.002],.09,relief?.19:.12)
  if(canal){
    if(column){
      const disc=finish('Disc',[.39,.223,.15],.04,.44)
      for(const mid of [.027-.1525,.027+.1525])centrum(mid,.359,.105,.168,.038,disc,'Disc')
    }
    const cord=finish('Cord',column?[.74,.424,.255]:[.57,.238,.135],.04,.34)
    bpy.ops.mesh.primitive_cylinder_add({vertices:96,radius:column?.123:.057,depth:column?1.208:1.13,location:[.027,.027,axisZ],rotation:[Math.PI/2,0,-Math.PI/4]})
    const core=C.object;core.name='Cord';core.data.materials.append(cord)
    const round=core.modifiers.new('Radius','BEVEL');round.width=.035;round.segments=8
    bpy.ops.object.shade_smooth()
  }
  if(arch){
    drip(-.654,-.108,.283,.026,blood,.224)
    drip(-.074,-.687,.166,.022,blood,.225)
    drip(.521,-.113,.29,.024,blood,.224)
    bead(-.654,-.47,.202,.028,blood,1.27)
    bead(.523,-.473,.201,.02,blood,1.28)
    bead(.419,-.277,.196,.014,blood)
  }else{
  drip(-.486,-.148,.29,.027,blood,.231)
  drip(-.12,-.56,.22,.031,blood,.231)
  drip(.557,.11,.375,.026,blood,.231)
  bead(-.485,-.514,.212,.031,blood,1.22)
  bead(.555,-.342,.208,.023,blood,1.24)
  bead(.47,-.165,.201,.015,blood)
  if(relief){
    for(const [x,y,r] of [[-.555,-.283,.014],[-.414,-.394,.009],[.484,-.087,.026],[.598,-.385,.011],[-.205,-.702,.018]]){
      bead(x,y,.19+r*.31,r,blood,1.08)
    }
  }
  }
}
if(is('drip')){
  drip(-.39,-.235,.32,.034);drip(-.092,-.54,.26,.043);drip(.566,.079,.49,.037)
  bead(-.39,-.651,.208,.035,claret,1.3);bead(.566,-.515,.206,.025,claret,1.25)
}
if(is('ivory')){
  let seed=427
  function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
  for(let n=0;n<68;n++){
    const k=random(),x=k*1.53-.81,y=x*.86+(random()-.5)*.8-.06
    if(Math.abs(y)>.81 || Math.abs(x-y)<.19)continue
    bead(x,y,.19,.005+.036*random()**3,claret,1.15)
  }
  bead(-.59,.48,.19,.067,claret,1.2);bead(-.49,.6,.19,.024,claret)
}
for(let i=0;i<3;i++){
  const pts=[]
  function arc(x,y,r,start){
    for(let j=0;j<=32;j++){
      const a=(start+j*90/32)*Math.PI/180
      pts.push([x+r*Math.cos(a),y+r*Math.sin(a)])
    }
  }
  arc(5.15,-.02,5.15,180)
  pts.push([7.38,-5.17])
  arc(12.53,-7.33,5.15,180)
  arc(11.48,-1.05,1.05,0)
  const shape=pts.map(([x,y])=>[(x+i*6.15-12.4)*.052,(y+i*6.15+.09)*.052])
  const name='Fold '+(i+1)
  if(is('spine')||relief){
    await vertebra(name,i)
  }else if(is('neon')){
    tube(name,shape,.229,.018,lava)
    tube('Core',shape,.245,.006,hot)
  }else if(is('eclipse')){
    extrude('Backlight',shape,.216,.005,.021,lava)
    extrude(name,shape,.263,.009,.012,black)
  }else if(is('ruby')){
    extrude(name,shape,.239,.027,.02,chrome)
  }else{
    extrude(name,shape,.214,.011,.013,is('tide')?silver:claret)
  }
}
function light(name,xyz,w,h,energy,color){
  const l=D.lights.new(name,'AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=energy*(dark?.36:1);l.color=color
  const o=D.objects.new(name,l);s.collection.objects.link(o);o.location=xyz
  o.rotation_euler=Vector([0,0,0]).sub(o.location).to_track_quat('-Z','Y').to_euler()
}
if(relief){
  light('Silk',[-2,2.1,2.3],1.5,.9,109,[1,.97,.94])
  light('Gloss',[-1.9,-.45,1.1],.18,1.5,13,[1,.9,.82])
}else light('Silk',[-1.3,2.4,3.8],3.7,1.5,235,[1,.98,.97])
light('Strip',[.5,2,.7],3,.23,65,[1,1,1])
light('Edge',[2.5,.4,1.2],.32,2.5,42,[.86,.91,1])
light('Bounce',[-2,-1.3,1.7],2,.35,relief?18:45,[1,.66,.61])
const cam=D.cameras.new('Orthographic')
cam.type='ORTHO';cam.ortho_scale=2.04
s.camera=D.objects.new('Front',cam);s.collection.objects.link(s.camera);s.camera.location=[0,0,5]
C.view_layer.update()
const objects=['Fold 1','Fold 2','Fold 3']
const projection=await ba.camera.project({objects:['Bezel',...objects],exact:true,occlusion:true})
const overlaps=await ba.scene.overlaps({objects:canal?[...objects,'Cord']:objects,exact:true})
if(params.preview) await ba.render.frame({path:params.preview,width:320,height:320,preset:'workbench'})
return {style,crop:projection.objects.map(o=>o.cropped),overlap:overlaps.overlap_count,pairs:overlaps.pairs.map(p=>[p.a,p.b])}
