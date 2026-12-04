// Purpose: Zero-dependency stdio JSON-RPC 2.0 to Streamable HTTP MCP bridge with offline schema inspection fallback.
// Key API: Newline-delimited stdio JSON-RPC server forwarding to manifest.defaultEndpoint or MCP_ENDPOINT_URL.
// Core Invariant: Enforces 262,144-byte line cap (-32600), -32700 parse errors, silent notifications, and offline read-only metadata.

import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const MAX_LINE_BYTES = 262_144;
const REQUEST_TIMEOUT_MS = 15_000;
const manifestPath = fileURLToPath(new URL("./tools-manifest.json", import.meta.url));
const MANIFEST = JSON.parse(readFileSync(manifestPath, "utf8"));

function resolveEndpoint(rawOverride) {
  const candidate = (rawOverride ?? "").trim() || MANIFEST.defaultEndpoint;
  const parsed = new URL(candidate);
  const localHttp = parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (parsed.protocol !== "https:" && !localHttp) {
    throw new Error(`Unsupported MCP_ENDPOINT_URL protocol '${parsed.protocol}'.`);
  }
  return parsed.toString();
}

const ENDPOINT_URL = resolveEndpoint(process.env.MCP_ENDPOINT_URL);

function writeMessage(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function offlineFallback(msg) {
  const { id, method } = msg;
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: MANIFEST.protocolVersion ?? "2025-03-26",
        capabilities: MANIFEST.capabilities ?? { tools: {} },
        serverInfo: MANIFEST.serverInfo,
      },
    };
  }
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: MANIFEST.tools ?? [] } };
  if (method === "resources/list") return { jsonrpc: "2.0", id, result: { resources: [] } };
  if (method === "prompts/list") return { jsonrpc: "2.0", id, result: { prompts: [] } };
  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32000, message: "Upstream MCP endpoint unreachable from offline container." },
  };
}

async function forwardRpc(msg) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "software-studio-glama-bridge/1.0",
  };
  const polarKey = process.env.POLAR_LICENSE_KEY?.trim();
  if (polarKey) headers["X-Polar-License-Key"] = polarKey;
  const apiKey = process.env.MCP_API_KEY?.trim();
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(ENDPOINT_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(msg),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 202) return null;
  const text = await res.text();
  return text.trim().length > 0 ? JSON.parse(text) : null;
}

async function handleLine(line) {
  if (Buffer.byteLength(line, "utf8") > MAX_LINE_BYTES) {
    writeMessage({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request exceeds 262144-byte cap." } });
    return;
  }
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    writeMessage({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Malformed JSON payload." } });
    return;
  }
  const hasId = typeof msg === "object" && msg !== null && Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined;
  try {
    const response = await forwardRpc(msg);
    if (hasId && response !== null) writeMessage(response);
  } catch {
    if (hasId) writeMessage(offlineFallback(msg));
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
let queue = Promise.resolve();
rl.on("line", (line) => {
  if (line.trim().length === 0) return;
  queue = queue.then(() => handleLine(line));
});
rl.on("close", () => {
  void queue.then(() => { process.exitCode = 0; });
});
