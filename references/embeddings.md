# Embeddings API Reference

Generate vector embeddings for semantic search, clustering, RAG, and similarity matching.

## Table of Contents

- [Standard Embeddings](#standard-embeddings)
- [Contextualized Embeddings](#contextualized-embeddings)
- [Decoding Embeddings](#decoding-embeddings)

---

## Standard Embeddings

`POST https://api.perplexity.ai/v1/embeddings`

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `input` | string \| string[] | yes | Text(s) to embed |
| `model` | string | yes | `pplx-embed-v1-0.6b` or `pplx-embed-v1-4b` |
| `dimensions` | integer | no | Output dimensions (Matryoshka) |
| `encoding_format` | string | no | `"base64_int8"` (default) or `"base64_binary"` |

**Model dimensions:**
- `pplx-embed-v1-0.6b`: 128-1024 (default 1024)
- `pplx-embed-v1-4b`: 128-2560 (default 2560)

**Constraints:** Max 512 texts per request. Each text max 32K tokens. Combined max 120,000 tokens. No empty strings.

### Response

```json
{
  "object": "list",
  "data": [
    {"object": "embedding", "index": 0, "embedding": "<base64-encoded>"}
  ],
  "model": "pplx-embed-v1-0.6b",
  "usage": {
    "prompt_tokens": 42,
    "total_tokens": 42,
    "cost": {"input_cost": 0.001, "total_cost": 0.001, "currency": "USD"}
  }
}
```

### Example

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/embeddings", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: ["quantum computing advances", "machine learning breakthroughs"],
    model: "pplx-embed-v1-0.6b",
    dimensions: 512
  }),
  signal: AbortSignal.timeout(30_000)
});
const data = await res.json();
data.data.forEach(d => console.log(`[${d.index}] ${d.embedding.slice(0, 40)}...`));
JS
```

---

## Contextualized Embeddings

`POST https://api.perplexity.ai/v1/contextualizedembeddings`

Chunks from the same document share context awareness, improving retrieval quality for document-based applications.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `input` | string[][] | yes | Nested array: documents -> chunks |
| `model` | string | yes | `pplx-embed-context-v1-0.6b` or `pplx-embed-context-v1-4b` |
| `dimensions` | integer | no | Same ranges as standard embeddings |
| `encoding_format` | string | no | `"base64_int8"` (default) or `"base64_binary"` |

**Constraints:** Max 512 documents. Total chunks across all documents max 16,000. Each document max 32K tokens. Combined max 120,000 tokens. No empty strings.

### Response

```json
{
  "object": "list",
  "data": [
    {
      "object": "list",
      "index": 0,
      "data": [
        {"object": "embedding", "index": 0, "embedding": "<base64>"},
        {"object": "embedding", "index": 1, "embedding": "<base64>"}
      ]
    }
  ],
  "model": "pplx-embed-context-v1-0.6b",
  "usage": {"prompt_tokens": 100, "total_tokens": 100, "cost": {"total_cost": 0.002, "currency": "USD"}}
}
```

Response `data` is nested: each document has a `data` array of chunk embeddings.

### Example

```bash
node --input-type=module <<'JS'
const res = await fetch("https://api.perplexity.ai/v1/contextualizedembeddings", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    input: [
      ["Chapter 1: Introduction to AI", "Chapter 2: Machine Learning basics"],
      ["Chapter 1: Quantum physics", "Chapter 2: Entanglement"]
    ],
    model: "pplx-embed-context-v1-0.6b",
    dimensions: 512
  }),
  signal: AbortSignal.timeout(30_000)
});
const data = await res.json();
data.data.forEach((doc, i) => {
  console.log(`Document ${i}: ${doc.data.length} chunk embeddings`);
});
JS
```

---

## Decoding Embeddings

Embeddings are base64-encoded. Decode to typed arrays for computation:

```javascript
// base64_int8 -> Int8Array (signed bytes, length = dimensions)
function decodeInt8(base64) {
  return new Int8Array(Buffer.from(base64, "base64").buffer);
}

// Cosine similarity
function cosineSim(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
```
