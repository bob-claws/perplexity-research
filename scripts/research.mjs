#!/usr/bin/env node

// Perplexity Responses API wrapper — zero dependencies
// Usage: node scripts/research.mjs <query> [options]

const PRESETS = {
  "fast-search": { timeout: 30_000 },
  "pro-search": { timeout: 60_000 },
  "deep-research": { timeout: 300_000 },
};

function parseArgs(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      const key = args[i].slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(args[i]);
    }
  }
  return { positional, flags };
}

const { positional, flags } = parseArgs(process.argv.slice(2));
const query = positional.join(" ");

if (!query) {
  console.error("Usage: node scripts/research.mjs <query> [options]");
  console.error("");
  console.error("Options:");
  console.error("  --preset <name>          fast-search, pro-search (default), deep-research");
  console.error("  --model <id>             provider/model format (overrides preset)");
  console.error("  --instructions <text>    System instructions");
  console.error("  --reasoning <effort>     low, medium, high");
  console.error("  --max-steps <n>          Research depth (1-10)");
  console.error("  --domain <domains>       Comma-separated domain filter");
  console.error("  --recency <period>       hour, day, week, month, year");
  console.error("  --after-date <MM/DD/YYYY>  Results after date");
  console.error("  --before-date <MM/DD/YYYY> Results before date");
  console.error("  --language <code>        Response language (ISO 639-1)");
  console.error("  --json-schema <json>     Structured output JSON schema");
  console.error("  --raw                    Output full JSON response");
  process.exit(1);
}

const apiKey = process.env.PERPLEXITY_API_KEY;
if (!apiKey) {
  console.error("Error: PERPLEXITY_API_KEY environment variable is not set");
  process.exit(1);
}

// Build request body
const body = { input: query };

if (flags.model) {
  body.model = flags.model;
} else {
  body.preset = flags.preset || "pro-search";
}

if (flags.instructions) body.instructions = flags.instructions;
if (flags.reasoning) body.reasoning = { effort: flags.reasoning };
if (flags["max-steps"]) body.max_steps = parseInt(flags["max-steps"], 10);
if (flags.language) body.language_preference = flags.language;

if (flags["json-schema"]) {
  const schema = JSON.parse(flags["json-schema"]);
  body.response_format = {
    type: "json_schema",
    json_schema: schema,
  };
}

// Build search filters if any filter flags provided
const filters = {};
if (flags.domain) filters.search_domain_filter = flags.domain.split(",");
if (flags.recency) filters.search_recency_filter = flags.recency;
if (flags["after-date"]) filters.search_after_date_filter = flags["after-date"];
if (flags["before-date"]) filters.search_before_date_filter = flags["before-date"];

if (Object.keys(filters).length > 0) {
  body.tools = [{ type: "web_search", filters }];
}

// Select timeout
const preset = body.preset || "pro-search";
const timeout = PRESETS[preset]?.timeout || 60_000;

try {
  const res = await fetch("https://api.perplexity.ai/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error(`Error ${res.status}: ${err}`);
    process.exit(1);
  }

  const data = await res.json();

  if (flags.raw) {
    console.log(JSON.stringify(data, null, 2));
    process.exit(0);
  }

  // Extract response text
  const msg = data.output?.find((o) => o.type === "message");
  const text = msg?.content?.[0]?.text;

  if (!text) {
    console.error("No response text received");
    console.error(JSON.stringify(data, null, 2));
    process.exit(1);
  }

  console.log(text);

  // Extract unique citation URLs from annotations first, then search_results
  const annotationUrls = data.output
    ?.filter((o) => o.type === "message")
    .flatMap((o) => o.content)
    .flatMap((c) => c.annotations ?? [])
    .map((a) => a.url)
    .filter(Boolean);

  const searchResultUrls = data.output
    ?.filter((o) => o.type === "search_results")
    .flatMap((o) => o.results ?? [])
    .map((r) => r.url)
    .filter(Boolean);

  const urls = [...new Set([...annotationUrls, ...searchResultUrls])];

  if (urls.length > 0) {
    console.log("\nSources:");
    urls.forEach((url, i) => console.log(`[${i + 1}] ${url}`));
  }
} catch (err) {
  if (err.name === "TimeoutError") {
    console.error(`Error: Request timed out after ${timeout / 1000}s`);
    process.exit(1);
  }
  throw err;
}
