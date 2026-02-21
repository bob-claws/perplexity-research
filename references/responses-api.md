# Responses API Reference

`POST https://api.perplexity.ai/v1/responses`

Generate a response with optional web search, reasoning, and tool use. This is the primary research endpoint — supports presets, model fallback chains, fetch_url, and function calling.

## Table of Contents

- [Request Parameters](#request-parameters)
- [Input Formats](#input-formats)
- [Tools](#tools)
- [Response Structure](#response-structure)
- [Structured Output](#structured-output)
- [Streaming](#streaming)
- [Function Calling Flow](#function-calling-flow)
- [Usage & Cost Tracking](#usage--cost-tracking)

---

## Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `input` | string \| array | yes | Query string or array of input items (messages, function calls) |
| `instructions` | string | no | System instructions for the model |
| `preset` | string | no | `"fast-search"`, `"pro-search"`, `"deep-research"`. Required if `model` not provided |
| `model` | string | no | Model ID in `provider/model` format (e.g., `"openai/gpt-4o"`). Required if `preset` not provided |
| `models` | array | no | Model fallback chain (max 5). Takes precedence over `model` |
| `max_output_tokens` | integer | no | Maximum tokens to generate (min 1) |
| `max_steps` | integer | no | Research loop iterations (1-10). Overrides preset default |
| `reasoning` | object | no | `{"effort": "low" \| "medium" \| "high"}` |
| `language_preference` | string | no | ISO 639-1 language code for response language |
| `response_format` | object | no | Structured JSON output — see [Structured Output](#structured-output) |
| `stream` | boolean | no | If true, returns SSE stream instead of JSON |
| `tools` | array | no | Tools available to the model — see [Tools](#tools) |

---

## Input Formats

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

**Input message roles:** `user`, `assistant`, `system`, `developer`

**Content part types:** `input_text`, `input_image`

---

## Tools

### Web Search

```json
{
  "type": "web_search",
  "max_tokens": 4096,
  "max_tokens_per_page": 2048,
  "filters": {
    "search_domain_filter": ["arxiv.org", "nature.com"],
    "search_recency_filter": "month",
    "search_after_date_filter": "01/01/2026",
    "search_before_date_filter": "06/01/2026",
    "last_updated_after_filter": "01/01/2026",
    "last_updated_before_filter": "06/01/2026"
  },
  "user_location": {
    "country": "US",
    "city": "San Francisco",
    "region": "California",
    "latitude": 37.7749,
    "longitude": -122.4194
  }
}
```

- `search_domain_filter`: restrict to specific domains (max 20, each max 253 chars)
- `search_recency_filter`: `"hour"`, `"day"`, `"week"`, `"month"`, `"year"`
- Date filters: MM/DD/YYYY format (input), YYYY-MM-DD (output)
- `user_location`: geographic context for search personalization

### Fetch URL

```json
{"type": "fetch_url", "max_urls": 5}
```

Fetches and reads content from URLs (max 10 per call, min 1).

### Function Calling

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
  },
  "strict": true
}
```

See [Function Calling Flow](#function-calling-flow) for the full request/response cycle.

---

## Response Structure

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
      "queries": ["search query used"],
      "results": [
        {"id": 1, "url": "https://...", "title": "Page Title", "snippet": "...", "date": "2026-01-15", "source": "web"}
      ]
    },
    {
      "type": "message",
      "id": "msg_abc",
      "role": "assistant",
      "status": "completed",
      "content": [{
        "type": "output_text",
        "text": "Response text with citations [1]...",
        "annotations": [
          {"type": "url_citation", "url": "https://...", "title": "Source", "start_index": 30, "end_index": 33}
        ]
      }]
    }
  ],
  "usage": { ... },
  "error": null
}
```

### Output Item Types

| Type | Fields | Description |
|------|--------|-------------|
| `message` | `id`, `role`, `status`, `content[]` with `text` + `annotations[]` | LLM response |
| `search_results` | `queries[]`, `results[]` with `id`, `url`, `title`, `snippet`, `date` | Web search results |
| `fetch_url_results` | `contents[]` with `url`, `title`, `snippet` | Fetched URL contents |
| `function_call` | `id`, `call_id`, `name`, `arguments`, `status`, `thought_signature` | Function call request |

### Status Values

`completed`, `failed`, `in_progress`, `requires_action`

---

## Structured Output

```json
{
  "response_format": {
    "type": "json_schema",
    "json_schema": {
      "name": "research_summary",
      "strict": true,
      "description": "Structured research output",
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

- `name`: 1-64 alphanumeric characters
- `strict`: enforce strict schema validation
- Parse response text as JSON: `JSON.parse(text)`

---

## Streaming

Set `"stream": true` to receive Server-Sent Events.

### Event Types

| Event Type | Description |
|------------|-------------|
| `response.created` | Initial response object |
| `response.in_progress` | Processing started |
| `response.completed` | Final response with full output |
| `response.failed` | Error occurred (includes `error` field) |
| `response.output_item.added` | New output item started (includes `item`, `output_index`) |
| `response.output_item.done` | Output item completed |
| `response.output_text.delta` | Incremental text (`delta`, `item_id`, `output_index`, `content_index`) |
| `response.output_text.done` | Final text content (`text`) |
| `response.reasoning.started` | Reasoning phase started |
| `response.reasoning.search_queries` | Search queries issued (`queries[]`) |
| `response.reasoning.search_results` | Search results received (`results[]`, optional `usage`) |
| `response.reasoning.fetch_url_queries` | URL fetch queries (`urls[]`) |
| `response.reasoning.fetch_url_results` | URL fetch results (`contents[]`) |
| `response.reasoning.stopped` | Reasoning phase complete |

All events include `sequence_number` for ordering and optional `thought` for reasoning context.

### Streaming Example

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

## Function Calling Flow

### 1. Define tools and make request

```json
{
  "input": "What's the weather in Tokyo?",
  "preset": "pro-search",
  "tools": [{
    "type": "function",
    "name": "get_weather",
    "description": "Get current weather",
    "parameters": {
      "type": "object",
      "properties": {"location": {"type": "string"}},
      "required": ["location"]
    }
  }]
}
```

### 2. Model returns function_call output item

Response `status: "requires_action"` with output containing:
```json
{
  "type": "function_call",
  "id": "fc_abc",
  "call_id": "call_123",
  "name": "get_weather",
  "arguments": "{\"location\": \"Tokyo\"}",
  "status": "completed",
  "thought_signature": "base64-encoded-signature"
}
```

### 3. Provide function result

```json
{
  "input": [
    {
      "type": "function_call_output",
      "call_id": "call_123",
      "output": "{\"temp\": 22, \"condition\": \"sunny\"}",
      "name": "get_weather",
      "thought_signature": "base64-encoded-signature"
    }
  ],
  "preset": "pro-search",
  "tools": [...]
}
```

The `thought_signature` is an opaque base64-encoded value from the function_call — pass it back unchanged for thinking models.

---

## Usage & Cost Tracking

```json
{
  "usage": {
    "input_tokens": 150,
    "output_tokens": 500,
    "total_tokens": 650,
    "input_tokens_details": {
      "cache_creation_input_tokens": 0,
      "cache_read_input_tokens": 50
    },
    "tool_calls_details": {
      "web_search": {"invocation": 3}
    },
    "cost": {
      "currency": "USD",
      "input_cost": 0.001,
      "output_cost": 0.002,
      "cache_creation_cost": 0.0,
      "cache_read_cost": 0.0001,
      "tool_calls_cost": 0.001,
      "total_cost": 0.0041
    }
  }
}
```

| Cost Field | Description |
|------------|-------------|
| `input_cost` | Cost for input tokens |
| `output_cost` | Cost for output tokens |
| `cache_creation_cost` | Cost for creating cache entries |
| `cache_read_cost` | Cost for cache hits |
| `tool_calls_cost` | Cost for tool invocations |
| `total_cost` | Total request cost in USD |
