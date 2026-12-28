# 작업 기록

## 2026-12-28 11:42 KST · [프로토타입] — Agent 서버에 LLM 설정을 추가한다

- 브랜치 `main`.
- Agent 서버가 `.env`의 `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`를 읽어 `llm` 설정으로 로드하게 했다. 모델은 `Qwen/Qwen3.5-35B-A3B-FP8`이다.
- 설정 서비스와 모듈은 두지 않고 `llm.config.ts`와 ConfigModule 로딩만 남겼다. Worker Agent와 키워드 라우팅은 아직 LLM을 호출하지 않는다.
- 변경 파일: `apps/agent/src/config/**`, `apps/agent/src/app.module.ts`, `apps/agent/.env.example`, `apps/agent/README.md`, `.env.example`, `README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `lint`, `test:e2e` 통과.
- 남은 이슈: 실제 LLM 호출은 아직 연결하지 않았다.

## 2026-12-24 14:23 KST · [프로토타입] — 원격 초기 커밋과 로컬 히스토리를 합친다

- 브랜치 `main`.
- 로컬 `main`과 `origin/main`이 서로 다른 첫 커밋에서 시작해 pull/push가 거절됐다. 원격의 초기 README 커밋을 관련 없는 히스토리로 병합했다.
- 충돌은 `README.md`, `docs/AGENT_WORKLOG.md`에서 발생했고, 프로젝트 구조와 실행 방법을 담은 로컬 문서를 유지했다.
- 변경 파일: `README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: 병합 후 충돌 마커가 없는지 확인한다.
- 남은 이슈: 없음.

## 2026-12-24 14:20 KST · [프로토타입] — Supervisor Workflow에 LangGraph를 적용한다

- 브랜치 `main`.
- Agent 서버의 Supervisor 실행을 LangGraph.js `StateGraph`로 옮겼다. Supervisor Node가 키워드로 Agent를 고르고, Conditional Edge가 Worker Agent Node로 분기한 뒤 Aggregate Node가 결과를 취합한다.
- State는 사용자 요청, 선택된 Agent, 실행 상태, Agent 결과, 최종 응답을 관리한다. 여러 Agent가 선택되면 병렬로 실행한다.
- `KeywordAgentRouter`와 `AGENT_ROUTER` 토큰으로 라우팅을 분리했고, Checkpoint는 `WORKFLOW_CHECKPOINTER` 주입으로 연결할 수 있게 두었다. LLM은 연결하지 않았다.
- 변경 파일: `apps/agent/src/supervisor/**`, `apps/agent/package.json`, `apps/agent/README.md`, `README.md`, `pnpm-lock.yaml`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `test:e2e`, `lint` 통과. 대시보드에서 주문+엑셀 복수 Agent 실행을 확인했다.
- 남은 이슈: 없음.

## 2026-12-24 13:10 KST · [프로토타입] — Supervisor 기반 Multi-Agent 모노레포를 구성한다

- 브랜치 `main`. 초기 커밋.
- pnpm workspace로 `apps/web`(Next.js), `apps/api`(NestJS 게이트웨이), `apps/agent`(NestJS Supervisor/Multi-Agent), `libs/shared`(공통 타입·DTO)를 구성했다.
- 사용자 요청은 Web → API → Agent 서버로 전달되고, Supervisor가 키워드로 OrderAgent/ForecastAgent/ExcelAgent를 선택한 뒤 Mock 결과를 취합해 대시보드에 표시한다.
- DB, 인증, 실제 LLM, 머신러닝 연동은 이번 범위에서 제외했다. 로컬 `.env`와 `.env.local`은 커밋하지 않았다.
- 변경 파일: `apps/web/**`, `apps/api/**`, `apps/agent/**`, `libs/shared/**`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `README.md`, `.gitignore`, `.env.example`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter api test`, `pnpm --filter agent test`, e2e, `pnpm --filter web build` 통과. 대시보드에서 주문/예측/엑셀 요청, 복수 Agent 선택, 미매칭, 실행 이력을 확인했다.
- 남은 이슈: 로컬 3000 포트가 다른 프로젝트에서 사용 중이면 웹을 다른 포트로 실행해야 한다.

## 2026-12-24 12:44 KST · [원격] — 빈 저장소에 초기 README를 추가한다

- 브랜치 `main`. 원격 첫 커밋 `d6ad5f0`.
- 빈 GitHub 저장소에 초기 `README.md`와 작업 기록을 두고 푸시했다.
- 변경 파일: `README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: 원격 `origin/main`에 커밋이 올라간 것을 확인했다.
- 남은 이슈: 이후 로컬 프로토타입 커밋과 히스토리가 갈라졌다.
