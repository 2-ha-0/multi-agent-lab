"use client";

import type {
  AgentId,
  AgentInfo,
  ExecutionHistoryItem,
  ExecutionStatus,
  HealthStatus,
  SupervisorResponse,
} from "@multi-agent-lab/shared";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  executeRequest,
  fetchAgents,
  fetchHealth,
  fetchHistory,
} from "@/lib/api";

const SAMPLE_QUERIES = [
  "최근 주문 배송 상태를 알려줘",
  "다음 달 수요 예측을 보여줘",
  "주문 내역을 엑셀로 만들어줘",
  "SITE_A 주문 파일을 다운로드해줘",
  "거래처 B 주문 파일을 다운로드해줘",
  "LCN 로그인해줘",
  "킴스클럽 구매오더 다운로드해줘",
];

const AGENT_LABELS: Record<AgentId, string> = {
  order: "OrderAgent",
  forecast: "ForecastAgent",
  excel: "ExcelAgent",
};

type RunState = "idle" | "running" | "success" | "failed" | "unmatched";

export function Dashboard() {
  const [query, setQuery] = useState(SAMPLE_QUERIES[0]);
  const [runState, setRunState] = useState<RunState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SupervisorResponse | null>(null);
  const [history, setHistory] = useState<ExecutionHistoryItem[]>([]);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const selectedAgents = result?.selectedAgents ?? [];

  const statusLabel = useMemo(() => {
    switch (runState) {
      case "running":
        return "실행 중";
      case "success":
        return "완료";
      case "failed":
        return "실패";
      case "unmatched":
        return "Agent 미선택";
      default:
        return "대기";
    }
  }, [runState]);

  useEffect(() => {
    async function loadMeta() {
      try {
        const [nextHistory, nextAgents, nextHealth] = await Promise.all([
          fetchHistory(),
          fetchAgents(),
          fetchHealth(),
        ]);
        setHistory(nextHistory);
        setAgents(nextAgents);
        setHealth(nextHealth);
      } catch (metaError) {
        setHealth({
          status: "degraded",
          service: "api",
          agentServer: "down",
        });
        setError(
          metaError instanceof Error
            ? metaError.message
            : "서버 상태를 불러오지 못했습니다.",
        );
      }
    }

    void loadMeta();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();

    if (!trimmed) {
      setError("요청 내용을 입력해 주세요.");
      return;
    }

    setRunState("running");
    setError(null);

    try {
      const nextResult = await executeRequest(trimmed);
      setResult(nextResult);
      setRunState(nextResult.status);
      const nextHistory = await fetchHistory();
      setHistory(nextHistory);
    } catch (submitError) {
      setRunState("failed");
      setError(
        submitError instanceof Error
          ? submitError.message
          : "요청 실행에 실패했습니다.",
      );
    }
  }

  function applyHistory(item: ExecutionHistoryItem) {
    setQuery(item.query);
    setResult(item.result);
    setRunState(item.status);
    setError(null);
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-zinc-500">Supervisor Prototype</p>
            <h1 className="text-2xl font-semibold tracking-tight">
              Multi-Agent 관리자 대시보드
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-zinc-600">
              요청을 입력하면 API 서버가 Agent 서버로 전달하고, Supervisor가
              키워드를 기준으로 Agent를 선택한 뒤 결과를 취합합니다.
            </p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <HealthBadge health={health} />
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                href="/mock/login"
                className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                기존 로케이터
              </Link>
              <Link
                href="/mock/login-broken"
                className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                깨진 로케이터
              </Link>
              <Link
                href="/mock/login-renewed"
                className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                리뉴얼 목업
              </Link>
            </div>
          </div>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-col gap-2">
              <label htmlFor="query" className="text-sm font-medium">
                사용자 요청
              </label>
              <textarea
                id="query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                rows={4}
                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none ring-zinc-400 focus:ring-2"
                placeholder="예: 최근 주문 배송 상태를 알려줘"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {SAMPLE_QUERIES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setQuery(sample)}
                  className="rounded-full border border-zinc-200 px-3 py-1 text-xs text-zinc-600 hover:bg-zinc-50"
                >
                  {sample}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={runState === "running"}
                className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-zinc-400"
              >
                {runState === "running" ? "실행 중..." : "요청 실행"}
              </button>
              {error ? <p className="text-sm text-red-600">{error}</p> : null}
            </div>
          </form>

          <section className="grid gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-medium text-zinc-500">선택된 Agent</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedAgents.length > 0 ? (
                  selectedAgents.map((agentId) => (
                    <span
                      key={agentId}
                      className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-medium text-white"
                    >
                      {AGENT_LABELS[agentId]}
                    </span>
                  ))
                ) : (
                  <p className="text-sm text-zinc-500">아직 선택된 Agent가 없습니다.</p>
                )}
              </div>
            </article>

            <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-medium text-zinc-500">Agent 실행 상태</h2>
              <p className="mt-3 text-lg font-semibold">{statusLabel}</p>
              <p className="mt-1 text-sm text-zinc-500">
                {result
                  ? `${result.startedAt} → ${result.completedAt}`
                  : "요청을 실행하면 상태가 갱신됩니다."}
              </p>
            </article>
          </section>

          <article className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-medium text-zinc-500">최종 처리 결과</h2>
            {result ? (
              <div className="mt-4 flex flex-col gap-4">
                <p className="text-sm leading-6 text-zinc-700">{result.summary}</p>
                {result.agentResults.map((agentResult) => (
                  <div
                    key={`${agentResult.requestId}-${agentResult.agentId}`}
                    className="rounded-xl border border-zinc-200 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">{agentResult.agentName}</p>
                      <StatusPill status={agentResult.status} />
                    </div>
                    <p className="mt-2 text-sm text-zinc-600">{agentResult.summary}</p>
                    <pre className="mt-3 overflow-x-auto rounded-lg bg-zinc-50 p-3 text-xs text-zinc-700">
                      {JSON.stringify(agentResult.data, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-zinc-500">
                실행 결과가 여기에 표시됩니다.
              </p>
            )}
          </article>
        </div>

        <aside className="flex flex-col gap-6">
          <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-medium text-zinc-500">등록된 Agent</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {agents.map((agent) => (
                <li key={agent.id} className="rounded-xl border border-zinc-200 p-3">
                  <p className="text-sm font-medium">{agent.name}</p>
                  <p className="mt-1 text-xs leading-5 text-zinc-500">
                    {agent.description}
                  </p>
                </li>
              ))}
              {agents.length === 0 ? (
                <li className="text-sm text-zinc-500">Agent 목록을 불러오지 못했습니다.</li>
              ) : null}
            </ul>
          </article>

          <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-medium text-zinc-500">실행 이력</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {history.map((item) => (
                <li key={item.requestId}>
                  <button
                    type="button"
                    onClick={() => applyHistory(item)}
                    className="w-full rounded-xl border border-zinc-200 p-3 text-left hover:bg-zinc-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusPill status={item.status} />
                      <span className="text-[11px] text-zinc-400">
                        {new Date(item.createdAt).toLocaleString("ko-KR")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-700">{item.query}</p>
                    <p className="mt-1 text-xs text-zinc-500">{item.summary}</p>
                  </button>
                </li>
              ))}
              {history.length === 0 ? (
                <li className="text-sm text-zinc-500">아직 실행 이력이 없습니다.</li>
              ) : null}
            </ul>
          </article>
        </aside>
      </section>
    </div>
  );
}

function HealthBadge({ health }: { health: HealthStatus | null }) {
  const apiOk = health?.status === "ok" || health?.status === "degraded";
  const agentOk = health?.agentServer === "ok";

  return (
    <div className="flex flex-col gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs">
      <span>API: {health ? (apiOk ? "연결됨" : "확인 필요") : "확인 중"}</span>
      <span>Agent: {health ? (agentOk ? "연결됨" : "연결 안 됨") : "확인 중"}</span>
    </div>
  );
}

function StatusPill({
  status,
}: {
  status: ExecutionStatus | "success" | "failed";
}) {
  const styles =
    status === "success"
      ? "bg-emerald-50 text-emerald-700"
      : status === "unmatched"
        ? "bg-amber-50 text-amber-700"
        : "bg-red-50 text-red-700";

  const label =
    status === "success" ? "성공" : status === "unmatched" ? "미선택" : "실패";

  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${styles}`}>
      {label}
    </span>
  );
}
