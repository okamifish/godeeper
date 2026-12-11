import type { GoDeeperFlowNode, GoDeeperFlowEdge, CanvasNodeSeed, CanvasEdgeSeed } from './types';
import type { QualityEvaluation } from './question-quality';
import { getToken, refreshAccessToken } from './auth';
import { createSSEParser } from './sse';

/**
 * 流式任务的两道超时：
 * - 总超时：一次 AI 任务最多等 120 秒，避免请求永远挂起、自动保存一直停在 Streaming。
 * - 空闲超时：45 秒没有收到任何数据才放弃，模型思考久但仍在输出的情况不会被误杀。
 */
const STREAM_TOTAL_TIMEOUT_MS = 120_000;
const STREAM_IDLE_TIMEOUT_MS = 45_000;

export interface CanvasData {
  id: string;
  name: string;
  nodes: GoDeeperFlowNode[];
  edges: GoDeeperFlowEdge[];
  snapshotVersion?: number;
  createdAt: string;
  updatedAt: string;
}

export interface LayoutDeltaPayload {
  baseVersion: number;
  nodeUpserts?: Array<Record<string, unknown> & { id: string }>;
  nodeDeletes?: string[];
  edgeUpserts?: Array<Record<string, unknown> & { id: string }>;
  edgeDeletes?: string[];
  groups?: unknown;
  canvasName?: string;
  selectedNodeId?: string;
  ext?: unknown;
}

export interface TaskResult {
  taskId: string;
  /** 由 AI 从用户问题提炼出来的任务标题；旧版接口可能没有 */
  title?: string;
  results: Array<{
    title: string;
    body: string;
  }>;
}

export interface DecomposeResult {
  sourceNode: {
    title: string;
    body: string;
    sourceMeta: string;
  };
  fragmentNodes: Array<{
    title: string;
    body: string;
  }>;
  taskNode: {
    title: string;
    body: string;
    chips: string[];
  };
  resultNodes: Array<{
    title: string;
    body: string;
  }>;
}

export interface OcrPagePayload {
  pageIndex: number;
  markdown: string;
  blocks: Array<{
    idx: number;
    type: string;
    bbox: [number, number, number, number];
    content: string;
    format?: string;
  }>;
  width: number;
  height: number;
}

export interface BacklinkHit {
  canvasId: string;
  canvasTitle: string;
  nodeId: string;
  title: string;
  snippet: string;
  updatedAt: string;
}

export interface BacklinksResponse {
  total: number;
  backlinks: BacklinkHit[];
}

export interface RiskConfigValues {
  burstPerMinute: number;
  failureRateThreshold: number;
  failureMinSamples: number;
  dailyWatchLimitFree: number;
}

export interface RiskConfigResponse {
  config: RiskConfigValues;
  updatedAt: string | null;
}

export type CritiqueFindingKind = "counterexample" | "flaw" | "missing_evidence";

export interface CritiqueFinding {
  kind: CritiqueFindingKind;
  title: string;
  body: string;
}

export interface CritiqueResponse {
  findings: CritiqueFinding[];
}

export interface CritiqueRequest {
  claim: { title: string; body?: string; taskType?: string };
  evidence: Array<{ title: string; text: string }>;
  locale?: "zh" | "en";
}

/** 用户侧只读的方案/额度快照；null 表示不限额 */
export interface MyPlanSnapshot {
  limits: {
    canvases: number | null;
    nodesPerCanvas: number | null;
  };
  usage: {
    canvases: number;
    aiTasksToday: number;
  };
  byok: {
    configured: boolean;
    dailyAiUnlimited: boolean;
  };
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

export interface APIErrorIssue {
  rule?: string;
  message?: string;
  ids?: string[];
}

export class APIError extends Error {
  status: number;
  code?: string;
  issues?: APIErrorIssue[];

  constructor(message: string, init: { status: number; code?: string; issues?: unknown }) {
    super(message);
    this.name = "APIError";
    this.status = init.status;
    this.code = init.code;
    this.issues = Array.isArray(init.issues) ? init.issues as APIErrorIssue[] : undefined;
  }
}

class APIService {
  public async request<T>(path: string, options?: RequestInit): Promise<T> {
    const doFetch = (token: string | null) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      return fetch(`${API_BASE}${path}`, {
        ...options,
        headers: { ...headers, ...(options?.headers as Record<string, string>) },
      });
    };

    let response = await doFetch(getToken());

    // 令牌过期/已被清理时，先用 refresh token 换新再重试一次。
    // 登录/注册自身的 401 是凭证错误，不触发刷新。
    if (response.status === 401 && !path.startsWith('/auth/')) {
      const fresh = await refreshAccessToken();
      if (fresh) response = await doFetch(fresh);
    }

    if (!response.ok) {
      const payload = await response.json().catch(() => ({ message: 'Request failed' })) as {
        error?: string;
        message?: string;
        code?: string;
        issues?: unknown;
      };
      throw new APIError(payload.error || payload.message || `HTTP ${response.status}`, {
        status: response.status,
        code: payload.code,
        issues: payload.issues,
      });
    }

    return response.json();
  }

  // Image upload (canvas image nodes). Returns a private storage object path.
  async uploadImage(dataUrl: string): Promise<string> {
    const token = getToken();
    const blob = await (await fetch(dataUrl)).blob();
    const form = new FormData();
    form.append('file', blob, `image.${blob.type.split('/')[1] || 'jpg'}`);
    const response = await fetch(`${API_BASE}/upload/image`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json() as { path?: string };
    if (!payload.path) throw new Error('Missing image path');
    return payload.path;
  }

  async signImageUrls(paths: string[]): Promise<Record<string, string>> {
    if (paths.length === 0) return {};
    const result = await this.request<{ urls: Record<string, string> }>('/upload/sign', {
      method: 'POST',
      body: JSON.stringify({ paths }),
    });
    return result.urls;
  }

  // OCR (note card)
  async parseNoteImage(blob: Blob, filename = "note-image.jpg"): Promise<OcrPagePayload> {
    const token = getToken();
    const form = new FormData();
    form.append("file", blob, filename);
    const response = await fetch(`${API_BASE}/ocr/parse`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({ error: `HTTP ${response.status}`, code: "OCR_FAILED" }));
      const error = new Error(payload?.error || payload?.code || `HTTP ${response.status}`) as Error & { code?: string };
      error.code = payload?.code;
      throw error;
    }
    const payload = await response.json() as { page: OcrPagePayload };
    return payload.page;
  }

  // Canvas
  async listCanvases() {
    return this.request<any[]>('/canvas');
  }

  async createCanvas(title?: string) {
    return this.request<any>('/canvas', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  }

  async getCanvas(id: string) {
    return this.request<any>(`/canvas/${id}`);
  }

  async saveSnapshot(id: string, snapshot: unknown, options?: { keepalive?: boolean }) {
    return this.request<{ ok: boolean; version?: number }>(`/canvas/${id}/snapshot`, {
      method: 'PUT',
      body: JSON.stringify(snapshot),
      keepalive: options?.keepalive,
    });
  }

  async saveLayoutDelta(id: string, delta: LayoutDeltaPayload, options?: { keepalive?: boolean }) {
    return this.request<{ ok: boolean; version: number }>(`/canvas/${id}/layout`, {
      method: 'PATCH',
      body: JSON.stringify(delta),
      keepalive: options?.keepalive,
    });
  }

  async getNodeBodies(id: string, ids: string[], options?: { signal?: AbortSignal }) {
    if (ids.length === 0) return { bodies: {} as Record<string, string>, truncated: [] as string[] };
    return this.request<{ bodies: Record<string, string>; truncated?: string[] }>(
      `/canvas/${id}/node-bodies?ids=${encodeURIComponent(ids.join(','))}`,
      { signal: options?.signal },
    ).then((result) => ({
      bodies: result.bodies ?? {},
      truncated: result.truncated ?? [],
    }));
  }

  async getPublicCanvas(id: string) {
    return this.request<{
      canvasId: string;
      title: string;
      snapshot: { nodes?: CanvasNodeSeed[]; edges?: CanvasEdgeSeed[] } | null;
      updatedAt: string;
      commentsEnabled: boolean;
    }>(`/public/canvas/${id}`);
  }

  async createPublicComment(canvasId: string, content: string) {
    return this.request<{ ok: boolean; commentId: string }>(`/public/canvas/${canvasId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  async updateCanvas(id: string, data: { title?: string; isPublic?: boolean; allowPublicComments?: boolean }) {
    return this.request(`/canvas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteCanvas(id: string) {
    return this.request(`/canvas/${id}`, { method: 'DELETE' });
  }

  // Auth / API key
  async updateApiKey(data: { apiKey: string; provider?: 'openrouter' | 'openai' | 'anthropic' | 'siliconflow' | 'custom'; baseUrl?: string; modelName?: string }) {
    return this.request<{ ok: boolean }>('/auth/api-key', {
      method: 'PUT',
      body: JSON.stringify({
        apiKey: data.apiKey,
        provider: data.provider ?? 'custom',
        baseUrl: data.baseUrl,
        modelName: data.modelName,
      }),
    });
  }

  // Node
  async syncNodes(canvasId: string, upserts: any[], deletes: string[], replace = false, options?: { keepalive?: boolean }) {
    const body = replace
      ? { canvasId, upserts, deletes, replace }
      : { canvasId, upserts, deletes };
    return this.request<{ ok: boolean }>('/node/sync', {
      method: 'POST',
      body: JSON.stringify(body),
      keepalive: options?.keepalive,
    });
  }

  async getNodeBacklinks(canvasId: string, nodeId: string) {
    return this.request<BacklinksResponse>(
      `/node/backlinks?canvasId=${encodeURIComponent(canvasId)}&nodeId=${encodeURIComponent(nodeId)}`,
    );
  }

  // Task
  async runTask(
    taskId: string,
    prompt: string,
    context: string[],
    model?: string,
    taskType?: string,
    signal?: AbortSignal,
  ) {
    return this.request<TaskResult>(`/task/${taskId}/run`, {
      method: 'POST',
      ...(signal ? { signal } : {}),
      body: JSON.stringify({
        prompt,
        context,
        ...(model ? { model } : {}),
        ...(taskType ? { taskType } : {}),
      }),
    });
  }

  async evaluateQuestionQuality(question: string, context: string, locale: 'zh' | 'en') {
    return this.request<QualityEvaluation>('/quality/evaluate', {
      method: 'POST',
      body: JSON.stringify({ question, context, locale }),
    });
  }

  async streamTask(
    taskId: string,
    prompt: string,
    context: string[],
    model: string,
    onChunk: (chunk: string) => void,
    signal?: AbortSignal,
    taskType?: string,
  ): Promise<TaskResult> {
    const token = getToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    // 内部 controller 同时承载「外部停止」与「超时」两种中止，保证 finally 里能统一清理。
    const controller = new AbortController();
    let timeoutReason: 'total' | 'idle' | null = null;
    const forwardAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', forwardAbort, { once: true });
    }

    const totalTimer = setTimeout(() => {
      timeoutReason = 'total';
      controller.abort();
    }, STREAM_TOTAL_TIMEOUT_MS);
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        timeoutReason = 'idle';
        controller.abort();
      }, STREAM_IDLE_TIMEOUT_MS);
    };
    resetIdleTimer();
    const cleanup = () => {
      clearTimeout(totalTimer);
      if (idleTimer) clearTimeout(idleTimer);
      signal?.removeEventListener('abort', forwardAbort);
    };

    try {
      const response = await fetch(`${API_BASE}/task/${taskId}/stream`, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          prompt,
          context,
          ...(model ? { model } : {}),
          ...(taskType ? { taskType } : {}),
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let final: TaskResult | null = null;
      let streamError: string | null = null;
      const parser = createSSEParser((data) => {
        let event: { type?: string; text?: string; result?: TaskResult; message?: string };
        try {
          event = JSON.parse(data);
        } catch {
          onChunk(data);
          return;
        }
        if (event.type === 'delta' && typeof event.text === 'string') onChunk(event.text);
        else if (event.type === 'done' && event.result) final = event.result;
        else if (event.type === 'error') streamError = event.message ?? 'AI task failed';
        else if (typeof data === 'string') onChunk(data);
      });

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          // 每收到一片数据就重置空闲计时，只有真正长时间无输出才会判超时。
          resetIdleTimer();
          parser(decoder.decode(value, { stream: true }));
        }
      } finally {
        reader.releaseLock();
      }

      if (streamError) throw new Error(streamError);
      if (!final) throw new Error('AI stream ended without result');
      return final;
    } catch (error) {
      // 超时统一转换成稳定错误码，交给 aiErrorMessage 翻译；主动停止仍保留 AbortError。
      if (timeoutReason) {
        throw new Error(timeoutReason === 'total' ? 'AI_STREAM_TIMEOUT' : 'AI_STREAM_IDLE_TIMEOUT');
      }
      throw error;
    } finally {
      cleanup();
    }
  }

  // Import
  async importUrl(url: string, fragmentCount?: number) {
    return this.request<any>('/import/url', {
      method: 'POST',
      body: JSON.stringify({ url, fragmentCount }),
    });
  }

  async importText(text: string, fragmentCount?: number) {
    return this.request<any>('/import/text', {
      method: 'POST',
      body: JSON.stringify({ text, fragmentCount }),
    });
  }

  async importFile(file: File, fragmentCount?: number) {
    const token = getToken();
    const formData = new FormData();
    formData.set('file', file);
    if (fragmentCount) formData.set('fragmentCount', String(fragmentCount));

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${API_BASE}/import/file`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Request failed' }));
      throw new Error(error.error || error.message || `HTTP ${response.status}`);
    }

    return response.json();
  }

  async getAdminRiskConfig(): Promise<RiskConfigResponse> {
    return this.request<RiskConfigResponse>('/admin/risk-config');
  }

  async updateAdminRiskConfig(config: RiskConfigValues): Promise<RiskConfigResponse> {
    return this.request<RiskConfigResponse>('/admin/risk-config', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  }

  // Comment
  async listComments(canvasId: string, nodeId?: string) {
    const query = nodeId ? `?nodeId=${encodeURIComponent(nodeId)}` : '';
    return this.request(`/comment/${canvasId}${query}`);
  }

  async createComment(canvasId: string, content: string, nodeId?: string) {
    return this.request(`/comment/${canvasId}`, {
      method: 'POST',
      body: JSON.stringify({ content, nodeId }),
    });
  }

  async deleteComment(id: string) {
    return this.request(`/comment/${id}`, { method: 'DELETE' });
  }

  // Admin
  async getAdminStats() {
    return this.request<{ users: number; canvases: number; nodes: number; todayAiCalls: number; todayNewUsers: number }>('/admin/stats');
  }

  async getAdminStatsTrend(days = 30) {
    return this.request<{ date: string; new_users: number; new_canvases: number; ai_calls: number }[]>(`/admin/stats/trend?days=${days}`);
  }

  async getHealth() {
    return this.request<{
      status: string;
      version?: string;
      uptimeSeconds?: number;
      dbOk?: boolean;
      timestamp: string;
    }>('/health');
  }

  async getMe() {
    return this.request<{ id: string; email: string; displayName?: string | null }>('/auth/me');
  }

  async getMyPlan() {
    return this.request<MyPlanSnapshot>('/auth/me/plan');
  }

  async getAdminNodeDistribution() {
    return this.request<{ kind: string; count: number }[]>('/admin/stats/node-distribution');
  }

  async getAdminRecentUsers() {
    return this.request<{ id: string; email: string; displayName: string | null; createdAt: string }[]>('/admin/stats/recent-users');
  }

  async getAdminTopCanvases() {
    return this.request<{ id: string; title: string; ownerEmail: string; nodeCount: number; updatedAt: string }[]>('/admin/stats/top-canvases');
  }

  async getAdminUsers(params?: { search?: string }) {
    const q = params?.search ? `?search=${encodeURIComponent(params.search)}` : '';
    return this.request<any[]>('/admin/users' + q);
  }

  async getAdminUser(id: string) {
    return this.request<any>(`/admin/users/${id}`);
  }

  async getAdminUserActivity(id: string, limit = 30) {
    return this.request<any[]>(`/admin/users/${id}/activity?limit=${limit}`);
  }

  async deleteAdminUser(userId: string) {
    return this.request(`/admin/users/${userId}`, { method: 'DELETE' });
  }

  async getAdminCanvases(params?: { search?: string; public?: string }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.public) qs.set('public', params.public);
    const q = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<any[]>('/admin/canvases' + q);
  }

  async getAdminCanvas(id: string) {
    return this.request<any>(`/admin/canvases/${id}`);
  }

  async updateAdminCanvas(id: string, data: { title?: string; isPublic?: boolean }) {
    return this.request(`/admin/canvases/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteAdminCanvas(id: string) {
    return this.request(`/admin/canvases/${id}`, { method: 'DELETE' });
  }

  async getAdminAiUsageOverview() {
    return this.request<{ totalCalls: number; todayCalls: number; activeUsersToday: number; avgPerUser: number }>('/admin/ai-usage/overview');
  }

  async getAdminAiUsageTrend() {
    return this.request<{ date: string; calls: number }[]>('/admin/ai-usage/trend');
  }

  async getAdminAiUsageRanking(params?: { limit?: number }) {
    const q = params?.limit ? `?limit=${params.limit}` : '';
    return this.request<any[]>('/admin/ai-usage/ranking' + q);
  }

  async getAdminAiUsageByFeature(days = 30) {
    return this.request<{ feature: string; calls: number; inputTokens: number; outputTokens: number; costUsd: string }[]>(
      `/admin/ai-usage/by-feature?days=${days}`,
    );
  }

  async getAdminAiUsageByModel(days = 30) {
    return this.request<{ model: string; calls: number; inputTokens: number; outputTokens: number; costUsd: string }[]>(
      `/admin/ai-usage/by-model?days=${days}`,
    );
  }

  async getAdminTaskRuns(params?: { status?: string; model?: string; limit?: number; offset?: number }) {
    const q = new URLSearchParams();
    if (params?.status) q.set("status", params.status);
    if (params?.model) q.set("model", params.model);
    if (params?.limit) q.set("limit", String(params.limit));
    if (params?.offset) q.set("offset", String(params.offset));
    const qs = q.toString();
    return this.request<any[]>(`/admin/task-runs${qs ? `?${qs}` : ""}`);
  }

  // Models
  async getAdminModels() { return this.request<any[]>("/admin/models"); }
  async createAdminModel(data: any) { return this.request<any>("/admin/models", { method: "POST", body: JSON.stringify(data) }); }
  async updateAdminModel(id: string, data: any) { return this.request(`/admin/models/${id}`, { method: "PUT", body: JSON.stringify(data) }); }
  async deleteAdminModel(id: string) { return this.request(`/admin/models/${id}`, { method: "DELETE" }); }

  // Prompts
  async getAdminPrompts(feature?: string) {
    const q = feature ? `?feature=${feature}` : "";
    return this.request<any[]>(`/admin/prompts${q}`);
  }
  async getAdminPromptsCatalog() { return this.request<any[]>("/admin/prompts/catalog"); }
  async getAdminPromptEffective(feature: string) {
    return this.request<any>(`/admin/prompts/effective?feature=${encodeURIComponent(feature)}`);
  }
  async previewAdminPrompt(data: any) {
    return this.request<any>("/admin/prompts/preview", { method: "POST", body: JSON.stringify(data) });
  }
  async testAdminPrompt(data: any) {
    return this.request<any>("/admin/prompts/test", { method: "POST", body: JSON.stringify(data) });
  }
  async suggestAdminPrompt(data: any) {
    return this.request<any>("/admin/prompts/suggest", { method: "POST", body: JSON.stringify(data) });
  }
  async createAdminPrompt(data: any) { return this.request<any>("/admin/prompts", { method: "POST", body: JSON.stringify(data) }); }
  async updateAdminPrompt(id: string, data: any) { return this.request(`/admin/prompts/${id}`, { method: "PUT", body: JSON.stringify(data) }); }
  async deleteAdminPrompt(id: string) { return this.request(`/admin/prompts/${id}`, { method: "DELETE" }); }

  // AI endpoints (prompts managed by backend)
  async aiAnalyzeUrl(url: string, model?: string) {
    return this.request<any>("/ai/analyze-url", { method: "POST", body: JSON.stringify({ url, ...(model ? { model } : {}) }) });
  }
  async aiExpand(pointText: string, summary: string, model?: string) {
    return this.request<{ text: string }>("/ai/expand", { method: "POST", body: JSON.stringify({ pointText, summary, ...(model ? { model } : {}) }) });
  }
  async aiInspire(context: string, model?: string) {
    return this.request<any>("/ai/inspire", { method: "POST", body: JSON.stringify({ context, ...(model ? { model } : {}) }) });
  }
  async aiCritique(input: CritiqueRequest, model?: string) {
    return this.request<CritiqueResponse>("/ai/critique", {
      method: "POST",
      body: JSON.stringify({ ...input, ...(model ? { model } : {}) }),
    });
  }

  // Dashboard enhanced
  async getAdminStatsEnhanced() { return this.request<any>("/admin/stats/enhanced"); }

  // Risk
  async getRiskEvents(status?: string) {
    const q = status ? `?status=${status}` : "";
    return this.request<any[]>(`/admin/risk/events${q}`);
  }
  async resolveRiskEvent(id: string) {
    return this.request(`/admin/risk/events/${id}`, { method: "PUT", body: JSON.stringify({ status: "resolved" }) });
  }
  async getRiskAlerts() { return this.request<any>("/admin/risk/alerts"); }
}

export const api = new APIService();
