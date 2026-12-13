export function ImplementationPlan({ steps }: { steps: string[] }) {
  if (!steps.length) return null;
  return (
    <div className="rounded-2xl bg-[#17152D] border border-purple-500/25 p-4 space-y-2">
      <h4 className="text-xs font-bold uppercase tracking-wider text-[#22D3EE]">
        Implementation Plan
      </h4>
      <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300">
        {steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
    </div>
  );
}
