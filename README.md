# RFBench

[![raydeoliveira/rfbench MCP server](https://glama.ai/mcp/servers/raydeoliveira/rfbench/badges/score.svg)](https://glama.ai/mcp/servers/raydeoliveira/rfbench)

> **Product Hub & Live Demo:** [raymonddeoliveira.com/software#rfbench-example](https://www.raymonddeoliveira.com/software#rfbench-example) · [Apify Actor](https://apify.com/raydeoliveira/rfbench-mcp) · **Buy Pro ($29):** [Polar Checkout](https://buy.polar.sh/polar_cl_mOqAzUHFS8WLUnO5GA1QR7C7933zfjDqIA4h44MLSGA) · **Verified MCP:** [Glama](https://glama.ai/mcp/servers/raydeoliveira/rfbench) · **Registry:** [io.github.raydeoliveira/rfbench](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.raydeoliveira%2Frfbench/versions/latest) · **Claude Code:** `claude mcp add --transport http rfbench https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp` · **Skill:** `npx skills add raydeoliveira/rfbench`

RFBench calculates VSWR and return loss from RF impedance, analyzes Touchstone `.s1p` and `.s2p` sweeps, and models impedance-matching networks and link budgets. Version `0.2.0`; changes are listed in `CHANGELOG.md`.

## Quick Start

[Try RFBench on Apify](https://apify.com/raydeoliveira/rfbench-mcp). Run the prefilled 75 Ω load on a 50 Ω line at 100 MHz, then open the default dataset. The single row gives `data.vswr` of **1.5** and `data.return_loss_db` of **13.9794 dB**, rounded. This example uses zero paid Actor events.

Calculate the standing-wave ratio of a 25 + j50 Ω load on a 50 Ω line at 100 MHz. This free hosted call needs only curl.

```bash
curl -sS https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"rf_smith_transform","arguments":{"z":{"re":25,"im":50},"freq_hz":100000000}}}'
```

The response gives `vswr` of ~`4.27` and `return_loss_db` of ~`4.15` dB under `result.structuredContent`. To keep the example handy, star [RFBench on GitHub](https://github.com/raydeoliveira/rfbench).

### Find the 2:1 VSWR band in a Touchstone sweep

Paste a one-port VNA sweep as `.s1p` text. This anonymous call uses three synthetic samples on a 50 Ω reference.

```bash
curl -q -fsS --max-time 15 https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  --data-binary '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"rf_touchstone_analyze","arguments":{"touchstone_text":"# MHz S RI R 50\n900 0.5 0\n910 0 0\n920 0.5 0","vswr_threshold":2}}}'
```

VSWR is 3 at 900 MHz, 1 at 910 MHz and 3 at 920 MHz. RFBench linearly interpolates these sampled VSWR values to estimate the 2:1 crossings. The band in `result.structuredContent.passbands` runs from 905 to 915 MHz (`bandwidth_hz` = `10000000`).

### What a one-cent matching calculation returns

For a 15 − j30 Ω load at 915 MHz, RFBench selected a 10 nH shunt inductor across the load followed by a 6.2 nH series inductor toward the 50 Ω source. Both values are in the E24 series.

| Calculated result | Value |
|---|---:|
| Nominal VSWR with component Q of 50 | 1.0376 |
| Worst VSWR over the four ±5% component corners | 1.1294 |
| Insertion loss at the design frequency | 0.175 dB |

These are circuit-model results for a synthetic load. To reproduce the calculation, call `rf_match_network` with these arguments. The hosted fee is $0.01 per matching calculation through x402, or the tool accepts a $29 perpetual Pro key.

```json
{"z_load":{"re":15,"im":-30},"z_source":{"re":50,"im":0},"freq_hz":915000000,"topology":"l-network","series":"E24","component_q":50,"max_vswr":1.5}
```

## What It Does / What It Does Not Do

| Surface / Tool | Tier / Price | What It Does |
|---|---|---|
| `rf_smith_transform` / `rfbench smith` | Free (`$0`) | Exact `Z`, `Y`, `Gamma` (rectangular/polar), `VSWR + phase`, series/parallel RLC equivalents, and passive-region guards (`Re(Z) >= 0`, `\|Gamma\| <= 1` unless `allow_active: true`) |
| `rf_link_budget` / `rfbench link` | Free (`$0`) | Friis FSPL, EIRP/ERP, `290 K` thermal noise floor, SNR, binding link margin, 1st Fresnel midpoint radius, and max range |
| `rf_txline` / `rfbench txline` | Free (`$0`) | Lossless and lossy `Z_in`, `Gamma_in`, `VSWR_in`, wavelength, dissipative/transducer loss, and quarter-wave `Z0` |
| `rf_match_network` / `rfbench match` | Metered (`$0.01`) | Analytical L, Pi, and T matching with `Q_min` guards, `2^N` bracketing `E12`/`E24`/`E48`/`E96` snapping, finite-Q insertion loss, and `2^N` tolerance corner VSWR |
| `rf_touchstone_analyze` / `rfbench s-param` | Free (`$0`) | IEEE Touchstone v1.x `.s1p`/`.s2p` (`HZ`/`KHZ`/`MHZ`/`GHZ`, `RI`/`MA`/`DB`; a DC point at 0 Hz is accepted, option lines after the first are ignored, and a trailing 2-port noise-parameter block is validated and counted in `noise_point_count`), uniform single-pass phase rotation `S_ij * exp(+j * 2 * pi * f * delay_ps * 1e-12)` across `s11, s21, s12, s22` (use `delay_ps = 2 * tau` for 1-port round-trip VNA fixture extension of one-way delay `tau`), VSWR passband, insertion loss, reverse isolation, group delay, and Rollett `K`/`\|Delta\|` stability. `include_points` returns at most 256 points per request, every `points_stride`-th (`points_returned` says how many); the calls of one JSON-RPC batch share those 256, and a call that does not fit what is left gets `ERR_POINTS_BUDGET` instead of a thinner sample |
| `rf_fcc_compliance` / `rfbench fcc` | Metered (`$0.02`) | 47 CFR §15.107/15.109/15.207/15.209 radiated and conducted limits (`20*log10` >=30 MHz, `40*log10` <30 MHz), plus §15.247 ISM harmonic comb and §15.205 restricted-band collision checks |
| HTTP `402` MCP & stdio MCP | MCP `2025-03-26` | Live Worker at `https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp`: `GET`/`HEAD /health`, `GET`/`HEAD /.well-known/mcp/server-card.json`, `POST /mcp` (flat schemas, read-only/idempotent `annotations`, `405` + `Allow` on non-POST, Free, SHA-256 Bearer, Polar `/validate`, deferred x402 v2 `/verify`+`/settle`; JSON-RPC batches of up to 64 messages), plus `rfbench mcp` over stdin/stdout |
| Apify Actor & Standby MCP | PPE / Standby | Single (`{ tool, arguments }`) and batch (`{ calls }`) Dataset/`OUTPUT` runs plus Standby HTTP `/mcp` with readiness probe and Pay-Per-Event charging |

**What It Does Not Do**:
- No physical VNA or spectrum-analyzer USB/serial drivers (`$0` Day 1 stateless compute only).
- No full-wave EM/FDTD field simulation.
- No remote Touchstone URL fetching (inline payloads only; `<= 204,800` bytes and `<= 4096` frequency points).
- No Touchstone v2 `[...]` directives (Touchstone v1.x only), and no noise-figure analysis of 2-port noise parameters.

## Install & Uninstall

Use the hosted endpoint with curl or an MCP client. The public GitHub repository contains documentation and MCP metadata. The local CLI, fixtures and tests require a separate source checkout.

The source checkout requires Node.js `>= 22.18.0` for native TypeScript type stripping (verified on `v25.9.0` only; `0` runtime and `0` dev npm dependencies, `289,212` bytes / `282.4 KiB` source across `32` TypeScript files and `6,125` lines in `src/`, `332 KB` on disk via `du -sk`, `908 KB` project total):

```bash
node --test tests/*.test.ts
node --test e2e/*.test.ts
```

Measured runs on `node v25.9.0` (macOS):
- Unit & integration (`node --test tests/*.test.ts`): `143` tests across `36` suites in `20` test files (`143` pass, `0` fail, `0` skipped).
- End-to-end (`node --test e2e/*.test.ts`): `135` tests across `11` test files (`135` pass, `0` fail, `0` skipped).
- Total: `278` tests (`278` pass, `0` fail).
- Representative CLI latency (median of 5 runs after one warm-up on `node v25.9.0`, repeated 3 times on a 16-core machine whose load average was 76 to 84 from other jobs): `217` to `221 ms` (`smith --z 25+j50 --freq-hz 100e6 --json`), `191` to `235 ms` (`s-param --touchstone fixtures/antenna_915mhz.s1p --json`).

Hosted & container deployment:
- **Live Cloudflare Worker**: Deployed at `https://rfbench-mcp.raymond-deoliveira.workers.dev` (MCP endpoint `POST /mcp`, agent summary `GET`/`HEAD /llms.txt`, discovery card `GET`/`HEAD /.well-known/mcp/server-card.json`, health `GET`/`HEAD /health`, telemetry in `METER_KV`).
- [Official MCP Registry listing](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.raydeoliveira%2Frfbench/versions/latest)
- **Glama Connector**: https://glama.ai/mcp/connectors/io.github.raydeoliveira/rfbench
- **Polar Pro License (`$29` perpetual)**: https://buy.polar.sh/polar_cl_mOqAzUHFS8WLUnO5GA1QR7C7933zfjDqIA4h44MLSGA
- **Apify Actor / Standby**: One `node:22-alpine` image serves batch Actor runs and HTTP Standby (`FROM node:22-alpine`, no `npm install`, non-root `USER node`, Node `>= 22.18` for native type stripping). It measured `234 MB` before 0.2.0 and was not rebuilt for this release.

To uninstall locally, remove the directory (`rm -rf rfbench`).

## CLI and MCP examples

### 1. Local CLI (source checkout)

Run Smith-chart conversion and inspect structured `--json` output:

```bash
node src/adapters/cli.ts smith --z 25+j50 --freq-hz 100e6 --json
```

Observed output:

```json
{"schema_version":1,"ok":true,"command":"smith","data":{"z0":50,"allow_active":false,"is_passive":true,"z_norm":{"re":0.5,"im":1},"y_norm":{"re":0.4,"im":-0.8},"z":{"re":25,"im":50},"y":{"re":0.008,"im":-0.016},"gamma_rect":{"re":0.07692307692307689,"im":0.6153846153846153},"gamma_polar":{"mag":0.6201736729460422,"deg":82.87498365109822},"vswr":4.265564437074637,"return_loss_db":4.149733479708181,"mismatch_loss_db":2.1085336531489314,"reflected_power_ratio":0.3846153846153845,"loaded_q":2,"equivalent_circuit":{"freq_hz":100000000,"omega_rad_s":628318530.7179586,"series":{"r_s":25,"x_s":50,"l_s_h":7.957747154594767e-8,"c_s_f":null},"parallel":{"r_p":125,"x_p":62.5,"g_p":0.008,"b_p":-0.016,"l_p_h":9.94718394324346e-8,"c_p_f":null}}},"error":null}
```

Run included reference fixtures directly:

```bash
node src/adapters/cli.ts s-param --touchstone fixtures/antenna_915mhz.s1p --json
node src/adapters/cli.ts s-param --touchstone fixtures/filter_1500mhz.s2p --json
node src/adapters/cli.ts match --input fixtures/match_915mhz_e24.json --json
node src/adapters/cli.ts fcc --input fixtures/fcc_radiated_part15b_class_a.json --json
node src/adapters/cli.ts fcc --input fixtures/fcc_conducted_class_b.json --json
node src/adapters/cli.ts fcc --input fixtures/fcc_ism_comb_2440mhz.json --json
```

The ISM fixture (26 dBm conducted into a 9 dBi antenna at 2440 MHz) prints `pass: true`: the §15.247 limit is 27 dBm, so `ism_comb.power_margin_db` is `1`. `ism_comb.restricted_collisions` lists the 8 of 19 harmonics that fall in §15.205 restricted bands (the 2nd, 3rd, 5th and 8th harmonics of the fundamental and the 1st, 2nd, 8th and 9th of the 125 MHz clock), each with the §15.209 limit to measure it against. They are reported, not folded into `pass`.

### 2. HTTP `402` Streamable HTTP MCP Server

From a source checkout, dry-run and start the local HTTP `402` MCP server:

```bash
node src/adapters/cli.ts serve --dry-run --json
API_KEYS_CSV="demo-key" node src/adapters/cli.ts serve --port 0
```

Unauthenticated metered `POST /mcp` calls fail closed with HTTP `402` plus Base64 `PAYMENT-REQUIRED` and `WWW-Authenticate` headers (linking to live Polar checkout `https://buy.polar.sh/polar_cl_mOqAzUHFS8WLUnO5GA1QR7C7933zfjDqIA4h44MLSGA` and x402 v2 requirements); authenticated calls (`Authorization: Bearer demo-key`, `X-Polar-License-Key`, or x402 v2 `PAYMENT-SIGNATURE`) return HTTP `200` with JSON-RPC `result.structuredContent`.

From your project directory, run `npx skills add raydeoliveira/rfbench` to install the [agent reference](SKILL.md) for RF impedance and Touchstone sweeps.

Connect Claude Code (free tier out of the box, or pass `-H "X-Polar-License-Key: ..."`):

```bash
claude mcp add --transport http rfbench https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp
```

For a client that accepts `mcpServers` JSON, configure the free hosted tools with the server URL.

```json
{
  "mcpServers": {
    "rfbench": {
      "url": "https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp"
    }
  }
}
```

### 3. Apify Actor & Standby MCP (source checkout)

Run offline Actor mode against `APIFY_LOCAL_STORAGE_DIR`. The run reads `storage/key_value_stores/default/INPUT.json` and prints nothing to stdout. Without that file it exits `2` and writes an `ERR_INVALID_INPUT` record to `OUTPUT.json`:

```bash
mkdir -p storage/key_value_stores/default
printf '{"tool":"rf_smith_transform","arguments":{"z":{"re":25,"im":50}}}' > storage/key_value_stores/default/INPUT.json
APIFY_LOCAL_STORAGE_DIR=./storage node src/adapters/apify_main.ts
cat storage/key_value_stores/default/OUTPUT.json
```

That run exits `0`. It writes the result to `storage/datasets/default/000000001.json` and the run summary (`ok`, `succeeded`, `failed`, `skipped`, `chargedEvents`, `results`) to `OUTPUT.json`. Metered calls in a local run are charged to `storage/charges/charges.jsonl` unless `INPUT` sets `"chargeEvents": false`. That switch works only off-platform: with `APIFY_IS_AT_HOME=1` it is ignored. The input schema keeps `chargeEvents` as a hidden field, so `INPUT` saved for 0.1.x still passes Apify's start-time validation.

Run Standby MCP mode (reads `ACTOR_WEB_SERVER_PORT` / `PORT`, preserves `0` for ephemeral bind, responds `200` to `GET /` with `x-apify-container-server-readiness-probe`):

```bash
APIFY_META_ORIGIN=STANDBY ACTOR_WEB_SERVER_PORT=0 node src/adapters/apify_main.ts
```

## Safety & Compute Bounds

- **Stateless `$0` hardware compute**: Zero OS driver installation and zero hardware state mutation.
- **Fail-closed input & numeric bounds**: Non-finite values, non-positive `z0`/`freq_hz`, active impedances without `allow_active: true`, unknown JSON fields (`ERR_UNKNOWN_FIELD`), prototype-chain keys (`__proto__`, `constructor`, `prototype`), and extreme-scale numeric overflows (`ERR_NUMERIC_OVERFLOW`) fail deterministically via `RfValidationError`.
- **JSON-safe singularities**: Singular values (`VSWR` at `|Gamma| >= 1`, open-circuit `Z`, short-circuit `Y`) serialize as `null`, with `-0` normalized to `+0`.
- **Bounded remote surfaces & exact matching sweeps**: HTTP `POST /mcp` enforces a `262,144`-byte request limit (`413` on overflow, `400` on invalid JSON, `405` + `Allow: POST, OPTIONS` on unsupported methods), Touchstone caps input at `204,800` bytes and `4,096` frequency points and returns at most `256` `include_points` points per request (`ERR_POINTS_BUDGET` once a batch has used them), FCC Part 15 caps input at `4,096` points and `64` clock frequencies (`ERR_TOO_MANY_POINTS` / `ERR_TOO_MANY_CLOCKS`), and matching reports swept `-3 dB` transducer gain `bandwidth_3db_hz` and `vswr_2_bandwidth_hz` directly from ladder ABCD analysis.
- **Fail-closed `402` and deferred x402 settlement**: Authorization runs before tool argument validation on metered HTTP MCP calls: x402 `/verify`, Polar `/validate`, or a constant-time SHA-256 Bearer lookup. Missing or invalid credentials get `402` with `PAYMENT-REQUIRED` and `WWW-Authenticate`. A Bearer token that matches no configured key does not end the check: a valid licence key or payment on the same request still authorises the call. x402 `/settle` runs only after the tool succeeded, so `RfValidationError` inputs never charge the caller, and a failed settlement withholds the result. Error text from Polar, the facilitator or an Apify charge request goes to the server log (stderr under Node, Workers logs on Cloudflare) and never into an HTTP response.
- **Licence keys**: A Polar key is accepted only when `/validate` answers HTTP `200` with `status` `granted`, a `benefit_id` equal to the server's `POLAR_BENEFIT_ID`, and no past `expires_at`. Without `POLAR_BENEFIT_ID` every licence key gets `402`. Grants are cached in KV for 60 to 300 s. A rejected key is remembered in memory for 60 s, so repeating a bad key costs one upstream call per minute per isolate. This server does not use Polar activations, so it enforces no device limit.
- **Metering**: Failed calls write nothing to KV. Free calls update one counter per tool and isolate, written at most once every 5 minutes. Each paid call writes one audit record. Records expire after 30 days.
- **Apify Pay-Per-Event**: The Actor pushes each result to the dataset and charges it only after the push succeeded. On the hosted Actor (`APIFY_IS_AT_HOME=1`) every successful metered call is charged; the `INPUT` field `chargeEvents` is honoured only off-platform. The run stops before the first metered call that the remaining `ACTOR_MAX_TOTAL_CHARGE_USD` budget cannot cover (`stopReason.code` `ERR_CHARGE_LIMIT_REACHED`). It also stops after a rejected or failed charge (`ERR_PAYMENT_REQUIRED`, or `ERR_STORAGE` for a failed request) and after a failed push (`ERR_STORAGE`); `OUTPUT.skipped` counts the calls not run. Free and failed calls are never charged. In Standby, internal `apify_api_*` / runtime tokens are ignored unless an explicit external credential or `API_KEYS_CSV` is present. Unauthenticated metered calls are charged one by one, including each element of a batch, and a rejected (`402`) or failed (`500`) charge withholds that call's result only. Calls with explicit external auth go through the HTTP `402` gate and are not charged again.
- **Clean shutdown**: `serve` and Standby `apify_main.ts` close sockets and flush pending metering tasks on `SIGINT` (`130`) and `SIGTERM` (`0`).

## Exit Codes & CLI Reference

| Code | Meaning |
|---|---|
| `0` | Success |
| `1` | Runtime error |
| `2` | Usage or `RfValidationError` input error (including a missing `--input` file and closed non-TTY stdin) |
| `4` | Permission denied |
| `130` | `SIGINT` interrupted |

The CLI computes every tool locally and checks no licence, so it never exits `3` or `5`.

The Apify Actor run (`node src/adapters/apify_main.ts` outside Standby) has its own exit codes, checked in this order: `1` if a dataset push or a charge request failed; `5` if a charge was rejected; `0` if at least one call succeeded (`OUTPUT.ok` says whether all did, and `OUTPUT.stopReason` reports a stop at the spending limit); `5` if the spending limit stopped the run before any call succeeded; otherwise `2` (invalid `INPUT` or no call succeeded).

In a source checkout, inspect CLI flags and schemas with `--help` or `--describe`. Reference inputs live under `fixtures/`.

- `fixtures/antenna_915mhz.s1p`
- `fixtures/filter_1500mhz.s2p`
- `fixtures/match_915mhz_e24.json`
- `fixtures/fcc_radiated_part15b_class_a.json`
- `fixtures/fcc_conducted_class_b.json`
- `fixtures/fcc_ism_comb_2440mhz.json`

## License & Support

Proprietary commercial software. Copyright (c) 2026 Raymond de Oliveira. All rights reserved. The commercial licence is `COMMERCIAL_LICENSE.md` in the public GitHub repository, where `LICENSE` is the MIT licence for the documentation, manifests and skill files. Security policy: `SECURITY.md`.
