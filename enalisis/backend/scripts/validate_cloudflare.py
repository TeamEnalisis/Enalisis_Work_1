#!/usr/bin/env python3
"""Read-only checks for Cloudflare CI credentials/resources.

Run with CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID set in the environment.
The token is never printed or accepted as a command-line argument.
"""

from __future__ import annotations

import json
import os
import re
import tomllib
import time
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

API_BASE = "https://api.cloudflare.com/client/v4"
CONFIG_PATH = Path(__file__).resolve().parents[1] / "wrangler.toml"
ID_PATTERN = re.compile(r"[0-9a-fA-F]{32}\Z")
UUID_PATTERN = re.compile(r"[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}\Z")
BUCKET_PATTERN = re.compile(r"[a-z0-9-]{3,63}\Z")
R2_JURISDICTIONS = ("default", "eu", "us", "fedramp", "fedramp-high")
R2_DISCOVERY_JURISDICTIONS = ("default", "eu", "us")
MAX_RESPONSE_BYTES = 64 * 1024
REQUEST_TIMEOUT_SECONDS = 20
MAX_REQUEST_ATTEMPTS = 3


def report_cloudflare_errors(document: object) -> bool:
    if not isinstance(document, dict):
        return False

    errors = document.get("errors")
    if not isinstance(errors, list):
        return False

    found_error = False
    for error in errors:
        if not isinstance(error, dict):
            continue
        code = str(error.get("code", "unknown"))[:40]
        message = str(error.get("message", "unspecified"))[:240]
        print(f"  Cloudflare error {code}: {message}")
        found_error = True
    return found_error


def api_get(
    label: str,
    path: str,
    token: str,
    additional_headers: dict[str, str] | None = None,
) -> dict[str, object] | None:
    request = Request(
        f"{API_BASE}/{path}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            **(additional_headers or {}),
        },
        method="GET",
    )

    for attempt in range(1, MAX_REQUEST_ATTEMPTS + 1):
        try:
            with urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
                status = response.status
                headers = response.headers
                body = response.read(MAX_RESPONSE_BYTES + 1)
        except HTTPError as error:
            status = error.code
            headers = error.headers
            body = error.read(MAX_RESPONSE_BYTES + 1)
        except (HTTPException, TimeoutError, URLError, OSError) as error:
            if attempt < MAX_REQUEST_ATTEMPTS:
                print(
                    f"[WARN] {label}: transient Cloudflare API connection failure "
                    f"(attempt {attempt}/{MAX_REQUEST_ATTEMPTS}); retrying."
                )
                time.sleep(attempt * 3)
                continue
            reason = error.reason if isinstance(error, URLError) else error
            print(f"[FAIL] {label}: Cloudflare API request failed: {reason}")
            return None

        if status != 408 and status != 429 and status < 500:
            break
        if attempt < MAX_REQUEST_ATTEMPTS:
            print(
                f"[WARN] {label}: Cloudflare API returned HTTP {status} "
                f"(attempt {attempt}/{MAX_REQUEST_ATTEMPTS}); retrying."
            )
            time.sleep(attempt * 3)

    if len(body) > MAX_RESPONSE_BYTES:
        print(f"[FAIL] {label}: Cloudflare response exceeded the diagnostic size limit.")
        return None

    try:
        document = json.loads(body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        print(f"[FAIL] {label}: HTTP {status}; Cloudflare returned an empty or non-JSON response.")
        content_type = headers.get("content-type")
        if content_type:
            print(f"  content-type: {content_type}")
        cf_ray = headers.get("cf-ray")
        if cf_ray:
            print(f"  cf-ray: {cf_ray}")
        return None

    if status != 200 or not isinstance(document, dict) or document.get("success") is not True:
        print(f"[FAIL] {label}: Cloudflare API returned HTTP {status}.")
        if not report_cloudflare_errors(document):
            print("  No structured Cloudflare error details were returned.")
        content_type = headers.get("content-type")
        if content_type:
            print(f"  content-type: {content_type}")
        cf_ray = headers.get("cf-ray")
        if cf_ray:
            print(f"  cf-ray: {cf_ray}")
        return None

    return document


def load_wrangler_config() -> dict[str, object] | None:
    try:
        with CONFIG_PATH.open("rb") as config_file:
            return tomllib.load(config_file)
    except (OSError, tomllib.TOMLDecodeError) as error:
        print(f"[FAIL] Wrangler config: could not read {CONFIG_PATH.name}: {error}")
        return None


def configured_binding(
    config: dict[str, object] | None,
    section: str,
    binding: str,
    value_key: str,
    value_pattern: re.Pattern[str],
    label: str,
) -> str | None:
    if config is None:
        return None

    entries = config.get(section, [])
    if not isinstance(entries, list):
        print(f"[FAIL] Wrangler config: {section} must be an array.")
        return None

    for entry in entries:
        if isinstance(entry, dict) and entry.get("binding") == binding:
            value = entry.get(value_key)
            if isinstance(value, str) and value_pattern.fullmatch(value):
                print(f"[PASS] Wrangler config: {label} is present and well formed.")
                return value
            print(f"[FAIL] Wrangler config: {label} is missing or malformed.")
            return None

    print(f"[FAIL] Wrangler config: no {section} entry is configured for the {binding} binding.")
    return None


def configured_r2_jurisdiction(config: dict[str, object] | None) -> str | None:
    if config is None:
        return None

    buckets = config.get("r2_buckets", [])
    if not isinstance(buckets, list):
        print("[FAIL] Wrangler config: r2_buckets must be an array.")
        return None

    for bucket in buckets:
        if isinstance(bucket, dict) and bucket.get("binding") == "R2":
            jurisdiction = bucket.get("jurisdiction", "default")
            if isinstance(jurisdiction, str) and jurisdiction in R2_JURISDICTIONS:
                print(f"[PASS] Wrangler config: R2 jurisdiction is {jurisdiction}.")
                return jurisdiction
            print("[FAIL] Wrangler config: R2 jurisdiction is missing or unsupported.")
            return None

    print("[FAIL] Wrangler config: no R2 bucket is configured for the R2 binding.")
    return None


def check_r2_bucket_access(
    account_id: str,
    bucket_name: str,
    expected_jurisdiction: str,
    token: str,
) -> bool:
    bucket_path = f"accounts/{account_id}/r2/buckets?per_page=1000"
    jurisdictions = (
        expected_jurisdiction,
        *(value for value in R2_DISCOVERY_JURISDICTIONS if value != expected_jurisdiction),
    )

    for jurisdiction in jurisdictions:
        document = api_get(
            f"R2 bucket listing ({jurisdiction})",
            bucket_path,
            token,
            {"cf-r2-jurisdiction": jurisdiction},
        )
        result = document.get("result") if document else None
        buckets = result.get("buckets") if isinstance(result, dict) else None
        if not isinstance(buckets, list):
            print("  Check that the token has R2 read access.")
            return False

        result_info = document.get("result_info")
        bucket_count = (
            result_info.get("total_count")
            if isinstance(result_info, dict) and isinstance(result_info.get("total_count"), int)
            else len(buckets)
        )
        print(f"[INFO] R2 API lists {bucket_count} bucket(s) in {jurisdiction} jurisdiction.")

        bucket = next(
            (
                item for item in buckets
                if isinstance(item, dict) and item.get("name") == bucket_name
            ),
            None,
        )
        if bucket is None:
            if not os.environ.get("GITHUB_ACTIONS"):
                visible_names = [
                    item.get("name")
                    for item in buckets
                    if isinstance(item, dict) and isinstance(item.get("name"), str)
                ]
                print(
                    f"[INFO] R2 names visible to this local token in {jurisdiction}: "
                    f"{visible_names!r}"
                )
            continue

        actual_jurisdiction = bucket.get("jurisdiction", jurisdiction)
        if actual_jurisdiction != expected_jurisdiction:
            print(
                f"[FAIL] R2 bucket exists in {actual_jurisdiction} jurisdiction, "
                f"but wrangler.toml is configured for {expected_jurisdiction}."
            )
            print(
                f'  Set jurisdiction = "{actual_jurisdiction}" under the R2 binding, '
                "then rerun validation."
            )
            return False

        print(
            f"[PASS] R2 bucket {bucket_name} exists in the configured "
            f"{actual_jurisdiction} jurisdiction and is accessible."
        )
        return True

    print(
        f"[FAIL] R2 bucket {bucket_name} was not found in this account in the "
        "default, EU, or US jurisdiction."
    )
    print("  Confirm the account ID, exact bucket name, and token's R2 read permission.")
    return False


def check_token_format(token: str) -> bool:
    if not token:
        print("[FAIL] CLOUDFLARE_API_TOKEN: environment variable is empty or unset.")
        return False
    has_invalid_character = any(
        character.isspace() or ord(character) < 32 or ord(character) == 127
        for character in token
    )
    if has_invalid_character:
        print("[FAIL] CLOUDFLARE_API_TOKEN: remove whitespace or control characters.")
        return False
    if token.lower().startswith("bearer "):
        print("[FAIL] CLOUDFLARE_API_TOKEN: provide the raw API token, without the 'Bearer ' prefix.")
        return False
    if token.startswith(("'", '"')) or token.endswith(("'", '"')):
        print("[FAIL] CLOUDFLARE_API_TOKEN: remove surrounding quote characters.")
        return False

    print("[PASS] CLOUDFLARE_API_TOKEN: raw token format looks valid; value is hidden.")
    return True


def main() -> int:
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
    account_id = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    pages_project = os.environ.get("CLOUDFLARE_PAGES_PROJECT_NAME", "enalisis-frontend")
    checks: list[bool] = []
    token_format_ok = check_token_format(token)
    checks.append(token_format_ok)

    account_id_ok = bool(ID_PATTERN.fullmatch(account_id))
    if account_id_ok:
        print("[PASS] CLOUDFLARE_ACCOUNT_ID: 32-character account ID format is valid; value is hidden.")
    else:
        print("[FAIL] CLOUDFLARE_ACCOUNT_ID: expected a 32-character hexadecimal account ID.")
    checks.append(account_id_ok)

    wrangler_config = load_wrangler_config()
    namespace_id = configured_binding(
        wrangler_config, "kv_namespaces", "CACHE", "id", ID_PATTERN, "CACHE namespace ID"
    )
    database_id = configured_binding(
        wrangler_config, "d1_databases", "DB", "database_id", UUID_PATTERN, "DB database ID"
    )
    r2_bucket_name = configured_binding(
        wrangler_config, "r2_buckets", "R2", "bucket_name", BUCKET_PATTERN, "R2 bucket name"
    )
    r2_jurisdiction = configured_r2_jurisdiction(wrangler_config)
    checks.append(namespace_id is not None)
    checks.append(database_id is not None)
    checks.append(r2_bucket_name is not None)
    checks.append(r2_jurisdiction is not None)

    if not pages_project or "/" in pages_project:
        print("[FAIL] CLOUDFLARE_PAGES_PROJECT_NAME: project name is empty or malformed.")
        checks.append(False)
    else:
        print(f"[PASS] Pages project name is configured: {pages_project}.")
        checks.append(True)

    if token_format_ok:
        token_document = api_get("API token status", "user/tokens/verify", token)
        token_result = token_document.get("result") if token_document else None
        token_active = isinstance(token_result, dict) and token_result.get("status") == "active"
        if token_active:
            print("[PASS] API token status: active.")
        elif token_document is not None:
            print("[FAIL] API token status: response did not report an active token.")
        checks.append(token_active)

        if account_id_ok and namespace_id:
            namespace_document = api_get(
                "CACHE KV namespace access",
                f"accounts/{account_id}/storage/kv/namespaces/{namespace_id}",
                token,
            )
            namespace_result = namespace_document.get("result") if namespace_document else None
            namespace_ok = (
                isinstance(namespace_result, dict)
                and namespace_result.get("id") == namespace_id
            )
            if namespace_ok:
                print("[PASS] CACHE KV namespace exists and is accessible in this account.")
            elif namespace_document is not None:
                print("[FAIL] CACHE KV namespace response did not match wrangler.toml.")
            checks.append(namespace_ok)
        else:
            print("[SKIP] CACHE KV namespace API check: account ID or namespace config is invalid.")

        if account_id_ok and database_id:
            database_document = api_get(
                "DB D1 database access",
                f"accounts/{account_id}/d1/database/{database_id}",
                token,
            )
            database_result = database_document.get("result") if database_document else None
            database_ok = (
                isinstance(database_result, dict)
                and database_result.get("uuid") == database_id
            )
            if database_ok:
                print("[PASS] DB D1 database exists and is accessible in this account.")
            elif database_document is not None:
                print("[FAIL] DB D1 response did not match the database ID in wrangler.toml.")
            else:
                print("  Check that database_id is correct and the token has D1 read access.")
            checks.append(database_ok)
        else:
            print("[SKIP] D1 database API check: account ID or database config is invalid.")

        if account_id_ok and r2_bucket_name and r2_jurisdiction:
            checks.append(
                check_r2_bucket_access(
                    account_id, r2_bucket_name, r2_jurisdiction, token
                )
            )
        else:
            print("[SKIP] R2 bucket API check: account ID or bucket config is invalid.")

        if account_id_ok and pages_project and "/" not in pages_project:
            project_path = (
                f"accounts/{account_id}/pages/projects/{quote(pages_project, safe='')}"
            )
            project_document = api_get("Pages project access", project_path, token)
            project_result = project_document.get("result") if project_document else None
            project_ok = (
                isinstance(project_result, dict)
                and project_result.get("name") == pages_project
            )
            if project_ok:
                print("[PASS] Pages project exists and is accessible in this account.")
            elif project_document is not None:
                print("[FAIL] Pages project response did not match the configured project name.")
            checks.append(project_ok)
        else:
            print("[SKIP] Pages project API check: account ID or project name is invalid.")
    else:
        print("[SKIP] Authenticated API checks: token format must be fixed first.")

    passed = sum(checks)
    failed = len(checks) - passed
    print(f"Cloudflare validation summary: {passed} passed, {failed} failed.")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
