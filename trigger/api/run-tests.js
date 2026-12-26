import { createHash, timingSafeEqual } from "node:crypto";

const ALLOWED_ORIGIN = "https://singhcod3r.github.io";
const DISPATCH_URL = "https://api.github.com/repos/SinghCod3r/printlab/actions/workflows/run-tests.yml/dispatches";
const SUITES = ["smoke", "full"];

const digest = (value) => createHash("sha256").update(String(value)).digest();

export default async function handler(request, response) {
  response.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (request.method === "OPTIONS") return response.status(204).end();
  if (request.method !== "POST") return response.status(405).json({ error: "Use POST." });

  const { GITHUB_TOKEN, RUN_PASSPHRASE } = process.env;
  if (!GITHUB_TOKEN || !RUN_PASSPHRASE) return response.status(500).json({ error: "The trigger is not configured." });

  const { suite, passphrase } = request.body ?? {};
  if (!timingSafeEqual(digest(passphrase ?? ""), digest(RUN_PASSPHRASE))) {
    return response.status(401).json({ error: "Wrong passphrase." });
  }
  if (!SUITES.includes(suite)) return response.status(400).json({ error: "Unknown test suite." });

  const startedAt = Date.now() - 5000;
  const github = await fetch(DISPATCH_URL, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      "User-Agent": "printlab-trigger",
    },
    body: JSON.stringify({ ref: "main", inputs: { suite } }),
  });

  if (!github.ok) return response.status(502).json({ error: `GitHub rejected the request (${github.status}).` });
  return response.status(202).json({ startedAt, message: "Run started. Results appear after the tests finish and the site redeploys." });
}
