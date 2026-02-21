# Chat Completions API Reference

`POST https://api.perplexity.ai/chat/completions`

OpenAI-compatible endpoint. Use when you need simpler response parsing, OpenAI SDK compatibility, or don't need Responses API features (presets, model fallbacks, fetch_url tool, function tool definitions).

## Table of Contents

- [Request Parameters](#request-parameters)
- [Message Format](#message-format)
- [Response Structure](#response-structure)
- [Search & Filter Options](#search--filter-options)
- [Structured Output](#structured-output)
- [Streaming](#streaming)
- [Async API](#async-api)
- [Node.js SDK](#nodejs-sdk)
- [Chat Completions vs Responses API](#chat-completions-vs-responses-api)

---

## Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `model` | string | yes | `sonar`, `sonar-pro`, `sonar-deep-research`, `sonar-reasoning-pro` |
| `messages` | array | yes | Conversation messages — see [Message Format](#message-format) |
| `max_tokens` | integer | no | Max output tokens (1-128000) |
| `stream` | boolean | no | SSE streaming (default: false) |
| `stream_mode` | string | no | `"full"` (default) or `"concise"` |
| `stop` | string \| array | no | Stop sequence(s) |
| `response_format` | object | no | `{"type": "text"}` or `{"type": "json_schema", ...}` — see [Structured Output](#structured-output) |
| `reasoning_effort` | string | no | `"minimal"`, `"low"`, `"medium"`, `"high"` |
| `language_preference` | string | no | ISO 639-1 code for response language |
| `disable_search` | boolean | no | Disable web search entirely |
| `return_images` | boolean | no | Include image results |
| `return_related_questions` | boolean | no | Include follow-up suggestions |
| `safe_search` | boolean | no | Content filtering (default: true) |
| `enable_search_classifier` | boolean | no | Enable search classification |
| `web_search_options` | object | no | Search config — see [Search Options](#search--filter-options) |
| `search_mode` | string | no | `"web"`, `"academic"`, `"sec"` |
| `search_domain_filter` | array | no | Restrict to domains |
| `search_language_filter` | array | no | Filter by language codes |
| `search_recency_filter` | string | no | `"hour"`, `"day"`, `"week"`, `"month"`, `"year"` |
| `search_after_date_filter` | string | no | Results after date (MM/DD/YYYY) |
| `search_before_date_filter` | string | no | Results before date (MM/DD/YYYY) |
| `last_updated_after_filter` | string | no | Pages updated after (MM/DD/YYYY) |
| `last_updated_before_filter` | string | no | Pages updated before (MM/DD/YYYY) |
| `image_format_filter` | array | no | Filter image formats |
| `image_domain_filter` | array | no | Filter image domains |

---

## Message Format

### Roles

`system`, `user`, `assistant`, `tool`

### Content Types

**Simple text:**
```json
{"role": "user", "content": "What is quantum computing?"}
```

**Structured content array** (multimodal):
```json
{"role": "user", "content": [
  {"type": "text", "text": "Describe this image"},
  {"type": "image_url", "image_url": {"url": "https://..."}},
  {"type": "pdf_url", "pdf_url": {"url": "https://..."}},
  {"type": "file_url", "file_url": {"url": "https://..."}, "file_name": "data.csv"},
  {"type": "video_url", "video_url": {"url": "https://...", "frame_interval": 25}}
]}
```

Content chunk types: `text`, `image_url`, `file_url` (with optional `file_name`), `pdf_url`, `video_url` (with `frame_interval`, default 25).

---

## Response Structure

```json
{
  "id": "chatcmpl-abc123",
  "model": "sonar-pro",
  "created": 1700000000,
  "object": "chat.completion",
  "choices": [{
    "index": 0,
    "finish_reason": "stop",
    "message": {
      "role": "assistant",
      "content": "Response text with inline citations [1]...",
      "reasoning_steps": [
        {"thought": "Searching for...", "web_search": {"search_keywords": [...], "search_results": [...]}}
      ],
      "tool_calls": null
    },
    "delta": {"role": "assistant", "content": ""}
  }],
  "citations": ["https://source1.com", "https://source2.com"],
  "search_results": [
    {"title": "Page", "url": "https://...", "snippet": "...", "date": "2026-01-15", "source": "web"}
  ],
  "usage": {
    "prompt_tokens": 150,
    "completion_tokens": 500,
    "total_tokens": 650,
    "citation_tokens": 80,
    "num_search_queries": 3,
    "reasoning_tokens": 120,
    "search_context_size": "low",
    "cost": {
      "input_tokens_cost": 0.001,
      "output_tokens_cost": 0.002,
      "reasoning_tokens_cost": 0.0005,
      "citation_tokens_cost": 0.0003,
      "search_queries_cost": 0.001,
      "total_cost": 0.0048
    }
  },
  "status": "COMPLETED"
}
```

**Extract content + citations:**
```javascript
const text = data.choices[0].message.content;
const citations = data.citations ?? [];
const searchResults = data.search_results ?? [];
```

### Output Message Fields

| Field | Type | Description |
|-------|------|-------------|
| `content` | string \| array | Response text or structured content |
| `reasoning_steps` | array \| null | Chain-of-thought steps (reasoning models) |
| `reasoning_steps[].thought` | string | The reasoning text |
| `reasoning_steps[].web_search` | object \| null | Search keywords and results for this step |
| `reasoning_steps[].fetch_url_content` | object \| null | Fetched URL contents |
| `reasoning_steps[].execute_python` | object \| null | Python code and result |
| `tool_calls` | array \| null | Function calls requested |
| `tool_call_id` | string \| null | ID linking tool response to call |

### Finish Reasons

- `stop` — natural completion
- `length` — hit `max_tokens` limit

### Response Status

- `PENDING` — processing
- `COMPLETED` — done

---

## Search & Filter Options

### `web_search_options` Object

```json
{
  "web_search_options": {
    "search_context_size": "high",
    "search_type": "pro",
    "user_location": {
      "country": "US",
      "city": "San Francisco",
      "region": "California",
      "latitude": 37.7749,
      "longitude": -122.4194
    },
    "image_results_enhanced_relevance": false
  }
}
```

| Field | Values | Default |
|-------|--------|---------|
| `search_context_size` | `"low"`, `"medium"`, `"high"` | `"low"` |
| `search_type` | `"fast"`, `"pro"`, `"auto"` | null |
| `user_location` | object with country/city/region/lat/lng | null |
| `image_results_enhanced_relevance` | boolean | false |

---

## Structured Output

```json
{
  "response_format": {
    "type": "json_schema",
    "json_schema": {
      "schema": {
        "type": "object",
        "properties": {
          "summary": {"type": "string"},
          "key_findings": {"type": "array", "items": {"type": "string"}},
          "confidence": {"type": "string", "enum": ["high", "medium", "low"]}
        },
        "required": ["summary", "key_findings", "confidence"]
      },
      "name": "research_summary",
      "strict": true
    }
  }
}
```

Parse: `JSON.parse(data.choices[0].message.content)`

---

## Streaming

Set `"stream": true` for SSE. Control detail with `"stream_mode": "full"` (default) or `"concise"`.

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    model: "sonar-pro",
    messages: [{ role: "user", content: "Latest AI regulation news" }],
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
    const chunk = JSON.parse(line.slice(6));
    const delta = chunk.choices?.[0]?.delta?.content;
    if (delta) process.stdout.write(delta);
  }
}
console.log();
JS
```

---

## Async API

For long-running queries (especially `sonar-deep-research`).

### Submit Request

`POST /async/chat/completions`

```json
{
  "request": { "model": "sonar-deep-research", "messages": [...] },
  "idempotency_key": "optional-unique-key"
}
```

Returns `AsyncApiChatCompletionsResponse` with `id` and `status`.

### List Requests

`GET /async/chat/completions`

Returns `{ requests: [...], next_token: "..." }` with summary of all requests.

### Get Result

`GET /async/chat/completions/{id}`

Returns full response when `status` is `COMPLETED`.

### Status Values

`CREATED` -> `IN_PROGRESS` -> `COMPLETED` or `FAILED`

`failed_at` and `error_message` populated on failure.

---

## Node.js SDK

```bash
npm install @perplexity-ai/perplexity_ai
```

```javascript
import Perplexity from "@perplexity-ai/perplexity_ai";
const client = new Perplexity(); // reads PERPLEXITY_API_KEY from env

const response = await client.chat.completions.create({
  model: "sonar-pro",
  messages: [{ role: "user", content: "Latest fusion energy advances" }]
});
console.log(response.choices[0].message.content);
console.log(response.citations);
```

Built-in retry (2x with exponential backoff), 15-minute default timeout, streaming support.

---

## Chat Completions vs Responses API

| Feature | Chat Completions | Responses API |
|---------|-----------------|---------------|
| Endpoint | `/chat/completions` | `/v1/responses` |
| Model selection | Sonar model names directly | Presets or `provider/model` format |
| Response parsing | `choices[0].message.content` | `output.find(o => o.type === "message").content[0].text` |
| Citations | Top-level `citations[]` array | Nested in `annotations[]` |
| Presets | No | `fast-search`, `pro-search`, `deep-research` |
| Model fallback chain | No | Yes (up to 5 models) |
| Tool definitions | No | `web_search`, `fetch_url`, `function` |
| Research depth (`max_steps`) | No | Yes (1-10) |
| System instructions | Via `system` role message | Via `instructions` parameter |
| Reasoning | `reasoning_effort` param | `reasoning.effort` object |
| OpenAI SDK compatible | Yes | No |
| Async support | Yes (`/async/chat/completions`) | No |
