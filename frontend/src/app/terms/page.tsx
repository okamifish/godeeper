import type { Metadata } from "next";
import { LegalArticle } from "@/components/legal/legal-article";
import { termsOfService } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: "服务条款 · GoDeeper",
  description: "GoDeeper 服务条款：账户、内容、BYOK 与第三方 AI、可接受使用及责任说明。",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalArticle doc={termsOfService} />;
}
