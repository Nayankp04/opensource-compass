# Setup & Deployment Guide

## 1. Prerequisites
- Node.js 20+ and npm 10+
- GitHub OAuth App (`GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`, callback `http://localhost:5000/api/auth/github/callback` locally)
- **Multi-Provider AI Routing (Free-Tier Only by Default)**:
  - Primary: **GroqCloud** (`GROQ_API_KEY`, default model `openai/gpt-oss-20b`)
  - First Backup: **OpenRouter** (`OPENROUTER_API_KEY`, default free router `openrouter/free` or explicit `:free` models)
  - Second Backup: **Google Gemini** (`GEMINI_API_KEY`, default free-tier model `gemini-2.5-flash`)
  - Additional Configurable Free Provider (optional): `EXTRA_FREE_PROVIDER_*` with `EXTRA_FREE_PROVIDER_APPROVED_FREE=true`
  - Controls: `AI_PRIMARY_PROVIDER=groq`, `AI_FALLBACK_ENABLED=true`, `AI_FREE_MODELS_ONLY=true`, `AI_MAX_RETRIES=2`
- Optional: Firebase project (Firestore persistence for `developer_profiles`, `agent_conversations`, `contributions`, `repository_indexes`)
- Optional: Personal Access Token (`GITHUB_TOKEN`) or dedicated embedding endpoint (`EMBEDDING_API_KEY`)

## 2. Local Installation
```bash
npm --prefix backend install
npm --prefix frontend install
```

Copy environment templates and configure required secrets:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

In `backend/.env`:
```env
PORT=5000
FRONTEND_URL=http://localhost:5173
GITHUB_CLIENT_ID=<your-github-oauth-client-id>
GITHUB_CLIENT_SECRET=<your-github-oauth-client-secret>
GITHUB_OAUTH_CALLBACK_URL=http://localhost:5000/api/auth/github/callback
SESSION_SECRET=<at-least-32-chars-random-secret>
GROQ_API_KEY=<your-groq-api-key>
GROQ_API_BASE_URL=https://api.groq.com/openai/v1
GROQ_MODEL=openai/gpt-oss-20b
AI_PROVIDER=groq
```

## 3. Running Locally
Terminal 1 (Backend on port 5000):
```bash
npm run dev --prefix backend
```

Terminal 2 (Frontend on port 5173):
```bash
npm run dev --prefix frontend
```

Sign in via **"Continue with GitHub"** on `http://localhost:5173/login`.

## 4. Deployment
- **Frontend (Vercel)**: Set Root Directory to `frontend`, Build Command `npm run build`, Output Directory `dist`, and set `VITE_API_BASE_URL` to your deployed backend `/api` URL.
- **Backend (Render)**: Set Root Directory to `backend`, Build Command `npm install && npm run build`, Start Command `npm start`, and configure `PORT`, `FRONTEND_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_OAUTH_CALLBACK_URL`, `SESSION_SECRET`, `GROQ_API_KEY`, `GROQ_MODEL`, `AI_PROVIDER=groq`, and optional `FIREBASE_*` variables.
