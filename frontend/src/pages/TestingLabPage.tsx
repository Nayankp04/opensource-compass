import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Terminal,
  TestTube2,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { aiService } from '../services/aiService';
import { githubService } from '../services/githubService';
import { extractErrorMessage } from '../services/api';

type TestingGuideResult = Awaited<ReturnType<typeof githubService.getTestingGuide>>;

const SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Groq API Key (gsk_)', regex: /gsk_[A-Za-z0-9]{20,}/ },
  { label: 'GitHub PAT (ghp_ / github_pat_)', regex: /(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/ },
  { label: 'OpenAI / Generic API Key (sk-)', regex: /sk-[A-Za-z0-9]{20,}/ },
  { label: 'Google / Firebase API Key (AIza)', regex: /AIza[0-9A-Za-z\-_]{25,}/ },
  { label: 'AWS Access Key (AKIA)', regex: /AKIA[0-9A-Z]{16}/ },
  { label: 'Private Key Block', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

const INITIAL_CHECKLIST = [
  { id: 'diff', label: 'Code changes reviewed locally', checked: false },
  { id: 'existing', label: 'Existing test suite executed locally', checked: false },
  { id: 'new-tests', label: 'New tests added for fixed bug or feature', checked: false },
  { id: 'build', label: 'Production build / lint check verified', checked: false },
  { id: 'secrets', label: 'Verified no API keys, tokens, or secrets in diff', checked: false },
  { id: 'docs', label: 'Documentation / README updated where needed', checked: false },
  { id: 'pr', label: 'Clear PR description & reproduction steps prepared', checked: false },
];

export function TestingLabPage() {
  const [searchParams] = useSearchParams();
  const [repoInput, setRepoInput] = useState(
    searchParams.get('repo') ? `https://github.com/${searchParams.get('repo')}` : ''
  );

  const [targetFilePath, setTargetFilePath] = useState('src/utils/parser.ts');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [generatedTests, setGeneratedTests] = useState('');
  const [coverageNotes, setCoverageNotes] = useState<string[]>([]);
  const [generatingTests, setGeneratingTests] = useState(false);

  const [testingGuide, setTestingGuide] = useState<TestingGuideResult | null>(null);
  const [loadingGuide, setLoadingGuide] = useState(false);

  const [errorTrace, setErrorTrace] = useState('');
  const [debugResult, setDebugResult] = useState<{
    rootCause: string;
    fixSteps: string[];
    suggestedPatch: string;
  } | null>(null);
  const [debugging, setDebugging] = useState(false);

  const [checklist, setChecklist] = useState(INITIAL_CHECKLIST);

  const [localTestStatus, setLocalTestStatus] = useState<'not-run' | 'passed' | 'failed'>('not-run');
  const [localPassedCount, setLocalPassedCount] = useState<string>('');
  const [localFailedCount, setLocalFailedCount] = useState<string>('');
  const [localNotes, setLocalNotes] = useState('');

  const secretMatches = useMemo(() => {
    const combined = `${codeSnippet}\n${errorTrace}`;
    return SECRET_PATTERNS.filter((p) => p.regex.test(combined)).map((p) => p.label);
  }, [codeSnippet, errorTrace]);

  const handleLoadTestingGuide = async () => {
    const trimmed = repoInput.trim();
    if (!trimmed) {
      toast.error('Enter a GitHub repository URL or owner/repo first.');
      return;
    }
    setLoadingGuide(true);
    try {
      const guide = await githubService.getTestingGuide(trimmed);
      setTestingGuide(guide);
      toast.success(`Inspected manifests for ${guide.repositoryFullName}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not inspect repository test manifests'));
    } finally {
      setLoadingGuide(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('repo')) {
      void handleLoadTestingGuide();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerateTestCases = async () => {
    if (!codeSnippet.trim()) {
      toast.error('Paste the proposed code change or function to generate test cases.');
      return;
    }
    setGeneratingTests(true);
    try {
      const cleanedRepo = repoInput
        .replace(/^https?:\/\/github\.com\//i, '')
        .replace(/\.git$/i, '')
        .trim();
      const res = await aiService.generateTests({
        repositoryFullName: cleanedRepo || 'custom/repository',
        filePath: targetFilePath.trim() || 'src/module.ts',
        code: codeSnippet,
        framework: testingGuide?.detectedEcosystem || undefined,
      });
      setGeneratedTests(res.testCode);
      setCoverageNotes(res.coverageNotes);
      toast.success('Generated relevant test cases for your proposed change');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to generate test cases'));
    } finally {
      setGeneratingTests(false);
    }
  };

  const handleDebugFailure = async () => {
    if (!errorTrace.trim()) {
      toast.error('Paste an error message, stack trace, or failed test output.');
      return;
    }
    setDebugging(true);
    try {
      const cleanedRepo = repoInput
        .replace(/^https?:\/\/github\.com\//i, '')
        .replace(/\.git$/i, '')
        .trim();
      const res = await aiService.debugCode({
        repositoryFullName: cleanedRepo || 'custom/repository',
        code: codeSnippet || '// Refer to attached stack trace',
        errorMessage: errorTrace,
      });
      setDebugResult({
        rootCause: res.rootCause,
        fixSteps: res.fixSteps,
        suggestedPatch: res.suggestedPatch,
      });
      toast.success('Analyzed failure output');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not analyze error trace'));
    } finally {
      setDebugging(false);
    }
  };

  const completedChecklist = checklist.filter((c) => c.checked).length;

  return (
    <DashboardLayout
      title="Testing Lab"
      subtitle="Pre-PR contribution validation: inspect manifest-verified test commands, draft test cases, debug failures, and scan for secrets."
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-[#292929] bg-[#111111] p-4 flex items-start gap-3 text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-[#F5F5F5]">
              Contribution Validation Workbench (Static Analysis &amp; Manifest-Verified Commands)
            </p>
            <p className="text-[#999999]">
              OpenSource Compass never executes untrusted remote repository code on the server. Commands shown below come directly from the repository&rsquo;s configuration files so you can run them locally.
            </p>
          </div>
        </div>

        <section className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#999999]" />
              Manifest-Verified Test Execution Guide
            </h2>
            <span className="text-[11px] text-[#737373]">
              Reads package.json, pyproject.toml, Cargo.toml, go.mod, and GitHub Actions
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="Paste GitHub repository URL (e.g. https://github.com/expressjs/express)"
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-xs text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
            />
            <Button size="sm" loading={loadingGuide} onClick={() => void handleLoadTestingGuide()}>
              Inspect Test Setup
            </Button>
          </div>

          {testingGuide && (
            <div className="space-y-3 pt-3 border-t border-[#292929]">
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="px-2.5 py-0.5 rounded-md bg-[#151515] border border-[#292929] text-[#F5F5F5] font-medium">
                  {testingGuide.detectedEcosystem}
                </span>
                {testingGuide.verifiedManifests.map((m) => (
                  <span key={m} className="px-2 py-0.5 rounded-md bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC] font-mono text-[11px]">
                    {m}
                  </span>
                ))}
                {testingGuide.ciWorkflowsDetected.map((wf) => (
                  <span key={wf} className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono text-[11px]">
                    CI: {wf}
                  </span>
                ))}
              </div>

              {testingGuide.verifiedCommands.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {testingGuide.verifiedCommands.map((cmd, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-[#151515] border border-[#292929] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F5F5F5]">{cmd.purpose}</span>
                        <span className="text-[10px] text-[#737373]">verified in {cmd.verifiedInFile}</span>
                      </div>
                      <code className="block font-mono text-[#CCCCCC] bg-[#080808] border border-[#292929] px-2.5 py-1.5 rounded">
                        {cmd.command}
                      </code>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-amber-300">
                  No standard test scripts were declared in the detected manifests.
                </p>
              )}

              {testingGuide.testFilesSample.length > 0 && (
                <p className="text-xs text-[#999999] font-mono">
                  Existing test files: {testingGuide.testFilesSample.slice(0, 6).join(', ')}
                </p>
              )}
            </div>
          )}
        </section>

        {secretMatches.length > 0 && (
          <div className="rounded-lg p-3.5 border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Potential secret detected:</strong> {secretMatches.join(', ')}. Remove credentials before committing!
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
            <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
              <TestTube2 className="w-4 h-4 text-[#999999]" />
              Test Case Generator
            </h2>
            <input
              value={targetFilePath}
              onChange={(e) => setTargetFilePath(e.target.value)}
              placeholder="Target file path (e.g. src/middleware/validate.ts)"
              className="w-full px-3 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-xs font-mono text-[#F5F5F5] placeholder-[#737373] outline-none"
            />
            <textarea
              rows={6}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="Paste your proposed code change or function..."
              className="w-full px-3 py-2.5 rounded-lg bg-[#080808] border border-[#292929] text-xs font-mono text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
            />
            <Button size="sm" loading={generatingTests} onClick={() => void handleGenerateTestCases()}>
              Generate Test Cases
            </Button>

            {generatedTests && (
              <div className="space-y-2 pt-3 border-t border-[#292929]">
                <pre className="p-3 rounded-lg bg-[#080808] border border-[#292929] text-xs font-mono overflow-x-auto max-h-56 text-[#CCCCCC]">
                  {generatedTests}
                </pre>
                {coverageNotes.length > 0 && (
                  <ul className="list-disc list-inside text-xs text-[#999999]">
                    {coverageNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
            <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
              <Bug className="w-4 h-4 text-rose-400" />
              Bug &amp; Test Failure Debugging
            </h2>
            <textarea
              rows={8}
              value={errorTrace}
              onChange={(e) => setErrorTrace(e.target.value)}
              placeholder="Paste error messages, stack traces, or failed test output..."
              className="w-full px-3 py-2.5 rounded-lg bg-[#080808] border border-[#292929] text-xs font-mono text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
            />
            <Button size="sm" variant="secondary" loading={debugging} onClick={() => void handleDebugFailure()}>
              Diagnose Failure Output
            </Button>

            {debugResult && (
              <div className="space-y-2 pt-3 border-t border-[#292929] text-xs">
                <p className="text-[#F5F5F5]">
                  <strong>Likely Cause:</strong> {debugResult.rootCause}
                </p>
                <ul className="list-disc list-inside space-y-1 text-[#999999]">
                  {debugResult.fixSteps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
                {debugResult.suggestedPatch && (
                  <pre className="p-3 rounded-lg bg-[#080808] border border-[#292929] font-mono overflow-x-auto max-h-44 text-[#CCCCCC]">
                    {debugResult.suggestedPatch}
                  </pre>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#292929]">
              <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                Pre-PR Validation Checklist
              </h2>
              <span className="text-xs font-mono text-[#CCCCCC]">
                {completedChecklist}/{checklist.length} ready
              </span>
            </div>
            <div className="space-y-2">
              {checklist.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2.5 p-2.5 rounded-md bg-[#151515] border border-[#292929] text-xs text-[#F5F5F5] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() =>
                      setChecklist((prev) =>
                        prev.map((c) => (c.id === item.id ? { ...c, checked: !c.checked } : c))
                      )
                    }
                    className="rounded accent-[#F5F5F5]"
                  />
                  <span className={item.checked ? 'line-through text-[#737373]' : ''}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
            <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2 pb-2 border-b border-[#292929]">
              <CheckCircle2 className="w-4 h-4 text-[#999999]" />
              Local Test Verification Summary
            </h2>
            <p className="text-xs text-[#999999]">
              After running verified commands locally, record your outcome before opening your pull request.
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <select
                value={localTestStatus}
                onChange={(e) => setLocalTestStatus(e.target.value as typeof localTestStatus)}
                className="px-3 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
              >
                <option value="not-run">Status: Not Run</option>
                <option value="passed">Status: Passed</option>
                <option value="failed">Status: Failed</option>
              </select>
              <input
                type="number"
                min={0}
                value={localPassedCount}
                onChange={(e) => setLocalPassedCount(e.target.value)}
                placeholder="Passed tests"
                className="px-3 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none"
              />
              <input
                type="number"
                min={0}
                value={localFailedCount}
                onChange={(e) => setLocalFailedCount(e.target.value)}
                placeholder="Failed tests"
                className="px-3 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none"
              />
            </div>
            <textarea
              rows={3}
              value={localNotes}
              onChange={(e) => setLocalNotes(e.target.value)}
              placeholder="Paste relevant local command output or edge-case notes for your PR description..."
              className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-[#292929] text-xs text-[#F5F5F5] placeholder-[#737373] outline-none"
            />
            <div className="p-3 rounded-lg bg-[#151515] border border-[#292929] text-xs flex items-center justify-between">
              <span className="text-[#CCCCCC]">
                Local Execution Status:{' '}
                <strong className="uppercase text-[#F5F5F5]">{localTestStatus}</strong>
                {localPassedCount !== '' && ` · ${localPassedCount} passed`}
                {localFailedCount !== '' && ` · ${localFailedCount} failed`}
              </span>
              <span className="text-[11px] text-[#737373]">Self-reported verification</span>
            </div>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
