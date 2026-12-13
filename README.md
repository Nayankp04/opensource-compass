# OpenSource Compass

**AI-Powered Personalized Open-Source Contribution and Development Assistant**

OpenSource Compass connects the entire open-source contribution workflow:

`UNDERSTAND DEVELOPER -> DISCOVER REPOSITORIES -> MATCH ISSUES -> UNDERSTAND CODE -> IMPLEMENT SOLUTION -> TEST CODE -> TRACK CONTRIBUTION`

## Features
- **GitHub Profile Intelligence**: Analyzes public GitHub repositories, languages, and topics while strictly separating observed evidence from declared and inferred skills.
- **Personalized Repository Discovery**: Searches real GitHub repositories and ranks them against your technical profile.
- **Smart Issue Finder**: Scores open GitHub issues with an explainable 5-factor heuristic formula (`0.35*Skill + 0.25*Complexity + 0.20*Interest + 0.10*Activity + 0.10*Experience`).
- **Repository-Aware RAG**: Indexes safe source files, redacts secrets, chunks functions/classes, and retrieves context via semantic vector embeddings (when configured) or lexical retrieval fallback.
- **AI Contribution Guide & 3-Panel Coding Workspace**: Generates 12-section contribution guides, explains code, suggests diffs, debugs errors, generates unit tests, and drafts PR descriptions with explicit developer review.
- **Contribution Tracker & Learning Path**: Tracks saved repos, bookmarked issues, contribution statuses, personal notes, and skill-gap learning paths.

## Quick Start
See [docs/setup-guide.md](docs/setup-guide.md) for local setup, environment variables, Firebase rules, and Vercel/Render deployment instructions.
