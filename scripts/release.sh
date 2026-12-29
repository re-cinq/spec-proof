#!/bin/sh
# Releases from this machine what .github/workflows/release.yml releases on a tag, for when no runner is to be had.
# usage: scripts/release.sh verify | publish
# verify changes nothing outside this folder. publish needs `npm login`, `docker login ghcr.io` and `gh auth login`.
set -eu
cd "$(dirname "$0")/.."
VERSION="$(node -p 'require("./package.json").version')"
IMAGE="ghcr.io/re-cinq/spec-proof"
STEP="${1:?usage: scripts/release.sh verify | publish}"

verify() {
  npm ci
  npm run typecheck
  npm test
  npm run build
  node dist/cli.js lint --load examples/library/check.maude kernel/*.maude examples/library/check.maude examples/library/vocabulary/*.maude examples/library/*/spec.maude
  node dist/cli.js links examples/library/*/spec.maude
  node dist/cli.js lint --load examples/tutorials/gate/check.maude kernel/*.maude examples/tutorials/gate/*.maude
  node dist/cli.js links examples/tutorials/gate/spec.maude examples/tutorials/library-settled/reservations/spec.maude
  node dist/cli.js check examples/tutorials/gate/check.maude GATE-CHECK
  node dist/cli.js check examples/tutorials/library-settled/check.maude LIBRARY-SETTLED-CHECK

  installed="$(mktemp -d)"
  npm pack --pack-destination "$installed"
  cp src/check/fixtures/hidden.maude "$installed"
  (cd "$installed" && npm init -y > /dev/null && npm install ./re-cinq-spec-proof-"$VERSION".tgz \
    && { npx spec-proof check hidden.maude HIDDEN-CHECK > report.txt || true; } && grep -q "1 to settle" report.txt)
  rm -rf "$installed"

  docker build -t "$IMAGE:v$VERSION" -t "$IMAGE:latest" \
    --label "org.opencontainers.image.source=https://github.com/re-cinq/spec-proof" \
    --label "org.opencontainers.image.version=v$VERSION" \
    --label "org.opencontainers.image.licenses=MIT" .
  echo "[spec-proof] v$VERSION is ready to publish"
}

publish() {
  test -z "$(git status --porcelain)" || { echo "commit or stash your changes first" >&2; exit 1; }
  test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" || { echo "release from the pushed tip of main" >&2; exit 1; }
  verify
  npm publish --provenance=false
  docker push "$IMAGE:v$VERSION"
  docker push "$IMAGE:latest"
  git tag "v$VERSION"
  git push origin "v$VERSION"
  gh release create "v$VERSION" --verify-tag --generate-notes
}

case "$STEP" in
  verify) verify ;;
  publish) publish ;;
  *) echo "usage: scripts/release.sh verify | publish" >&2; exit 1 ;;
esac
