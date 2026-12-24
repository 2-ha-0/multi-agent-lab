# 작업 기록

## 2026-12-24 13:10 KST · [프로토타입] — Supervisor 기반 Multi-Agent 모노레포를 구성한다

- 브랜치 `main`. 초기 커밋.
- pnpm workspace로 `apps/web`(Next.js), `apps/api`(NestJS 게이트웨이), `apps/agent`(NestJS Supervisor/Multi-Agent), `libs/shared`(공통 타입·DTO)를 구성했다.
- 사용자 요청은 Web → API → Agent 서버로 전달되고, Supervisor가 키워드로 OrderAgent/ForecastAgent/ExcelAgent를 선택한 뒤 Mock 결과를 취합해 대시보드에 표시한다.
- DB, 인증, 실제 LLM, 머신러닝 연동은 이번 범위에서 제외했다. 로컬 `.env`와 `.env.local`은 커밋하지 않았다.
- 변경 파일: `apps/web/**`, `apps/api/**`, `apps/agent/**`, `libs/shared/**`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `README.md`, `.gitignore`, `.env.example`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter api test`, `pnpm --filter agent test`, e2e, `pnpm --filter web build` 통과. 대시보드에서 주문/예측/엑셀 요청, 복수 Agent 선택, 미매칭, 실행 이력을 확인했다.
- 남은 이슈: 로컬 3000 포트가 다른 프로젝트에서 사용 중이면 웹을 다른 포트로 실행해야 한다.
