# 작업 기록

## 2026-12-31 17:48 KST · [프로토타입] — role Locator는 접근성 이름까지 비교해 실패 제안을 제외한다

- 브랜치 `feat/self-healing`.
- `role` 제안은 `strategy selector roleName`이 모두 같을 때만 이전 실패로 본다. `role button 프로세스 만들기`가 실패해도 `role button create-process`는 시도한다.
- `css`, `text` 등은 기존처럼 selector가 같으면 다시 시도하지 않는다.
- AI 제안 Locator 시도가 실패하면 Playwright 오류를 로그에 남긴다.
- 변경 파일: `apps/agent/src/order-automation/common/locator-suggest.service.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.spec.ts`, `apps/agent/src/order-automation/common/locator.service.ts`, `apps/agent/src/order-automation/common/locator.service.spec.ts`, `docs/AGENT_WORKLOG.md`.
- 검증: 로케이터 관련 단위 테스트와 `lint` 통과. 실제 SITE_A에서 `role button create-process`로 프로세스 만들기 버튼 클릭이 성공했다.
- 남은 이슈: AI가 다른 이름의 `role button`을 제안하면 원래 대상이 아닌 버튼을 클릭할 수 있다. 클릭 전에 대상 버튼인지 확인하는 검사는 아직 없다.

## 2026-12-31 16:42 KST · [프로토타입] — AI Locator 제안에 실행 진단과 DOM 정보를 전달한다

- 브랜치 `feat/self-healing`.
- 기본/대체 Locator가 실패한 뒤 AI에 넘기는 텍스트에 실행 오류, 실패 유형, 매칭 요소, 접근성 정보, 주요 인터랙션 요소를 추가한다. HTML 20,000자 제한과 스크린샷 전달, 이미지 실패 시 텍스트 재요청은 유지한다.
- Playwright 1.66.1의 `ariaSnapshotJSON`으로 Accessible Name과 Role을 읽고, 계산할 수 없으면 HTML 속성만 전달한다.
- 변경 파일: `apps/agent/src/order-automation/common/locator-diagnosis.ts`, `apps/agent/src/order-automation/common/locator-diagnosis.spec.ts`, `apps/agent/src/order-automation/common/locator.service.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.spec.ts`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent test`, `lint`, `build` 통과. 중첩 버튼에서 매칭 요소가 DIV이고 가장 가까운 클릭 대상이 `create-process` 버튼인 것을 확인했다.
- 남은 이슈: `role button`처럼 strategy와 selector만 같은 제안이 접근성 이름이 달라도 실패 목록에서 제외된다. AI 제안 시도의 Playwright 오류는 터미널에 남지 않는다.

## 2026-12-31 16:05 KST · [프로토타입] — AI 제안 로케이터를 로그에 남기고 실패한 제안은 재시도에서 제외한다

- 브랜치 `feat/self-healing`.
- AI가 제안한 로케이터를 최대 5건까지 로그에 남긴다.
- 재시도 때는 이번 실행에서 실패한 AI 제안과 DB의 `active`/`rejected`/`promoted` 대체 로케이터를 제외한다. 모델이 같은 값을 다시 줘도 코드에서 빼고, 제외된 값은 다음 실패 목록에 남긴다.
- seed 대체 로케이터는 AI 재사용에 실패해도 `rejected`로 바꾸지 않는다.
- 변경 파일: `apps/agent/src/order-automation/common/locator-suggest.service.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.spec.ts`, `apps/agent/src/order-automation/common/locator.service.ts`, `apps/agent/src/order-automation/common/locator.service.spec.ts`, `docs/AGENT_WORKLOG.md`.
- 검증: 로케이터 제안·힐링 단위 테스트와 `lint` 통과.
- 남은 이슈: `aria-label`이 있는 중첩 버튼은 `role`/`text` 로케이터로 찾기 어렵고, AI가 `button:has-text`를 제안해도 클릭이 실패한 사례가 있다.

## 2026-12-31 10:48 KST · [프로토타입] — SITE_A 로그인 후 프로세스 만들기 화면으로 이동한다

- 브랜치 `feat/self-healing`.
- SITE_A가 `/sign-in`에 로그인한 뒤 `/work-designer/home`을 확인하고, 좌측 메뉴 `프로세스`를 누른 다음 `프로세스 만들기` 버튼을 클릭한다. 만들기 창이 열리면 성공으로 본다.
- seed에 `home.processMenu`, `process.create`, `process.createDialog`만 추가했다. 기존 로그인 로케이터 seed는 바꾸지 않았다.
- seed는 이미 있는 로케이터와 같은 우선순위의 대체 로케이터를 덮어쓰지 않고, 없는 항목만 넣는다.
- 변경 파일: `apps/agent/src/order-automation/workflows/site-a.workflow.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.spec.ts`, `apps/agent/prisma/seed.ts`, `docs/AGENT_WORKLOG.md`.
- 검증: SITE_A 워크플로 단위 테스트, `lint`, `build` 통과. 실제 사이트에서 로그인 후 프로세스 만들기 창이 열리는 것을 확인했다. seed를 두 번 실행해 두 번째에는 로케이터와 대체 로케이터를 모두 건너뛰는 것을 확인했다.
- 남은 이슈: 없음.

## 2026-12-30 19:48 KST · [프로토타입] — AI 제안 로케이터를 시도하고 nth 매칭을 저장한다

- 브랜치 `feat/self-healing`.
- 기본/대체 로케이터가 실패하면 AI 제안을 최대 5개까지 받아 바로 시도한다. 허용되지 않은 제안은 건너뛰고, 시도한 제안이 화면에서 실패하면 `rejected`로 바꾼다. 한 번의 분석이 실패하면 최대 3회까지 다시 제안받는다.
- 같은 로케이터에 요소가 여러 개면 다음 `nth`를 시도하고, 성공한 인덱스를 `nth_index`에 저장한다. 클릭은 버튼/링크가 아닌 첫 매칭을 건너뛴다.
- 변경 파일: `apps/agent/src/order-automation/common/locator.service.ts`, `apps/agent/src/order-automation/common/locator.service.spec.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.spec.ts`, `apps/agent/README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent test`, `lint`, `build` 통과. 기본 로그인 화면에서 `text 로그인`의 `nth=1` 버튼 클릭으로 SITE_A 로그인이 성공하는 것을 확인했다.
- 남은 이슈: 없음.

## 2026-12-30 18:47 KST · [프로토타입] — Prisma 스킬 생성 파일을 Git에서 제외한다

- 브랜치 `feat/self-healing`.
- `prisma skills sync`로 생긴 `apps/agent/.agents/`, `.claude/`, `.windsurf/`, `skills-lock.json`을 `.gitignore`에 넣었다. 앱 실행과 무관한 로컬 AI 문서라 커밋하지 않는다.
- 변경 파일: `.gitignore`, `docs/AGENT_WORKLOG.md`.
- 검증: `git status`에서 해당 스킬 경로가 더 이상 untracked로 보이지 않는 것을 확인했다.
- 남은 이슈: 없음.

## 2026-12-30 18:10 KST · [프로토타입] — 대체 로케이터 승격과 AI 제안을 추가한다

- 브랜치 `feat/self-healing`.
- SITE_A 로그인이 대체 로케이터로 성공하면 해당 값을 `automation_locator`의 현재 로케이터로 반영하고, 사용한 alt는 `promoted`로 바꾸며 `automation_locator_history`에 `promoted`/`heal` 이력을 남긴다.
- 기본/대체 로케이터가 모두 실패하면 `LLM_BASE_URL`, `LLM_MODEL`로 현재 화면을 분석해 대체 로케이터를 제안하고 `automation_locator_alt`에 `pending`으로 저장한다.
- SITE_A 로그인 경로를 기본 목업 `/mock/login`으로 되돌렸다.
- Supervisor 라우터 인터페이스와 `AGENT_ROUTER` 토큰의 목적, LLM 교체 가능성을 주석으로 남겼다.
- 변경 파일: `apps/agent/src/llm/**`, `apps/agent/src/order-automation/common/locator.service.ts`, `apps/agent/src/order-automation/common/locator.service.spec.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.ts`, `apps/agent/src/order-automation/common/locator-suggest.service.spec.ts`, `apps/agent/src/order-automation/order-automation.module.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.spec.ts`, `apps/agent/src/supervisor/agent-router.ts`, `apps/agent/src/supervisor/keyword-agent.router.ts`, `apps/agent/src/supervisor/supervisor.module.ts`, `apps/agent/src/supervisor/supervisor.workflow.ts`, `apps/agent/README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent lint`, `test`, `build`, `test:e2e` 통과. SITE_A 로그인 성공 후 username/password/submit 로케이터가 승격되는 것을 확인했다. LLM 서버 `192.168.14.248:12001`에는 연결되지 않아 AI 제안의 실제 모델 호출은 확인하지 못했다.
- 남은 이슈: LLM 서버가 열린 뒤, 모든 로케이터가 실패하는 화면에서 AI 제안 저장을 확인해야 한다. pending 제안을 재실행해 승격하는 흐름은 아직 없다.

## 2026-12-30 15:40 KST · [프로토타입] — SITE_A가 기본 로케이터 실패 시 대체 로케이터를 사용한다

- 브랜치 `feat/self-healing`.
- SITE_A 로그인에서 `automation_locator`의 기본 로케이터를 찾지 못하면 `automation_locator_alt`의 활성 대체 로케이터를 우선순위대로 확인하게 했다. `css`, `testid`, `label`, `placeholder`, `role`, `text`, `xpath`를 지원한다.
- 대체 로케이터로 성공하면 로그만 남기고, 기본 로케이터를 DB에서 바꾸지는 않는다.
- SITE_A 로그인 경로를 리뉴얼 목업 `/mock/login-renewed`로 바꿨다.
- 변경 파일: `apps/agent/src/order-automation/common/locator.service.ts`, `apps/agent/src/order-automation/common/locator.service.spec.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.spec.ts`, `apps/agent/README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent lint`, `test` 통과. 기본 목업 로그인과 깨진/리뉴얼 목업에서 대체 로케이터 로그인 성공을 확인했다.
- 남은 이슈: 대체 로케이터로 성공한 값을 기본 로케이터로 승격하는 셀프힐링 반영은 아직 없다.

## 2026-12-30 09:36 KST · [프로토타입] — SITE_A 대체 로케이터를 seed에 넣는다

- 브랜치 `feat/self-healing`.
- SITE_A 로그인 플로우의 미리 정의된 대체 로케이터를 `prisma/seed.ts`로 `automation_locator_alt`에 넣도록 했다. 대상은 `login.username`, `login.password`, `login.submit`, `login.error`, `home.success`이며, ID만 바뀐 화면용 `testid`/`label`/`placeholder`, 깨진 로케이터 화면 ID, 리뉴얼 화면 로케이터를 우선순위와 함께 저장한다.
- seed는 `locator_id + priority` 기준으로 upsert하고, 대체 로케이터는 `source=seed`, `status=active`로 둔다.
- 변경 파일: `apps/agent/prisma/seed.ts`, `apps/agent/README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent prisma:seed`를 두 번 적용해 SITE_A 대체 로케이터 28건이 `multi_agent_lab` 스키마에 저장되는 것을 확인했다. `pnpm --filter agent lint`, `build`, `test` 통과.
- 남은 이슈: SITE_A 워크플로는 아직 기본 CSS 로케이터만 사용한다. 대체 로케이터를 읽어 복구하는 셀프힐링 로직은 아직 없다.

## 2026-12-29 16:16 KST · [프로토타입] — Prisma가 DATABASE_URL의 schema를 사용하게 한다

- 브랜치 `feat/self-healing`.
- `PrismaPg`가 연결 문자열만 받아 기본 스키마 `public`을 조회하던 문제를 고쳤다. `DATABASE_URL`의 `schema` 쿼리를 읽어 seed와 Agent 서버가 같은 PostgreSQL 스키마를 쓰게 했다.
- `postgres` 데이터베이스의 `multi_agent_lab` 스키마에서도 `prisma:seed`가 `automation_locator`에 접근할 수 있다.
- 변경 파일: `apps/agent/src/prisma/prisma-adapter.ts`, `apps/agent/src/prisma/prisma-adapter.spec.ts`, `apps/agent/src/prisma/prisma.service.ts`, `apps/agent/prisma/seed.ts`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent prisma:seed` 성공. SITE_A 로케이터 5건이 `multi_agent_lab` 스키마에 저장됐다. `prisma-adapter` 단위 테스트, `lint`, `build` 통과.
- 남은 이슈: 셀프힐링 복구 로직은 아직 없다.

## 2026-12-29 14:43 KST · [프로토타입] — SITE_A 로그인 로케이터를 DB seed에서 읽는다

- 브랜치 `feat/self-healing`.
- SITE_A 로그인 플로우의 로케이터를 `prisma/seed.ts`로 `automation_locator`에 넣도록 했다. 대상은 `login.username`, `login.password`, `login.submit`, `login.error`, `home.success`이다.
- SITE_A 워크플로는 하드코딩된 CSS 대신 `site_code + locator_key`로 DB의 `active` 로케이터를 조회해 Playwright에 사용한다.
- 변경 파일: `apps/agent/prisma/seed.ts`, `apps/agent/prisma.config.ts`, `apps/agent/package.json`, `apps/agent/src/order-automation/common/locator.service.ts`, `apps/agent/src/order-automation/common/locator.service.spec.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.spec.ts`, `apps/agent/src/order-automation/order-automation.module.ts`, `apps/agent/src/order-automation/order-download.integration.spec.ts`, `apps/agent/README.md`, `README.md`, `pnpm-lock.yaml`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `lint`, `test:e2e` 통과. 로컬 PostgreSQL이 기동되지 않아 seed 적용과 실제 SITE_A 로그인 성공은 확인하지 못했다.
- 남은 이슈: PostgreSQL 기동 후 `prisma:migrate`, `prisma:seed`를 적용해야 SITE_A 로그인이 동작한다. 셀프힐링 복구 로직은 아직 없다.

## 2026-12-29 10:20 KST · [프로토타입] — SITE_A를 기본 목업 로그인 사이트에 연결한다

- 브랜치 `main`.
- OrderAgent의 `SITE_A`가 Web 기본 목업 사이트(`SITE_A_BASE_URL`, 기본값 `http://localhost:3000`) `/mock/login`에 로그인하게 했다. 깨진 로케이터·리뉴얼 화면은 사용하지 않는다.
- 기본 로케이터 `#username`, `#password`, `#login-button`으로 로그인하고 `/mock/home`의 `#login-success`를 확인한다. 로그인 성공 후 브라우저는 닫지 않는다.
- SITE_A 계정 기본값을 목업 계정 `demo` / `demo-mock`으로 맞췄다. SITE_B는 Agent 내부 Mock 다운로드 흐름을 유지한다.
- 변경 파일: `apps/agent/src/order-automation/workflows/site-a.workflow.ts`, `apps/agent/src/order-automation/workflows/site-a.workflow.spec.ts`, `apps/agent/src/order-automation/order-download.service.ts`, `apps/agent/src/order-automation/order-download.integration.spec.ts`, `apps/agent/src/agents/order.agent.spec.ts`, `apps/agent/.env.example`, `apps/agent/README.md`, `apps/web/src/components/dashboard.tsx`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `lint`와 `pnpm --filter web lint`, `build` 통과. 대시보드에서 `SITE_A 로그인해줘`를 실행해 로그인 성공을 확인했다.
- 남은 이슈: 셀프힐링 로직은 아직 이 목업 사이트에 연결하지 않았다.

## 2026-12-28 22:18 KST · [프로토타입] — 셀프힐링 테스트용 목업 로그인 사이트를 추가한다

- 브랜치 `main`.
- Web에 셀프힐링 테스트용 목업 사이트를 추가했다. 기존 로케이터 로그인(`/mock/login`), ID만 바뀐 로그인(`/mock/login-broken`), 레이아웃과 문구까지 바뀐 리뉴얼 로그인(`/mock/login-renewed`)을 분리했다.
- 로그인 성공 시 `/mock/home`으로 이동하고, 실패 시 해당 로그인 화면에 오류를 표시한다. 테스트 계정은 `demo` / `demo-mock`이다.
- 관리자 대시보드 헤더에 기존 로케이터, 깨진 로케이터, 리뉴얼 목업으로 이동하는 버튼을 추가했다.
- 변경 파일: `apps/web/src/app/mock/**`, `apps/web/src/components/mock-login-screen.tsx`, `apps/web/src/components/mock-renewed-login-screen.tsx`, `apps/web/src/components/dashboard.tsx`, `apps/web/src/lib/mock-site.ts`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter web lint`, `pnpm --filter web build` 통과. 브라우저에서 세 로그인 화면 이동, 실패/성공 로그인, 로그아웃을 확인했다.
- 남은 이슈: Agent 셀프힐링 로직은 아직 이 목업 사이트에 연결하지 않았다.

## 2026-12-28 17:31 KST · [프로토타입] — Agent 서버에 PostgreSQL과 Prisma 스키마를 붙인다

- 브랜치 `main`.
- Agent 서버에 Prisma 7과 PostgreSQL 연결을 추가했다. 로케이터 현재값, 대체 로케이터, 실행 이력, 변경 이력을 `automation_locator`, `automation_locator_alt`, `automation_locator_event`, `automation_locator_history`에 저장할 수 있게 스키마와 초기 마이그레이션을 작성했다.
- 로컬 PostgreSQL을 전제로 `DATABASE_URL`만 사용한다. Prisma 로컬 DB, `SHADOW_DATABASE_URL`, Docker Compose 설정은 넣지 않았다.
- 변경 파일: `apps/agent/prisma/**`, `apps/agent/prisma.config.ts`, `apps/agent/src/prisma/**`, `apps/agent/src/app.module.ts`, `apps/agent/src/main.ts`, `apps/agent/package.json`, `apps/agent/.env.example`, `apps/agent/.oxlintrc.json`, `apps/agent/README.md`, `apps/agent/test/app.e2e-spec.ts`, `.env.example`, `.gitignore`, `README.md`, `pnpm-lock.yaml`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `lint` 통과. 초기 마이그레이션 SQL이 설계한 4개 테이블을 만드는지 확인했다.
- 남은 이슈: 셀프힐링 조회·복구 로직과 로케이터 시드는 아직 없다. 로컬 PostgreSQL에 `multi_agent_lab` DB와 마이그레이션 적용이 필요하다.

## 2026-12-28 15:51 KST · [프로토타입] — 킴스클럽 구매오더를 엑셀로 저장한다

- 브랜치 `main`.
- 킴스클럽 구매오더조회에서 납품요청일 `2026-11-04`~`2026-11-06`으로 조회하고, 결과 행을 선택한 뒤 EXCEL을 저장한다.
- Playwright가 받는 임시 파일은 확장자가 없을 수 있어, 사이트 파일명에 확장자가 있으면 그대로 쓰고 없으면 `kimsclub-purchase-orders.xlsx`로 저장한다. 저장한 xlsx는 사용자 `Downloads` 폴더에도 복사한다.
- `PLAYWRIGHT_HEADLESS=false`이면 브라우저를 최대화하고 앞으로 가져와 작업 과정을 볼 수 있게 했다.
- 변경 파일: `apps/agent/src/order-automation/**`, `apps/agent/src/agents/order.agent.ts`, `apps/agent/src/agents/order.agent.spec.ts`, `apps/agent/README.md`, `apps/web/src/components/dashboard.tsx`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `lint` 통과. 대시보드에서 킴스클럽 구매오더 다운로드를 실행했고, `Downloads\구매오더조회.xlsx`가 열리는 엑셀 파일인지 확인했다.
- 남은 이슈: Chrome 다운로드 목록에는 Playwright 임시 파일명이 확장자 없이 보일 수 있다. 로그인 성공 세션은 에이전트 프로세스가 살아있는 동안 유지된다.

## 2026-12-28 14:55 KST · [프로토타입] — 킴스클럽 로그인 후 구매오더조회까지 이동한다

- 브랜치 `main`.
- OrderAgent에 킴스클럽(`KIMSCLUB`) 사이트를 추가했다. `킴스클럽` 키워드가 있으면 EIS에 로그인한 뒤 헤더의 정보서비스, 사이드 메뉴의 발주정보, 구매오더조회 화면까지 이동한다.
- 실제 메뉴에는 `발주정보조회`가 없어 `구매오더조회`(`/por/por010`)로 연결했다. 성공 시 브라우저는 유지하고, 실패 시에만 세션을 닫는다.
- 계정 정보는 `.env`의 `KIMSCLUB_USERNAME`, `KIMSCLUB_PASSWORD`로만 읽고 소스와 커밋에는 넣지 않았다.
- 변경 파일: `apps/agent/src/order-automation/**`, `apps/agent/src/agents/order.agent.ts`, `apps/agent/src/agents/order.agent.spec.ts`, `apps/agent/.env.example`, `apps/agent/README.md`, `apps/web/src/components/dashboard.tsx`, `README.md`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `lint` 통과. 대시보드에서 킴스클럽 구매오더조회 이동과 브라우저 유지를 확인했다.
- 남은 이슈: 킴스클럽 주문 파일 다운로드는 아직 없다.

## 2026-12-28 13:43 KST · [프로토타입] — OrderAgent에 멀티 사이트 주문 자동화를 붙인다

- 브랜치 `main`.
- OrderAgent가 `SITE_A`, `SITE_B`, `거래처 A/B`, `LCN`, `롯데` 키워드를 받으면 Playwright로 사이트 작업을 수행하게 했다. SITE_A/B는 로컬 Mock 사이트에서 주문 파일을 다운로드하고, LCN은 실제 로그인만 수행한다.
- LCN 로그인 성공 시 브라우저를 유지하고, 실패 시에만 세션을 닫는다. 로그인 응답 본문을 페이지 이동 이후에도 읽지 못하면 메인 URL로 성공을 판단한다.
- LCN 계정 정보는 `.env`의 `LCN_GROUP_ID`, `LCN_USER_ID`, `LCN_PASSWORD`로만 읽고 소스와 커밋에는 넣지 않았다.
- 변경 파일: `apps/agent/src/order-automation/**`, `apps/agent/src/agents/**`, `apps/agent/src/supervisor/*.spec.ts`, `apps/agent/package.json`, `apps/agent/.env.example`, `apps/agent/README.md`, `apps/web/src/components/dashboard.tsx`, `README.md`, `.gitignore`, `pnpm-lock.yaml`, `docs/AGENT_WORKLOG.md`.
- 검증: `pnpm --filter agent build`, `test`, `lint` 통과. 대시보드에서 SITE_A/B 다운로드와 LCN 로그인 후 브라우저 유지를 확인했다.
- 남은 이슈: LCN 2차 인증과 주문 파일 다운로드는 아직 없다. 로그인 성공 세션은 에이전트 프로세스가 살아있는 동안 유지된다.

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
