import { z } from 'zod';

export const supervisorRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, '요청 내용을 입력해 주세요.')
    .max(1000, '요청은 1000자 이하여야 합니다.'),
});

export type SupervisorRequestDto = z.infer<typeof supervisorRequestSchema>;
