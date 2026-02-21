---
name: perplexity-research
description: >
  Real-time web research via the Perplexity API. Searches the live web, synthesizes findings
  with citations, and supports deep research, structured output, and domain-filtered search.
  Use when the user needs current information, sourced research, fact verification, or any task
  requiring up-to-date web knowledge. Triggers on "look up", "research", "search the web",
  "fact-check", or "find recent information about".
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
- Scripts require no `npm install` — zero dependencies

## Presets

| Task | Preset | Timeout |
|------|--------|---------|
| Quick factual lookup | `fast-search` | 30s |
| General research **(default)** | `pro-search` | 60s |
| Deep comprehensive research | `deep-research` | 300s |

Default to `pro-search`.

## Models

Use `--model provider/model` to specify a model directly (overrides preset).

| Provider | Model ID | Input/Output per 1M tokens |
|----------|----------|----------------------------|
| Perplexity | `perplexity/sonar` | $0.25 / $2.50 |
| Anthropic | `anthropic/claude-sonnet-4-5` | $3 / $15 |
| Anthropic | `anthropic/claude-opus-4-6` | $5 / $25 |
| OpenAI | `openai/gpt-5-mini` | $0.25 / $2 |
| OpenAI | `openai/gpt-5.1` | $1.25 / $10 |
| OpenAI | `openai/gpt-5.2` | $1.75 / $14 |
| Google | `google/gemini-2.5-flash` | $0.30 / $2.50 |
| Google | `google/gemini-2.5-pro` | $1.25 / $10 |
| Google | `google/gemini-3-flash-preview` | $0.50 / $3 |
| Google | `google/gemini-3-pro-preview` | $2 / $12 |
| xAI | `xai/grok-4-1-fast-non-reasoning` | $0.20 / $0.50 |

For Sonar chat completions models (`sonar`, `sonar-pro`, `sonar-reasoning-pro`, `sonar-deep-research`), see [references/chat-completions.md](references/chat-completions.md).

## Research

Use `scripts/research.mjs` for all Responses API calls. It handles auth, timeouts, and response extraction automatically.

### Basic research

```bash
node scripts/research.mjs "What are the most significant breakthroughs in solid-state batteries?"
```

### With system instructions

```bash
node scripts/research.mjs "Latest advances in fusion energy" \
  --instructions "You are an expert researcher. Provide accurate, well-sourced information with specific data points."
```

### Deep research with max steps

```bash
node scripts/research.mjs "Comprehensive analysis of global AI regulation landscape" \
  --preset deep-research --max-steps 5
```

### Domain-filtered research

```bash
node scripts/research.mjs "Recent papers on transformer architectures" \
  --domain arxiv.org,scholar.google.com --recency month
```

### Date-filtered research

```bash
node scripts/research.mjs "AI startup funding rounds" \
  --after-date 01/01/2026 --before-date 02/01/2026
```

### Structured output (fact-check example)

```bash
node scripts/research.mjs "Fact check: The global EV market grew by 35% in 2025" \
  --instructions "You are a professional fact-checker. Verify claims with sources." \
  --json-schema '{"name":"fact_check","strict":true,"schema":{"type":"object","properties":{"verdict":{"type":"string","enum":["TRUE","MOSTLY_TRUE","MIXED","MOSTLY_FALSE","FALSE"]},"explanation":{"type":"string"},"sources":{"type":"array","items":{"type":"string"}}},"required":["verdict","explanation","sources"]}}'
```

### Raw JSON output (for programmatic parsing)

```bash
node scripts/research.mjs "test query" --raw
```

### All options

```
node scripts/research.mjs <query> [options]

  --preset <name>          fast-search, pro-search (default), deep-research
  --model <id>             provider/model format (overrides preset)
  --instructions <text>    System instructions for the model
  --reasoning <effort>     low, medium, high
  --max-steps <n>          Research depth (1-10)
  --domain <domains>       Comma-separated domain filter
  --recency <period>       hour, day, week, month, year
  --after-date <MM/DD/YYYY>  Results after date
  --before-date <MM/DD/YYYY> Results before date
  --language <code>        Response language (ISO 639-1)
  --json-schema <json>     Structured output JSON schema
  --raw                    Output full JSON response
```

## Raw Web Search

Use `scripts/search.mjs` for raw search results without LLM synthesis.

### Basic search

```bash
node scripts/search.mjs "latest AI breakthroughs 2026"
```

### Filtered search

```bash
node scripts/search.mjs "machine learning" --domain arxiv.org --recency week --max-results 5
```

### All options

```
node scripts/search.mjs <query> [options]

  --max-results <n>        1-20 (default 10)
  --domain <domains>       Comma-separated domain filter
  --recency <period>       hour, day, week, month, year
  --language <codes>       Comma-separated language codes
  --country <code>         ISO 3166-1 alpha-2
  --raw                    Output full JSON response
```

## Advanced Features

- **Reasoning control**: `--reasoning high` for complex analysis (low/medium/high)
- **Research depth**: `--max-steps 5` to control research loop iterations (1-10)
- **Model fallbacks**: Use `"models": ["openai/gpt-5.1", "anthropic/claude-sonnet-4-5"]` in raw fetch — see [references/responses-api.md](references/responses-api.md)
- **URL fetching**: Add `{"type": "fetch_url", "max_urls": 5}` to tools — see [references/responses-api.md](references/responses-api.md)
- **Streaming**: Set `"stream": true` for SSE — see [references/responses-api.md](references/responses-api.md)
- **Multimodal input**: Image, PDF, video URLs — see [references/chat-completions.md](references/chat-completions.md)
- **Function calling**: Define custom tools — see [references/responses-api.md](references/responses-api.md)
- **Multi-turn conversations**: Pass message arrays — see [references/responses-api.md](references/responses-api.md)

For these advanced use cases, use raw fetch calls; see reference files for full examples.

## Error Handling

- **Timeouts**: Auto-selected by preset (30s/60s/300s). Scripts handle `AbortSignal.timeout` automatically
- **Rate limits (429)**: Back off and retry
- **Auth errors (401)**: Check that `PERPLEXITY_API_KEY` is set and valid
- **Validation errors (422)**: Check request body matches schema
- **Cost tracking**: Use `--raw` to see `usage.cost` with `total_cost` (USD) breakdown

## References

- **[Responses API](references/responses-api.md)**: Full parameter details, response structure, tools (web_search, fetch_url, function), streaming events, function calling flow, cost tracking
- **[Chat Completions API](references/chat-completions.md)**: OpenAI-compatible endpoint, Sonar model parameters, message format (with PDF/video/file input), async API, SDK usage
- **[Embeddings API](references/embeddings.md)**: Text embeddings for semantic search/RAG (`pplx-embed-v1-*`), contextualized embeddings for document chunks
