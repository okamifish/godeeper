import type { ExtensionServices } from "@godeeper/extensions-contract";

/**
 * 当前安装的扩展服务。
 * 社区版为 null；核心在需要时读取通用钩子。
 */
let extensionServices: ExtensionServices | null = null;

export function setExtensionServices(services: ExtensionServices | null | undefined) {
  extensionServices = services ?? null;
}

export function getExtensionServices(): ExtensionServices | null {
  return extensionServices;
}
