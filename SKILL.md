---
name: perplexity-researcher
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
- Python 3.8+ with `openai` package (or use `requests`/`curl`)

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

Write a clear, specific system prompt and user message:

```python
messages = [
    {"role": "system", "content": "You are an expert researcher. Provide accurate, well-sourced information with specific data points and dates."},
    {"role": "user", "content": "What are the most significant breakthroughs in solid-state batteries in the past 6 months?"}
]
```

**System prompt tips:**
- State the role and expertise area
- Request citations and specificity
- Specify output format if needed (bullet points, structured analysis, etc.)

### 2. Call the API

```python
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.getenv("PERPLEXITY_API_KEY"),
    base_url="https://api.perplexity.ai"
)

response = client.chat.completions.create(
    model="sonar-pro",
    messages=messages,
    temperature=0.3,
    max_tokens=2000
)

content = response.choices[0].message.content
citations = response.citations  # list of source URLs
```

Or with curl:

```bash
curl -s https://api.perplexity.ai/chat/completions \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sonar-pro",
    "messages": [
      {"role": "system", "content": "Provide accurate, well-sourced information."},
      {"role": "user", "content": "Your research question here"}
    ],
    "temperature": 0.3
  }'
```

### 3. Extract and Present Citations

Always include citations from the response. The `citations` field contains source URLs:

```python
# Format citations for the user
for i, url in enumerate(citations, 1):
    print(f"[{i}] {url}")
```

Present research findings with inline citation references (e.g., "According to [1], ...") and list all sources at the end.

### 4. Follow-Up Research

For multi-turn research, append previous messages to maintain context:

```python
messages.append({"role": "assistant", "content": content})
messages.append({"role": "user", "content": "What companies are leading this space?"})

response = client.chat.completions.create(
    model="sonar-pro",
    messages=messages,
    temperature=0.3
)
```

## Narrowing Search Scope

Use these parameters to focus results:

- **Domain filter**: `search_domain_filter=["arxiv.org", "nature.com"]` — restrict to specific sites
- **Recency filter**: `search_recency_filter="week"` — limit to recent results (`"day"`, `"week"`, `"month"`, `"year"`)

Pass these as extra fields in the API request body (not supported via OpenAI client — use `requests` directly):

```python
import requests

requests.post("https://api.perplexity.ai/chat/completions", json={
    "model": "sonar-pro",
    "messages": messages,
    "temperature": 0.3,
    "search_domain_filter": ["pubmed.ncbi.nlm.nih.gov", "scholar.google.com"],
    "search_recency_filter": "month"
}, headers={
    "Authorization": f"Bearer {os.getenv('PERPLEXITY_API_KEY')}",
    "Content-Type": "application/json"
}, timeout=60)
```

## Structured Output

For structured data extraction (Tier 3+ accounts), use `response_format`:

```python
response = requests.post("https://api.perplexity.ai/chat/completions", json={
    "model": "sonar-pro",
    "messages": messages,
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
}, headers=headers, timeout=60)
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

```python
import re
clean = re.sub(r'<think>.*?</think>', '', content, flags=re.DOTALL).strip()
```

## Error Handling

- **Timeouts**: `sonar-deep-research` can take minutes — use 300s timeout
- **Rate limits (429)**: Back off exponentially and retry
- **Auth errors (401)**: Check that `PERPLEXITY_API_KEY` is set and valid

## Full API Reference

For complete parameter details, search API, async patterns, and advanced examples, see [references/api-reference.md](references/api-reference.md).
