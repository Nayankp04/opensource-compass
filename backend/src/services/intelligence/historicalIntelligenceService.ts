import { HistoricalIssueEvidence } from '../../types/models';
import { githubApiService } from '../github/githubApiService';
import { extractSkillsFromText } from './skillExtractor';

function categorizeChangedFile(filePath: string): 'tests' | 'docs' | 'config' | 'source' {
  const lower = filePath.toLowerCase();
  if (/(^|\/)(test|tests|spec|__tests__|e2e)(\/|$)|\.(test|spec)\./i.test(lower)) {
    return 'tests';
  }
  if (/\.md$|^(docs|documentation)\//i.test(lower)) {
    return 'docs';
  }
  if (/\.(json|ya?ml|toml|ini|lock)$|dockerfile|^\.github\//i.test(lower)) {
    return 'config';
  }
  return 'source';
}

function extractLinkedIssueNumbers(text: string): number[] {
  const matches = text.matchAll(/(?:fix(?:es|ed)?|close[sd]?|resolve[sd]?|ref)?\s*#(\d+)/gi);
  const nums = new Set<number>();
  for (const m of matches) {
    const num = Number(m[1]);
    if (Number.isInteger(num) && num > 0) nums.add(num);
  }
  return Array.from(nums);
}

function extractDiscussionInsight(commentBody: string, sourceLabel: string): string | null {
  const clean = commentBody.replace(/\s+/g, ' ').trim();
  if (clean.length < 25) return null;

  const fileMention = clean.match(/[a-zA-Z0-9_./-]+\.(ts|tsx|js|jsx|py|go|rs|java|rb|php|cs|cpp|md|ya?ml)/);
  const hasActionableKeyword = /(reproduc|workar|root cause|caused by|fix|check|test|pr #|commit|stack|error|exception)/i.test(clean);

  if (fileMention || hasActionableKeyword) {
    return `${sourceLabel}: ${clean.slice(0, 180)}${clean.length > 180 ? '...' : ''}`;
  }
  return null;
}

export const historicalIntelligenceService = {
  async analyzeRepositoryHistory(
    owner: string,
    repo: string,
    options: { maxClosedIssues?: number; maxMergedPrs?: number; targetIssueNumber?: number } = {}
  ): Promise<HistoricalIssueEvidence> {
    const fullName = `${owner}/${repo}`;
    const missingEvidence: string[] = [];

    const [closedRaw, closedPrsRaw, targetIssueComments] = await Promise.all([
      githubApiService
        .getRepositoryIssues(owner, repo, {
          state: 'closed',
          perPage: options.maxClosedIssues || 12,
        })
        .catch(() => {
          missingEvidence.push('Closed issues could not be retrieved from GitHub API.');
          return [] as Record<string, any>[];
        }),
      githubApiService
        .getPullRequests(owner, repo, 'closed', options.maxMergedPrs || 8)
        .catch(() => {
          missingEvidence.push('Closed/merged pull requests could not be retrieved from GitHub API.');
          return [] as Record<string, any>[];
        }),
      options.targetIssueNumber
        ? githubApiService
            .getIssueComments(owner, repo, options.targetIssueNumber)
            .catch(() => {
              missingEvidence.push(`Target issue #${options.targetIssueNumber} discussion comments could not be retrieved.`);
              return [] as Record<string, any>[];
            })
        : Promise.resolve([] as Record<string, any>[]),
    ]);

    const mergedPrs = closedPrsRaw.filter((pr: Record<string, any>) => Boolean(pr.merged_at)).slice(0, 5);
    if (closedRaw.length === 0 && !missingEvidence.some((m) => m.includes('Closed issues'))) {
      missingEvidence.push('No closed issues found in recent repository history.');
    }
    if (mergedPrs.length === 0 && !missingEvidence.some((m) => m.includes('pull requests'))) {
      missingEvidence.push('No recently merged pull requests found to inspect changed files.');
    }

    const skillCounts = new Map<string, number>();
    const pathCounts = new Map<string, number>();
    const changeCategories: Record<string, number> = {
      source: 0,
      tests: 0,
      docs: 0,
      config: 0,
    };
    const resolutionDurationsHours: number[] = [];
    const discussionInsights: string[] = [];
    let issueDiscussionsAnalyzed = 0;

    // Analyze target issue discussion comments if present
    for (const comment of targetIssueComments.slice(0, 6)) {
      issueDiscussionsAnalyzed += 1;
      const body = String(comment.body || '');
      const extracted = extractSkillsFromText(body);
      for (const s of extracted.allSkills) {
        skillCounts.set(s, (skillCounts.get(s) || 0) + 1);
      }
      const insight = extractDiscussionInsight(body, `Issue #${options.targetIssueNumber} comment`);
      if (insight) discussionInsights.push(insight);
    }

    // Fetch comments on up to 3 top closed issues for historical resolution discussion context
    const closedCommentMap = new Map<number, Record<string, any>[]>();
    await Promise.all(
      closedRaw.slice(0, 3).map(async (item: Record<string, any>) => {
        if (!item.number || (item.comments ?? 0) === 0) return;
        const comments = await githubApiService.getIssueComments(owner, repo, item.number).catch(() => []);
        if (comments.length > 0) {
          closedCommentMap.set(item.number, comments);
        }
      })
    );

    // Inspect merged PRs first so we can link PRs back to closed issues
    const sampleMergedPrs: HistoricalIssueEvidence['sampleMergedPrs'] = [];
    const issueToPrMap = new Map<number, number>();

    for (const pr of mergedPrs) {
      const files = await githubApiService.getPullRequestFiles(owner, repo, pr.number).catch(() => []);
      const changedFiles = files.map((f: { filename: string }) => f.filename);
      let additions = 0;
      let deletions = 0;

      for (const f of files) {
        additions += f.additions || 0;
        deletions += f.deletions || 0;
        const folder = f.filename.includes('/') ? f.filename.split('/').slice(0, 2).join('/') : f.filename;
        pathCounts.set(folder, (pathCounts.get(folder) || 0) + 1);
        const cat = categorizeChangedFile(f.filename);
        changeCategories[cat] = (changeCategories[cat] || 0) + 1;
      }

      const linkedIssueNumbers = extractLinkedIssueNumbers(`${pr.title || ''} ${pr.body || ''}`);
      for (const issueNum of linkedIssueNumbers) {
        if (!issueToPrMap.has(issueNum)) {
          issueToPrMap.set(issueNum, pr.number);
        }
      }

      const prSkills = extractSkillsFromText(`${pr.title || ''} ${pr.body || ''} ${changedFiles.join(' ')}`);
      for (const s of prSkills.allSkills) {
        skillCounts.set(s, (skillCounts.get(s) || 0) + 1);
      }

      sampleMergedPrs.push({
        number: pr.number,
        title: pr.title || `PR #${pr.number}`,
        htmlUrl: pr.html_url || `https://github.com/${fullName}/pull/${pr.number}`,
        mergedAt: pr.merged_at,
        changedFiles,
        additions,
        deletions,
        linkedIssueNumbers,
      });
    }

    const sampleResolvedIssues = closedRaw.slice(0, 6).map((item: Record<string, any>) => {
      const labels = Array.isArray(item.labels)
        ? item.labels.map((l: any) => (typeof l === 'string' ? l : l?.name)).filter(Boolean)
        : [];
      const comments = closedCommentMap.get(item.number) || [];
      let commentText = '';
      for (const c of comments.slice(0, 4)) {
        issueDiscussionsAnalyzed += 1;
        const body = String(c.body || '');
        commentText += ` ${body}`;
        const insight = extractDiscussionInsight(body, `Closed #${item.number}`);
        if (insight && discussionInsights.length < 6) {
          discussionInsights.push(insight);
        }
      }

      const extracted = extractSkillsFromText(
        `${item.title || ''} ${item.body || ''} ${labels.join(' ')} ${commentText}`
      );
      for (const s of extracted.allSkills) {
        skillCounts.set(s, (skillCounts.get(s) || 0) + 1);
      }

      if (item.created_at && item.closed_at) {
        const hrs =
          (new Date(item.closed_at).getTime() - new Date(item.created_at).getTime()) / 3600000;
        if (hrs >= 0 && Number.isFinite(hrs)) {
          resolutionDurationsHours.push(hrs);
        }
      }

      return {
        number: item.number,
        title: item.title || `Issue #${item.number}`,
        htmlUrl: item.html_url || `https://github.com/${fullName}/issues/${item.number}`,
        closedAt: item.closed_at || item.updated_at || '',
        labels,
        extractedSkills: extracted.allSkills,
        commentCount: item.comments ?? comments.length,
        linkedPrNumber: issueToPrMap.get(item.number) ?? null,
      };
    });

    if (issueDiscussionsAnalyzed === 0) {
      missingEvidence.push('No issue discussion comments were available across inspected issues.');
    }

    const recurringSkills = Array.from(skillCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill]) => skill);

    const recurringModifiedPaths = Array.from(pathCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([path]) => path);

    const resolutionPatterns: string[] = [];
    if (recurringModifiedPaths.length > 0) {
      resolutionPatterns.push(
        `Recent merged PRs frequently modify: ${recurringModifiedPaths.slice(0, 4).join(', ')}.`
      );
    }
    if (sampleMergedPrs.length > 0) {
      const avgFiles =
        Math.round(
          (sampleMergedPrs.reduce((sum, pr) => sum + pr.changedFiles.length, 0) /
            sampleMergedPrs.length) *
            10
        ) / 10;
      resolutionPatterns.push(
        `Merged PRs touch an average of ${avgFiles} file(s) (${changeCategories.source} source, ${changeCategories.tests} test, ${changeCategories.docs} docs, ${changeCategories.config} config changes).`
      );
    }
    const prsWithTests = sampleMergedPrs.filter((pr) =>
      pr.changedFiles.some((f) => categorizeChangedFile(f) === 'tests')
    ).length;
    if (prsWithTests > 0) {
      resolutionPatterns.push(
        `${prsWithTests}/${sampleMergedPrs.length} inspected merged PRs include test updates alongside implementation changes.`
      );
    }
    if (recurringSkills.length > 0) {
      resolutionPatterns.push(
        `Recurring technical skills across historical issues & PRs: ${recurringSkills.slice(0, 5).join(', ')}.`
      );
    }

    const averageResolutionHours =
      resolutionDurationsHours.length > 0
        ? Math.round(
            (resolutionDurationsHours.reduce((a, b) => a + b, 0) /
              resolutionDurationsHours.length) *
              10
          ) / 10
        : null;

    return {
      repositoryFullName: fullName,
      evidenceAvailable:
        sampleResolvedIssues.length > 0 || sampleMergedPrs.length > 0 || issueDiscussionsAnalyzed > 0,
      closedIssuesAnalyzed: sampleResolvedIssues.length,
      issueDiscussionsAnalyzed,
      mergedPullRequestsAnalyzed: sampleMergedPrs.length,
      recurringSkills,
      recurringModifiedPaths,
      resolutionPatterns,
      discussionInsights,
      changeCategories,
      averageResolutionHours,
      sampleResolvedIssues,
      sampleMergedPrs,
      missingEvidence,
    };
  },
};
