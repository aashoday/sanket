#!/usr/bin/env bash
# Checks the public API of the local Supabase stack with the public (publishable) key only.
# It tests what the pgTAP tests cannot: the real HTTP requests that a browser sends.
# Run it in web/, after `supabase start`:   bash supabase/http-smoke.sh
set -euo pipefail

# `supabase status -o env` prints API_URL and PUBLISHABLE_KEY. We keep only the KEY="value" lines.
eval "$(supabase status -o env 2>/dev/null | grep -E '^[A-Z0-9_]+=')"

failed=0
CODE=""
BODY=""

# call METHOD PATH [curl options...]: sets CODE (HTTP status) and BODY.
call() {
    local method="$1" path="$2"
    shift 2
    local out
    out=$(curl -s --max-time 20 -w $'\n%{http_code}' -X "$method" "${API_URL}${path}" \
        -H "apikey: ${PUBLISHABLE_KEY}" "$@")
    CODE="${out##*$'\n'}"
    BODY="${out%$'\n'*}"
}

pass() { echo "ok:   $1"; }
fail() {
    echo "FAIL: $1 (HTTP ${CODE}: ${BODY})"
    failed=1
}

# A read must give HTTP 200 and the sample rows of supabase/seed.sql.
# FILTER is a jq expression that must be true for the JSON body.
expect_read() {
    local name="$1" path="$2" filter="$3"
    call GET "$path"
    if [ "$CODE" = "200" ] && jq -e "$filter" <<<"$BODY" >/dev/null 2>&1; then
        pass "$name"
    else
        fail "$name"
    fi
}

# Anything else must be refused with the Postgres error 42501 (permission denied).
expect_denied() {
    local name="$1"
    shift
    call "$@"
    if [[ "$BODY" == *'"code":"42501"'* ]]; then pass "$name"; else fail "$name"; fi
}

expect_read "anyone can read units" \
    "/rest/v1/units?select=id,title&id=eq.sample-unit" \
    '. == [{"id":"sample-unit","title":"Sample unit"}]'
expect_read "anyone can read lessons" \
    "/rest/v1/lessons?select=id,unit_id&id=eq.sample-lesson" \
    '. == [{"id":"sample-lesson","unit_id":"sample-unit"}]'
expect_read "anyone can read the signs of a lesson" \
    "/rest/v1/lesson_signs?select=sign_slug&lesson_id=eq.sample-lesson" \
    '. == [{"sign_slug":"sample-hello"}]'
expect_read "anyone can read the public columns of signs" \
    "/rest/v1/signs?select=slug,word,status,reviewer&slug=eq.sample-hello" \
    '. == [{"slug":"sample-hello","word":"Hello","status":"draft","reviewer":null}]'

expect_denied "select * on signs is refused" GET "/rest/v1/signs?select=*"
expect_denied "the reviewer account is private" GET "/rest/v1/signs?select=reviewer_id"
expect_denied "the team list is private" GET "/rest/v1/team?select=user_id"
expect_denied "the review log is private" GET "/rest/v1/sign_review_log?select=id"

expect_denied "an anonymous insert is refused" POST "/rest/v1/units" \
    -H "Content-Type: application/json" -d '{"id":"x","title":"x","position":0}'
expect_denied "an anonymous update is refused" PATCH "/rest/v1/units?id=eq.x" \
    -H "Content-Type: application/json" -d '{"title":"Hacked"}'
expect_denied "an anonymous delete is refused" DELETE "/rest/v1/units?id=eq.x"
expect_denied "an anonymous approval is refused" POST "/rest/v1/rpc/approve_sign" \
    -H "Content-Type: application/json" -d '{"p_slug":"hello","p_updated_at":"2000-01-01T00:00:00Z"}'

# An anonymous upload to the avatar bucket must fail.
call POST "/storage/v1/object/avatar/clips/hello.glb" \
    -H "Content-Type: model/gltf-binary" --data-binary "test"
if [[ "$BODY" == *"row-level security"* ]]; then
    pass "an anonymous upload to the avatar bucket is refused"
else
    fail "an anonymous upload to the avatar bucket is refused"
fi

if [ "$failed" -ne 0 ]; then
    echo "Some checks failed."
    exit 1
fi
echo "All checks passed."
