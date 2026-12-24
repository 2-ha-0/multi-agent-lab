# Agent Server

LangGraph 기반 Supervisor Workflow, Agent Registry, Worker Agent를 담당하는 NestJS 서버입니다.

```bash
pnpm --filter agent start:dev
```

- Health: `GET http://localhost:3002/health`
- Agents: `GET http://localhost:3002/agents`
- Execute: `POST http://localhost:3002/supervisor/execute`
