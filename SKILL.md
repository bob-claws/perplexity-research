---
name: perplexity-research
description: >
  Conduct real-time web research using the Perplexity API. Searches the live web, synthesizes
  findings with citations, and supports fact-checking, deep research, and complex analysis.
  Use when the user needs current information, sourced research, fact verification, literature
  discovery, market analysis, or any task requiring up-to-date web knowledge with citations.
  Also use when asked to "look up", "research", "search the web", "fact-check", or "find recent
  information about" a topic.
user-invocable: true
metadata:
  openclaw:
    requires:
      bins: ["node"]
      env: ["PERPLEXITY_API_KEY"]
---

# Perplexity Researcher

Use the Perplexity API to answer questions with real-time web search and cited sources.

## Prerequisites

- `PERPLEXITY_API_KEY` environment variable must be set
- `node` (v22+) available in PATH

## Endpoints

| Endpoint | Use Case |
|----------|----------|
| `/v1/responses` | Research with presets, model routing, tools, reasoning |
| `/search` | Raw web search results without LLM synthesis |

## Preset Selection

Use presets for common research modes:

| Task | Preset | Timeout |
|------|--------|---------|
| Quick factual lookup | `fast-search` | 30s |
| General research **(default)** | `pro-search` | 60s |
| Deep comprehensive research | `deep-research` | 300s |

Default to `pro-search`. Or specify a model directly with `provider/model` format (e.g., `openai/gpt-4o`).

## Research Workflow

### 1. Frame the Query

Write a clear, specific input. Use `instructions` for system-level guidance:
- State the role and expertise area
- Request citations and specificity
- Specify output format if needed (bullet points, structured analysis, etc.)

### 2. Call the API

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "What are the most significant breakthroughs in solid-state batteries in the past 6 months?",
    preset: "pro-search",
    instructions: "You are an expert researcher. Provide accurate, well-sourced information with specific data points and dates."
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
JS
```

### 3. Extract Content and Citations

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "Latest advances in fusion energy",
    preset: "pro-search",
    instructions: "Provide accurate, well-sourced information."
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();

// Response text
const text = data.output?.find(o => o.type === "message")?.content[0]?.text;
console.log(text);

// Citations (unique URLs from annotations)
const urls = [...new Set(
  data.output
    ?.filter(o => o.type === "message")
    .flatMap(o => o.content)
    .flatMap(c => c.annotations ?? [])
    .map(a => a.url)
)];
urls.forEach(u => console.log(u));

// Search results with titles
data.output
  ?.filter(o => o.type === "search_results")
  .flatMap(o => o.results)
  .forEach(r => console.log(`[${r.id}] ${r.title}: ${r.url}`));
JS
```

Present findings with inline citation references and list all sources at the end.

### 4. Multi-Turn Research

Build multi-turn conversations by including prior messages in the input array:

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: [
      { type: "message", role: "user", content: "Explain CRISPR gene editing." },
      { type: "message", role: "assistant", content: "CRISPR is..." },
      { type: "message", role: "user", content: "What are the latest clinical trials using it?" }
    ],
    preset: "pro-search",
    instructions: "You are an expert researcher."
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
JS
```

## Narrowing Search Scope

Use the `web_search` tool with filters:

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "Recent papers on transformer architectures",
    model: "openai/gpt-4o",
    tools: [{
      type: "web_search",
      filters: {
        search_domain_filter: ["arxiv.org", "scholar.google.com"],
        search_recency_filter: "month"
      }
    }]
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
JS
```

Filters:
- **`search_domain_filter`**: array of domains to restrict search (max 20)
- **`search_recency_filter`**: `"hour"`, `"day"`, `"week"`, `"month"`, or `"year"`
- **Date range**: `search_after_date_filter`, `search_before_date_filter` (MM/DD/YYYY format)

## Advanced Features

- **Reasoning control**: Add `"reasoning": {"effort": "high"}` for complex analysis
- **Research depth**: Add `"max_steps": 5` to control research loop iterations (1-10)
- **Model fallbacks**: Use `"models": ["openai/gpt-4o", "xai/grok-4-1"]` for automatic fallback chains (max 5)
- **Structured output**: Add `"response_format"` with JSON schema — see [references/api-reference.md](references/api-reference.md)
- **Language preference**: Add `"language_preference": "es"` for non-English responses
- **URL fetching**: Add `{"type": "fetch_url", "max_urls": 5}` to tools array
- **Image input**: Use `{"type": "input_image", "image_url": "..."}` in content parts

## Building Dynamic Queries

When queries contain special characters or are built dynamically, `JSON.stringify` handles escaping automatically:

```bash
node --input-type=module <<'JS'
const query = "What's the impact of tariffs on semiconductor prices?";
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: query,
    preset: "pro-search"
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
JS
```

## Raw Web Search (No LLM)

Use `/search` for raw results without synthesis:

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/search", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    query: "latest AI breakthroughs 2026",
    max_results: 5,
    search_mode: "web"
  }),
  signal: AbortSignal.timeout(30_000)
});
const data = await res.json();
data.results?.forEach(r => console.log(`- ${r.title}: ${r.url}`));
JS
```

Search modes: `"web"` (default), `"academic"`, `"sec"` (SEC filings).

## Error Handling

- **Timeouts**: Use 30s for fast-search, 60s for pro-search, 300s for deep-research
- **Rate limits (429)**: Back off and retry
- **Auth errors (401)**: Check that `PERPLEXITY_API_KEY` is set and valid

## Full API Reference

For complete parameter details, response structures, streaming, and advanced examples, see [references/api-reference.md](references/api-reference.md).
