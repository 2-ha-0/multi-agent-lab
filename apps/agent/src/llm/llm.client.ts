import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { LlmConfig } from '../config/llm.config.js';

export type LlmChatContent =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

@Injectable()
export class LlmClient {
  constructor(private readonly configService: ConfigService) {}

  async complete(
    messages: Array<{
      role: 'system' | 'user';
      content: string | LlmChatContent[];
    }>,
  ): Promise<string> {
    const config = this.getConfig();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
    }

    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        messages,
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM 호출에 실패했습니다. HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = payload.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw new Error('LLM 응답이 비어 있습니다.');
    }

    return content;
  }

  private getConfig(): LlmConfig {
    const config = this.configService.get<LlmConfig>('llm');
    if (!config) {
      throw new Error('LLM 설정이 없습니다.');
    }

    return config;
  }
}
