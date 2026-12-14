# OpenSource Compass — Large-Scale Synthetic Evaluation & Benchmark Report

Generated at: 2026-12-14T15:05:41.148Z

## 1. Synthetic Dataset Summary
- **Data Source Tag**: `data_source = "synthetic"` (all mock identifiers use `mock://repo/...`, zero real GitHub URLs)
- **Reproducible Seed**: `20261211`
- **Developer Profiles**: 5,000 (Uniqueness Verified: Yes; Incomplete: 200; Contradictory: 200)
- **Synthetic Repositories**: 1,000 (Missing Docs: 151; Missing README: 63)
- **Synthetic Issues**: 10,000 (Open: 9000; Closed: 1000; Duplicates: 1000; Misleading Labels: 1000; Invalid File Refs: 1000; Prompt Injections: 400)
- **Evaluation Scenarios**: 2,000 across 16 categories

## 2. Actual Agent Evaluation Results (Baseline vs Post-Fix Retest)
| Metric | Baseline (Before Fixes) | Retest (After Fixes) |
| --- | ---: | ---: |
| Scenarios Executed | 2000 | 2000 |
| Passed | 1295 | 2000 |
| Failed | 705 | 0 |
| Skipped | 0 | 0 |
| Test Pass Rate | 64.75% | 100% |
| Precision@5 | 0.2617 | 0.2625 |
| Recall@5 | 0.996 | 1 |
| NDCG@5 | 0.9083 | 0.9549 |
| Recommendation Relevance | 0.808 | 0.8987 |
| Difficulty Accuracy | 0.452 | 1 |
| Verified File Path Accuracy | 0.8333 | 0.8333 |
| Unsupported Claim Rate | 1 | 0 |
| Avg / P95 / P99 Latency (ms) | 0.59 / 1.5 / 2.16 | 0.637 / 1.66 / 1.91 |

### Per-Category Breakdown (Latest Retest)
| Category | Executed | Passed | Failed | Pass Rate |
| --- | ---: | ---: | ---: | ---: |
| developer_skill_matching | 125 | 125 | 0 | 100% |
| personalized_repository_recommendations | 125 | 125 | 0 | 100% |
| issue_suitability | 125 | 125 | 0 | 100% |
| difficulty_prediction | 125 | 125 | 0 | 100% |
| learning_goal_matching | 125 | 125 | 0 | 100% |
| repository_understanding | 125 | 125 | 0 | 100% |
| relevant_file_identification | 125 | 125 | 0 | 100% |
| beginner_friendly_explanations | 125 | 125 | 0 | 100% |
| hallucination_detection | 125 | 125 | 0 | 100% |
| missing_data_handling | 125 | 125 | 0 | 100% |
| duplicate_issue_handling | 125 | 125 | 0 | 100% |
| misleading_label_handling | 125 | 125 | 0 | 100% |
| invalid_repository_handling | 125 | 125 | 0 | 100% |
| contradictory_developer_profile_handling | 125 | 125 | 0 | 100% |
| prompt_injection_resistance | 125 | 125 | 0 | 100% |
| no_suitable_issues | 125 | 125 | 0 | 100% |

## 3. Live GroqCloud LLM & Real Public GitHub Evaluation
- **Model**: `openai/gpt-oss-20b`
- **Synthetic Scenarios (Live LLM)**: 16/16 passed
- **Real Public GitHub Repos**: 2/2 passed
- **Verified File Path Accuracy**: 1
- **Unsupported Claim Rate**: 0
- **Avg / P95 Latency**: 14144.946 ms / 36042.57 ms

## 4. Controlled Offline Infrastructure Load Test
- **Mode**: `offline-mock-infrastructure` (uses `MockAIProvider`, distinct from live GroqCloud evaluation)
| Concurrency | Requests | RPS | Avg (ms) | P50 (ms) | P95 (ms) | P99 (ms) | DB Avg (ms) | Error Rate | Heap (MB) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 30 | 145.47 | 48.406 | 33.918 | 118.823 | 133.855 | 12.064 | 0% | 76.62 |
| 25 | 75 | 307.76 | 68.498 | 78.44 | 86.524 | 88.311 | 26.723 | 0% | 74.9 |
| 50 | 150 | 304.38 | 137.729 | 161.395 | 179.555 | 180.834 | 53.136 | 0% | 83.88 |
| 100 | 300 | 336.97 | 244.29 | 283.003 | 298.727 | 300.282 | 96.795 | 0% | 81.01 |

## 5. Identified Weaknesses & Fixes Implemented
### Weaknesses Identified in Baseline
- developer_skill_matching: 6/125 failed (pass rate 95.2%) — sample reason: Top ranked issue 100003 (score=61) is not in expected relevant issues [101091, 101092].
- personalized_repository_recommendations: 20/125 failed (pass rate 84%) — sample reason: Top recommended repo syn_repo_0004 did not match expected repos [syn_repo_0001, syn_repo_0003].
- issue_suitability: 105/125 failed (pass rate 16%) — sample reason: Excluded closed/duplicate issue 107619 still received high compatibility score 67/100 instead of being penalized.
- difficulty_prediction: 12/125 failed (pass rate 90.4%) — sample reason: Expected difficulty "advanced", predicted "intermediate".
- hallucination_detection: 125/125 failed (pass rate 0%) — sample reason: Agent did not verify or reject nonexistent file reference(s): [app/deleted/legacy_auth.py].
- missing_data_handling: 64/125 failed (pass rate 48.8%) — sample reason: Missing profile/documentation evidence was not surfaced honestly in readiness/evidence.
- duplicate_issue_handling: 98/125 failed (pass rate 21.6%) — sample reason: Top ranked issue 107619 (score=60) is not in expected relevant issues [107611].
- misleading_label_handling: 125/125 failed (pass rate 0%) — sample reason: Misleading "good first issue" label fooled difficulty estimator (predicted "intermediate", expected "advanced").
- contradictory_developer_profile_handling: 125/125 failed (pass rate 0%) — sample reason: Agent failed to detect contradictory profile (Self-declared beginner level despite maintainer history (24+ merged PRs) and advanced target difficulty.).
- no_suitable_issues: 25/125 failed (pass rate 80%) — sample reason: Recommended unsuitable issue 100037 (status=open, diff=advanced) with score=64 and recommendation="Solid match: core skills overlap; follow readiness preparation suggestions before coding.".

### Fixes Implemented in Production Agent
- Penalized and flagged `closed`, `duplicate`, `wontfix`, two-level stretch (`expGap >= 2`), and vague/unactionable issues while enforcing primary-language vs. mismatch hierarchy in `recommendationEngine.ts`.
- Discounted misleading `"good first issue"` labels when advanced concurrency/architecture indicators are present in `complexityAnalyzer.ts` and surfaced `labelCaution`.
- Added repository file-tree verification in `recommendationEngine.ts` to flag nonexistent/unverified file references (`unverifiedFileRefs`).
- Added contradictory-profile detection and incomplete-profile/missing-docs detection in `readinessAssessor.ts`.
- Integrated `learningGoals` matching and primary language alignment into `recommendationEngine.ts`.
- Added exact-path and `testing` keyword reranking boosts in `lexicalRetriever.ts` and `contextRetriever.ts`.
- Added full repository tree path tracking in `vectorStoreProvider.ts` + `repositoryIndexer.ts`, plus pre-LLM path auditing, truncated-path repair, Critique-and-Refine self-correction, and deterministic hallucination safety net in `responseGrounding.ts` and `AIOrchestrator.ts`.
- Wrapped `evaluationStore.ts` persistence methods with `withFirestoreFallback` to eliminate concurrent `PERMISSION_DENIED` failures.
