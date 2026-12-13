export function precisionAtK(
  rankedIds: number[],
  relevantIds: Set<number>,
  k: number
): number {
  if (k <= 0 || rankedIds.length === 0) return 0;
  const topK = rankedIds.slice(0, k);
  const hits = topK.filter((id) => relevantIds.has(id)).length;
  return Math.round((hits / topK.length) * 10000) / 10000;
}

export function recallAtK(
  rankedIds: number[],
  relevantIds: Set<number>,
  k: number
): number {
  if (k <= 0 || relevantIds.size === 0 || rankedIds.length === 0) return 0;
  const topK = rankedIds.slice(0, k);
  const hits = topK.filter((id) => relevantIds.has(id)).length;
  return Math.round((hits / relevantIds.size) * 10000) / 10000;
}

export function ndcgAtK(
  rankedIds: number[],
  gradeMap: Map<number, number>,
  k: number
): number {
  if (k <= 0 || rankedIds.length === 0) return 0;

  const dcg = rankedIds.slice(0, k).reduce((sum, id, index) => {
    const rel = gradeMap.get(id) ?? 0;
    const gain = (Math.pow(2, rel) - 1) / Math.log2(index + 2);
    return sum + gain;
  }, 0);

  const idealGrades = Array.from(gradeMap.values())
    .sort((a, b) => b - a)
    .slice(0, k);

  const idcg = idealGrades.reduce((sum, rel, index) => {
    const gain = (Math.pow(2, rel) - 1) / Math.log2(index + 2);
    return sum + gain;
  }, 0);

  if (idcg === 0) return 0;
  return Math.round((dcg / idcg) * 10000) / 10000;
}

export function pathRecallAtK(
  retrievedPaths: string[],
  expectedPaths: string[],
  k: number
): number {
  if (k <= 0 || expectedPaths.length === 0) return 0;
  const expectedSet = new Set(expectedPaths.map((p) => p.toLowerCase()));
  const uniqueRetrieved = Array.from(
    new Set(retrievedPaths.map((p) => p.toLowerCase()))
  ).slice(0, k);
  const hits = uniqueRetrieved.filter((p) => expectedSet.has(p)).length;
  return Math.round((hits / expectedSet.size) * 10000) / 10000;
}

export function reciprocalRank(
  retrievedPaths: string[],
  expectedPaths: string[]
): number {
  if (expectedPaths.length === 0 || retrievedPaths.length === 0) return 0;
  const expectedSet = new Set(expectedPaths.map((p) => p.toLowerCase()));
  const seen = new Set<string>();
  let uniqueRank = 0;

  for (const path of retrievedPaths) {
    const norm = path.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    uniqueRank += 1;
    if (expectedSet.has(norm)) {
      return Math.round((1 / uniqueRank) * 10000) / 10000;
    }
  }
  return 0;
}

export function computeMRR(reciprocalRanks: number[]): number {
  if (reciprocalRanks.length === 0) return 0;
  const mean = reciprocalRanks.reduce((a, b) => a + b, 0) / reciprocalRanks.length;
  return Math.round(mean * 10000) / 10000;
}
