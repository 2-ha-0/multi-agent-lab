# Agent Server

LangGraph 기반 Supervisor Workflow, Agent Registry, Worker Agent를 담당하는 NestJS 서버입니다.

```bash
pnpm --filter agent prisma:migrate
pnpm --filter agent prisma:seed
pnpm --filter agent start:dev
```

PostgreSQL은 로컬에 설치된 서버를 사용합니다. `.env`의 `DATABASE_URL`을 `postgresql://postgres:비밀번호@localhost:5432/multi_agent_lab?schema=public`로 맞추고, 데이터베이스 `multi_agent_lab`을 미리 만들어 두면 됩니다. 스키마는 `prisma/schema.prisma`에 있습니다. SITE_A 로그인 로케이터는 `prisma db seed`로 `automation_locator`에, 미리 정의된 대체 로케이터는 `automation_locator_alt`에 넣습니다. 기본 로케이터를 찾지 못하면 같은 키의 대체 로케이터를 우선순위대로 확인합니다. 대체 로케이터로 로그인이 성공하면 해당 값을 `automation_locator`의 현재 로케이터로 반영하고 `automation_locator_history`에 변경 이력을 남깁니다. 기본/대체 로케이터가 모두 실패하면 `LLM_BASE_URL`, `LLM_MODEL`로 현재 화면을 분석해 대체 로케이터를 제안하고 `automation_locator_alt`에 `pending`으로 저장한 뒤 바로 시도합니다. AI 제안 로케이터도 실패하면 최대 3회까지 다시 제안받아 시도하고, 그래도 실패하면 작업을 실패로 끝냅니다.

- Health: `GET http://localhost:3002/health`
- Agents: `GET http://localhost:3002/agents`
- Execute: `POST http://localhost:3002/supervisor/execute`

LLM 설정은 `.env`의 `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`로 읽습니다. 기본값은 OpenAI 호환 서버 `http://192.168.14.248:12001/v1`와 모델 `Qwen/Qwen3.5-35B-A3B-FP8`입니다.

`SITE_A`는 Web의 기본 목업 사이트(`SITE_A_BASE_URL`, 기본값 `http://localhost:3000`) `/mock/login`에 로그인합니다. 로그인 입력, 버튼, 성공/실패 확인 로케이터는 DB의 `automation_locator`에서 읽습니다. `SITE_B`, `거래처 B`는 Agent 내부 Mock 사이트에서 주문 파일을 다운로드합니다. `LCN`은 실제 사이트 로그인만 수행하고, `킴스클럽`은 로그인 후 구매오더조회에서 납품요청일 기준으로 조회한 뒤 결과 행을 선택하고 EXCEL을 저장합니다. 작업 과정을 보려면 `.env`의 `PLAYWRIGHT_HEADLESS=false`로 실행합니다. 최초 실행 전 `pnpm --filter agent exec playwright install chromium`이 필요합니다.
