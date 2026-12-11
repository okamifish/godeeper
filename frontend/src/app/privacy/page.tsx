import type { Metadata } from "next";
import { LegalArticle } from "@/components/legal/legal-article";
import { privacyPolicy } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: "隐私政策 · GoDeeper",
  description: "GoDeeper 隐私政策：我们收集哪些信息、如何使用、如何共享，以及你所拥有的权利。",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalArticle doc={privacyPolicy} />;
}
