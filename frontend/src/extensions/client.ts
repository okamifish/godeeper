const EXTENSIONS_BASE_URL = (process.env.NEXT_PUBLIC_EXTENSIONS_URL ?? "").replace(/\/$/, "");

export function extensionsEnabled(): boolean {
  return Boolean(EXTENSIONS_BASE_URL);
}

/** 中性扩展请求骨架：公开版未配置时不会被调用。 */
export async function requestExtension<T>(path: string, init?: RequestInit): Promise<T> {
  if (!EXTENSIONS_BASE_URL) {
    throw new Error("EXTENSIONS_DISABLED");
  }
  const response = await fetch(`${EXTENSIONS_BASE_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    throw new Error(`EXTENSION_REQUEST_FAILED_${response.status}`);
  }
  return response.json() as Promise<T>;
}
