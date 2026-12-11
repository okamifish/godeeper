import {
  api,
  type CritiqueRequest,
  type CritiqueResponse,
} from "./api";

export interface LLMResult {
  title: string;
  body: string;
}

export interface LLMTaskResponse {
  results: LLMResult[];
  title?: string;
}

export interface InspireResult {
  question: string;
  reason: string;
  prerequisites: string[];
}

export interface UrlAnalysis {
  title: string;
  summary: string;
  keyPoints: { text: string; body: string }[];
}

// Connection test still calls LLM directly (no product prompt)
function resolveEndpoint(raw: string): string {
  let url = raw.trim().replace(/\/+$/, "");
  if (url.endsWith("/chat/completions")) return url;
  if (url.endsWith("/v1")) return `${url}/chat/completions`;
  return `${url}/v1/chat/completions`;
}

export async function testConnection(
  baseUrl: string,
  apiKey: string,
  modelName: string,
): Promise<void> {
  const url = resolveEndpoint(baseUrl);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: modelName, messages: [{ role: "user", content: "Hi" }], max_tokens: 5 }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: { message: `HTTP ${res.status}` } }));
    throw new Error(err.error?.message ?? `HTTP ${res.status}`);
  }
}

// All product LLM calls go through backend — prompts managed centrally

export async function runLLMTask(
  _baseUrl: string,
  _apiKey: string,
  _modelName: string,
  prompt: string,
  context: string[],
  _signal?: AbortSignal,
  _language?: "zh" | "en",
  taskType?: string,
  onChunk?: (chunk: string) => void,
): Promise<LLMTaskResponse> {
  const useStream = Boolean(onChunk && process.env.NEXT_PUBLIC_API_URL);
  const res = useStream && onChunk
    ? await api.streamTask("inline", prompt, context, _modelName, onChunk, _signal, taskType)
    : await api.runTask("inline", prompt, context, _modelName, taskType, _signal);
  return {
    results: res.results ?? [],
    title: res.title,
  };
}

export async function analyzeUrl(
  _baseUrl: string,
  _apiKey: string,
  model: string | undefined,
  url: string,
  _signal?: AbortSignal,
  _language?: "zh" | "en",
  _jinaApiKey?: string,
): Promise<UrlAnalysis> {
  return api.aiAnalyzeUrl(url, model);
}

export async function expandPoint(
  _baseUrl: string,
  _apiKey: string,
  model: string | undefined,
  pointText: string,
  summary: string,
  _signal?: AbortSignal,
  _language?: "zh" | "en",
): Promise<string> {
  const result = await api.aiExpand(pointText, summary, model);
  return result.text;
}

export async function generateInspiration(
  _baseUrl: string,
  _apiKey: string,
  model: string | undefined,
  context: string,
  _signal?: AbortSignal,
  _language?: "zh" | "en",
): Promise<InspireResult> {
  return api.aiInspire(context, model);
}

export async function generateCritique(
  _model: string | undefined,
  input: CritiqueRequest,
): Promise<CritiqueResponse> {
  return api.aiCritique(input, _model);
}
