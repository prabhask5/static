#!/usr/bin/env bash
# The real image: build it, start it, and check what Caddy serves (health, clean URLs, the
# .html redirect, 404s, caching). Needs Docker.
set -euo pipefail
cd "$(dirname "$0")/.."

name="static-test-$$"
port="${STATIC_TEST_PORT:-18080}"
docker build -q -t "$name" . >/dev/null
docker run -d --rm --name "$name" -p "127.0.0.1:$port:80" "$name" >/dev/null
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; docker rmi -f "$name" >/dev/null 2>&1 || true' EXIT

base="http://127.0.0.1:$port"
for _ in $(seq 1 50); do curl -fs "$base/health" >/dev/null && break; sleep 0.2; done

fail=0
check() { # description, expected, actual
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected '$2', got '$3'"; fail=1; fi
}
status() { curl -s -o /dev/null -w '%{http_code}' "$base$1"; }
header() { curl -s -D - -o /dev/null "$base$1" | tr -d '\r' | awk -v h="$2" 'tolower($1) == tolower(h)":" { $1 = ""; sub(/^ /, ""); print }'; }

check "health answers ok" "ok" "$(curl -s "$base/health")"
check "health is not cached" "no-store" "$(header /health Cache-Control)"
check "home page" "200" "$(status /)"
check "a page at its clean path" "200" "$(status /policy/stellar-focus)"
check ".html redirects to the clean path" "301" "$(status /policy/stellar-focus.html)"
check "redirect target" "/policy/stellar-focus" "$(header /policy/stellar-focus.html Location)"
check "missing page is 404" "404" "$(status /no/such/page)"
curl -s "$base/no/such/page" | grep -q "<html" && echo "ok   404 page is the site's" || { echo "FAIL 404 body"; fail=1; }
check "assets are cached for an hour" "public, max-age=3600" "$(header /assets/style.css Cache-Control)"
check "repository documents are not served" "404" "$(status /CLAUDE)"
docker inspect --format '{{.Config.Healthcheck.Test}}' "$name" | grep -q /health && echo "ok   image has a HEALTHCHECK" || { echo "FAIL HEALTHCHECK"; fail=1; }
exit $fail
