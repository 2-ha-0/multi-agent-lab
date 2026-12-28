# Agent Server

LangGraph 기반 Supervisor Workflow, Agent Registry, Worker Agent를 담당하는 NestJS 서버입니다.

```bash
pnpm --filter agent start:dev
```

- Health: `GET http://localhost:3002/health`
- Agents: `GET http://localhost:3002/agents`
- Execute: `POST http://localhost:3002/supervisor/execute`

LLM 설정은 `.env`의 `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`로 읽습니다. 기본값은 OpenAI 호환 서버 `http://192.168.14.248:12001/v1`와 모델 `Qwen/Qwen3.5-35B-A3B-FP8`입니다.

주문 파일 다운로드는 `SITE_A`, `SITE_B`, `거래처 A/B` 키워드가 있을 때 Playwright로 Mock 사이트에 로그인합니다. `LCN`은 실제 사이트 로그인만 수행하고, `킴스클럽`은 로그인 후 정보서비스의 구매오더조회 화면까지 이동합니다. 최초 실행 전 `pnpm --filter agent exec playwright install chromium`이 필요합니다.
