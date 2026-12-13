# Firestore Database Schema

## Collections

1. **`users/{uid}`**
   - `uid`, `githubId`, `displayName`, `email`, `avatar`, `githubUsername`, `githubProfileUrl`, `authProvider`, `grantedScopes[]`, `createdAt`, `updatedAt`

2. **`developer_profiles/{uid}`** (also mirrored cleanly from legacy `developerProfiles`)
   - `uid`, `githubUsername`, `developerLevel`, `primaryLanguages[]`, `secondaryLanguages[]`, `programmingLanguages[]`, `frameworks[]`, `technologies[]`, `databases[]`, `skills[]`, `confirmedSkills[]`, `probableSkills[]`, `selfReportedSkills[]`, `unknownSkills[]`, `skillGaps[]`, `interests[]`, `preferredCategories[]`, `preferredDifficulty`, `experienceLevel`, `recommendedDifficulty`, `projectExperience[]`, `contributionExperience`, `analysisConfidence`, `evidence[]`, `unavailableData[]`, `aiSummary`, `sourceDataTimestamp`, `profileVersion`, `analysisStatus`, `profileLastAnalyzedAt`, `onboardingCompleted`

3. **`agent_conversations/{documentId}`**
   - `documentId`, `uid`, `repositoryFullName`, `issueNumber?`, `action`, `promptSummary`, `responseSummary`, `modelUsed`, `createdAt`

4. **`repository_indexes/{repositoryId}`**
   - Stores RAG repository index status metadata only (`repositoryId`, `repositoryFullName`, `branch`, `status`, `retrievalMode`, `indexedFiles`, `totalChunks`, `exclusionBreakdown`, `indexedAt`, `files[]`). Vector embeddings and chunks live outside Firestore.

5. **`savedRepositories/{documentId}`**
   - `documentId`, `uid`, `repositoryId`, `fullName`, `description`, `language`, `stars`, `repositoryUrl`, `createdAt`

6. **`savedIssues/{documentId}`**
   - `documentId`, `uid`, `issueId`, `issueNumber`, `repositoryName`, `issueTitle`, `issueUrl`, `requiredSkills[]`, `matchScore`, `status`, `createdAt`

7. **`contributions/{documentId}`**
   - `documentId`, `uid`, `repositoryName`, `issueNumber`, `issueTitle`, `issueUrl`, `pullRequestUrl`, `status`, `verificationSource`, `githubVerifiedAt`, `githubPrState`, `testResultStatus`, `testPassRate`, `developerFeedback`, `notes`, `createdAt`, `updatedAt`

8. **`learningPaths/{documentId}`**
   - `documentId`, `uid`, `skillName`, `priority`, `level`, `reasonToLearn`, `suggestedTopics[]`, `relatedIssues[]`, `progress`, `resources[]`

9. **`notifications/{documentId}`**
   - `documentId`, `uid`, `title`, `description`, `read`, `createdAt`

10. **Reserved Research Rules / Ownership**
    - Security rules in `firebase/firestore.rules` enforce owner-only read/write where `uid == request.auth.uid`, and backend-only writes for `repository_indexes`.
    - GitHub OAuth access tokens are encrypted on the backend server only and are never written to client-readable documents or exposed to browser JavaScript.
