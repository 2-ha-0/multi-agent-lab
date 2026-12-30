import { LlmClient } from './llm.client.js';
import type { ConfigService } from '@nestjs/config';

describe('LlmClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls the configured OpenAI-compatible chat completions endpoint', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"suggestions":[]}' } }],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new LlmClient({
      get: () => ({
        baseUrl: 'http://192.168.14.248:12001/v1',
        model: 'Qwen/Qwen3.5-35B-A3B-FP8',
        apiKey: '',
      }),
    } as unknown as ConfigService);

    await expect(
      client.complete([{ role: 'user', content: 'hello' }]),
    ).resolves.toBe('{"suggestions":[]}');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://192.168.14.248:12001/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          model: 'Qwen/Qwen3.5-35B-A3B-FP8',
          temperature: 0,
          messages: [{ role: 'user', content: 'hello' }],
        }),
      }),
    );
  });
});
