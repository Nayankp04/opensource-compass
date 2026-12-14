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

  // A. Test Case Generator
  const [targetFilePath, setTargetFilePath] = useState('src/utils/parser.ts');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [generatedTests, setGeneratedTests] = useState('');
  const [coverageNotes, setCoverageNotes] = useState<string[]>([]);
  const [generatingTests, setGeneratingTests] = useState(false);

  // B. Verified Test Execution Guide
  const [testingGuide, setTestingGuide] = useState<TestingGuideResult | null>(null);
  const [loadingGuide, setLoadingGuide] = useState(false);

  // C. Bug Debugging
  const [errorTrace, setErrorTrace] = useState('');
  const [debugResult, setDebugResult] = useState<{
    rootCause: string;
    fixSteps: string[];
    suggestedPatch: string;
  } | null>(null);
  const [debugging, setDebugging] = useState(false);

  // D. Validation Checklist & Secret Scanner
  const [checklist, setChecklist] = useState(INITIAL_CHECKLIST);

  // E. Local Test Results Log (honest self-recorded verification)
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
      subtitle="Practical pre-PR contribution validation: inspect verified test commands, draft test cases, debug failures, scan for accidental secrets, and prepare your PR checklist."
    >
      <div className="space-y-6">
        {/* Security & Sandbox Transparency Banner */}
        <div className="glass-card rounded-3xl p-4 border-amber-500/35 flex items-start gap-3 text-xs">
          <ShieldCheck className="w-5 h-5 text-[#FFB347] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-[#FFB347]">
              Contribution Validation Workbench (Static Analysis &amp; Manifest-Verified Commands)
            </p>
            <p className="text-[#64748B] dark:text-slate-300">
              For security, OpenSource Compass never downloads and executes arbitrary remote repository code on the production server. Commands shown below are extracted directly from the repository&rsquo;s configuration files so you can run them safely in your local environment.
            </p>
          </div>
        </div>

        {/* B. Test Execution Guide */}
        <section className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#FFB347]" />
              B. Manifest-Verified Test Execution Guide
            </h2>
            <span className="text-[11px] text-[#64748B] dark:text-slate-400">
              Reads package.json, pyproject.toml, Cargo.toml, go.mod, and GitHub Actions
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="Paste GitHub repository URL (e.g. https://github.com/expressjs/express)"
              className="flex-1 px-4 py-2.5 rounded-2xl reading-surface text-sm outline-none focus:border-[#FFB347]"
            />
            <Button loading={loadingGuide} onClick={() => void handleLoadTestingGuide()}>
              Inspect Test Setup
            </Button>
          </div>

          {testingGuide && (
            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-[#F07D24]/15 text-[#FFB347] font-bold">
                  {testingGuide.detectedEcosystem}
                </span>
                {testingGuide.verifiedManifests.map((m) => (
                  <span key={m} className="px-2.5 py-0.5 rounded-full reading-surface font-mono">
                    {m}
                  </span>
                ))}
                {testingGuide.ciWorkflowsDetected.map((wf) => (
                  <span key={wf} className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono">
                    CI: {wf}
                  </span>
                ))}
              </div>

              {testingGuide.verifiedCommands.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {testingGuide.verifiedCommands.map((cmd, idx) => (
                    <div key={idx} className="p-3 rounded-2xl reading-surface space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{cmd.purpose}</span>
                        <span className="text-[10px] text-[#64748B]">verified in {cmd.verifiedInFile}</span>
                      </div>
                      <code className="block font-mono text-[#FFB347] bg-black/30 px-2.5 py-1.5 rounded-lg">
                        {cmd.command}
                      </code>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-amber-300">
                  No standard test scripts were declared in the detected manifests. Inspect repository documentation before running commands.
                </p>
              )}

              {testingGuide.testFilesSample.length > 0 && (
                <p className="text-xs text-[#64748B] dark:text-slate-300 font-mono">
                  Existing test files: {testingGuide.testFilesSample.slice(0, 6).join(', ')}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Secret Scan Alert */}
        {secretMatches.length > 0 && (
          <div className="glass-card rounded-2xl p-4 border-rose-500/50 bg-rose-500/10 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Potential secret detected in pasted code:</strong> {secretMatches.join(', ')}. Remove credentials before committing or submitting a pull request!
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* A. Test Case Generator */}
          <section className="glass-card rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <TestTube2 className="w-4 h-4 text-[#FFB347]" />
              A. Test Case Generator
            </h2>
            <input
              value={targetFilePath}
              onChange={(e) => setTargetFilePath(e.target.value)}
              placeholder="Target file path (e.g. src/middleware/validate.ts)"
              className="w-full px-3 py-2 rounded-xl reading-surface text-xs font-mono outline-none"
            />
            <textarea
              rows={6}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="Paste your proposed code change or function..."
              className="w-full px-3 py-2.5 rounded-2xl reading-surface text-xs font-mono outline-none focus:border-[#FFB347]"
            />
            <Button loading={generatingTests} onClick={() => void handleGenerateTestCases()}>
              Generate Test Cases
            </Button>

            {generatedTests && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <pre className="p-3 rounded-2xl bg-black/50 text-xs font-mono overflow-x-auto max-h-56 text-[#F4EFE8]">
                  {generatedTests}
                </pre>
                {coverageNotes.length > 0 && (
                  <ul className="list-disc list-inside text-xs text-[#64748B] dark:text-slate-300">
                    {coverageNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* C. Bug Debugging */}
          <section className="glass-card rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Bug className="w-4 h-4 text-rose-400" />
              C. Bug &amp; Test Failure Debugging
            </h2>
            <textarea
              rows={8}
              value={errorTrace}
              onChange={(e) => setErrorTrace(e.target.value)}
              placeholder="Paste error messages, stack traces, or failed test output..."
              className="w-full px-3 py-2.5 rounded-2xl reading-surface text-xs font-mono outline-none focus:border-[#FFB347]"
            />
            <Button variant="secondary" loading={debugging} onClick={() => void handleDebugFailure()}>
              Diagnose Failure Output
            </Button>

            {debugResult && (
              <div className="space-y-2 pt-2 border-t border-white/10 text-xs">
                <p>
                  <strong className="text-[#FFB347]">Likely Cause:</strong> {debugResult.rootCause}
                </p>
                <ul className="list-disc list-inside space-y-1 text-[#64748B] dark:text-slate-300">
                  {debugResult.fixSteps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
                {debugResult.suggestedPatch && (
                  <pre className="p-3 rounded-2xl bg-black/50 font-mono overflow-x-auto max-h-44 text-[#F4EFE8]">
                    {debugResult.suggestedPatch}
                  </pre>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* D. Contribution Validation Checklist */}
          <section className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                D. Pre-PR Contribution Validation Checklist
              </h2>
              <span className="text-xs font-bold text-[#FFB347]">
                {completedChecklist}/{checklist.length} ready
              </span>
            </div>
            <div className="space-y-2">
              {checklist.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl reading-surface text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() =>
                      setChecklist((prev) =>
                        prev.map((c) => (c.id === item.id ? { ...c, checked: !c.checked } : c))
                      )
                    }
                    className="rounded accent-[#F07D24]"
                  />
                  <span className={item.checked ? 'line-through text-[#64748B]' : ''}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
          </section>

          {/* E. Local Test Results Log */}
          <section className="glass-card rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyan-400" />
              E. Local Test Verification Summary
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-300">
              After running the verified commands from Section B on your local machine, record the outcome here before opening your pull request.
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <select
                value={localTestStatus}
                onChange={(e) => setLocalTestStatus(e.target.value as typeof localTestStatus)}
                className="px-3 py-2 rounded-xl reading-surface outline-none"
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
                className="px-3 py-2 rounded-xl reading-surface outline-none"
              />
              <input
                type="number"
                min={0}
                value={localFailedCount}
                onChange={(e) => setLocalFailedCount(e.target.value)}
                placeholder="Failed tests"
                className="px-3 py-2 rounded-xl reading-surface outline-none"
              />
            </div>
            <textarea
              rows={3}
              value={localNotes}
              onChange={(e) => setLocalNotes(e.target.value)}
              placeholder="Paste relevant local command output or edge-case notes for your PR description..."
              className="w-full px-3 py-2 rounded-xl reading-surface text-xs outline-none"
            />
            <div className="p-3 rounded-2xl reading-surface text-xs flex items-center justify-between">
              <span>
                Local Execution Status:{' '}
                <strong className="uppercase text-[#FFB347]">{localTestStatus}</strong>
                {localPassedCount !== '' && ` · ${localPassedCount} passed`}
                {localFailedCount !== '' && ` · ${localFailedCount} failed`}
              </span>
              <span className="text-[11px] text-[#64748B]">Self-reported local verification</span>
            </div>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
