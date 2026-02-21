# Perplexity API Reference

## Table of Contents

- [Authentication](#authentication)
- [Responses Endpoint](#responses-endpoint) — primary research endpoint
- [Search Endpoint](#search-endpoint) — raw web search
- [Node.js Examples](#nodejs-examples)
- [Error Handling](#error-handling)

## Authentication

```
Authorization: Bearer {PERPLEXITY_API_KEY}
Content-Type: application/json
```

Get an API key at https://www.perplexity.ai/settings/api and set `PERPLEXITY_API_KEY` env var.

---

## Responses Endpoint

`POST https://api.perplexity.ai/v1/responses`

Generate a response with optional web search, reasoning, and tool use.

### Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `input` | string \| array | yes | Query string or array of input items (messages, function calls) |
| `instructions` | string | no | System instructions for the model |
| `preset` | string | no | Pre-configured mode: `"fast-search"`, `"pro-search"`, `"deep-research"`. Required if `model` not provided |
| `model` | string | no | Model ID in `provider/model` format (e.g., `"openai/gpt-4o"`). Required if `preset` not provided |
| `models` | array | no | Model fallback chain (max 5). Takes precedence over `model` |
| `max_output_tokens` | integer | no | Maximum tokens to generate |
| `max_steps` | integer | no | Research loop iterations (1-10). Overrides preset default |
| `reasoning` | object | no | `{"effort": "low" \| "medium" \| "high"}` |
| `language_preference` | string | no | ISO 639-1 language code for response language |
| `response_format` | object | no | Structured JSON output — see [Structured Output](#structured-output) |
| `stream` | boolean | no | If true, returns SSE stream instead of JSON |
| `tools` | array | no | Tools available to the model — see [Tools](#tools) |

### Input Formats

**Simple string:**
```json
{"input": "What is quantum computing?"}
```

**Array of messages (multi-turn):**
```json
{
  "input": [
    {"type": "message", "role": "user", "content": "Explain CRISPR."},
    {"type": "message", "role": "assistant", "content": "CRISPR is..."},
    {"type": "message", "role": "user", "content": "What are the latest trials?"}
  ]
}
```

**With image input:**
```json
{
  "input": [
    {"type": "message", "role": "user", "content": [
      {"type": "input_text", "text": "What does this chart show?"},
      {"type": "input_image", "image_url": "https://example.com/chart.png"}
    ]}
  ]
}
```

### Tools

#### Web Search

```json
{
  "type": "web_search",
  "filters": {
    "search_domain_filter": ["arxiv.org", "nature.com"],
    "search_recency_filter": "month",
    "search_after_date_filter": "01/01/2026",
    "search_before_date_filter": "06/01/2026"
  },
  "user_location": {
    "country": "US",
    "city": "San Francisco",
    "region": "California"
  }
}
```

- `search_domain_filter`: restrict to specific domains (max 20)
- `search_recency_filter`: `"hour"`, `"day"`, `"week"`, `"month"`, `"year"`
- Date filters: `search_after_date_filter`, `search_before_date_filter`, `last_updated_after_filter`, `last_updated_before_filter` (MM/DD/YYYY)
- `user_location`: geographic context for search personalization

#### Fetch URL

```json
{"type": "fetch_url", "max_urls": 5}
```

Fetches and reads content from URLs (max 10 per call).

#### Function Calling

```json
{
  "type": "function",
  "name": "get_weather",
  "description": "Get current weather for a location",
  "parameters": {
    "type": "object",
    "properties": {
      "location": {"type": "string"}
    },
    "required": ["location"]
  }
}
```

When the model calls a function, the response includes a `function_call` output item with `call_id` and `arguments`. Provide results via:

```json
{
  "input": [
    {"type": "function_call_output", "call_id": "call_abc123", "output": "{\"temp\": 72}"}
  ]
}
```

### Response Structure

```json
{
  "id": "resp_abc123",
  "object": "response",
  "created_at": 1700000000,
  "status": "completed",
  "model": "openai/gpt-4o",
  "output": [
    {
      "type": "search_results",
      "results": [
        {"id": 1, "url": "https://...", "title": "Page Title", "snippet": "..."}
      ]
    },
    {
      "type": "message",
      "id": "msg_abc",
      "role": "assistant",
      "status": "completed",
      "content": [
        {
          "type": "output_text",
          "text": "Response text with citations [1]...",
          "annotations": [
            {"type": "url_citation", "url": "https://...", "title": "Source", "start_index": 30, "end_index": 33}
          ]
        }
      ]
    }
  ],
  "usage": {
    "input_tokens": 150,
    "output_tokens": 500,
    "total_tokens": 650,
    "cost": {"currency": "USD", "total_cost": 0.0025}
  }
}
```

**Output item types:**
- `message` — LLM response with `content[]` and `annotations[]`
- `search_results` — web search results with `url`, `title`, `snippet`
- `fetch_url_results` — fetched URL contents
- `function_call` — function call with `name`, `arguments`, `call_id`

**Status values:** `completed`, `failed`, `in_progress`, `requires_action`

### Structured Output

Request structured JSON via `response_format`:

```json
{
  "response_format": {
    "type": "json_schema",
    "json_schema": {
      "name": "research_summary",
      "strict": true,
      "schema": {
        "type": "object",
        "properties": {
          "summary": {"type": "string"},
          "key_findings": {"type": "array", "items": {"type": "string"}},
          "confidence": {"type": "string"}
        },
        "required": ["summary", "key_findings"]
      }
    }
  }
}
```

### Streaming (SSE)

Set `"stream": true` to receive Server-Sent Events. Key event types:

| Event Type | Description |
|------------|-------------|
| `response.created` | Initial response object |
| `response.in_progress` | Processing started |
| `response.output_text.delta` | Incremental text content |
| `response.output_text.done` | Final text content |
| `response.reasoning.started` | Reasoning phase started |
| `response.reasoning.search_queries` | Search queries issued |
| `response.reasoning.search_results` | Search results received |
| `response.reasoning.stopped` | Reasoning complete |
| `response.completed` | Final response with full output |
| `response.failed` | Error occurred |

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "Latest news on AI regulation",
    preset: "pro-search",
    stream: true
  }),
  signal: AbortSignal.timeout(60_000)
});
const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
let buf = "";
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buf += value;
  const lines = buf.split("\n");
  buf = lines.pop();
  for (const line of lines) {
    if (!line.startsWith("data: ")) continue;
    const event = JSON.parse(line.slice(6));
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
  }
}
console.log();
JS
```

---

## Search Endpoint

`POST https://api.perplexity.ai/search`

Returns ranked web search results without LLM synthesis.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string \| array | yes | Search query (or array of queries) |
| `max_results` | integer | no | 1-20, default 10 |
| `max_tokens` | integer | no | Total max tokens, default 10000 |
| `max_tokens_per_page` | integer | no | Tokens per page, default 4096 |
| `search_domain_filter` | array | no | Restrict to specific domains |
| `search_language_filter` | array | no | Filter by language codes |
| `search_recency_filter` | string | no | `"hour"`, `"day"`, `"week"`, `"month"`, `"year"` |
| `search_after_date_filter` | string | no | Results after date (MM/DD/YYYY) |
| `search_before_date_filter` | string | no | Results before date (MM/DD/YYYY) |
| `last_updated_after_filter` | string | no | Pages updated after date |
| `last_updated_before_filter` | string | no | Pages updated before date |
| `search_mode` | string | no | `"web"` (default), `"academic"`, `"sec"` |
| `country` | string | no | ISO 3166-1 alpha-2 code for regional results |
| `display_server_time` | boolean | no | Include server timestamp in response |

### Response

```json
{
  "id": "search_abc123",
  "results": [
    {
      "title": "Page Title",
      "url": "https://example.com/article",
      "snippet": "Relevant text excerpt...",
      "date": "2026-02-10",
      "last_updated": "2026-02-11"
    }
  ],
  "server_time": "2026-02-11T12:00:00Z"
}
```

### Examples

**Academic papers:**

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/search", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    query: "large language model alignment techniques",
    search_mode: "academic",
    max_results: 10,
    search_recency_filter: "year"
  }),
  signal: AbortSignal.timeout(30_000)
});
const data = await res.json();
data.results?.forEach(r => console.log(`- ${r.title}: ${r.url}`));
JS
```

**SEC filings:**

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/search", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    query: "NVIDIA 10-K annual report",
    search_mode: "sec",
    max_results: 5
  }),
  signal: AbortSignal.timeout(30_000)
});
const data = await res.json();
data.results?.forEach(r => console.log(`- ${r.title}: ${r.url}`));
JS
```

---

## Node.js Examples

### Basic Research Query

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "What are the latest advances in fusion energy?",
    preset: "pro-search",
    instructions: "Provide accurate, well-sourced information."
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
JS
```

### Extract Content + Citations Together

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "What are the latest advances in fusion energy?",
    preset: "pro-search",
    instructions: "Provide accurate, well-sourced information."
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();

// Response text
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);

// Unique citation URLs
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
  .forEach(r => console.log(`- ${r.title}: ${r.url}`));
JS
```

### Deep Research (Long Timeout)

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "Comprehensive analysis of the global EV battery supply chain",
    preset: "deep-research",
    instructions: "Conduct thorough research with citations.",
    max_steps: 8
  }),
  signal: AbortSignal.timeout(300_000)
});
const data = await res.json();
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
JS
```

### High-Reasoning Analysis

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "Compare the economic viability of green hydrogen vs blue hydrogen",
    model: "openai/gpt-4o",
    reasoning: { effort: "high" },
    tools: [{ type: "web_search" }]
  }),
  signal: AbortSignal.timeout(90_000)
});
const data = await res.json();
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
JS
```

### Domain-Filtered Search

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

### Parallel Queries

```bash
node --input-type=module <<'JS'
const queries = ["Query 1", "Query 2"];

const results = await Promise.all(queries.map(async (q) => {
  const res = await fetch("https://api.perplexity.ai/v1/responses", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ input: q, preset: "pro-search" }),
    signal: AbortSignal.timeout(60_000)
  });
  return res.json();
}));

for (const data of results) {
  console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
  console.log("---");
}
JS
```

### Building JSON Payloads Dynamically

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

### Model Fallback Chain

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/responses", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: "Summarize recent developments in quantum error correction",
    models: ["openai/gpt-4o", "xai/grok-4-1"],
    tools: [{ type: "web_search" }]
  }),
  signal: AbortSignal.timeout(60_000)
});
const data = await res.json();
console.log("Model:", data.model);
console.log(data.output?.find(o => o.type === "message")?.content[0]?.text);
JS
```

---

## Error Handling

- **Timeouts**: 30s for fast-search, 60s for pro-search, 300s for deep-research
- **Rate limits (429)**: Back off and retry
- **Auth errors (401)**: Verify `PERPLEXITY_API_KEY` is set and valid
- **Validation errors (422)**: Check request body matches schema (e.g., `model` or `preset` required)
- **Status `"failed"`**: Check `response.error` for `code`, `message`, `type`
