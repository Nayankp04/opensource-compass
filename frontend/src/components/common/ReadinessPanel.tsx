import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { DeveloperReadinessAssessment } from '../../types/issue';

export function getReadinessBadgeClasses(status: DeveloperReadinessAssessment['status']): string {
  if (status === 'Ready Now') {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (status === 'Ready with Guidance') {
    return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30';
  }
  return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
}

export function ReadinessPanel({
  readiness,
  compact = false,
}: {
  readiness: DeveloperReadinessAssessment;
  compact?: boolean;
}) {
  const Icon =
    readiness.status === 'Ready Now'
      ? CheckCircle2
      : readiness.status === 'Ready with Guidance'
        ? AlertTriangle
        : ShieldAlert;

  const dimensions = [
    { label: 'Technical Skill Readiness', value: readiness.dimensions.technicalSkillReadiness },
    { label: 'Repository Familiarity', value: readiness.dimensions.repositoryFamiliarity },
    { label: 'Experience Alignment', value: readiness.dimensions.experienceAlignment },
    { label: 'Testing Readiness', value: readiness.dimensions.testingReadiness },
  ];

  return (
    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#11132B] border border-purple-200/70 dark:border-purple-500/25 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-[#6D5DFB] dark:text-[#22D3EE]" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#17152D] dark:text-white">
            Developer Readiness Assessment
          </h4>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getReadinessBadgeClasses(
            readiness.status
          )}`}
        >
          {readiness.status} · {readiness.readinessScore}/100
        </span>
      </div>

      {readiness.missingEvidenceNote && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2.5 py-1.5 rounded-lg">
          {readiness.missingEvidenceNote}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {dimensions.map((d) => (
          <div key={d.label} className="space-y-1">
            <div className="flex justify-between text-[11px] font-medium text-[#64748B] dark:text-slate-300">
              <span>{d.label}</span>
              <span className="font-bold">{d.value}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-purple-200/60 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
                style={{ width: `${d.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {!compact && readiness.strengths.length > 0 && (
        <div className="space-y-1 text-xs">
          <p className="font-semibold text-emerald-700 dark:text-emerald-300">Strengths</p>
          <ul className="list-disc list-inside space-y-0.5 text-[#64748B] dark:text-slate-300">
            {readiness.strengths.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {readiness.preparationSuggestions.length > 0 && (
        <div className="space-y-1 text-xs">
          <p className="font-semibold text-amber-700 dark:text-amber-300">
            Preparation Suggestions
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-[#64748B] dark:text-slate-300">
            {readiness.preparationSuggestions.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
