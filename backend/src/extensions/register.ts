import * as extensionBackend from "@godeeper/extensions-backend";
import type {
  ExtensionDeps,
  ExtensionModule,
  ExtensionRouteHost,
  ExtensionServices,
} from "@godeeper/extensions-contract";
import { setExtensionServices } from "./runtime";

export interface ExtensionRuntime {
  edition: "stub" | "extension";
  services: ExtensionServices | null;
}

/**
 * 加载当前安装的扩展实现：
 * - 社区版：`@godeeper/extensions-backend` 指向 packages/extensions-stub（空实现）。
 * - 商业构建：同一包名指向外部实现。
 *
 * 用包名替换而不是环境变量分支，避免“装了扩展却忘记设环境变量”的半开状态。
 */
export function registerExtensions(
  app: ExtensionRouteHost,
  deps: ExtensionDeps,
): ExtensionRuntime {
  const mod = extensionBackend as unknown as ExtensionModule;
  mod.register(app, deps);
  const services = mod.createServices ? mod.createServices(deps) : null;
  setExtensionServices(services);
  return {
    edition: mod.edition,
    services,
  };
}
