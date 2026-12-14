import { Request, Response } from 'express';
import { contributionRepository } from '../repositories/contributionRepository';
import { githubApiService } from '../services/github/githubApiService';
import { ContributionEffectivenessSummary, ContributionStatus } from '../types/models';
import { ApiError } from '../utils/ApiError';

function parseGitHubPrUrl(url: string): { owner: string; repo: string; prNumber: number } | null {
  const match = url.trim().match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i);
  if (!match) return null;
  const prNumber = Number(match[3]);
  if (!Number.isInteger(prNumber) || prNumber <= 0) return null;
  return { owner: match[1], repo: match[2], prNumber };
}

export const contributionController = {
  async list(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const [contributions, savedRepositories, savedIssues, savedResources] = await Promise.all([
      contributionRepository.listContributions(req.user.uid),
      contributionRepository.listSavedRepositories(req.user.uid),
      contributionRepository.listSavedIssues(req.user.uid),
      contributionRepository.listSavedResources(req.user.uid),
    ]);
    res.json({
      success: true,
      data: {
        contributions,
        savedRepositories,
        savedIssues,
        savedResources,
      },
    });
  },

  async getEffectiveness(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const contributions = await contributionRepository.listContributions(req.user.uid);

    const statusBreakdown: Record<ContributionStatus, number> = {
      Saved: 0,
      Planned: 0,
      'In Progress': 0,
      'PR Submitted': 0,
      Merged: 0,
      Closed: 0,
      Abandoned: 0,
    };

    let manualCount = 0;
    let githubVerifiedCount = 0;
    let prsSubmitted = 0;
    let manualPrsSubmitted = 0;
    let githubVerifiedOpenPrs = 0;
    let githubVerifiedClosedPrs = 0;
    let prsVerifiedMerged = 0;
    let testsPassedCount = 0;
    let testsFailedCount = 0;
    const testRates: number[] = [];
    const feedbackRatings: number[] = [];

    for (const c of contributions) {
      statusBreakdown[c.status] = (statusBreakdown[c.status] || 0) + 1;

      const isVerified = c.verificationSource === 'github-verified';
      if (isVerified) {
        githubVerifiedCount += 1;
        if (c.githubPrState === 'merged') prsVerifiedMerged += 1;
        else if (c.githubPrState === 'open') githubVerifiedOpenPrs += 1;
        else if (c.githubPrState === 'closed') githubVerifiedClosedPrs += 1;
      } else {
        manualCount += 1;
      }

      const hasPr =
        Boolean(c.pullRequestUrl) || c.status === 'PR Submitted' || c.status === 'Merged';
      if (hasPr) {
        prsSubmitted += 1;
        if (!isVerified) manualPrsSubmitted += 1;
      }

      if (c.testResultStatus === 'passed') testsPassedCount += 1;
      if (c.testResultStatus === 'failed') testsFailedCount += 1;
      if (typeof c.testPassRate === 'number' && Number.isFinite(c.testPassRate)) {
        testRates.push(c.testPassRate);
      }

      if (
        c.developerFeedback &&
        typeof c.developerFeedback.rating === 'number' &&
        Number.isFinite(c.developerFeedback.rating)
      ) {
        feedbackRatings.push(c.developerFeedback.rating);
      }
    }

    const totalVerifiedPrs = prsVerifiedMerged + githubVerifiedOpenPrs + githubVerifiedClosedPrs;
    const mergeRateVerified =
      totalVerifiedPrs > 0
        ? Math.round((prsVerifiedMerged / totalVerifiedPrs) * 1000) / 10
        : null;

    const avgTestPassRate =
      testRates.length > 0
        ? Math.round((testRates.reduce((a, b) => a + b, 0) / testRates.length) * 10) / 10
        : null;

    const avgFeedbackRating =
      feedbackRatings.length > 0
        ? Math.round((feedbackRatings.reduce((a, b) => a + b, 0) / feedbackRatings.length) * 100) /
          100
        : null;

    const summary: ContributionEffectivenessSummary = {
      totalAttempted: contributions.length,
      manualCount,
      githubVerifiedCount,
      prsSubmitted,
      manualPrsSubmitted,
      githubVerifiedOpenPrs,
      githubVerifiedClosedPrs,
      prsVerifiedMerged,
      mergeRateVerified,
      avgTestPassRate,
      testsPassedCount,
      testsFailedCount,
      feedbackCount: feedbackRatings.length,
      avgFeedbackRating,
      statusBreakdown,
      evidenceNote:
        githubVerifiedCount > 0
          ? `${githubVerifiedCount} contribution(s) verified directly against the GitHub Pull Requests API; ${manualCount} entry/entries are manually self-reported.`
          : 'All tracked entries are currently manually recorded. Add a Pull Request URL and run "Verify on GitHub" to record GitHub-verified outcomes.',
    };

    res.json({ success: true, data: summary });
  },

  async verifyGitHubPr(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const id = String(req.params.id);
    const existing = await contributionRepository.getContributionById(req.user.uid, id);
    if (!existing) throw ApiError.notFound('Contribution record not found');

    const prUrl = String(req.body?.pullRequestUrl || existing.pullRequestUrl || '').trim();
    if (!prUrl) {
      throw ApiError.badRequest('A GitHub Pull Request URL is required to verify PR outcome.');
    }

    const parsed = parseGitHubPrUrl(prUrl);
    if (!parsed) {
      throw ApiError.badRequest(
        'Invalid GitHub Pull Request URL. Expected format: https://github.com/owner/repo/pull/123'
      );
    }

    try {
      const pr = await githubApiService.getPullRequest(parsed.owner, parsed.repo, parsed.prNumber);
      const isMerged = Boolean(pr.merged_at);
      const prState: 'open' | 'closed' | 'merged' = isMerged
        ? 'merged'
        : pr.state === 'open'
          ? 'open'
          : 'closed';
      const nextStatus: ContributionStatus = isMerged
        ? 'Merged'
        : prState === 'open'
          ? 'PR Submitted'
          : 'Closed';

      const updated = await contributionRepository.updateContribution(req.user.uid, id, {
        pullRequestUrl: prUrl,
        status: nextStatus,
        verificationSource: 'github-verified',
        githubVerifiedAt: new Date().toISOString(),
        githubPrState: prState,
        githubVerificationNote: `Verified via GitHub API: PR #${parsed.prNumber} ("${pr.title || 'PR'}") is ${prState} by @${pr.user?.login || 'unknown'}.`,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub PR verification failed';
      await contributionRepository.updateContribution(req.user.uid, id, {
        pullRequestUrl: prUrl,
        verificationSource: 'manual',
        githubPrState: 'unverified',
        githubVerificationNote: `Verification attempted but failed (${msg}). Status remains manual.`,
      });
      throw err;
    }
  },

  async create(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const record = await contributionRepository.createContribution(req.user.uid, req.body);
    res.status(201).json({ success: true, data: record });
  },

  async update(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const updated = await contributionRepository.updateContribution(
      req.user.uid,
      String(req.params.id),
      req.body
    );
    if (!updated) throw ApiError.notFound('Contribution record not found');
    res.json({ success: true, data: updated });
  },

  async remove(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const deleted = await contributionRepository.deleteContribution(req.user.uid, String(req.params.id));
    if (!deleted) throw ApiError.notFound('Contribution record not found');
    res.json({ success: true, data: { deleted: true } });
  },

  async saveRepository(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const saved = await contributionRepository.saveRepository(req.user.uid, req.body);
    res.status(201).json({ success: true, data: saved });
  },

  async removeSavedRepository(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const removed = await contributionRepository.removeSavedRepository(req.user.uid, String(req.params.id));
    if (!removed) throw ApiError.notFound('Saved repository not found');
    res.json({ success: true, data: { deleted: true } });
  },

  async saveIssue(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const saved = await contributionRepository.saveIssue(req.user.uid, req.body);
    res.status(201).json({ success: true, data: saved });
  },

  async removeSavedIssue(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const removed = await contributionRepository.removeSavedIssue(req.user.uid, String(req.params.id));
    if (!removed) throw ApiError.notFound('Saved issue not found');
    res.json({ success: true, data: { deleted: true } });
  },

  async updateSavedRepository(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const updated = await contributionRepository.updateSavedRepository(
      req.user.uid,
      String(req.params.id),
      req.body
    );
    if (!updated) throw ApiError.notFound('Saved repository not found');
    res.json({ success: true, data: updated });
  },

  async updateSavedIssue(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const updated = await contributionRepository.updateSavedIssue(
      req.user.uid,
      String(req.params.id),
      req.body
    );
    if (!updated) throw ApiError.notFound('Saved issue not found');
    res.json({ success: true, data: updated });
  },

  async saveResource(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const saved = await contributionRepository.saveResource(req.user.uid, req.body);
    res.status(201).json({ success: true, data: saved });
  },

  async updateSavedResource(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const updated = await contributionRepository.updateSavedResource(
      req.user.uid,
      String(req.params.id),
      req.body
    );
    if (!updated) throw ApiError.notFound('Saved resource not found');
    res.json({ success: true, data: updated });
  },

  async removeSavedResource(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const removed = await contributionRepository.removeSavedResource(
      req.user.uid,
      String(req.params.id)
    );
    if (!removed) throw ApiError.notFound('Saved resource not found');
    res.json({ success: true, data: { deleted: true } });
  },
};
