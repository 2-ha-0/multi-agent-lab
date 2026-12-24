# API Server

프론트엔드 요청을 받아 Agent 서버로 전달하는 NestJS 게이트웨이입니다.

```bash
pnpm --filter api start:dev
```

- Health: `GET http://localhost:3001/health`
- Execute: `POST http://localhost:3001/requests`
- History: `GET http://localhost:3001/requests/history`
