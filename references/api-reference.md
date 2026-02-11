# Perplexity Sonar API Reference

## Authentication

```
Authorization: Bearer {PERPLEXITY_API_KEY}
Content-Type: application/json
```

Get an API key at https://www.perplexity.ai/settings/api and set `PERPLEXITY_API_KEY` env var.

## Chat Completions Endpoint

`POST https://api.perplexity.ai/chat/completions`

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `model` | string | yes | Model ID (see Models below) |
| `messages` | array | yes | Array of `{role, content}` objects. Roles: `system`, `user`, `assistant` |
| `max_tokens` | integer | no | Max response tokens (150–4096 typical) |
| `temperature` | float | no | 0.0–1.0. Lower = more deterministic. Default 0.7 |
| `search_domain_filter` | array | no | Restrict search to specific domains (e.g. `["arxiv.org", "nature.com"]`) |
| `search_recency_filter` | string | no | Time filter: `"day"`, `"week"`, `"month"`, `"year"` |
| `response_format` | object | no | Structured JSON output (Tier 3+ accounts). See Structured Output below |

### Models

| Model | Best For | Notes |
|-------|----------|-------|
| `sonar` | Quick factual lookups | Fastest, cheapest |
| `sonar-pro` | General research | **Recommended default** — good balance of quality and speed |
| `sonar-deep-research` | Comprehensive deep research | Thorough multi-step research; slower, use longer timeouts |
| `sonar-reasoning-pro` | Complex analysis & reasoning | Enhanced reasoning; response may contain `<think>` tags |

### Response Structure

```json
{
  "choices": [
    {
      "message": {
        "role": "assistant",
        "content": "Response text..."
      }
    }
  ],
  "citations": ["https://source1.com", "https://source2.com"],
  "search_results": [
    {"url": "https://...", "title": "Page Title", "snippet": "..."}
  ]
}
```

Key fields:
- `choices[0].message.content` — main response text
- `citations` — source URLs used in the response
- `search_results` — detailed results with URLs, titles, snippets

---

## Search Endpoint

`POST https://api.perplexity.ai/search`

Returns ranked web search results without LLM synthesis.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | yes | Search query |
| `max_results` | number | no | 1–20, default 10 |
| `max_tokens_per_page` | number | no | 256–2048 tokens per page, default 1024 |
| `country` | string | no | ISO 3166-1 alpha-2 code for regional results (e.g. `"US"`, `"GB"`) |

---

## Structured Output

For Tier 3+ accounts, request structured JSON via `response_format`:

```json
{
  "response_format": {
    "type": "json_schema",
    "json_schema": {
      "schema": {
        "type": "object",
        "properties": {
          "summary": {"type": "string"},
          "key_findings": {
            "type": "array",
            "items": {"type": "string"}
          },
          "confidence": {"type": "string"}
        }
      }
    }
  }
}
```

Works with all Sonar models.

---

## Python Examples

### Using OpenAI Client (Recommended)

```python
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.getenv("PERPLEXITY_API_KEY"),
    base_url="https://api.perplexity.ai"
)

response = client.chat.completions.create(
    model="sonar-pro",
    messages=[
        {"role": "system", "content": "Provide accurate, well-sourced information."},
        {"role": "user", "content": "What are the latest advances in fusion energy?"}
    ],
    max_tokens=2000,
    temperature=0.3
)

content = response.choices[0].message.content
citations = response.citations  # list of source URLs
```

### Using requests

```python
import requests, os

response = requests.post(
    "https://api.perplexity.ai/chat/completions",
    headers={
        "Authorization": f"Bearer {os.getenv('PERPLEXITY_API_KEY')}",
        "Content-Type": "application/json"
    },
    json={
        "model": "sonar-pro",
        "messages": [
            {"role": "system", "content": "Provide accurate, well-sourced information."},
            {"role": "user", "content": "What are the latest advances in fusion energy?"}
        ],
        "temperature": 0.3
    },
    timeout=90
)

result = response.json()
content = result["choices"][0]["message"]["content"]
citations = result.get("citations", [])
```

### Async Usage

```python
from openai import AsyncOpenAI

client = AsyncOpenAI(
    api_key=os.getenv("PERPLEXITY_API_KEY"),
    base_url="https://api.perplexity.ai"
)

response = await client.chat.completions.create(
    model="sonar-pro",
    messages=[...],
    temperature=0.3
)
```

### Search API

```python
response = requests.post(
    "https://api.perplexity.ai/search",
    headers={
        "Authorization": f"Bearer {os.getenv('PERPLEXITY_API_KEY')}",
        "Content-Type": "application/json"
    },
    json={
        "query": "latest AI breakthroughs 2026",
        "max_results": 5,
        "country": "US"
    },
    timeout=30
)
```

---

## Multi-Turn Conversations

Maintain context by appending messages:

```python
messages = [
    {"role": "system", "content": "You are a research assistant."},
    {"role": "user", "content": "Explain CRISPR gene editing."},
    {"role": "assistant", "content": "<previous response>"},
    {"role": "user", "content": "What are the latest clinical trials using it?"}
]
```

---

## Error Handling

- **Timeouts**: Use 30s for quick queries, 90s+ for deep research. `sonar-deep-research` may need 300s.
- **Rate limits**: Implement exponential backoff on 429 responses.
- **Auth errors (401)**: Verify `PERPLEXITY_API_KEY` is set and valid.
- **Reasoning model output**: `sonar-reasoning-pro` may include `<think>...</think>` tags — strip them if not needed.

## Temperature Guide

| Use Case | Temperature |
|----------|-------------|
| Fact-checking, verification | 0.1–0.3 |
| Research, analysis | 0.3–0.5 |
| Summarization | 0.5–0.7 |
| Exploratory, creative | 0.7–1.0 |
