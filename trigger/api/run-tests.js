import { createHash, timingSafeEqual } from "node:crypto";

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://singhcod3r.github.io";
const GITHUB_REPO = process.env.GITHUB_REPO || "SinghCod3r/printlab";
const DISPATCH_URL = `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/run-tests.yml/dispatches`;
const SUITES = ["smoke", "full", "torture", "ipp"];
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 8;
const attemptsByIp = new Map();

const digest = (value) => createHash("sha256").update(String(value)).digest();

function isRateLimited(request) {
  const forwarded = request.headers?.["x-forwarded-for"];
  const ip = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : request.socket?.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (attemptsByIp.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    attemptsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  attemptsByIp.set(ip, recent);
  return false;
}

export default async function handler(request, response) {
  response.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (request.method === "OPTIONS") return response.status(204).end();
  if (request.method !== "POST") return response.status(405).json({ error: "Use POST." });
  if (isRateLimited(request)) return response.status(429).json({ error: "Too many requests. Wait a minute and try again." });

  const { GITHUB_TOKEN, RUN_PASSPHRASE, GITHUB_REF } = process.env;
  if (!GITHUB_TOKEN || !RUN_PASSPHRASE) return response.status(500).json({ error: "The trigger is not configured." });

  const body = request.body && typeof request.body === "object" ? request.body : {};
  const passphrase = typeof body.passphrase === "string" ? body.passphrase : "";
  const suite = typeof body.suite === "string" ? body.suite : "";

  if (!timingSafeEqual(digest(passphrase), digest(RUN_PASSPHRASE))) {
    return response.status(401).json({ error: "Wrong passphrase." });
  }
  if (!SUITES.includes(suite)) return response.status(400).json({ error: "Unknown test suite." });

  const startedAt = Date.now() - 5000;
  try {
    const github = await fetch(DISPATCH_URL, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        "User-Agent": "printlab-trigger",
      },
      body: JSON.stringify({ ref: GITHUB_REF || "main", inputs: { suite } }),
      signal: AbortSignal.timeout(10000),
    });

    if (!github.ok) return response.status(502).json({ error: `GitHub rejected the request (${github.status}).` });
    return response.status(202).json({ startedAt, message: "Run started. Results appear after the tests finish and the site redeploys." });
  } catch {
    return response.status(504).json({ error: "Could not reach GitHub Actions API." });
  }
}
