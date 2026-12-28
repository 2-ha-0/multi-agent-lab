import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileValidator } from './file-validator.js';

describe('FileValidator', () => {
  const validator = new FileValidator();

  it('accepts a non-empty file with the expected extension', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'order-download-'));
    const filePath = join(dir, 'orders.xlsx');
    await writeFile(filePath, 'excel-bytes');

    await expect(validator.validate(filePath, '.xlsx')).resolves.toBe(11);
  });

  it('rejects a file with the wrong extension', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'order-download-'));
    const filePath = join(dir, 'orders.csv');
    await writeFile(filePath, 'csv-bytes');

    await expect(validator.validate(filePath, '.xlsx')).rejects.toThrow(
      '확장자',
    );
  });
});
