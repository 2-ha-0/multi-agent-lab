import { PrismaPg } from '@prisma/adapter-pg';

export function getDatabaseSchema(
  connectionString: string,
): string | undefined {
  try {
    const schema = new URL(connectionString).searchParams.get('schema');
    return schema && schema.length > 0 ? schema : undefined;
  } catch {
    return undefined;
  }
}

export function createPrismaPgAdapter(connectionString: string): PrismaPg {
  const schema = getDatabaseSchema(connectionString);

  return new PrismaPg(
    { connectionString },
    schema ? { schema } : undefined,
  );
}
