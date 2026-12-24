#!/usr/bin/env bash
set -euo pipefail

repo=SetupCZ/bloody-jira
version=0.3.1
asset=bloody-jira-darwin-arm64
sha256=76cdb327285e2614cbc00c79a160aba584fe7cae8e4443b0519f7d26770860a0
bin=${BLOODY_JIRA_INSTALL_DIR:-"$HOME/.local/bin"}
target="$bin/bloody-jira"

die() { printf 'bloody-jira: %s\n' "$*" >&2; exit 1; }

install_release() {
  [[ $(uname -sm) == 'Darwin arm64' ]] || die 'Requires macOS on Apple silicon.'
  local os
  os=$(sw_vers -productVersion)
  [[ ${os%%.*} -ge 15 ]] || die 'Requires macOS 15 or newer.'

  mkdir -p "$bin"
  if [[ -L $target || -d $target ]] || { [[ -f $target ]] && [[ $(head -c 2 "$target") == '#!' ]]; }; then
    die "Refusing to overwrite $target. Set BLOODY_JIRA_INSTALL_DIR to another directory."
  fi

  tmp=$(mktemp -d "$bin/.bloody-jira.XXXXXXXX")
  trap 'rm -rf -- "$tmp"' EXIT
  curl -fsSL "https://github.com/$repo/releases/download/v$version/$asset" \
    -o "$tmp/$asset" || die 'Could not download the release from GitHub.'

  (cd "$tmp" && printf '%s  %s\n' "$sha256" "$asset" | shasum -a 256 -c -) ||
    die 'Release checksum mismatch.'
  chmod 755 "$tmp/$asset"
  [[ $("$tmp/$asset" --version) == "$version" ]] || die 'Release version mismatch.'
  mv -f "$tmp/$asset" "$target"
  printf 'Installed bloody-jira %s at %s\n' "$version" "$target"
  if [[ $(command -v bloody-jira || true) != "$target" ]]; then
    printf 'Add this to your shell profile:\n  export PATH="%s:$PATH"\n' "$bin"
  fi
}

install_release
