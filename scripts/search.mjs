#!/usr/bin/env node

// Perplexity Search API wrapper — zero dependencies
// Usage: node scripts/search.mjs <query> [options]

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
  console.error("Usage: node scripts/search.mjs <query> [options]");
  console.error("");
  console.error("Options:");
  console.error("  --mode <type>            web (default), academic, sec");
  console.error("  --max-results <n>        1-20 (default 10)");
  console.error("  --domain <domains>       Comma-separated domain filter");
  console.error("  --recency <period>       hour, day, week, month, year");
  console.error("  --language <codes>       Comma-separated language codes");
  console.error("  --country <code>         ISO 3166-1 alpha-2");
  console.error("  --raw                    Output full JSON response");
  process.exit(1);
}

const apiKey = process.env.PERPLEXITY_API_KEY;
if (!apiKey) {
  console.error("Error: PERPLEXITY_API_KEY environment variable is not set");
  process.exit(1);
}

// Build request body
const body = { query };

if (flags.mode) body.search_mode = flags.mode;
if (flags["max-results"]) body.max_results = parseInt(flags["max-results"], 10);
if (flags.domain) body.search_domain_filter = flags.domain.split(",");
if (flags.recency) body.search_recency_filter = flags.recency;
if (flags.language) body.search_language_filter = flags.language.split(",");
if (flags.country) body.country = flags.country;

try {
  const res = await fetch("https://api.perplexity.ai/search", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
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

  // Format results
  const results = data.results ?? [];
  if (results.length === 0) {
    console.log("No results found.");
    process.exit(0);
  }

  results.forEach((r, i) => {
    console.log(`[${i + 1}] ${r.title}`);
    console.log(`    ${r.url}`);
    if (r.snippet) {
      // Truncate long snippets to first 200 chars
      const clean = r.snippet.replace(/\n+/g, " ").trim();
      const snippet = clean.length > 200 ? clean.slice(0, 200) + "..." : clean;
      console.log(`    ${snippet}`);
    }
    if (i < results.length - 1) console.log();
  });
} catch (err) {
  if (err.name === "TimeoutError") {
    console.error("Error: Request timed out after 30s");
    process.exit(1);
  }
  throw err;
}
