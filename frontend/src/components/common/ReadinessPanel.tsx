import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { DeveloperReadinessAssessment } from '../../types/issue';

export function getReadinessBadgeClasses(status: DeveloperReadinessAssessment['status']): string {
  if (status === 'Ready Now') {
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
  }
  if (status === 'Ready with Guidance') {
    return 'bg-[#1B1B1B] text-[#E5E5E5] border-[#383838]';
  }
  return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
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
    <div className="p-4 rounded-lg bg-[#111111] border border-[#292929] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-[#999999]" />
          <h4 className="text-xs font-medium text-[#F5F5F5]">
            Developer Readiness Assessment
          </h4>
        </div>
        <span
          className={`px-2 py-0.5 rounded text-[11px] font-medium border ${getReadinessBadgeClasses(
            readiness.status
          )}`}
        >
          {readiness.status} · {readiness.readinessScore}/100
        </span>
      </div>

      {readiness.missingEvidenceNote && (
        <p className="text-[11px] text-[#CCCCCC] bg-[#151515] border border-[#292929] px-2.5 py-1.5 rounded">
          {readiness.missingEvidenceNote}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {dimensions.map((d) => (
          <div key={d.label} className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#999999]">
              <span>{d.label}</span>
              <span className="font-medium text-[#F5F5F5]">{d.value}%</span>
            </div>
            <div className="h-1 rounded bg-[#222222] overflow-hidden">
              <div
                className="h-full bg-[#CCCCCC]"
                style={{ width: `${d.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {!compact && readiness.strengths.length > 0 && (
        <div className="space-y-1 text-xs pt-1 border-t border-[#292929]">
          <p className="font-medium text-emerald-400">Strengths</p>
          <ul className="list-disc list-inside space-y-0.5 text-[#999999]">
            {readiness.strengths.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
