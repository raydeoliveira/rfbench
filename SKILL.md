---
name: rfbench
description: Calculate VSWR and return loss from impedance or Touchstone .s1p and .s2p sweeps. Use RFBench for Smith-chart conversions, transmission lines, link budgets, E-series matching or FCC Part 15 pre-checks.
---

# rfbench

Calculate VSWR and return loss for a load at a specified frequency. Version `0.2.0`. See the [browser calculator](https://www.raymonddeoliveira.com/software/rfbench) or [client setup](https://github.com/raydeoliveira/rfbench#connect-an-mcp-client).

## Start with the hosted tools

Connect to `https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp` with Streamable HTTP. Call `tools/list` for available tools. This free example needs no credentials. Use this object as the `params` of `tools/call`.

```json
{"name":"rf_smith_transform","arguments":{"z":{"re":25,"im":50},"freq_hz":100000000}}
```

For this 25 + j50 Ω load on a 50 Ω line, `result.structuredContent.vswr` rounds to `4.265564`. The return loss is approximately 4.15 dB. Multiply `reflected_power_ratio` by 100 to get 38.46%.

For a sweep, send authorized Touchstone v1.x text inline. This [synthetic sample](https://github.com/raydeoliveira/rfbench/blob/main/examples/vswr-band.s1p) needs no user data.

```json
{"name":"rf_touchstone_analyze","arguments":{"touchstone_text":"# MHz S RI R 50\n900 0.5 0\n910 0 0\n920 0.5 0","vswr_threshold":2}}
```

Check for JSON-RPC `error` or `result.isError` before interpreting `result.structuredContent`. In this sample, `passbands` gives interpolated 2:1 crossings at 905 and 915 MHz. A null VSWR can mean total reflection. Never report it as zero.

Obtain approval before a metered call. On HTTP 402, report the tool and price from the [catalog](https://rfbench-mcp.raymond-deoliveira.workers.dev/.well-known/mcp/server-card.json). Keep credentials in client headers and out of tool arguments.

## CLI Discovery & Invocation

The CLI requires a separate source checkout and Node.js 22.18.0 or newer. The public skill provides instructions for the hosted endpoint.

- Inspect machine-readable commands, schemas, and side-effect classes:
  `node src/adapters/cli.ts --describe`
- Always pass `--json` for structured stdout envelope `{ schema_version: 1, ok, command, data, error }`.
- Validate parameters without network or stdio side effects via `--dry-run`.
- Non-interactive execution fails fast with exit `2` when required input is missing.

Subcommands (`8`):
- `smith` (`rf_smith_transform`) — Free: `Z`, `Y`, `Gamma`, `VSWR`, series/parallel RLC equivalents.
- `link` (`rf_link_budget`) — Free: Friis FSPL, EIRP/ERP, `290 K` noise floor, SNR, Fresnel radius, max range.
- `match` (`rf_match_network`) — Metered (`$0.01`): L/Pi/T conjugate matching, `E12`–`E96` snapping, finite-Q IL, tolerance corner VSWR.
- `txline` (`rf_txline`) — Free: Lossless/lossy `Z_in`, `Gamma_in`, `VSWR_in`, quarter-wave `Z0`.
- `s-param` (`rf_touchstone_analyze`) — Free: Touchstone v1.x `.s1p`/`.s2p` (`<= 200 KB`, `<= 4096` pts; 0 Hz DC point accepted, option lines after the first ignored, trailing 2-port noise block validated and counted in `noise_point_count`; `include_points` returns at most 256 points per request, every `points_stride`-th; the calls of one JSON-RPC batch share them, and a call that does not fit gets `ERR_POINTS_BUDGET`), uniform single-pass phase rotation `S_ij * exp(+j * 2 * pi * f * delay_ps * 1e-12)` across `s11, s21, s12, s22` (use `delay_ps = 2 * tau` for 1-port round-trip VNA fixture extension of one-way delay `tau`), passbands, Rollett `K`.
- `fcc` (`rf_fcc_compliance`) — Metered (`$0.02`): 47 CFR Part 15 radiated/conducted limits and ISM harmonic comb checks (`ism-comb` `pass` follows the §15.247 conducted-power check; harmonics in §15.205 restricted bands are listed in `ism_comb.restricted_collisions` with the §15.209 limit to measure them against).
- `serve` — Start standalone Node HTTP `402` Streamable HTTP MCP server (`--host`, `--port 0..65535`).
- `mcp` — Run stdio JSON-RPC 2.0 MCP server (`2025-03-26`, billing bypassed locally).

The source checkout includes reference inputs in `fixtures/` (`antenna_915mhz.s1p`, `filter_1500mhz.s2p`, `match_915mhz_e24.json`, `fcc_radiated_part15b_class_a.json`, `fcc_conducted_class_b.json`, `fcc_ism_comb_2440mhz.json`).

## Streamable HTTP MCP (`2025-03-26`)

- **Hosted endpoint**: `https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp`
- **Glama Connector**: `https://glama.ai/mcp/connectors/io.github.raydeoliveira/rfbench`
- **Polar Checkout (`$29` Pro key)**: `https://buy.polar.sh/polar_cl_mOqAzUHFS8WLUnO5GA1QR7C7933zfjDqIA4h44MLSGA?utm_source=github&utm_medium=listing&utm_campaign=rfbench&utm_content=skill&utm_term=en`
- `GET`/`HEAD /health` — Service status, version, protocol version, tool count (`6`).
- `GET`/`HEAD /llms.txt` — Plain-text agent quickstart with free/metered tools, `claude mcp add`, and payment headers.
- `GET`/`HEAD /.well-known/mcp/server-card.json` (and `GET`/`HEAD /`) — Tool catalog, `pricing`, `quickStart`, auth methods, and `polarCheckoutUrl`.
- `POST /mcp` — JSON-RPC 2.0 (`initialize`, `ping`, `tools/list`, `tools/call`; flat object tool schemas without `oneOf`/`anyOf`/`allOf` and read-only/idempotent MCP `annotations`; non-POST returns `405` with `Allow: POST, OPTIONS`; CORS exposes `Mcp-Session-Id`; notifications return HTTP `202`, body > `262,144` bytes returns `413`, invalid JSON returns `400`; a JSON-RPC batch of 1 to 64 messages returns an array with one response per request and none for notifications, `[]` returns `-32600`, and `id: null` returns `-32600`).

Authentication for metered tools (`rf_match_network`, `rf_fcc_compliance`):
1. `PAYMENT-SIGNATURE` (or `X-PAYMENT` / `Authorization: Payment`) — x402 v2 verify + settle (`PAYMENT-RESPONSE` header on `200`).
2. `X-Polar-License-Key` — Polar.sh `/validate`: HTTP `200`, `status` exactly `granted`, `benefit_id` equal to the server's `POLAR_BENEFIT_ID` (unset: every key gets `402`), no past `expires_at`.
3. `Authorization: Bearer <token>` — Constant-time SHA-256 lookup against `API_KEYS_CSV`; a token that matches no key falls through to the licence and payment checks.

Missing or invalid credentials on metered `tools/call` fail closed with HTTP `402`, `PAYMENT-REQUIRED`, and `WWW-Authenticate`.

## Apify Actor & Standby MCP

- **Actor mode** (`src/adapters/apify_main.ts`): Reads `INPUT` (`{ tool, arguments }` or `{ calls: [{ id?, tool, arguments }] }`), pushes each result to the Dataset, then charges its `.actor/pay_per_event.json` event, and writes the run summary to Key-Value Store `OUTPUT` (`succeeded`, `failed`, `skipped`, `chargedEvents`, `stopReason`). Only successful metered calls are charged. On the platform (`APIFY_IS_AT_HOME=1`) the off-platform switch `chargeEvents: false` is ignored; the schema keeps it as a hidden field so `INPUT` saved for 0.1.x still validates. Run and storage IDs come from `ACTOR_RUN_ID`, `ACTOR_DEFAULT_KEY_VALUE_STORE_ID` and `ACTOR_DEFAULT_DATASET_ID`, with the legacy `APIFY_*` names as fallback. The run stops before a metered call that `ACTOR_MAX_TOTAL_CHARGE_USD` cannot cover. Exit codes, checked in this order: `1` dataset push or charge-request failure, `5` charge rejected, `0` at least one call succeeded, `5` spending limit stopped the run before any call succeeded, `2` invalid `INPUT` or no call succeeded.
- **Standby mode** (`APIFY_META_ORIGIN=STANDBY` or `RFBENCH_APIFY_MODE=standby`): Binds `ACTOR_WEB_SERVER_PORT` / `PORT` (`4321` default, `"0"` supported), answers `GET /` with `x-apify-container-server-readiness-probe` with HTTP `200`, and serves `/mcp` with Pay-Per-Event charging per successful metered call (a rejected charge withholds that call's result only).

## Exit Codes

`0` success | `1` runtime error | `2` usage / `RfValidationError` / missing `--input` file | `4` permission denied | `130` `SIGINT`
