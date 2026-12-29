import { getDatabaseSchema } from './prisma-adapter.js';

describe('getDatabaseSchema', () => {
  it('reads the schema query parameter from DATABASE_URL', () => {
    expect(
      getDatabaseSchema(
        'postgresql://postgres:postgres@localhost:5432/postgres?schema=multi_agent_lab',
      ),
    ).toBe('multi_agent_lab');
  });

  it('returns undefined when the schema parameter is missing', () => {
    expect(
      getDatabaseSchema(
        'postgresql://postgres:postgres@localhost:5432/multi_agent_lab',
      ),
    ).toBeUndefined();
  });
});
