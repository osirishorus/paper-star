#!/bin/sh
set -eu
cd "$(dirname "$0")"
[ "$(uname -s)-$(uname -m)" = Linux-x86_64 ] || { echo "This demo uses Linux x86_64. Use the offline HTML preview on other platforms."; exit 1; }
mkdir -p bin
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
install_binary(){
  file="$1-x86_64-unknown-linux-$2.tar.gz"
  curl -fLsS --retry 2 "https://github.com/ai-openshell/openshell/releases/download/v0.1.13/$file" -o "$work/$file"
  printf '%s  %s\n' "$3" "$work/$file" | sha256sum -c -
  tar xzf "$work/$file" -C "$work" "$1"
  install -m 755 "$work/$1" "bin/$1"
  "bin/$1" --version
}
install_binary openshell musl 7ecfbee3b9f2014673ba5efe8ac3be9d702d1b030bdff99573bbf29148d9c26d
install_binary openshell-supervisor gnu 7b9de912cdd774dce4e1d7adb2272e5dad14a4acc2298b88779ad9d97ea5cbe1
install_binary openshell-prover musl cef6779eea32e449379e664f150eb645f1a14422d998073bcb08c301d288b072
