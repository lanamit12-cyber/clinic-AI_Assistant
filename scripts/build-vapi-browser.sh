#!/usr/bin/env bash
set -euo pipefail
# Keep Vapi's MIT license and bundle the actual browser EventEmitter instead of
# allowing the application publisher to substitute Node's builtin events stub.
bunx --no-install esbuild node_modules/@vapi-ai/web/dist/vapi.js \
  --bundle --format=esm --platform=browser --target=es2022 --minify \
  --alias:events=events/events.js --legal-comments=eof \
  --outfile=public/vendor/vapi-2.7.1.js