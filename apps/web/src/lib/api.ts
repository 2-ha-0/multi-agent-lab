import type {
  AgentInfo,
  ExecutionHistoryItem,
  HealthStatus,
  SupervisorResponse,
} from "@multi-agent-lab/shared";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as
      | { message?: string | string[] }
      | null;
    const message = Array.isArray(errorBody?.message)
      ? errorBody.message.join(", ")
      : errorBody?.message;

    throw new Error(message ?? `요청에 실패했습니다. (${response.status})`);
  }

  return (await response.json()) as T;
}

export function executeRequest(query: string): Promise<SupervisorResponse> {
  return request<SupervisorResponse>("/requests", {
    method: "POST",
    body: JSON.stringify({ query }),
  });
}

export function fetchHistory(): Promise<ExecutionHistoryItem[]> {
  return request<ExecutionHistoryItem[]>("/requests/history");
}

export function fetchAgents(): Promise<AgentInfo[]> {
  return request<AgentInfo[]>("/agents");
}

export function fetchHealth(): Promise<HealthStatus> {
  return request<HealthStatus>("/health");
}
