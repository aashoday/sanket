#!/usr/bin/env bash
# Check the local Supabase HTTP API with anonymous, non-team and maintainer sessions.
# Run it in web/, after `supabase start`:   bash supabase/http-smoke.sh
# Set SUPABASE_AGENT_MODE=yes or no to test the CLI's agent-specific output.
set -euo pipefail

SUPABASE_AGENT_MODE="${SUPABASE_AGENT_MODE:-auto}"
case "$SUPABASE_AGENT_MODE" in
    auto|yes|no) ;;
    *)
        echo "SUPABASE_AGENT_MODE must be auto, yes, or no."
        exit 1
        ;;
esac

supabase_cli() {
    supabase --agent="$SUPABASE_AGENT_MODE" "$@"
}

db_query() {
    supabase_cli --output-format json db query "$@"
}

db_first_row() {
    jq -ce '
        if type == "array" then .[0]
        elif type == "object" and (.rows | type) == "array" then .rows[0]
        else error("unexpected Supabase db query JSON shape")
        end
        | select(type == "object")
    '
}

STATUS_ENV="$(supabase_cli status -o env 2>/dev/null)" || {
    echo "Could not read local Supabase status. Start the local stack first."
    exit 1
}
eval "$(printf '%s\n' "$STATUS_ENV" |
    grep -E '^(API_URL|PUBLISHABLE_KEY|SERVICE_ROLE_KEY)=')"

if [[ -z "${API_URL:-}" || -z "${PUBLISHABLE_KEY:-}" || -z "${SERVICE_ROLE_KEY:-}" ]]; then
    echo "Supabase status did not provide API_URL and the required local keys."
    exit 1
fi

case "$API_URL" in
    http://*|https://*) API_HOST="${API_URL#*://}" ;;
    *)
        echo "Refusing to run: API_URL must use HTTP(S) on localhost or 127.0.0.1."
        exit 1
        ;;
esac
API_HOST="${API_HOST%%/*}"
API_HOST="${API_HOST##*@}"
API_HOST="${API_HOST%%:*}"
case "$API_HOST" in
    127.0.0.1|localhost) ;;
    *)
        echo "Refusing to use the service key: API_URL is not localhost or 127.0.0.1."
        exit 1
        ;;
esac

ADMIN_KEY="$SERVICE_ROLE_KEY"
failed=0
cleanup_failed=0
CODE=""
BODY=""
NONTEAM_ID=""
MAINTAINER_ID=""
NONTEAM_TOKEN=""
MAINTAINER_TOKEN=""
LOG_ID=""
FIXTURES_ATTEMPTED=0
CREATED_USER_IDS=()
CREATED_FILES=()
GLB_FILE=""
REPLACEMENT_FILE=""
DOWNLOAD_FILE=""
FIXTURE_SQL_FILE=""

RUN_ID="$(date +%s)-$$-${RANDOM}${RANDOM}"
PREFIX="smoke-${RUN_ID}"
UNIT_ID="${PREFIX}-unit"
LESSON_ID="${PREFIX}-lesson"
SIGN_ID="${PREFIX}-sign"
DELETE_SIGN_ID="${PREFIX}-delete-sign"
INSERT_SIGN_ID="${PREFIX}-insert-sign"
REQUEST_SLUG="${PREFIX}-request"
APPROVE_SLUG="${PREFIX}-approve"
RETURN_SLUG="${PREFIX}-return"
AVATAR_SLUG="${PREFIX}-avatar"
BAD_MIME_SLUG="${PREFIX}-bad-mime"
NONTEAM_UPLOAD_SLUG="${PREFIX}-nonteam-upload"
AVATAR_PATH="clips/${AVATAR_SLUG}.glb"
BAD_MIME_PATH="clips/${BAD_MIME_SLUG}.glb"
NONTEAM_UPLOAD_PATH="clips/${NONTEAM_UPLOAD_SLUG}.glb"
NOTE="smoke-${RUN_ID}"
UNIT_POSITION="$((1000000000 + $$))"
LESSON_POSITION="$((1000000000 + $$ + 1))"

pass() { echo "ok:   $1"; }
fail() {
    echo "FAIL: $1"
    failed=1
}
die() {
    fail "$1"
    exit 1
}

# call METHOD PATH AUTH [curl options...]
# AUTH is empty for anonymous requests, a user's access token, or "admin".
call() {
    local method="$1" path="$2" auth="$3"
    shift 3
    local out
    local -a headers=(-H "apikey: ${PUBLISHABLE_KEY}")
    if [[ "$auth" == "admin" ]]; then
        headers=(-H "apikey: ${ADMIN_KEY}" -H "Authorization: Bearer ${ADMIN_KEY}")
    elif [[ -n "$auth" ]]; then
        headers+=(-H "Authorization: Bearer ${auth}")
    fi
    out=$(curl -sS --max-time 20 -w $'\n%{http_code}' -X "$method" "${API_URL}${path}" \
        "${headers[@]}" "$@")
    CODE="${out##*$'\n'}"
    BODY="${out%$'\n'*}"
}

response_code() {
    jq -r '(.code // .error_code // .error // "") | tostring' <<<"$BODY" 2>/dev/null || true
}
response_message() {
    jq -r '(.message // .msg // .error_description // "") | tostring' \
        <<<"$BODY" 2>/dev/null || true
}

expect_api_error() {
    local name="$1" expected_status="$2" expected_code="$3" expected_message="$4"
    local method="$5" path="$6" auth="$7"
    shift 7
    call "$method" "$path" "$auth" "$@"
    local actual_code actual_message
    actual_code="$(response_code)"
    actual_message="$(response_message)"
    if [[ "$CODE" == "$expected_status" &&
          "$actual_code" == "$expected_code" &&
          "$actual_message" == "$expected_message" ]]; then
        pass "$name"
    else
        fail "$name (expected HTTP $expected_status $expected_code: $expected_message; got HTTP $CODE $actual_code: $actual_message)"
    fi
}

expect_read() {
    local name="$1" path="$2" filter="$3" auth="$4"
    call GET "$path" "$auth"
    if [[ "$CODE" == "200" ]] && jq -e "$filter" <<<"$BODY" >/dev/null 2>&1; then
        pass "$name"
    else
        fail "$name (expected HTTP 200 and matching JSON; got HTTP $CODE)"
    fi
}

expect_empty_write() {
    local name="$1" method="$2" path="$3" auth="$4"
    shift 4
    call "$method" "$path" "$auth" \
        -H "Prefer: return=representation" \
        -H "Content-Type: application/json" "$@"
    if [[ "$CODE" == "200" ]] && jq -e 'type == "array" and length == 0' \
        <<<"$BODY" >/dev/null 2>&1; then
        pass "$name"
    else
        fail "$name (expected HTTP 200 with []; got HTTP $CODE $(response_code): $(response_message))"
    fi
}

create_test_user() {
    local kind="$1" email="$2"
    call POST "/auth/v1/admin/users" admin \
        -H "Content-Type: application/json" \
        -d "$(jq -cn --arg email "$email" --arg password "$TEST_PASSWORD" \
            '{email:$email,password:$password,email_confirm:true}')"
    if [[ "$CODE" != "200" ]]; then
        die "local Auth admin could not create the $kind test user (HTTP $CODE: $(response_message))"
    fi

    local id
    id="$(jq -er '.id' <<<"$BODY")" ||
        die "local Auth admin response did not contain the $kind user ID"
    if [[ ! "$id" =~ ^[0-9a-fA-F-]{36}$ ]]; then
        die "local Auth admin returned an invalid $kind user ID"
    fi
    CREATED_USER_IDS+=("$id")

    call POST "/auth/v1/token?grant_type=password" "" \
        -H "Content-Type: application/json" \
        -d "$(jq -cn --arg email "$email" --arg password "$TEST_PASSWORD" \
            '{email:$email,password:$password}')"
    if [[ "$CODE" != "200" ]]; then
        die "local Auth password sign-in failed for the $kind test user (HTTP $CODE: $(response_message))"
    fi

    local token
    token="$(jq -er '.access_token' <<<"$BODY")" ||
        die "local Auth sign-in response did not contain the $kind access token"
    if [[ "$kind" == "non-team" ]]; then
        NONTEAM_ID="$id"
        NONTEAM_TOKEN="$token"
    else
        MAINTAINER_ID="$id"
        MAINTAINER_TOKEN="$token"
    fi
}

track_file() {
    CREATED_FILES+=("$1")
}

untrack_file() {
    local target="$1" index
    for index in "${!CREATED_FILES[@]}"; do
        if [[ "${CREATED_FILES[$index]}" == "$target" ]]; then
            unset 'CREATED_FILES[index]'
        fi
    done
}

cleanup() {
    local exit_status=$?
    trap - EXIT
    set +e

    local file id
    for file in "${CREATED_FILES[@]}"; do
        [[ -n "$file" ]] || continue
        call DELETE "/storage/v1/object/avatar/${file}" admin
        if [[ "$CODE" != "200" && "$CODE" != "404" ]]; then
            echo "Cleanup warning: could not remove a test avatar object (HTTP $CODE)."
            cleanup_failed=1
        fi
    done

    if [[ "$FIXTURES_ATTEMPTED" == "1" &&
          -n "$NONTEAM_ID" && -n "$MAINTAINER_ID" ]]; then
        cat >"$FIXTURE_SQL_FILE" <<SQL
DO \$smoke\$
BEGIN
DELETE FROM public.sign_review_log
WHERE (actor_id IN ('$NONTEAM_ID', '$MAINTAINER_ID')
       AND sign_slug IN ('$REQUEST_SLUG', '$APPROVE_SLUG', '$RETURN_SLUG'))
   OR (actor_id = '$MAINTAINER_ID' AND note = '$NOTE')
   OR (actor_id = '$NONTEAM_ID' AND note = '$NOTE-insert');
DELETE FROM public.lesson_signs
WHERE (lesson_id = '$LESSON_ID' AND sign_slug = 'sample-hello')
   OR (lesson_id = 'sample-lesson' AND sign_slug = '$INSERT_SIGN_ID');
DELETE FROM public.signs
WHERE slug IN ('$SIGN_ID', '$DELETE_SIGN_ID', '$INSERT_SIGN_ID',
               '$REQUEST_SLUG', '$APPROVE_SLUG', '$RETURN_SLUG');
DELETE FROM public.lessons WHERE id IN ('$LESSON_ID', '$PREFIX-insert-lesson');
DELETE FROM public.units WHERE id IN ('$UNIT_ID', '$PREFIX-insert-unit');
DELETE FROM public.team WHERE user_id IN ('$NONTEAM_ID', '$MAINTAINER_ID');
END;
\$smoke\$;
SQL
        if ! db_query --file "$FIXTURE_SQL_FILE" >/dev/null 2>&1; then
            echo "Cleanup warning: could not remove the local database fixtures."
            cleanup_failed=1
        fi
    fi

    for id in "${CREATED_USER_IDS[@]}"; do
        [[ -n "$id" ]] || continue
        call DELETE "/auth/v1/admin/users/${id}" admin
        if [[ "$CODE" != "200" && "$CODE" != "204" && "$CODE" != "404" ]]; then
            echo "Cleanup warning: could not remove a test Auth user (HTTP $CODE)."
            cleanup_failed=1
        fi
    done

    local temp
    for temp in "$GLB_FILE" "$REPLACEMENT_FILE" "$DOWNLOAD_FILE" "$FIXTURE_SQL_FILE"; do
        [[ -n "$temp" ]] && rm -f -- "$temp"
    done

    if [[ "$exit_status" -eq 0 && "$cleanup_failed" -ne 0 ]]; then
        exit_status=1
    fi
    exit "$exit_status"
}
trap cleanup EXIT

TEST_PASSWORD="Smoke-${RUN_ID}-Strong!9"
create_test_user "non-team" "${PREFIX}-nonteam@example.test"
create_test_user "maintainer" "${PREFIX}-maintainer@example.test"

GLB_FILE="$(mktemp)"
REPLACEMENT_FILE="$(mktemp)"
DOWNLOAD_FILE="$(mktemp)"
FIXTURE_SQL_FILE="$(mktemp)"
printf 'glTF\002\000\000\000\030\000\000\000\004\000\000\000JSON{}  ' >"$GLB_FILE"
printf 'glTF\002\000\000\000\034\000\000\000\010\000\000\000JSON{"x":1} ' >"$REPLACEMENT_FILE"

FIXTURES_ATTEMPTED=1
cat >"$FIXTURE_SQL_FILE" <<SQL
DO \$smoke\$
BEGIN
INSERT INTO public.team (user_id, is_maintainer, is_signer, public_name)
VALUES ('$MAINTAINER_ID', true, false, 'HTTP smoke maintainer');
INSERT INTO public.units (id, title, position)
VALUES ('$UNIT_ID', 'Smoke target unit', $UNIT_POSITION);
INSERT INTO public.lessons (id, unit_id, title, position)
VALUES ('$LESSON_ID', 'sample-unit', 'Smoke target lesson', $LESSON_POSITION);
INSERT INTO public.signs (slug, word)
VALUES ('$SIGN_ID', 'Smoke target sign'), ('$DELETE_SIGN_ID', 'Smoke delete sign');
INSERT INTO public.signs (slug, word, clip_file, clip_version, steps, status, updated_at)
VALUES
    ('$REQUEST_SLUG', 'Smoke request', '$REQUEST_SLUG.glb', 1, ARRAY['One step'], 'draft', now()),
    ('$APPROVE_SLUG', 'Smoke approve', '$APPROVE_SLUG.glb', 1, ARRAY['One step'], 'in_review', now()),
    ('$RETURN_SLUG', 'Smoke return', '$RETURN_SLUG.glb', 1, ARRAY['One step'], 'in_review', now());
INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
VALUES ('$LESSON_ID', 'sample-hello', 0);
INSERT INTO public.sign_review_log (sign_slug, actor_id, event, from_status, to_status, note)
VALUES ('sample-hello', '$MAINTAINER_ID', 'review_requested', 'draft', 'in_review', '$NOTE');
END;
\$smoke\$;
SQL
db_query --file "$FIXTURE_SQL_FILE" >/dev/null

LOG_ID="$(db_query \
    "SELECT id FROM public.sign_review_log WHERE actor_id = '$MAINTAINER_ID' AND note = '$NOTE';" |
    db_first_row | jq -er '.id')"
if [[ ! "$LOG_ID" =~ ^[0-9]+$ ]]; then
    die "could not identify the local review-log fixture"
fi

UPDATED_AT="$(db_query \
    "SELECT updated_at FROM public.signs WHERE slug = '$APPROVE_SLUG';" |
    db_first_row | jq -er '.updated_at')"

FIXTURE_CHECK="$(db_query "
SELECT
    (SELECT count(*) = 1 FROM public.units WHERE id = '$UNIT_ID') AS unit_exists,
    (SELECT count(*) = 1 FROM public.lessons WHERE id = '$LESSON_ID') AS lesson_exists,
    (SELECT count(*) = 1 FROM public.signs WHERE slug = '$SIGN_ID') AS sign_exists,
    (SELECT count(*) = 1 FROM public.signs WHERE slug = '$DELETE_SIGN_ID') AS delete_sign_exists,
    (SELECT count(*) = 1 FROM public.signs WHERE slug = '$REQUEST_SLUG') AS request_sign_exists,
    (SELECT count(*) = 1 FROM public.signs WHERE slug = '$APPROVE_SLUG') AS approve_sign_exists,
    (SELECT count(*) = 1 FROM public.signs WHERE slug = '$RETURN_SLUG') AS return_sign_exists,
    (SELECT count(*) = 1 FROM public.lesson_signs
      WHERE lesson_id = '$LESSON_ID' AND sign_slug = 'sample-hello') AS lesson_sign_exists,
    (SELECT count(*) = 1 FROM public.team WHERE user_id = '$MAINTAINER_ID') AS team_exists,
    (SELECT count(*) = 1 FROM public.sign_review_log WHERE id = $LOG_ID) AS log_exists;
" )"
jq -e '(if type == "array" then .[0] else .rows[0] end)
    | [.unit_exists, .lesson_exists, .sign_exists, .delete_sign_exists,
    .request_sign_exists, .approve_sign_exists, .return_sign_exists,
    .lesson_sign_exists, .team_exists, .log_exists] | all' \
    <<<"$FIXTURE_CHECK" >/dev/null ||
    die "one or more local HTTP test targets were not created"

# Anonymous baseline checks.
expect_read "anyone can read seeded units" \
    "/rest/v1/units?select=id,title&id=eq.sample-unit" \
    '. == [{"id":"sample-unit","title":"Sample unit"}]' ""
expect_read "anyone can read seeded lessons" \
    "/rest/v1/lessons?select=id,unit_id&id=eq.sample-lesson" \
    '. == [{"id":"sample-lesson","unit_id":"sample-unit"}]' ""
expect_read "anyone can read seeded lesson_signs" \
    "/rest/v1/lesson_signs?select=sign_slug&lesson_id=eq.sample-lesson" \
    '. == [{"sign_slug":"sample-hello"}]' ""
expect_read "anyone can read public signs columns" \
    "/rest/v1/signs?select=slug,word,status,reviewer&slug=eq.sample-hello" \
    '. == [{"slug":"sample-hello","word":"Hello","status":"draft","reviewer":null}]' ""
expect_api_error "anonymous reviewer_id read is refused" "401" "42501" \
    "permission denied for table signs" GET "/rest/v1/signs?select=reviewer_id" ""
expect_api_error "anonymous team read is refused" "401" "42501" \
    "permission denied for table team" GET "/rest/v1/team?select=user_id" ""
expect_api_error "anonymous review-log read is refused" "401" "42501" \
    "permission denied for table sign_review_log" GET "/rest/v1/sign_review_log?select=id" ""
expect_api_error "anonymous upload to avatar is refused" "400" "AccessDenied" \
    "new row violates row-level security policy" POST \
    "/storage/v1/object/avatar/clips/hello.glb" "" \
    -H "Content-Type: model/gltf-binary" --data-binary "test"

# Test each public content table against the same real target through read/insert/update/delete.
while IFS='|' read -r table read_path read_filter insert_body update_path update_body \
    delete_path unchanged_path unchanged_filter; do
    expect_read "non-team account reads $table" "$read_path" "$read_filter" "$NONTEAM_TOKEN"
    expect_api_error "non-team insert into $table is denied by RLS" "403" "42501" \
        "new row violates row-level security policy for table \"$table\"" POST \
        "/rest/v1/$table" "$NONTEAM_TOKEN" -H "Content-Type: application/json" \
        -d "$insert_body"
    expect_empty_write "non-team update affects no $table" PATCH "$update_path" \
        "$NONTEAM_TOKEN" -d "$update_body"
    if [[ "$table" == "lesson_signs" ]]; then
        expect_empty_write "non-team delete affects no $table" DELETE "$delete_path" \
            "$NONTEAM_TOKEN"
    else
        for role in non-team maintainer; do
            token="$NONTEAM_TOKEN"
            if [[ "$role" == "maintainer" ]]; then token="$MAINTAINER_TOKEN"; fi
            expect_api_error "$role delete of $table is denied by table privileges" "403" "42501" \
                "permission denied for table $table" DELETE "$delete_path" "$token"
        done
    fi
    expect_read "$table update/delete left its target unchanged" \
        "$unchanged_path" "$unchanged_filter" "$NONTEAM_TOKEN"
    if [[ "$table" == "signs" ]]; then
        expect_read "sign delete left its target unchanged" \
            "/rest/v1/signs?select=slug,word&slug=eq.${DELETE_SIGN_ID}" \
            ". == [{\"slug\":\"$DELETE_SIGN_ID\",\"word\":\"Smoke delete sign\"}]" "$NONTEAM_TOKEN"
    fi
done <<EOF
units|/rest/v1/units?select=id,title&id=eq.$UNIT_ID|. == [{"id":"$UNIT_ID","title":"Smoke target unit"}]|{"id":"$PREFIX-insert-unit","title":"x","position":$((UNIT_POSITION + 2))}|/rest/v1/units?id=eq.$UNIT_ID|{"title":"Smoke target unit"}|/rest/v1/units?id=eq.$UNIT_ID|/rest/v1/units?select=id,title&id=eq.$UNIT_ID|. == [{"id":"$UNIT_ID","title":"Smoke target unit"}]
lessons|/rest/v1/lessons?select=id,title&id=eq.$LESSON_ID|. == [{"id":"$LESSON_ID","title":"Smoke target lesson"}]|{"id":"$PREFIX-insert-lesson","unit_id":"sample-unit","title":"x","position":$((LESSON_POSITION + 2))}|/rest/v1/lessons?id=eq.$LESSON_ID|{"title":"Smoke target lesson"}|/rest/v1/lessons?id=eq.$LESSON_ID|/rest/v1/lessons?select=id,title&id=eq.$LESSON_ID|. == [{"id":"$LESSON_ID","title":"Smoke target lesson"}]
lesson_signs|/rest/v1/lesson_signs?select=lesson_id,sign_slug&lesson_id=eq.$LESSON_ID|. == [{"lesson_id":"$LESSON_ID","sign_slug":"sample-hello"}]|{"lesson_id":"sample-lesson","sign_slug":"$INSERT_SIGN_ID","position":1000000000}|/rest/v1/lesson_signs?lesson_id=eq.$LESSON_ID&sign_slug=eq.sample-hello|{"position":0}|/rest/v1/lesson_signs?lesson_id=eq.$LESSON_ID&sign_slug=eq.sample-hello|/rest/v1/lesson_signs?select=lesson_id,sign_slug,position&lesson_id=eq.$LESSON_ID|. == [{"lesson_id":"$LESSON_ID","sign_slug":"sample-hello","position":0}]
signs|/rest/v1/signs?select=slug,word&slug=eq.$SIGN_ID|. == [{"slug":"$SIGN_ID","word":"Smoke target sign"}]|{"slug":"$INSERT_SIGN_ID","word":"x"}|/rest/v1/signs?slug=eq.$SIGN_ID&select=slug|{"word":"Smoke target sign"}|/rest/v1/signs?slug=eq.$DELETE_SIGN_ID&select=slug|/rest/v1/signs?select=slug,word&slug=eq.$SIGN_ID|. == [{"slug":"$SIGN_ID","word":"Smoke target sign"}]
EOF

expect_read "non-team account cannot see a real team row" \
    "/rest/v1/team?select=user_id&user_id=eq.${MAINTAINER_ID}" '. == []' "$NONTEAM_TOKEN"
expect_read "non-team account cannot see a real review-log row" \
    "/rest/v1/sign_review_log?select=id&id=eq.${LOG_ID}" '. == []' "$NONTEAM_TOKEN"
expect_api_error "non-team account cannot read reviewer_id" "403" "42501" \
    "permission denied for table signs" GET "/rest/v1/signs?select=reviewer_id" "$NONTEAM_TOKEN"
expect_api_error "non-team insert into team is denied by table privileges" "403" "42501" \
    "permission denied for table team" POST "/rest/v1/team" "$NONTEAM_TOKEN" \
    -H "Content-Type: application/json" -d "{\"user_id\":\"$NONTEAM_ID\",\"is_signer\":true}"
expect_api_error "non-team insert into sign_review_log is denied by table privileges" \
    "403" "42501" "permission denied for table sign_review_log" POST \
    "/rest/v1/sign_review_log" "$NONTEAM_TOKEN" -H "Content-Type: application/json" \
    -d "{\"sign_slug\":\"sample-hello\",\"actor_id\":\"$NONTEAM_ID\",\"event\":\"review_requested\",\"from_status\":\"draft\",\"to_status\":\"in_review\",\"note\":\"$NOTE-insert\"}"
expect_api_error "non-team update of team is denied by table privileges" "403" "42501" \
    "permission denied for table team" PATCH \
    "/rest/v1/team?user_id=eq.${MAINTAINER_ID}" "$NONTEAM_TOKEN" \
    -H "Content-Type: application/json" -d '{"is_maintainer":true}'
expect_api_error "non-team update of sign_review_log is denied by table privileges" \
    "403" "42501" "permission denied for table sign_review_log" PATCH \
    "/rest/v1/sign_review_log?id=eq.${LOG_ID}" "$NONTEAM_TOKEN" \
    -H "Content-Type: application/json" -d '{"note":null}'

expect_api_error "non-team delete of team is denied by table privileges" "403" "42501" \
    "permission denied for table team" DELETE \
    "/rest/v1/team?user_id=eq.${MAINTAINER_ID}" "$NONTEAM_TOKEN"
expect_api_error "non-team delete of sign_review_log is denied by table privileges" \
    "403" "42501" "permission denied for table sign_review_log" DELETE \
    "/rest/v1/sign_review_log?id=eq.${LOG_ID}" "$NONTEAM_TOKEN"

expect_read "team update/delete left its target unchanged" \
    "/rest/v1/team?select=user_id,is_maintainer,public_name&user_id=eq.${MAINTAINER_ID}" \
    ". == [{\"user_id\":\"$MAINTAINER_ID\",\"is_maintainer\":true,\"public_name\":\"HTTP smoke maintainer\"}]" \
    "$MAINTAINER_TOKEN"
expect_read "review-log update/delete left its target unchanged" \
    "/rest/v1/sign_review_log?select=id,note,sign_slug&id=eq.${LOG_ID}" \
    ". == [{\"id\":$LOG_ID,\"note\":\"$NOTE\",\"sign_slug\":\"sample-hello\"}]" \
    "$MAINTAINER_TOKEN"

# The non-team account must not call any review RPC, even with real valid targets.
while IFS='|' read -r rpc slug status message body; do
    expect_api_error "non-team account cannot call $rpc" "403" "42501" \
        "$message" POST "/rest/v1/rpc/$rpc" "$NONTEAM_TOKEN" \
        -H "Content-Type: application/json" -d "$body"
    expect_read "denied $rpc left its real target unchanged" \
        "/rest/v1/signs?select=slug,status&slug=eq.${slug}" \
        ". == [{\"slug\":\"$slug\",\"status\":\"$status\"}]" "$NONTEAM_TOKEN"
done <<EOF
request_review|$REQUEST_SLUG|draft|Only maintainers can ask for a review.|{"p_slug":"$REQUEST_SLUG"}
approve_sign|$APPROVE_SLUG|in_review|Only signers can approve a sign.|{"p_slug":"$APPROVE_SLUG","p_updated_at":"$UPDATED_AT"}
return_to_draft|$RETURN_SLUG|in_review|Only maintainers and signers can send a sign back to draft.|{"p_slug":"$RETURN_SLUG"}
EOF

# Avatar Storage: create one valid, uniquely named object as maintainer so the non-team
# list/replace/delete checks target a real file.
call POST "/storage/v1/object/avatar/${AVATAR_PATH}" "$MAINTAINER_TOKEN" \
    -H "Content-Type: model/gltf-binary" --data-binary "@${GLB_FILE}"
if [[ "$CODE" == "200" ]]; then
    track_file "$AVATAR_PATH"
    pass "maintainer uploads a valid .glb"
else
    die "maintainer could not upload a valid .glb (HTTP $CODE: $(response_message))"
fi

call POST "/storage/v1/object/list/avatar" "$MAINTAINER_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"prefix\":\"clips\",\"search\":\"${AVATAR_PATH#*/}\"}"
if [[ "$CODE" == "200" ]] &&
   jq -e --arg name "${AVATAR_PATH#*/}" '.[] | select(.name == $name)' \
       <<<"$BODY" >/dev/null 2>&1; then
    pass "maintainer lists the uploaded avatar"
else
    fail "maintainer lists the uploaded avatar (HTTP $CODE: $(jq -c . <<<"$BODY" 2>/dev/null || true))"
fi

# A non-team user cannot create a new validly named avatar either.
call POST "/storage/v1/object/avatar/${NONTEAM_UPLOAD_PATH}" "$NONTEAM_TOKEN" \
    -H "Content-Type: model/gltf-binary" --data-binary "@${GLB_FILE}"
if [[ "$CODE" == "400" &&
      "$(response_code)" == "AccessDenied" &&
      "$(response_message)" == "new row violates row-level security policy" ]]; then
    pass "non-team account cannot upload an avatar"
else
    if [[ "$CODE" == "200" ]]; then track_file "$NONTEAM_UPLOAD_PATH"; fi
    fail "non-team avatar upload (expected HTTP 400 AccessDenied: row-level security denial; got HTTP $CODE $(response_code): $(response_message))"
fi

# A wrong MIME type must be rejected even for a maintainer; the valid upload above is
# the positive control. Track it for cleanup if the server unexpectedly accepts it.
call POST "/storage/v1/object/avatar/clips/${BAD_MIME_SLUG}.glb" "$MAINTAINER_TOKEN" \
    -H "Content-Type: text/plain" --data-binary "@${GLB_FILE}"
if [[ "$CODE" == "400" &&
      "$(response_code)" == "InvalidMimeType" &&
      "$(response_message)" == "mime type text/plain is not supported" ]]; then
    pass "maintainer upload with a wrong MIME type is refused"
else
    if [[ "$CODE" == "200" ]]; then track_file "$BAD_MIME_PATH"; fi
    fail "maintainer wrong-MIME upload (expected HTTP 400 InvalidMimeType; got HTTP $CODE $(response_code): $(response_message))"
fi

call POST "/storage/v1/object/avatar/${AVATAR_PATH}" "$MAINTAINER_TOKEN" \
    -H "Content-Type: model/gltf-binary" -H "x-upsert: true" \
    --data-binary "@${REPLACEMENT_FILE}"
if [[ "$CODE" == "200" ]]; then
    pass "maintainer replaces an avatar"
else
    fail "maintainer replaces an avatar (HTTP $CODE: $(response_message))"
fi

call POST "/storage/v1/object/list/avatar" "$NONTEAM_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"prefix\":\"clips\",\"search\":\"${AVATAR_PATH#*/}\"}"
if [[ "$CODE" == "200" ]] &&
   jq -e --arg name "${AVATAR_PATH#*/}" \
       'type == "array" and all(.[]; .name != $name)' \
    <<<"$BODY" >/dev/null 2>&1; then
    pass "non-team account cannot list the existing avatar"
else
    fail "non-team avatar list (expected HTTP 200 without the test filename; got HTTP $CODE $(response_code): $(response_message))"
fi

call POST "/storage/v1/object/avatar/${AVATAR_PATH}" "$NONTEAM_TOKEN" \
    -H "Content-Type: model/gltf-binary" -H "x-upsert: true" \
    --data-binary "@${GLB_FILE}"
if [[ "$CODE" == "400" &&
      "$(response_message)" == "new row violates row-level security policy" ]]; then
    pass "non-team account cannot replace an avatar"
else
    if [[ "$CODE" == "200" ]]; then track_file "$AVATAR_PATH"; fi
    fail "non-team avatar replace (expected HTTP 400 row-level security denial; got HTTP $CODE $(response_code): $(response_message))"
fi

call DELETE "/storage/v1/object/avatar/${AVATAR_PATH}" "$NONTEAM_TOKEN"
if [[ "$CODE" == "400" &&
      "$(response_code)" == "AccessDenied" &&
      "$(response_message)" == "Access denied" ]]; then
    pass "non-team account cannot delete an avatar"
else
    fail "non-team avatar delete (expected HTTP 400 AccessDenied: Access denied; got HTTP $CODE $(response_code): $(response_message))"
fi

download_avatar() {
    local destination="$1"
    curl -sS --max-time 20 -o "$destination" -w '%{http_code}' \
        "${API_URL}/storage/v1/object/public/avatar/${AVATAR_PATH}" \
        -H "apikey: ${PUBLISHABLE_KEY}"
}

DOWNLOAD_CODE="$(download_avatar "$DOWNLOAD_FILE")"
if [[ "$DOWNLOAD_CODE" == "200" ]] && cmp -s "$REPLACEMENT_FILE" "$DOWNLOAD_FILE"; then
    pass "non-team replace/delete attempts left the avatar unchanged"
else
    fail "non-team replace/delete attempts changed or removed the avatar (HTTP $DOWNLOAD_CODE)"
fi

call DELETE "/storage/v1/object/avatar/${AVATAR_PATH}" "$MAINTAINER_TOKEN"
if [[ "$CODE" == "400" &&
      "$(response_code)" == "AccessDenied" &&
      "$(response_message)" == "Access denied" ]]; then
    pass "maintainer cannot delete an avatar"
else
    if [[ "$CODE" == "200" ]]; then untrack_file "$AVATAR_PATH"; fi
    fail "maintainer avatar delete (expected HTTP 400 AccessDenied: Access denied; got HTTP $CODE $(response_code): $(response_message))"
fi

# Storage writes the rows itself, so this checks the real path of an upload.
LOG_ROW="$(db_query "
SELECT coalesce(string_agg(DISTINCT action, ',' ORDER BY action), '') AS actions,
       coalesce(bool_and(actor_id IS NOT DISTINCT FROM '$MAINTAINER_ID'::uuid), false) AS right_person
FROM public.change_log
WHERE table_name = 'objects' AND item = '$AVATAR_PATH';" | db_first_row)"
if jq -e '.actions == "insert,update" and .right_person' <<<"$LOG_ROW" >/dev/null; then
    pass "the change log has the upload and the replacement, with the person"
else
    fail "the change log of the avatar file is wrong: $LOG_ROW"
fi

if [[ "$failed" -ne 0 ]]; then
    echo "Some HTTP smoke checks failed."
    exit 1
fi
echo "All HTTP smoke checks passed."
