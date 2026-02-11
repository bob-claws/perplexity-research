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

### Example

```bash
curl -s --max-time 30 https://api.perplexity.ai/search \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "latest AI breakthroughs 2026",
    "max_results": 5,
    "country": "US"
  }' | jq .
```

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

## curl + jq Examples

### Basic Research Query

```bash
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "system", "content": "Provide accurate, well-sourced information."},
      {"role": "user", "content": "What are the latest advances in fusion energy?"}
    ],
    "temperature": 0.3,
    "max_tokens": 2000
  }' | jq -r '.choices[0].message.content'
```

### Extract Content + Citations Together

```bash
RESPONSE=$(curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "system", "content": "Provide accurate, well-sourced information."},
      {"role": "user", "content": "What are the latest advances in fusion energy?"}
    ],
    "temperature": 0.3
  }')

# Response text
echo "$RESPONSE" | jq -r '.choices[0].message.content'

# Numbered citations
echo "$RESPONSE" | jq -r '.citations // [] | to_entries[] | "[\(.key + 1)] \(.value)"'

# Search results with titles
echo "$RESPONSE" | jq -r '.search_results // [] | .[] | "- \(.title): \(.url)"'
```

### Domain-Filtered Search

```bash
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "user", "content": "Recent papers on transformer architectures"}
    ],
    "temperature": 0.3,
    "search_domain_filter": ["arxiv.org", "scholar.google.com"],
    "search_recency_filter": "month"
  }' | jq -r '.choices[0].message.content'
```

### Deep Research (Long Timeout)

```bash
curl -s --max-time 300 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-deep-research",
    "messages": [
      {"role": "system", "content": "Conduct thorough research with citations."},
      {"role": "user", "content": "Comprehensive analysis of the global EV battery supply chain"}
    ],
    "temperature": 0.3
  }' | jq -r '.choices[0].message.content'
```

### Reasoning with Think-Tag Stripping

```bash
curl -s --max-time 90 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-reasoning-pro",
    "messages": [
      {"role": "user", "content": "Compare the economic viability of green hydrogen vs blue hydrogen"}
    ],
    "temperature": 0.3
  }' | jq -r '.choices[0].message.content' | sed 's/<think>.*<\/think>//g'
```

### Parallel Queries

Run multiple research queries concurrently:

```bash
# Launch in parallel
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"sonar-pro","messages":[{"role":"user","content":"Query 1"}],"temperature":0.3}' \
  > /tmp/result1.json &

curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"sonar-pro","messages":[{"role":"user","content":"Query 2"}],"temperature":0.3}' \
  > /tmp/result2.json &

wait
jq -r '.choices[0].message.content' /tmp/result1.json /tmp/result2.json
```

### Multi-Turn Conversation

```bash
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "system", "content": "You are a research assistant."},
      {"role": "user", "content": "Explain CRISPR gene editing."},
      {"role": "assistant", "content": "CRISPR (Clustered Regularly Interspaced Short Palindromic Repeats) is..."},
      {"role": "user", "content": "What are the latest clinical trials using it?"}
    ],
    "temperature": 0.3
  }' | jq -r '.choices[0].message.content'
```

### Building JSON Payloads Dynamically with jq

When the query contains special characters or is built dynamically:

```bash
QUERY="What's the impact of tariffs on semiconductor prices?"
jq -n --arg q "$QUERY" '{
  model: "sonar-pro",
  messages: [
    {role: "system", content: "Provide accurate, well-sourced information."},
    {role: "user", content: $q}
  ],
  temperature: 0.3
}' | curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d @- | jq -r '.choices[0].message.content'
```

---

## Error Handling

- **Timeouts**: Use 30s for quick queries, 60s for sonar-pro, 300s for sonar-deep-research
- **Rate limits (429)**: Back off and retry
- **Auth errors (401)**: Verify `PERPLEXITY_API_KEY` is set and valid
- **Reasoning model output**: `sonar-reasoning-pro` may include `<think>...</think>` tags — strip with `sed`

## Temperature Guide

| Use Case | Temperature |
|----------|-------------|
| Fact-checking, verification | 0.1–0.3 |
| Research, analysis | 0.3–0.5 |
| Summarization | 0.5–0.7 |
| Exploratory, creative | 0.7–1.0 |
