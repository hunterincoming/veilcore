#!/usr/bin/env bash
# The system libraries the pinned Playwright's Chromium needs, installed on a CI runner from
# Ubuntu's own archive only.
#
# Why: `playwright install --with-deps` runs `apt-get update` over every apt source on the
# runner. GitHub's Ubuntu images carry third-party sources too (packages.microsoft.com, PPAs),
# and when one of them breaks (on 14 Dec 2026 packages.microsoft.com answered 403, "is no longer
# signed") apt-get exits 100 and the browser install fails, though nothing we need comes from
# there. Every library Chromium needs is in Ubuntu's main and universe.
#
# So: every apt source file that names anything but Ubuntu's archive is set aside, Playwright's
# own `install-deps chromium` runs (its list of packages is the pinned version's, so it still
# matches the browser), and the files are put back, however the install ended. A broken Ubuntu
# archive still fails the step, as it should.
#
# APT_DIR is only for trying this out on a copy (default /etc/apt).
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

apt_dir="${APT_DIR:-/etc/apt}"
sudo=""
[ "$(id -u)" -eq 0 ] || sudo="sudo"

# Ubuntu's own archive: *.archive.ubuntu.com, security.ubuntu.com, ports.ubuntu.com, and the
# runner's mirror list (mirror+file:/etc/apt/apt-mirrors.txt, which lists Ubuntu mirrors).
ubuntu_uri='^(https?://([a-z0-9-]+\.)*(archive|security|ports)\.ubuntu\.com(/|$)|mirror\+file:/etc/apt/apt-mirrors\.txt$)'

# The addresses a source file names: one-line .list files ("deb [options] URI suite ...") and
# deb822 .sources files ("URIs: a b"). Comments are skipped.
uris_of() {
  awk '
    /^[[:space:]]*#/ { next }
    /^[[:space:]]*deb(-src)?[[:space:]]/ {
      line = $0
      sub(/^[[:space:]]*deb(-src)?[[:space:]]+/, "", line)
      if (line ~ /^\[/) sub(/^\[[^]]*\][[:space:]]*/, "", line)
      split(line, f, /[[:space:]]+/)
      print f[1]
      next
    }
    tolower($1) == "uris:" { for (i = 2; i <= NF; i++) print $i }
  ' "$1"
}

only_ubuntu() {
  local uri any=0
  while read -r uri; do
    [ -n "$uri" ] || continue
    any=1
    [[ "$uri" =~ $ubuntu_uri ]] || return 1
  done < <(uris_of "$1")
  [ "$any" -eq 1 ]
}

aside="$(mktemp -d)"
moved=()
put_back() {
  local f
  for f in ${moved[@]+"${moved[@]}"}; do
    $sudo mv "$aside/$(basename "$f")" "$f"
  done
  rmdir "$aside" 2>/dev/null || true
}
trap put_back EXIT

kept=0
for f in "$apt_dir/sources.list" "$apt_dir"/sources.list.d/*.list "$apt_dir"/sources.list.d/*.sources; do
  [ -f "$f" ] || continue
  [ -n "$(uris_of "$f")" ] || continue
  if only_ubuntu "$f"; then
    kept=$((kept + 1))
  else
    echo "Set aside while the browser's libraries install (not Ubuntu's archive): $f"
    $sudo mv "$f" "$aside/$(basename "$f")"
    moved+=("$f")
  fi
done
if [ "$kept" -eq 0 ]; then
  echo "No apt source for Ubuntu's own archive was found in $apt_dir; nothing to install from." >&2
  exit 1
fi

if [ -n "${APT_DIR:-}" ]; then
  # A try-out on a copy: say what would run, and run nothing.
  echo "Would run: npx playwright install-deps chromium"
  exit 0
fi
npx --no-install playwright install-deps chromium
