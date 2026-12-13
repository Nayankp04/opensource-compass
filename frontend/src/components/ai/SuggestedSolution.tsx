export function SuggestedSolution({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  if (!content) return null;
  return (
    <div className="rounded-2xl bg-[#17152D] border border-purple-500/25 p-4 space-y-2">
      <h4 className="text-xs font-bold uppercase tracking-wider text-[#8B5CF6]">{title}</h4>
      <pre className="text-xs text-slate-200 whitespace-pre-wrap overflow-x-auto">{content}</pre>
    </div>
  );
}
