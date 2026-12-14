import { Request, Response } from 'express';
import { githubApiService } from '../services/github/githubApiService';
import { repositoryService } from '../services/github/repositoryService';
import { issueService } from '../services/github/issueService';
import { recommendationEngine } from '../services/intelligence/recommendationEngine';
import { profileRepository } from '../repositories/profileRepository';
import { isAllowedSourceFile } from '../services/rag/codeChunker';
import { historicalIntelligenceService } from '../services/intelligence/historicalIntelligenceService';
import {
  parseGitHubRepoInput,
  repoIntelligenceAnalyzer,
} from '../services/github/repoIntelligenceAnalyzer';

export const githubController = {
  async getProfile(req: Request, res: Response) {
    const profile = await repositoryService.getProfile(String(req.params.username));
    res.json({ success: true, data: profile });
  },

  async getUserRepositories(req: Request, res: Response) {
    const page = Number(req.query.page) || 1;
    const perPage = Number(req.query.perPage) || 20;
    const repos = await repositoryService.getUserRepositories(String(req.params.username), page, perPage);
    res.json({ success: true, data: repos });
  },

  async getRepository(req: Request, res: Response) {
    const details = await repositoryService.getRepositoryDetails(
      String(req.params.owner),
      String(req.params.repo)
    );
    const devProfile = req.user ? await profileRepository.getByUid(req.user.uid) : null;
    details.repository = recommendationEngine.scoreRepository(details.repository, devProfile);
    res.json({ success: true, data: details });
  },

  async getRepositoryIssues(req: Request, res: Response) {
    const owner = String(req.params.owner);
    const repo = String(req.params.repo);
    const [issues, devProfile] = await Promise.all([
      issueService.getRepositoryIssues(owner, repo, {
        state: (req.query.state as 'open' | 'closed' | 'all') || 'open',
        labels: req.query.labels ? String(req.query.labels) : undefined,
        page: Number(req.query.page) || 1,
        perPage: Number(req.query.perPage) || 20,
      }),
      req.user ? profileRepository.getByUid(req.user.uid) : Promise.resolve(null),
    ]);

    const scored = issues.map((issue) => ({
      ...issue,
      match: recommendationEngine.scoreIssue(issue, devProfile),
    }));
    res.json({ success: true, data: scored });
  },

  async getIssueDetails(req: Request, res: Response) {
    const owner = String(req.params.owner);
    const repo = String(req.params.repo);
    const issueNumber = Number(req.params.issueNumber);
    const ctx = await issueService.getIssueWithContext(owner, repo, issueNumber);

    const [devProfile, historicalEvidence] = await Promise.all([
      req.user ? profileRepository.getByUid(req.user.uid) : Promise.resolve(null),
      historicalIntelligenceService
        .analyzeRepositoryHistory(owner, repo, {
          maxClosedIssues: 8,
          maxMergedPrs: 5,
          targetIssueNumber: issueNumber,
        })
        .catch(() => null),
    ]);

    const discussionText = ctx.comments.map((c) => c.body).join('\n');
    ctx.issue.match = recommendationEngine.scoreIssue(
      ctx.issue,
      devProfile,
      undefined,
      historicalEvidence,
      { discussionText }
    );

    res.json({
      success: true,
      data: {
        ...ctx,
        historicalEvidence,
      },
    });
  },

  async searchRepositories(req: Request, res: Response) {
    const result = await repositoryService.searchRepositories({
      query: req.query.q ? String(req.query.q) : undefined,
      language: req.query.language ? String(req.query.language) : undefined,
      topic: req.query.topic ? String(req.query.topic) : undefined,
      minStars: req.query.minStars ? Number(req.query.minStars) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      activity: (req.query.activity as 'active' | 'recent' | 'any') || 'any',
      page: Number(req.query.page) || 1,
      perPage: Number(req.query.perPage) || 15,
    });

    const devProfile = req.user ? await profileRepository.getByUid(req.user.uid) : null;
    let ranked = result.repositories
      .map((repo) => recommendationEngine.scoreRepository(repo, devProfile))
      .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));

    const difficultyFilter = req.query.difficulty ? String(req.query.difficulty) : undefined;
    if (difficultyFilter && difficultyFilter !== 'all') {
      ranked = ranked.filter((r) => r.recommendationDetails?.estimatedComplexity === difficultyFilter);
    }

    res.json({
      success: true,
      data: {
        totalCount: result.totalCount,
        isDemoFallback: result.isDemoFallback,
        repositories: ranked,
      },
    });
  },

  async searchIssues(req: Request, res: Response) {
    const result = await issueService.searchIssues({
      query: req.query.q ? String(req.query.q) : undefined,
      language: req.query.language ? String(req.query.language) : undefined,
      repository: req.query.repository ? String(req.query.repository) : undefined,
      label: req.query.label ? String(req.query.label) : undefined,
      goodFirstIssue: req.query.goodFirstIssue === 'true',
      helpWanted: req.query.helpWanted === 'true',
      page: Number(req.query.page) || 1,
      perPage: Number(req.query.perPage) || 15,
    });

    const devProfile = req.user ? await profileRepository.getByUid(req.user.uid) : null;
    let scored = result.issues.map((issue) => ({
      ...issue,
      match: recommendationEngine.scoreIssue(issue, devProfile),
    }));

    const difficultyFilter = req.query.difficulty ? String(req.query.difficulty) : undefined;
    if (difficultyFilter && difficultyFilter !== 'all') {
      scored = scored.filter((i) => i.match?.estimatedDifficulty === difficultyFilter);
    }

    const requiredSkill = req.query.requiredSkill ? String(req.query.requiredSkill).toLowerCase() : undefined;
    if (requiredSkill) {
      scored = scored.filter((i) =>
        i.match?.requiredSkills.some((s) => s.toLowerCase().includes(requiredSkill))
      );
    }

    scored.sort((a, b) => (b.match?.overallScore || 0) - (a.match?.overallScore || 0));

    res.json({
      success: true,
      data: {
        totalCount: result.totalCount,
        isDemoFallback: result.isDemoFallback,
        issues: scored,
      },
    });
  },

  async getPullRequests(req: Request, res: Response) {
    const prs = await githubApiService.getPullRequests(
      String(req.params.owner),
      String(req.params.repo),
      (req.query.state as 'open' | 'closed' | 'all') || 'all',
      Number(req.query.perPage) || 15
    );
    res.json({
      success: true,
      data: prs.map((pr) => ({
        id: pr.id,
        number: pr.number,
        title: pr.title,
        state: pr.state,
        mergedAt: pr.merged_at,
        htmlUrl: pr.html_url,
        user: pr.user?.login || 'unknown',
        createdAt: pr.created_at,
      })),
    });
  },

  async getRepositoryTree(req: Request, res: Response) {
    const owner = String(req.params.owner);
    const repo = String(req.params.repo);
    let branch = req.query.branch ? String(req.query.branch) : '';
    if (!branch) {
      const repoMeta = await githubApiService.getRepository(owner, repo);
      branch = repoMeta.default_branch || 'main';
    }
    const treeData = await githubApiService.getRepositoryTree(owner, repo, branch);
    const safeFiles = treeData.tree
      .filter((item) => item.type === 'blob' && isAllowedSourceFile(item.path, item.size).allowed)
      .slice(0, 150);

    res.json({
      success: true,
      data: {
        branch,
        truncated: treeData.truncated,
        files: safeFiles,
      },
    });
  },

  async getRepositoryFile(req: Request, res: Response) {
    const owner = String(req.params.owner);
    const repo = String(req.params.repo);
    const filePath = String(req.query.path || '');
    const branch = req.query.branch ? String(req.query.branch) : undefined;
    const content = await githubApiService.getFileContent(owner, repo, filePath, branch);
    res.json({
      success: true,
      data: {
        path: filePath,
        content,
      },
    });
  },

  async getHistoricalIntelligence(req: Request, res: Response) {
    const owner = String(req.params.owner);
    const repo = String(req.params.repo);
    const evidence = await historicalIntelligenceService.analyzeRepositoryHistory(owner, repo);
    res.json({ success: true, data: evidence });
  },

  async analyzeRepositoryUrl(req: Request, res: Response) {
    const urlInput = String(req.body?.url || req.body?.repository || '');
    const { owner, repo } = parseGitHubRepoInput(urlInput);

    const [details, issues, devProfile] = await Promise.all([
      repositoryService.getRepositoryDetails(owner, repo),
      issueService.getRepositoryIssues(owner, repo, { state: 'open', perPage: 15 }).catch(() => []),
      req.user ? profileRepository.getByUid(req.user.uid) : Promise.resolve(null),
    ]);

    const scoredRepository = recommendationEngine.scoreRepository(details.repository, devProfile);
    const scoredIssues = issues
      .map((iss) => ({
        ...iss,
        repositoryLanguage: scoredRepository.language,
        repositoryTopics: scoredRepository.topics,
        match: recommendationEngine.scoreIssue(
          { ...iss, repositoryLanguage: scoredRepository.language, repositoryTopics: scoredRepository.topics },
          devProfile
        ),
      }))
      .sort((a, b) => (b.match?.overallScore || 0) - (a.match?.overallScore || 0));

    res.json({
      success: true,
      data: {
        repository: scoredRepository,
        issues: scoredIssues,
      },
    });
  },

  async getRepositoryQualityIntelligence(req: Request, res: Response) {
    const urlInput = String(req.body?.url || req.body?.repository || '');
    const report = await repoIntelligenceAnalyzer.analyzeRepositoryQuality(urlInput);
    res.json({ success: true, data: report });
  },

  async getRepositoryTestingGuide(req: Request, res: Response) {
    const urlInput = String(req.body?.url || req.body?.repository || '');
    const guide = await repoIntelligenceAnalyzer.extractTestingGuide(urlInput);
    res.json({ success: true, data: guide });
  },
};
