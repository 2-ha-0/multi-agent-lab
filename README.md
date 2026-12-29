# Multi-Agent Lab

Supervisor 기반 Multi-Agent 프로토타입입니다. 사용자 요청을 키워드로 분석해 Worker Agent를 선택하고, Mock 결과를 취합해 관리자 화면에 표시합니다.

## 구조

```
multi-agent-lab/
├── apps/
│   ├── web/      # Next.js 관리자 대시보드
│   ├── api/      # NestJS API 게이트웨이
│   └── agent/    # NestJS Supervisor / Multi-Agent 서버
├── libs/
│   └── shared/   # 공통 타입, DTO, 요청 스키마
├── pnpm-workspace.yaml
└── package.json
```

| 애플리케이션 | 역할 |
| --- | --- |
| `apps/web` | 요청 입력, 선택 Agent, 실행 상태, 결과, 이력을 표시합니다. |
| `apps/api` | 프론트엔드 요청을 받고 Agent 서버로 전달한 뒤 실행 이력을 보관합니다. |
| `apps/agent` | LangGraph Supervisor Workflow가 Agent를 선택하고, Worker Agent Node를 실행한 뒤 결과를 취합합니다. |
| `libs/shared` | Agent Request/Response, Supervisor 결과, 이력 타입을 공유합니다. |

## 실행 흐름

1. 사용자가 Next.js 화면에서 요청을 입력합니다.
2. NestJS API 서버가 `POST /requests`로 요청을 받습니다.
3. API 서버가 Agent 서버의 `POST /supervisor/execute`로 전달합니다.
4. Supervisor Node가 요청 키워드를 분석해 실행할 Agent를 선택합니다.
5. Conditional Edge가 선택된 Agent Node로 분기합니다.
6. 각 Worker Agent Node가 Registry에서 Agent를 조회해 실행합니다.
7. Aggregate Node가 결과를 취합하고 최종 응답을 만듭니다.
8. Agent 서버가 결과를 반환합니다.
9. API 서버가 이력을 저장하고 프론트엔드에 최종 결과를 전달합니다.

키워드 예시:

- 주문, 배송, order, SITE_A, SITE_B, 거래처 A/B, LCN, 롯데, 킴스클럽 → `OrderAgent`
- 예측, 수요, forecast → `ForecastAgent`
- 엑셀, excel, csv → `ExcelAgent`
- `주문 내역을 엑셀로 만들어줘`처럼 여러 키워드가 있으면 Agent를 함께 실행합니다.

## 사전 준비

- Node.js 20+
- pnpm 10+

```bash
pnpm install
pnpm build:shared
pnpm --filter agent exec playwright install chromium
pnpm --filter agent prisma:migrate
pnpm --filter agent prisma:seed
```

환경변수는 각 앱의 `.env.example`을 참고하면 됩니다. 로컬 실행용 `.env` / `.env.local`은 기본값으로 맞춰 두었습니다.

| 앱 | 포트 | 주요 환경변수 |
| --- | --- | --- |
| web | 3000 | `NEXT_PUBLIC_API_URL=http://localhost:3001` |
| api | 3001 | `AGENT_SERVER_URL=http://localhost:3002` |
| agent | 3002 | `PORT=3002`, `DATABASE_URL`, `LLM_BASE_URL=http://192.168.14.248:12001/v1`, `LLM_MODEL=Qwen/Qwen3.5-35B-A3B-FP8` |

## 실행

터미널을 각각 열어 실행합니다.

```bash
pnpm dev:agent
pnpm dev:api
pnpm dev:web
```

한 번에 실행하려면:

```bash
pnpm dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000) 을 엽니다. 3000 포트가 이미 사용 중이면 `pnpm --filter web exec next dev --port 3003`처럼 다른 포트로 실행하고, API의 `CORS_ORIGIN`에 해당 주소를 추가하면 됩니다.

각 앱은 독립 실행도 가능합니다.

```bash
pnpm --filter agent start:dev
pnpm --filter api start:dev
pnpm --filter web dev
```

## 테스트

```bash
pnpm test
pnpm test:e2e
```

앱별 테스트:

```bash
pnpm --filter agent test
pnpm --filter api test
pnpm --filter agent test:e2e
pnpm --filter api test:e2e
```

## Agent 추가 방법

1. `apps/agent/src/agents`에 `Agent` 인터페이스를 구현한 클래스를 추가합니다.
2. `AgentsModule`에 provider로 등록하고 `onModuleInit`에서 Registry에 등록합니다.
3. `libs/shared`의 `AGENT_IDS`에 Agent ID를 추가하고, Workflow에 해당 Agent Node와 Aggregate Edge를 연결합니다.

Supervisor Workflow는 LangGraph `StateGraph`로 구성됩니다. 현재 Agent 선택은 `KeywordAgentRouter`가 담당하며, 이후 `AGENT_ROUTER` 구현만 교체하면 LLM 기반 라우팅으로 확장할 수 있습니다. Checkpoint는 `WORKFLOW_CHECKPOINTER`를 주입하면 연결할 수 있습니다.

## 이번 범위에서 제외한 항목

- DB
- 인증
- 실제 LLM 연동
- 머신러닝 모델 연동
