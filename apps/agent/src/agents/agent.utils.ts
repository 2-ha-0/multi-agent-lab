export function matchesKeywords(
  query: string,
  keywords: readonly string[],
): boolean {
  const normalized = query.toLowerCase();
  return keywords.some((keyword) => normalized.includes(keyword.toLowerCase()));
}

export async function simulateWork(ms = 350): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
