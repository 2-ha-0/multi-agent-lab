import { Injectable } from '@nestjs/common';
import type {
  SupervisorRequest,
  SupervisorResponse,
} from '@multi-agent-lab/shared';
import { SupervisorWorkflow } from './supervisor.workflow.js';

@Injectable()
export class SupervisorService {
  constructor(private readonly workflow: SupervisorWorkflow) {}

  handle(request: SupervisorRequest): Promise<SupervisorResponse> {
    return this.workflow.invoke(request);
  }
}
