#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${WISAL_PREVIEW_URL:-}"
if [[ -z "$BASE_URL" || "$BASE_URL" != https://*.vercel.app ]]; then
  echo "WISAL_PREVIEW_URL must be an HTTPS Vercel Preview URL."
  exit 2
fi
BASE_URL="${BASE_URL%/}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

request() {
  local method="$1" route="$2" payload="${3:-}"
  local code
  local -a headers=()
  if [[ -n "${VERCEL_AUTOMATION_BYPASS_SECRET:-}" ]]; then
    headers+=(--header "x-vercel-protection-bypass: ${VERCEL_AUTOMATION_BYPASS_SECRET}")
  fi
  if [[ -n "$payload" ]]; then
    code="$(curl --silent --show-error --max-time 30 --request "$method" \
      "${headers[@]}" --header 'Content-Type: application/json' --data "$payload" \
      --dump-header "$TMP/headers" --output "$TMP/body" --write-out '%{http_code}' \
      "$BASE_URL$route")"
  else
    code="$(curl --silent --show-error --max-time 30 --request "$method" \
      "${headers[@]}" --dump-header "$TMP/headers" --output "$TMP/body" --write-out '%{http_code}' \
      "$BASE_URL$route")"
  fi
  printf '%s' "$code"
}

expect_status() {
  local expected="$1" method="$2" route="$3" payload="${4:-}"
  local actual
  actual="$(request "$method" "$route" "$payload")"
  if [[ "$actual" != "$expected" ]]; then
    echo "FAIL $method $route: expected HTTP $expected, received $actual"
    head -c 1000 "$TMP/body" || true
    exit 1
  fi
  echo "PASS $method $route -> HTTP $actual"
}

expect_redirect() {
  local route="$1" expected_path="$2" actual location
  actual="$(request GET "$route")"
  location="$(awk 'BEGIN{IGNORECASE=1} /^location:/{sub(/\r$/,""); sub(/^[^:]*:[[:space:]]*/,""); print; exit}' "$TMP/headers")"
  if [[ "$actual" != "307" && "$actual" != "308" && "$actual" != "302" ]]; then
    echo "FAIL GET $route: expected a redirect, received HTTP $actual"
    head -c 1000 "$TMP/body" || true
    exit 1
  fi
  if [[ "$location" != "$expected_path" && "$location" != "$BASE_URL$expected_path" ]]; then
    echo "FAIL GET $route: expected redirect to $expected_path, received '$location'"
    exit 1
  fi
  echo "PASS GET $route -> $actual $location"
}

expect_status 200 GET /
grep -q 'المطاعم والوجبات' "$TMP/body" || { echo "FAIL homepage is missing the restaurants service"; exit 1; }
grep -q 'السوق الإلكتروني' "$TMP/body" || { echo "FAIL homepage is missing the marketplace service"; exit 1; }
echo "PASS homepage contains the two launch services"

expect_status 200 GET /supplier
expect_status 200 GET /admin
expect_redirect /admin/dashboard /admin
expect_redirect /supplier/dashboard /supplier

# Read-only/unauthenticated API checks. These must fail closed and never mutate data.
expect_status 401 GET /api/admin/products
expect_status 401 GET /api/supplier/products
expect_status 401 POST /api/admin/products/image '{"productId":"00000000-0000-4000-8000-000000000001"}'
expect_status 401 POST /api/supplier/products '{}'
expect_status 401 PATCH /api/supplier/products/update '{}'

echo "WISAL Preview smoke acceptance passed. No login, order, payment, refund, payout, or dispatch was performed."
