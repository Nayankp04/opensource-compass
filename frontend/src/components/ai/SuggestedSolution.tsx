export function SuggestedSolution({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  if (!content) return null;
  return (
    <div className="rounded-lg bg-[#151515] border border-[#292929] p-4 space-y-2">
      <h4 className="text-xs font-medium uppercase tracking-wider text-[#F5F5F5]">{title}</h4>
      <pre className="text-xs font-mono text-[#CCCCCC] whitespace-pre-wrap overflow-x-auto">{content}</pre>
    </div>
  );
}
