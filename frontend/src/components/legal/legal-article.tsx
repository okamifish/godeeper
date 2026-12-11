"use client";

import Link from "next/link";
import { useCanvasStore } from "@/lib/canvas-store";
import { hasLegalPlaceholders, LEGAL_DOCS, type LegalDoc, type LegalLanguage } from "@/lib/legal-content";
import styles from "./legal.module.css";

const OTHER_DOC = { privacy: "terms", terms: "privacy" } as const;

export function LegalArticle({ doc }: { doc: LegalDoc }) {
  const language = useCanvasStore((s) => s.language);
  const setLanguage = useCanvasStore((s) => s.setLanguage);

  const pick = (value: { zh: string; en: string }) => value[language] ?? value.zh;
  const other = LEGAL_DOCS[OTHER_DOC[doc.slug]];

  return (
    <div className={styles.page}>
      <div className={styles.sheet}>
        <div className={styles.topbar}>
          <Link href="/" className={styles.back}>
            ← {language === "zh" ? "返回 GoDeeper" : "Back to GoDeeper"}
          </Link>
          <div className={styles.langSwitch} role="group" aria-label={language === "zh" ? "语言切换" : "Language switch"}>
            {(["zh", "en"] as LegalLanguage[]).map((value) => (
              <button
                key={value}
                type="button"
                className={value === language ? styles.langActive : styles.langButton}
                aria-pressed={value === language}
                onClick={() => setLanguage(value)}
              >
                {value === "zh" ? "中文" : "English"}
              </button>
            ))}
          </div>
        </div>

        <article className={styles.article} lang={language === "zh" ? "zh-CN" : "en"}>
          <h1 className={styles.title}>{pick(doc.title)}</h1>
          <p className={styles.updated}>
            {language === "zh" ? "最后更新：" : "Last updated: "}
            {doc.updated}
          </p>

          {hasLegalPlaceholders && (
            <div className={styles.draftBanner} role="note">
              {language === "zh"
                ? "草案提示：运营主体、联系邮箱与适用法律尚未填写，正式发布前必须替换为真实信息。"
                : "Draft notice: the operator, contact email, and governing law are placeholders and must be replaced with real information before launch."}
            </div>
          )}

          {doc.intro.map((paragraph) => (
            <p key={paragraph.zh} className={styles.paragraph}>
              {pick(paragraph)}
            </p>
          ))}

          {doc.sections.map((section) => (
            <section key={section.heading.zh} className={styles.section}>
              <h2 className={styles.heading}>{pick(section.heading)}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph.zh} className={styles.paragraph}>
                  {pick(paragraph)}
                </p>
              ))}
              {section.bullets && (
                <ul className={styles.list}>
                  {section.bullets.map((item) => (
                    <li key={item.zh} className={styles.listItem}>
                      {pick(item)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>

        <footer className={styles.footer}>
          <Link href={`/${other.slug}`} className={styles.footerLink}>
            {language === "zh" ? `阅读${other.title.zh}` : `Read our ${other.title.en}`}
          </Link>
          <span className={styles.copy}>© 2026 GoDeeper</span>
        </footer>
      </div>
    </div>
  );
}
