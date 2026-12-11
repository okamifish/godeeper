import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/error-boundary";
import { SessionBootstrap } from "@/components/auth/session-bootstrap";
import { DocumentLanguage } from "@/components/document-language";
import { WebVitalsReporter } from "@/components/web-vitals";

export const metadata: Metadata = {
  title: "GoDeeper",
  description: "深度推理工作台 - A spatial reasoning workspace for deep thinking and branching exploration.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* 首屏防闪白：只有工作区 / 会加载深色；公开页 /p、/s 永久浅色，不读取主题。 */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=location.pathname;if((p==='/'||p==='')&&localStorage.getItem('godeeper-theme')==='dark'){document.documentElement.classList.add('dark')}}catch(e){}",
          }}
        />
      </head>
      <body>
        {/* 键盘用户可跳过侧栏直接进入画布内容 */}
        <a href="#main-content" className="skip-link">跳到主要内容 / Skip to content</a>
        {/* 语言切换后同步 <html lang>，供读屏与浏览器翻译按正确语言处理。
            依据：accessibility.md（lang 必须反映实际内容语言）。 */}
        <DocumentLanguage />
        <WebVitalsReporter />
        <SessionBootstrap />
        <ErrorBoundary>
          {/* 全站唯一的 main landmark：页面内容全部落在其中。
              依据：accessibility.md §1 Landmarks（单个 main / 所有内容位于 landmark 内）。 */}
          <main id="main-content">{children}</main>
        </ErrorBoundary>
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
