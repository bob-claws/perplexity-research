---
name: perplexity-research
description: >
  Conduct real-time web research using the Perplexity Sonar API. Searches the live web, synthesizes
  findings with citations, and supports fact-checking, deep research, and complex analysis.
  Use when the user needs current information, sourced research, fact verification, literature
  discovery, market analysis, or any task requiring up-to-date web knowledge with citations.
  Also use when asked to "look up", "research", "search the web", "fact-check", or "find recent
  information about" a topic.
---

# Perplexity Researcher

Use the Perplexity Sonar API to answer questions with real-time web search and cited sources.

## Prerequisites

- `PERPLEXITY_API_KEY` environment variable must be set
- `curl` and `jq` available in PATH

## Model Selection

Pick the model based on task complexity:

| Task | Model | Timeout |
|------|-------|---------|
| Quick factual lookup | `sonar` | 30s |
| General research **(default)** | `sonar-pro` | 60s |
| Deep comprehensive research | `sonar-deep-research` | 300s |
| Complex reasoning & analysis | `sonar-reasoning-pro` | 90s |

Default to `sonar-pro` unless the user explicitly needs deep research or advanced reasoning.

## Research Workflow

### 1. Frame the Query

Write a clear, specific system prompt and user message. System prompt tips:
- State the role and expertise area
- Request citations and specificity
- Specify output format if needed (bullet points, structured analysis, etc.)

### 2. Call the API

```bash
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "system", "content": "You are an expert researcher. Provide accurate, well-sourced information with specific data points and dates."},
      {"role": "user", "content": "What are the most significant breakthroughs in solid-state batteries in the past 6 months?"}
    ],
    "temperature": 0.3
  }' | jq .
```

### 3. Extract Content and Citations

```bash
# Extract the response text
... | jq -r '.choices[0].message.content'

# Extract citations as a numbered list
... | jq -r '.citations // [] | to_entries[] | "[\(.key + 1)] \(.value)"'
```

Save the full response to a variable to extract both:

```bash
RESPONSE=$(curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "model": "sonar-pro", "messages": [...], "temperature": 0.3 }')

echo "$RESPONSE" | jq -r '.choices[0].message.content'
echo "$RESPONSE" | jq -r '.citations // [] | to_entries[] | "[\(.key + 1)] \(.value)"'
```

Present research findings with inline citation references (e.g., "According to [1], ...") and list all sources at the end.

### 4. Follow-Up Research (Multi-Turn)

Build a multi-turn conversation by including prior messages in the array:

```bash
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "system", "content": "You are an expert researcher."},
      {"role": "user", "content": "Explain CRISPR gene editing."},
      {"role": "assistant", "content": "CRISPR is..."},
      {"role": "user", "content": "What are the latest clinical trials using it?"}
    ],
    "temperature": 0.3
  }' | jq -r '.choices[0].message.content'
```

## Narrowing Search Scope

Use these request body fields to focus results:

```bash
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "system", "content": "Provide accurate, well-sourced information."},
      {"role": "user", "content": "Recent papers on transformer architectures"}
    ],
    "temperature": 0.3,
    "search_domain_filter": ["arxiv.org", "scholar.google.com"],
    "search_recency_filter": "month"
  }' | jq -r '.choices[0].message.content'
```

- **`search_domain_filter`**: array of domains to restrict search to
- **`search_recency_filter`**: `"day"`, `"week"`, `"month"`, or `"year"`

## Structured Output

For structured data extraction (Tier 3+ accounts), add `response_format`:

```bash
curl -s --max-time 60 https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "user", "content": "Summarize the current state of quantum computing"}
    ],
    "temperature": 0.3,
    "response_format": {
      "type": "json_schema",
      "json_schema": {
        "schema": {
          "type": "object",
          "properties": {
            "summary": {"type": "string"},
            "key_findings": {"type": "array", "items": {"type": "string"}},
            "sources_quality": {"type": "string"}
          }
        }
      }
    }
  }' | jq -r '.choices[0].message.content' | jq .
```

## Temperature Guide

| Use Case | Temperature |
|----------|-------------|
| Fact-checking, verification | 0.1–0.3 |
| Research, analysis (default) | 0.3 |
| Summarization | 0.5 |
| Exploratory, brainstorming | 0.7–1.0 |

## Handling Reasoning Model Output

`sonar-reasoning-pro` may include `<think>...</think>` tags with internal reasoning. Strip them before presenting to the user:

```bash
... | jq -r '.choices[0].message.content' | sed 's/<think>.*<\/think>//g'
```

## Error Handling

- **Timeouts**: `sonar-deep-research` can take minutes — use `--max-time 300`
- **Rate limits (429)**: Back off and retry
- **Auth errors (401)**: Check that `PERPLEXITY_API_KEY` is set and valid

## Full API Reference

For complete parameter details, search API, and advanced examples, see [references/api-reference.md](references/api-reference.md).
