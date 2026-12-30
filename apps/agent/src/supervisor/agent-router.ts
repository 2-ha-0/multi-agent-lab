import type { AgentId } from '@multi-agent-lab/shared';

// Nest는 인터페이스를 런타임에 주입할 수 없어서 토큰이 필요하다.
// 나중에 LLM 라우팅으로 바꿀 때 이 토큰에 연결하는 구현체만 교체하면 된다.
// 라우팅을 LLM으로만 쓰기로 확정되면 인터페이스와 토큰 없이 구체 클래스를 직접 주입해도 된다.
export const AGENT_ROUTER = Symbol('AGENT_ROUTER');

export interface AgentRouter {
  select(query: string): Promise<AgentId[]>;
}
