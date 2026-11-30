# Changelog

## 0.2.0
Apify Actor billing:
- The hosted Actor (`APIFY_IS_AT_HOME=1`) charges every successful metered call. The INPUT field `chargeEvents: false` now works only off-platform. The Console form no longer shows a `chargeEvents` checkbox: `.actor/input_schema.json` keeps the field as a hidden boolean, because the schema sets `additionalProperties: false` and Apify refuses to start a run whose INPUT has a property the schema does not list, which would break INPUT saved for 0.1.x. Standby also charges at home when `RFBENCH_APIFY_CHARGE_PPE=0`.
- The run and storage IDs are read from `ACTOR_RUN_ID`, `ACTOR_DEFAULT_KEY_VALUE_STORE_ID` and `ACTOR_DEFAULT_DATASET_ID`, the names Apify's environment-variable docs list, with the legacy `APIFY_ACTOR_RUN_ID`, `APIFY_DEFAULT_KEY_VALUE_STORE_ID` and `APIFY_DEFAULT_DATASET_ID` as fallback. 0.1.2 read only the legacy names.
- Each result is pushed to the Dataset before it is charged, and charged only after the push succeeded. Dataset items no longer carry `chargedEvent`; `OUTPUT.results[].chargedEvent` records completed charges.
- The run reads `ACTOR_MAX_TOTAL_CHARGE_USD` and stops before the first metered call that the remaining budget cannot cover (`stopReason.code` `ERR_CHARGE_LIMIT_REACHED`). A value that is not a non-negative number allows no charges. Measured: a 2,000-call batch with a 1.00 USD limit made 100 charges and skipped 1,900 calls.
- A rejected charge (`ERR_PAYMENT_REQUIRED`), a failed charge request or a failed push (`ERR_STORAGE`) stops the run. `OUTPUT` gains `skipped` and `stopReason`. A result whose charge is rejected stays in the Dataset and is reported uncharged; 0.1.2 withheld it.
- Exit codes, checked in this order: `1` for a failed Dataset push or charge request, `5` for a rejected charge, `0` when at least one call succeeded (0.1.2 exited `2` if any call failed), `5` when the spending limit stopped the run before any call succeeded, otherwise `2` (invalid `INPUT` or no successful call).
- Standby charges each successful metered call before releasing its result. In a batch, a rejected charge withholds only that element.

Licence keys and access:
- New setting `POLAR_BENEFIT_ID`. It is sent as `benefit_id` to Polar `/validate` and compared with the reply. While it is unset, every licence key gets `402`.
- A key is valid only for HTTP `200` with `status` exactly `granted`, the configured `benefit_id`, and no past `expires_at`. The nested `license_key` reply shape is no longer read. The KV cache prefix moved from `polar:v1:` to `polar:v2:`, so existing grants revalidate once.
- A rejected key is remembered in memory for 60 s: 25 calls with the same bad key make 1 upstream request instead of 25. Network errors and HTTP 5xx are not cached.
- Removed the "up to 3 devices" claim from the README: the server does not use Polar activations.
- A Bearer token that matches no configured key no longer fails a request that also carries a valid licence key or x402 payment.
- On the Worker and Standby HTTP paths, error text from Polar, the x402 facilitator and Apify charge requests goes to the server log only (stderr under Node, Workers logs on Cloudflare); `402` and `500` bodies carry fixed messages. Actor-mode `OUTPUT.stopReason` still names the failed push or charge.
- KV metering: failed calls write nothing. Free calls update one counter per tool and isolate, written at most once every 5 minutes: 50 free calls make 1 write instead of 50. Each paid call writes one audit record. The TTL stays 30 days and is exported as `METER_TTL_SECONDS`.

RF tools:
- `rf_fcc_compliance` `ism-comb`: `pass` now follows the §15.247 conducted-power check, and is `true` when no power is given. Harmonics in §15.205 restricted bands stay in `ism_comb.restricted_collisions` and no longer force `pass: false`. The README fixture now prints `pass: true` with a 1 dB power margin and 8 of 19 harmonics listed as restricted.
- Touchstone: 0 Hz (DC) points are accepted; negative frequencies are still rejected. Option lines after the first are ignored (0.1.2 rejected them). In a 2-port file, S data ends at the first 5-token row whose frequency does not exceed the last S frequency. The noise-parameter rows that follow are validated (5 tokens, increasing frequency, at most 4,096 rows) and counted in the new `noise_point_count` field.
- `rf_touchstone_analyze` `include_points` returns at most 256 points, every `points_stride`-th; `points_returned` gives the count. Measured: a 44,109-byte request that returned 2,456,138 bytes in 0.1.2 now returns 154,342 bytes.
- The 256 points are a budget per request: the calls of one JSON-RPC batch share it on the Worker, Standby and stdio paths (on stdio, one budget per line). A call that needs more points than are left gets the tool error `ERR_POINTS_BUDGET`, not a thinner sample, so every call that fits returns what it returns on its own. Measured: without the shared budget, a 44,430-byte batch of 17 such calls returned 2,634,890 bytes; it now returns 163,706 bytes.

MCP:
- JSON-RPC batch arrays of 1 to 64 messages are accepted on the Worker, stdio and Apify Standby paths. Each gets one response per request, in order, and none for notifications; a batch of notifications only gets `202`. `[]` and batches over 64 messages get a single `-32600`. Each metered element is authorised on its own.
- `"id": null` is rejected as an Invalid Request (`-32600`).
- stdio parse-error and size-limit messages now match the Worker's.

CLI and docs:
- Exit codes `3` and `5` are removed from the CLI docs and `--describe`: the CLI never produced them, and a missing `--input` file exits `2`. The unused `CliCapabilityError` and `CliEntitlementError` exports are removed.
- `engines.node` is `>=22.18.0`, matching the Dockerfile and README.
- The README offline Actor example now creates `INPUT.json` first; without it the run exits `2`.
- Cloudflare Secrets Store: added `resolveWorkerEnv()` dual-binding resolver (`string | { get(): Promise<string> }`) at `POST /mcp` and migrated live Worker billing credentials (`API_KEYS_CSV`, `X402_PAY_TO_ADDRESS`, `X402_FACILITATOR_URL`) to account-level Secrets Store bindings (`wrangler.jsonc` `secrets_store_secrets`), covered by `tests/secrets_store_bindings.test.ts`.
- Tests: 83 unit tests in 9 files became 146 in 21 files; the 135 e2e tests are unchanged in number. The six mutants that survived the 0.1.2 QA run (`polar_status_any`, `x402_isValid_truthy`, `polar_org_id_not_sent`, `kv_meter_ttl_30d_to_300d`, `fcc_class_a_210_to_200`, `fcc_avg_band_edge_1000mhz`) are now killed. So are the four that survived the first 0.2.0 verification: a Polar HTTP error read as a reply (`i3_http_error_treated_granted`), a strict noise-block start (`i6_noise_start_strict_lt`), the noise-row cap removed (`i6_noise_row_cap_removed`), and batch meter records dropped (`i8_batch_meter_events_dropped`).

## 0.1.2
- Promoted `rf_touchstone_analyze` (`rfbench s-param`) from `$0.015` metered to Free (`$0`, zero auth, zero Apify PPE charge) so RF and NanoVNA users get full Touchstone `.s1p`/`.s2p` VNA analysis, de-embedding, passbands, and Rollett `K` stability free (`4` free / `2` metered tools: `rf_match_network`, `rf_fcc_compliance`).
- Exposed `GET`/`HEAD /llms.txt` and enriched `/.well-known/mcp/server-card.json` (`llmsTxt`, `documentationUrl`, structured `pricing`, `quickStart`) for self-discovering AI clients.

## 0.1.1
- Promoted `rf_txline` (`rfbench txline`) from `$0.005` metered to Free (`$0`, zero auth, zero Apify PPE charge) so RF engineers and AI agents get full Smith-chart transforms, Friis link budgets, and lossless/lossy transmission-line math free out of the box (`3` free / `3` metered tools).

## 0.1.0
- Implemented deterministic RF physics & FCC Part 15 math core (`smith_txline.ts`, `link_budget.ts`, `matching.ts`, `touchstone.ts`, `fcc_limits.ts`) with exact swept `-3 dB` matching bandwidth, FCC `4,096`-point / `64`-clock DoS bounds, extreme-scale overflow/subnormal scaling, and fail-closed `ERR_NUMERIC_OVERFLOW` guards.
- Added dual Human + AI-Agent CLI (`smith`, `link`, `match`, `txline`, `s-param`, `fcc`, `serve`, `mcp`) with `--json`, `--describe`, `--dry-run`, `statSync().isFile()` input checks, and `realpathSync` symlink entrypoint resolution.
- Added pay-per-call Streamable HTTP MCP (`2025-03-26`) deployed live at `https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp` with flat object tool schemas, MCP `annotations` (`title`, `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`), `GET`/`HEAD` `/health` & `server-card.json` (with `polarCheckoutUrl`), `405` + `Allow: POST, OPTIONS` on unsupported methods, `Mcp-Session-Id` CORS headers, fail-closed HTTP `402` pointing to live Polar checkout `https://buy.polar.sh/polar_cl_mOqAzUHFS8WLUnO5GA1QR7C7933zfjDqIA4h44MLSGA`, full 64-hex SHA-256 Bearer/KV cache keys, Polar `/validate` with `60 s`–`300 s` KV TTL clamping, deferred x402 v2 `/verify` -> execute -> `/settle` billing, and `glama.json` (`src/index.ts`, `src/adapters/http_server.ts`, `wrangler.jsonc`, `server.json`).
- Added Apify Actor batch/single runner, fail-closed Pay-Per-Event billing (`ERR_PAYMENT_REQUIRED` on rejected PPE charges), APIv2 + local storage adapter, Standby HTTP `/mcp` entrypoint (ignoring internal `apify_api_*` / runtime tokens during unauthenticated Standby PPE fallback), `.actor/*` schemas, and verified `234 MB` `node:22-alpine` `Dockerfile`.
- Added `6` reference fixtures under `fixtures/`, `SKILL.md`, `82` unit/integration tests across `9` test files (`23` suites), and `135` E2E tests across `11` files (`217` tests total).
