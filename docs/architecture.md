# System Architecture — OpenSource Compass

## Overview

OpenSource Compass is a modular TypeScript platform (`frontend/` + `backend/` + `firebase/`) combining **mandatory GitHub OAuth**, **GitHub Developer & Repository Intelligence**, **GroqCloud API reasoning**, and **repository-grounded RAG**.

```
React + Vite + Tailwind + Framer Motion (Frontend, 3D Glassmorphism Multi-Page)
        │  Signed Backend Session Token (Authorization: Bearer <token>)
        ▼
Express + TypeScript + Zod (Backend API)
  ├── GitHub OAuth Service (CSRF state, AES-256-GCM server-only GitHub token store, token revocation)
  ├── GitHub Intelligence Pipeline (Profile + Repos + GraphQL/REST Contributions)
  ├── Developer Intelligence Service (6-stage pipeline + confirmed/probable/unknown skills)
  ├── Groq Intelligence Service (GroqCloud /openai/v1/chat/completions, prompt-injection guards, Zod schemas, cost/token telemetry)
  ├── Recommendation, Readiness & Historical Intelligence Engine
  ├── Repository-Aware RAG Pipeline (selective indexing, secret redaction, BM25 lexical or embedding retrieval)
  └── Persistence Layer (Firebase Firestore Admin SDK / In-Memory test/dev store)
```

## Key Architectural Decisions

1. **Mandatory GitHub OAuth + Server-Only Token Storage**: Users authenticate via GitHub OAuth (`/api/auth/github` -> `/api/auth/github/callback`). GitHub OAuth access tokens are encrypted with AES-256-GCM on the backend and never exposed to browser JavaScript. Only signed backend session tokens (`oc_session_token`) are sent to the SPA.
2. **GroqCloud as Sole LLM Engine (`groqIntelligenceService`)**: All AI developer assessment, recommendation explanations, issue suitability estimates, implementation plans, debugging, test synthesis, and PR drafting use GroqCloud (`GROQ_API_KEY`, default `openai/gpt-oss-20b`). There is no silent fallback to Gemini, OpenAI, xAI, or Claude; `MockAIProvider` is restricted exclusively to `NODE_ENV=test` or explicit non-production `AI_PROVIDER=mock`.
3. **Untrusted Data & Prompt Injection Defense**: External GitHub READMEs, bios, issue descriptions, and code chunks are wrapped in `<untrusted_github_data>` tags with system-level instruction hierarchy enforcement.
4. **Honest Evidence Reporting**: Unavailable metrics (such as private repositories without `repo` scope or GraphQL signals without an authenticated token) are explicitly marked `'unavailable'` / listed in `unavailableData` rather than fabricated.
5. **RAG Separation from Firestore**: Code chunks and vectors remain in the dedicated `vectorStoreProvider` / lexical index, while Firestore (`repository_indexes`) stores only index status metadata.
