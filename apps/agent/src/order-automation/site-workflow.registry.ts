import { Injectable } from '@nestjs/common';
import type { SiteWorkflow } from './site-workflow.js';

@Injectable()
export class SiteWorkflowRegistry {
  private readonly workflows = new Map<string, SiteWorkflow>();

  register(workflow: SiteWorkflow): void {
    this.workflows.set(workflow.siteCode, workflow);
  }

  get(siteCode: string): SiteWorkflow | undefined {
    return this.workflows.get(siteCode);
  }

  list(): SiteWorkflow[] {
    return [...this.workflows.values()];
  }
}
