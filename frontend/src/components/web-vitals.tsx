"use client";

import { useReportWebVitals } from "next/web-vitals";

/**
 * Web Vitals 采集：开发环境打印到控制台，生产环境把指标挂到 window 事件上，
 * 方便后续接第三方监控而不用改业务代码。
 */
export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.debug(`[web-vitals] ${metric.name}`, metric.value.toFixed(1), metric);
      return;
    }
    window.dispatchEvent(new CustomEvent("godeeper:web-vitals", { detail: metric }));
  });
  return null;
}
