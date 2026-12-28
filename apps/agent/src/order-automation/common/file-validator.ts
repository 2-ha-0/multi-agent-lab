import { Injectable } from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { extname } from 'node:path';

@Injectable()
export class FileValidator {
  async validate(filePath: string, expectedExtension: string): Promise<number> {
    const extension = extname(filePath).toLowerCase();
    const expected = expectedExtension.startsWith('.')
      ? expectedExtension.toLowerCase()
      : `.${expectedExtension.toLowerCase()}`;

    if (extension !== expected) {
      throw new Error(
        `다운로드 파일 확장자가 올바르지 않습니다. expected=${expected}, actual=${extension}`,
      );
    }

    const fileStat = await stat(filePath);
    if (!fileStat.isFile() || fileStat.size <= 0) {
      throw new Error('다운로드 파일이 비어 있거나 존재하지 않습니다.');
    }

    return fileStat.size;
  }
}
