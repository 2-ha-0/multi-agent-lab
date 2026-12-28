import { SiteWorkflowRegistry } from './site-workflow.registry.js';
import type { SiteWorkflow } from './site-workflow.js';

describe('SiteWorkflowRegistry', () => {
  it('returns a workflow by siteCode', () => {
    const registry = new SiteWorkflowRegistry();
    const siteA: SiteWorkflow = {
      siteCode: 'SITE_A',
      download: async () => ({ siteCode: 'SITE_A', success: true }),
    };

    registry.register(siteA);

    expect(registry.get('SITE_A')).toBe(siteA);
    expect(registry.get('SITE_B')).toBeUndefined();
  });
});
