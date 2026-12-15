export function ImplementationPlan({ steps }: { steps: string[] }) {
  if (!steps.length) return null;
  return (
    <div className="rounded-lg bg-[#151515] border border-[#292929] p-4 space-y-2">
      <h4 className="text-xs font-medium uppercase tracking-wider text-[#F5F5F5]">
        Implementation Plan
      </h4>
      <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#CCCCCC]">
        {steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
    </div>
  );
}
