import {
  DEFAULT_LLM_BASE_URL,
  DEFAULT_LLM_MODEL,
  loadLlmConfig,
} from './llm.config.js';

describe('loadLlmConfig', () => {
  it('loads the configured model and OpenAI-compatible base URL', () => {
    expect(
      loadLlmConfig({
        LLM_BASE_URL: 'http://192.168.14.248:12001/v1/',
        LLM_MODEL: 'Qwen/Qwen3.5-35B-A3B-FP8',
        LLM_API_KEY: 'local-key',
      }),
    ).toEqual({
      baseUrl: 'http://192.168.14.248:12001/v1',
      model: 'Qwen/Qwen3.5-35B-A3B-FP8',
      apiKey: 'local-key',
    });
  });

  it('falls back to the lab defaults when env values are missing', () => {
    expect(loadLlmConfig({})).toEqual({
      baseUrl: DEFAULT_LLM_BASE_URL,
      model: DEFAULT_LLM_MODEL,
      apiKey: '',
    });
  });

  it('rejects an invalid base URL', () => {
    expect(() =>
      loadLlmConfig({
        LLM_BASE_URL: 'not-a-url',
        LLM_MODEL: DEFAULT_LLM_MODEL,
      }),
    ).toThrow();
  });
});
