import { Injectable } from '@nestjs/common';
import type { ExecutionHistoryItem } from '@multi-agent-lab/shared';

const MAX_HISTORY = 50;

@Injectable()
export class HistoryService {
  private readonly items: ExecutionHistoryItem[] = [];

  add(item: ExecutionHistoryItem): void {
    this.items.unshift(item);

    if (this.items.length > MAX_HISTORY) {
      this.items.pop();
    }
  }

  list(): ExecutionHistoryItem[] {
    return [...this.items];
  }
}
