# API Documentation — OpenSource Compass

Base URL: `http://localhost:5000/api`

## Health
- `GET /health` — Service status, GitHub OAuth config flag, GroqCloud config/model/usage telemetry, Firestore status, and RAG retrieval mode.

## Authentication (`/api/auth` — Mandatory GitHub OAuth)
- `GET /auth/status` — Public configuration capability flags (`githubOAuthConfigured`, `activeAiProvider`, `groqConfigured`, `groqModel`).
- `GET /auth/github?redirect=&scope=` — Redirects to GitHub OAuth with CSRF `state` validation (least-privilege `read:user user:email`, optional `repo` when consented).
- `GET /auth/github/callback` — Verifies `state`, exchanges OAuth code, encrypts GitHub token server-side, issues signed session token in URL fragment, and starts async post-auth developer intelligence analysis.
- `GET /auth/me` *(Protected)* — Returns authenticated user, profile, and granted OAuth scopes.
- `POST /auth/logout` *(Protected)* — Revokes backend session & calls GitHub token revocation when configured.

## Developer Intelligence (`/api/developer`) *(Protected)*
- `GET /developer/profile` — Returns current user, versioned `DeveloperProfile`, and latest `analysisStatus`.
- `POST /developer/analyze` — Runs (or triggers `async: true`) full GitHub + GroqCloud developer profile analysis.
- `GET /developer/analysis-status` — Polls real multi-stage pipeline progress (`connecting_github` -> `fetching_profile` -> `analyzing_repositories` -> `running_groq_intelligence` -> `discovering_recommendations` -> `completed`).
- `PATCH /developer/preferences` — Updates self-reported skills, preferred languages, interests, and experience target while keeping confirmed vs unknown skills transparent.

## GitHub Intelligence & Discovery (`/api/github`)
- `GET /github/profile` *(Protected)* — Authenticated GitHub profile metadata.
- `GET /github/repositories` *(Protected)* — Deep repository stack, README, structure & commit analysis.
- `GET /github/contributions` *(Protected)* — Verified PR/issue/review/commit evidence via GraphQL + Search API with explicit `'unavailable'` markers when restricted.
- `GET /github/search/repositories`, `GET /github/search/issues`, `GET /github/repository/:owner/:repo`, `GET /github/issues/:owner/:repo`, `GET /github/issues/:owner/:repo/:issueNumber`

## Personalized Recommendations (`/api/recommendations`) *(Protected)*
- `GET /recommendations/repositories` — Deterministic 5-factor ranking enriched with GroqCloud match explanations.
- `GET /recommendations/issues` — Issue discovery with readiness assessment and "good first issue" complexity verification.
- `POST /recommendations/match` — Detailed issue match breakdown + historical evidence + optional GroqCloud suitability check.
- `GET /recommendations/explanation?owner=&repo=&issueNumber=` — Detailed explanation for a specific repository or issue.

## GroqCloud Contribution Agent (`/api/ai`) *(Protected)*
- `GET /ai/status` — Active AI provider (`groq` / `mock` / `unconfigured`), model, and usage/cost metrics.
- `GET /ai/conversations` *(Protected)* — Saved user conversation history from `agent_conversations`.
- `POST /ai/analyze-issue` & `POST /ai/explain-issue` *(Protected)*
- `POST /ai/analyze-repository` *(Protected)*
- `POST /ai/explain-code` *(Protected)*
- `POST /ai/suggest-solution` & `POST /ai/implementation-plan` *(Protected)*
- `POST /ai/debug` *(Protected)*
- `POST /ai/generate-tests` *(Protected)*
- `POST /ai/generate-pr-description` *(Protected)*

## Repository-Aware RAG (`/api/rag`) *(Protected)*
- `POST /rag/index-repository`
- `POST /rag/search` & `POST /rag/query`
- `GET /rag/indexes` & `GET /rag/index-status`
- `DELETE /rag/index/:repositoryId`

## Contributions, Learning & Research Evaluation
- `/api/contributions/*` *(Protected)* — Track issues, verify PR outcomes against GitHub, record tests & feedback, manage saved repos/issues.
- `/api/learning/*` *(Protected)* — Personalized learning path from detected skill gaps.
- `/api/evaluation/*` — Research evaluation framework comparing Baseline GFI vs Skill-Based vs Personalized Skill+Complexity ranking and RAG Recall@K/MRR.
