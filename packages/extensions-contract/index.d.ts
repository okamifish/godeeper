/**
 * 可选扩展包的公开契约。
 *
 * 只描述最小接入面：路由、认证、数据库、模型调用与提示词覆盖。
 * 不包含任何具体功能名称、请求/响应结构或能力清单。
 */

export type ExtensionEdition = "stub" | "extension";

export interface ExtensionUser {
  id: string;
  email: string;
}

export interface ExtensionRequest {
  param(name: string): string;
  header(name: string): string | undefined;
  query(name: string): string | undefined;
  json<T = unknown>(): Promise<T>;
}

/** 扩展处理器需要的最小上下文；Hono 的 Context 结构上满足它。 */
export interface ExtensionContext {
  get(key: "user"): ExtensionUser;
  req: ExtensionRequest;
  json(body: unknown, status?: number): Response;
}

export type ExtensionNext = () => Promise<void>;
export type ExtensionHandler = (c: ExtensionContext, next: ExtensionNext) => unknown;

/** 扩展模块自己组装的路由器；核心负责把实例挂到 app 上。 */
export interface ExtensionRouter {
  use(path: string, ...handlers: ExtensionHandler[]): unknown;
  get(path: string, ...handlers: ExtensionHandler[]): unknown;
  post(path: string, ...handlers: ExtensionHandler[]): unknown;
  put(path: string, ...handlers: ExtensionHandler[]): unknown;
  patch(path: string, ...handlers: ExtensionHandler[]): unknown;
  delete(path: string, ...handlers: ExtensionHandler[]): unknown;
}

/** 扩展模块可以注册到核心 app 上的最小路由能力。 */
export interface ExtensionRouteHost {
  route(path: string, app: ExtensionRouter): unknown;
}

/** 核心注入的 sql 模板标签，保证与核心使用同一个数据库实例。 */
export type ExtensionSql = (strings: TemplateStringsArray, ...values: unknown[]) => unknown;

/**
 * 核心注入的数据库实例（Drizzle）。
 * 只保证 execute 可用；扩展需要查询自己的表时，按自己的 schema 断言即可。
 */
export interface ExtensionDatabase {
  execute(query: unknown): Promise<unknown[]>;
  [key: string]: unknown;
}

export interface ExtensionUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export type ExtensionUsageCallback = (usage: ExtensionUsage) => void;

/** 核心提供给扩展模块的依赖；只允许公开、稳定的能力。 */
export interface ExtensionDeps {
  createRouter(): ExtensionRouter;
  authMiddleware: ExtensionHandler;
  db: ExtensionDatabase;
  sql: ExtensionSql;
  isUuid: (value: string | undefined | null) => boolean;
  /** 核心统一的提及片段截断，避免两套实现漂移。 */
  backlinkSnippet(body: string, max?: number): string;
  /** 核心统一的软删除画布清理。 */
  purgeExpiredCanvases(userId: string): Promise<void>;
  /** 核心提供的底层模型调用：扩展自带提示词与归一化，核心只负责凭据与用量上报。 */
  runSystemPrompt(input: {
    userId: string;
    system: string;
    prompt: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
    onUsage?: ExtensionUsageCallback;
  }): Promise<string>;
  /** 只读取后台覆盖；没有覆盖时返回 null，由扩展包使用自己的默认提示词。 */
  getPromptOverride(feature: string): Promise<string | null>;
  /** 渲染后台提示词模板（含变量替换与覆盖）。 */
  resolvePrompt(name: string, variables?: Record<string, string | number>): Promise<string>;
}

/** 扩展可向核心提供的通用服务。 */
export interface ExtensionServices {
  /**
   * 可选：覆盖当前用户的画布数量上限。
   * 返回 null 表示不覆盖，核心继续使用免费额度。
   */
  resolveCanvasLimit?(userId: string): Promise<number | null>;
}

export interface ExtensionModule {
  readonly edition: ExtensionEdition;
  register(app: ExtensionRouteHost, deps: ExtensionDeps): void;
  /** 需要在核心同路径接口里组合的能力；社区版没有这个工厂。 */
  createServices?(deps: ExtensionDeps): ExtensionServices;
}
