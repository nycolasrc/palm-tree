#!/usr/bin/env bash
# Run as a maintainer after desktop.yml finishes. Only mirror the three assets.
set -euo pipefail
tag=${1:?Informe a tag}
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-(alpha|beta|rc)\.[0-9]+)?$ ]]
target=nycolasrc/palm-tree-releases
[[ $(gh api "repos/$target" --jq '.visibility') == public ]]
dir=$(mktemp -d)
cd "$dir"
files=(PalmTree-Setup-x64.exe PalmTree-amd64.deb PalmTree-SHA256.txt)
for file in "${files[@]}"; do
  gh release download "$tag" -R nycolasrc/palm-tree -p "$file"
done
sha256sum PalmTree-Setup-x64.exe PalmTree-amd64.deb | cmp - PalmTree-SHA256.txt
flags=()
if [[ "$tag" == *-* ]]; then flags+=(--prerelease); fi
gh release create "$tag" -R "$target" "${flags[@]}" --title "Palm Tree Desktop $tag" \
  --notes "Windows e Debian/Ubuntu x64. Instaladores sem assinatura digital." "${files[@]}"
