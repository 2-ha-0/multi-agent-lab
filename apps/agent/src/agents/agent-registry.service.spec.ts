import { AgentRegistry } from './agent-registry.service.js';
import { ExcelAgent } from './excel.agent.js';
import { ForecastAgent } from './forecast.agent.js';
import { OrderAgent } from './order.agent.js';

describe('AgentRegistry', () => {
  it('registers and finds matching agents', () => {
    const registry = new AgentRegistry();
    registry.register(
      new OrderAgent({
        download: async () => [],
      } as never),
    );
    registry.register(new ForecastAgent());
    registry.register(new ExcelAgent());

    expect(registry.list()).toHaveLength(3);
    expect(registry.get('forecast')?.name).toBe('ForecastAgent');
    expect(registry.findMatching('다음 달 수요 예측').map((agent) => agent.id)).toEqual(
      ['forecast'],
    );
  });
});
