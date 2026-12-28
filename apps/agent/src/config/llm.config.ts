import { registerAs } from '@nestjs/config';
import { z } from 'zod';

export const DEFAULT_LLM_BASE_URL = 'http://192.168.14.248:12001/v1';
export const DEFAULT_LLM_MODEL = 'Qwen/Qwen3.5-35B-A3B-FP8';

const llmEnvSchema = z.object({
  LLM_BASE_URL: z.string().trim().url().default(DEFAULT_LLM_BASE_URL),
  LLM_MODEL: z.string().trim().min(1).default(DEFAULT_LLM_MODEL),
  LLM_API_KEY: z.string().default(''),
});

export type LlmConfig = {
  baseUrl: string;
  model: string;
  apiKey: string;
};

export function loadLlmConfig(
  env: NodeJS.ProcessEnv = process.env,
): LlmConfig {
  const parsed = llmEnvSchema.parse({
    LLM_BASE_URL: emptyToUndefined(env.LLM_BASE_URL),
    LLM_MODEL: emptyToUndefined(env.LLM_MODEL),
    LLM_API_KEY: env.LLM_API_KEY ?? '',
  });

  return {
    baseUrl: parsed.LLM_BASE_URL.replace(/\/$/, ''),
    model: parsed.LLM_MODEL,
    apiKey: parsed.LLM_API_KEY,
  };
}

function emptyToUndefined(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

const llmConfig = registerAs('llm', () => loadLlmConfig());

export default llmConfig;
