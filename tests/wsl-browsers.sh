#!/bin/bash
# © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission.
# Firefox and WebKit (Safari's engine) for the tests, inside WSL (Ubuntu 24.04). On this Windows PC,
# Windows Smart App Control blocks Playwright's own Windows builds of these browsers, but not the Linux
# builds in WSL. Sets up what is missing, then runs tests/engines.mjs against a preview server inside WSL.
# Everything goes into the WSL user's home folder, without sudo:
#   ~/.local/node            Node.js 22 (checked against nodejs.org's checksums)
#   ~/.cache/ms-playwright   Playwright's Linux Firefox and WebKit
#   ~/pwdeps                 the Ubuntu libraries they need, downloaded and unpacked (not installed in the
#                            system), env.sh (settings) and webkit-run.sh (WebKit launcher that keeps them)
# To remove it all: rm -rf ~/.local/node ~/.cache/ms-playwright ~/pwdeps
# Run from the project folder (PowerShell or cmd):  wsl -d Ubuntu-24.04 -- bash tests/wsl-browsers.sh
# (from Git Bash, put MSYS_NO_PATHCONV=1 in front)
set -e
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/node/bin:$PATH" PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1
P="$PWD/node_modules/playwright-core"

# 1. Node.js
if ! command -v node > /dev/null; then
  echo "installing Node.js 22 in ~/.local/node"
  B=https://nodejs.org/dist/latest-v22.x
  V=$(curl -sL "$B/" | grep -o 'node-v22[0-9.]*-linux-x64\.tar\.xz' | head -1)
  (cd /tmp && curl -sfLO "$B/$V" && curl -sfL "$B/SHASUMS256.txt" | grep " $V\$" | sha256sum -c - \
    && mkdir -p ~/.local/node && tar -xJf "$V" -C ~/.local/node --strip-components=1 && rm "$V")
fi

# 2. Playwright's Linux Firefox and WebKit (the versions this project's playwright-core expects)
node "$P/cli.js" install firefox webkit > /dev/null

# 3. the libraries they need, unpacked into ~/pwdeps/root
if [ ! -d ~/pwdeps/root/usr ]; then
  echo "fetching the libraries Firefox and WebKit need (about 150 MB, into ~/pwdeps)"
  A="-o Dir::State::Lists=$HOME/pwdeps/apt/lists -o Dir::Cache=$HOME/pwdeps/apt/cache -o Debug::NoLocking=1 -o APT::Sandbox::User=$(whoami)"
  mkdir -p ~/pwdeps/apt/lists/partial ~/pwdeps/apt/cache/archives/partial ~/pwdeps/debs ~/pwdeps/root
  apt-get $A update -qq 2> /dev/null   # Ubuntu's current package list, kept in ~/pwdeps (no sudo)
  NEED=$(node "$P/cli.js" install-deps --dry-run firefox webkit 2>&1 | awk '/^Missing system dependencies/{on=1; next} on && /^  [a-z0-9]/{print $1}')
  ALL=$( (echo $NEED | tr ' ' '\n'; apt-get $A -s install --no-install-recommends $NEED 2> /dev/null | awk '/^Inst /{print $2}') | sort -u)
  (cd ~/pwdeps/debs && apt-get $A download $ALL > download.log 2>&1 || true)
  for d in ~/pwdeps/debs/*.deb; do dpkg -x "$d" ~/pwdeps/root; done
fi
R=$HOME/pwdeps/root
cat > ~/pwdeps/fonts.conf << XML
<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>$R/usr/share/fonts</dir><cachedir>$HOME/pwdeps/fontcache</cachedir></fontconfig>
XML
cat > ~/pwdeps/env.sh << SH
# source this before running Playwright's Firefox or WebKit (written by SahelTech-3D tests/wsl-browsers.sh)
export PATH="\$HOME/.local/node/bin:\$PATH"
export LD_LIBRARY_PATH="$R/usr/lib/x86_64-linux-gnu:$R/lib/x86_64-linux-gnu:$R/usr/lib/x86_64-linux-gnu/pulseaudio"
export GST_PLUGIN_SYSTEM_PATH_1_0="$R/usr/lib/x86_64-linux-gnu/gstreamer-1.0"
export GST_PLUGIN_SCANNER="$R/usr/lib/x86_64-linux-gnu/gstreamer1.0/gstreamer-1.0/gst-plugin-scanner"
export GIO_MODULE_DIR="$R/usr/lib/x86_64-linux-gnu/gio/modules"
export XDG_DATA_DIRS="$R/usr/share:/usr/local/share:/usr/share"
export FONTCONFIG_FILE="\$HOME/pwdeps/fonts.conf"
# the libraries are in ~/pwdeps, where Playwright's own check does not look; the browsers find them through LD_LIBRARY_PATH
export PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1
export WEBKIT_RUN="\$HOME/pwdeps/webkit-run.sh"
SH
WK=$(ls -d ~/.cache/ms-playwright/webkit-* | sort -V | tail -1)
cat > ~/pwdeps/webkit-run.sh << SH
#!/bin/bash
# Same as Playwright's WebKit launcher (pw_run.sh + minibrowser-*/MiniBrowser), except that it keeps the
# libraries unpacked in ~/pwdeps on the search path (the original wrapper replaces LD_LIBRARY_PATH).
F=minibrowser-gtk; [[ "\$*" == *--headless* ]] && F=minibrowser-wpe
D="$WK/\$F"
export WEBKIT_EXEC_PATH="\$D/bin" WEBKIT_INJECTED_BUNDLE_PATH="\$D/lib" WEBKIT_INSPECTOR_RESOURCES_PATH="\$D/share"
export LD_LIBRARY_PATH="\$D/lib:\$D/sys/lib\${LD_LIBRARY_PATH:+:\$LD_LIBRARY_PATH}"
WEBKIT_FORCE_COMPLEX_TEXT=1 exec "\$D/bin/MiniBrowser" "\$@"
SH
chmod +x ~/pwdeps/webkit-run.sh
. ~/pwdeps/env.sh

# 4. preview server inside WSL, then the test
node serve.mjs 5190 > /dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2> /dev/null' EXIT
sleep 1
node tests/engines.mjs http://localhost:5190/ "$@"   # e.g. bash tests/wsl-browsers.sh firefox
