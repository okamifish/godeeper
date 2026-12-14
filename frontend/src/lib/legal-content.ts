export type LegalLanguage = "zh" | "en";

export interface LocalizedText {
  zh: string;
  en: string;
}

export interface LegalSection {
  heading: LocalizedText;
  paragraphs: LocalizedText[];
  bullets?: LocalizedText[];
}

export interface LegalDoc {
  slug: "privacy" | "terms";
  title: LocalizedText;
  updated: string;
  intro: LocalizedText[];
  sections: LegalSection[];
}

/**
 * 上线前需要替换的运营信息。
 * 这些值会直接显示在页面上，发布前必须填写真实主体、邮箱与管辖地。
 */
export const LEGAL_META = {
  operator: "【运营主体待补充】",
  email: "【联系邮箱待补充】",
  jurisdiction: "【适用法律与管辖地待补充】",
};

export const hasLegalPlaceholders =
  LEGAL_META.operator.includes("待补充") ||
  LEGAL_META.email.includes("待补充") ||
  LEGAL_META.jurisdiction.includes("待补充");

export const privacyPolicy: LegalDoc = {
  slug: "privacy",
  title: { zh: "隐私政策", en: "Privacy Policy" },
  updated: "2026-12-12",
  intro: [
    {
      zh: `本隐私政策说明 ${LEGAL_META.operator}（以下简称“我们”）在你使用 GoDeeper 网站、Web 应用、公开分享页与相关接口时，如何收集、使用、保存和共享你的个人信息。本政策是《服务条款》的组成部分。`,
      en: `This Privacy Policy explains how ${LEGAL_META.operator} ("we", "us") collects, uses, stores, and shares personal information when you use the GoDeeper website, web app, public share pages, and related APIs. This policy is part of our Terms of Service.`,
    },
    {
      zh: "GoDeeper 社区版是开源软件。项目维护者只发布源代码，不运营面向公众的社区版托管服务，也不会接收你自托管实例中的数据。你使用的实例由部署该实例的主体运营；本政策中的“我们”指该运营方。请同时查看其提供的隐私说明。",
      en: "The GoDeeper community edition is open-source software. The project maintainers publish source code only; they do not operate a public hosted community service and do not receive data from instances you self-host. The entity operating the instance you use provides the service to you, and \"we\" in this policy means that operator. Please also review any privacy notice they provide.",
    },
  ],
  sections: [
    {
      heading: { zh: "1. 我们收集哪些信息", en: "1. Information We Collect" },
      paragraphs: [
        {
          zh: "我们只收集为你提供服务所必需的信息，主要包括：",
          en: "We collect only the information needed to provide the Service, mainly:",
        },
      ],
      bullets: [
        {
          zh: "账号信息：邮箱地址、显示名称（可选），以及邮箱验证与登录状态。密码由 Supabase Auth 处理，我们不保存明文密码。",
          en: "Account information: email address, optional display name, and email verification and sign-in status. Passwords are handled by Supabase Auth; we do not store plaintext passwords.",
        },
        {
          zh: "你创建的内容：画布名称、节点标题与正文、连线、分组、备注、图片，以及公开分享设置与评论。",
          en: "Your content: canvas names, node titles and bodies, links, groups, notes, images, public sharing settings, and comments.",
        },
        {
          zh: "AI 配置：你选择的模型服务商、模型名称、接口地址与 API Key。API Key 不会通过账号接口返回给浏览器；服务器使用 AES-256-GCM 加密后保存，仅用于代你调用所选服务商。浏览器还会在本地存储中保留一份副本用于自动填充，你可以在设置中清除，或清除浏览器数据。",
          en: "AI configuration: the model provider, model name, API base URL, and API key you choose. Your API key is never returned through the account API; the server stores it encrypted with AES-256-GCM and uses it only to call the provider you selected. Your browser also keeps a local copy for autofill; you can clear it in settings or by clearing browser data.",
        },
        {
          zh: "使用与运行记录：AI 任务的模型、token 数量、耗时、状态与错误信息，用于用量统计、滥用防护和故障排查；不记录提示词与输出正文。",
          en: "Usage and run records: model, token counts, duration, status, and error messages for AI tasks, used for usage statistics, abuse prevention, and troubleshooting; prompts and output bodies are not recorded.",
        },
        {
          zh: "设备与日志：服务器与托管服务商的标准访问日志可能记录 IP 地址、浏览器与设备类型、请求时间与错误信息，用于安全防护和故障排查。",
          en: "Device and logs: standard access logs on our servers and hosting providers may record IP addresses, browser and device type, request times, and error information for security and troubleshooting.",
        },
        {
          zh: "本地偏好与缓存：语言、主题、快捷键、镜头位置、画布正文缓存，以及上述 API Key 本地副本，保存在你的浏览器中。",
          en: "Local preferences and caches: language, theme, keyboard shortcuts, viewport position, cached canvas bodies, and the local API key copy described above are stored in your browser.",
        },
      ],
    },
    {
      heading: { zh: "2. 我们如何使用信息", en: "2. How We Use Information" },
      paragraphs: [
        {
          zh: "我们使用上述信息来：提供、同步和维护服务；验证身份并保护账号安全；执行你发起的 AI 功能；回复你的支持请求；防止滥用、欺诈与安全事件；遵守法律义务并执行我们的条款。",
          en: "We use this information to provide, sync, and maintain the Service; authenticate you and keep accounts secure; run AI features you request; respond to support requests; prevent abuse, fraud, and security incidents; and comply with legal obligations and enforce our terms.",
        },
        {
          zh: "我们不会把你的画布内容用于训练 AI 模型，也不会将其出售给第三方。",
          en: "We do not use your canvas content to train AI models, and we do not sell it to third parties.",
        },
      ],
    },
    {
      heading: { zh: "3. AI 功能与你的数据", en: "3. AI Features and Your Data" },
      paragraphs: [
        {
          zh: "GoDeeper 社区版采用 BYOK（自带密钥）模式：当你触发 AI 功能时，为完成本次请求所必需的画布内容会从服务器转发给你配置的模型服务商。该服务商如何保存、使用或训练你的数据，取决于你与其签订的协议和账户设置，请阅读其隐私政策。",
          en: "The GoDeeper community edition uses a bring-your-own-key (BYOK) model: when you use an AI feature, the canvas content needed to complete that request is forwarded from our server to the model provider you configured. How that provider stores, uses, or trains on your data depends on your agreement and account settings with them; please review their privacy policy.",
        },
        {
          zh: "当你使用链接解析功能时，服务器会抓取你提交的链接正文，并把它与本次请求一起发送给你配置的模型服务商。",
          en: "When you use link analysis, our server fetches the page you submitted and sends its text to the model provider you configured as part of that request.",
        },
        {
          zh: "如果部署方启用了图片文字识别（OCR）或问题深度评估，相关图片、问题与少量上下文会发送给对应的第三方处理服务；未启用的部署不会发送这些数据。",
          en: "If the operator enables image text recognition (OCR) or question-depth evaluation, the relevant images, questions, and a small amount of context are sent to the corresponding third-party processing service. Deployments that do not enable these features do not send such data.",
        },
        {
          zh: "为处理支持请求、排查故障与应对滥用，经授权的管理员可以查看账号信息、画布内容与运行记录。管理员访问受部署方的权限控制。",
          en: "Authorized administrators may access account information, canvas content, and run records to handle support requests, troubleshoot failures, and address abuse. Administrator access is controlled by the operator.",
        },
        {
          zh: "公开分享是主动行为：你选择公开的画布可以被任何获得链接的人查看。请不要在公开画布中放置敏感个人信息。",
          en: "Public sharing is your choice: a canvas you publish can be viewed by anyone with the link. Do not place sensitive personal information in a public canvas.",
        },
      ],
    },
    {
      heading: { zh: "4. 我们如何共享信息", en: "4. How We Share Information" },
      paragraphs: [
        {
          zh: "我们不会出售你的个人信息，也不会将其用于跨站行为广告。仅在以下情况下共享：",
          en: "We do not sell your personal information or use it for cross-context behavioral advertising. We share it only:",
        },
      ],
      bullets: [
        {
          zh: "服务提供商：提供数据库与认证（Supabase）、对象存储、托管与邮件发送等基础设施的服务商，仅在为我们提供服务所必需的范围内处理数据。",
          en: "With service providers: vendors that provide database and authentication (Supabase), object storage, hosting, and email delivery, only as needed to provide their services to us.",
        },
        {
          zh: "部署方启用的第三方处理服务：例如 OCR 服务商或问题深度评估服务，仅在对应功能启用时接收必要数据。",
          en: "With third-party processing services enabled by the operator: for example an OCR provider or a question-depth evaluation service, which receive necessary data only when the corresponding feature is enabled.",
        },
        {
          zh: "你指定的 AI 服务商：当你使用 BYOK 功能时，必要内容会发送给该服务商。",
          en: "With the AI provider you choose: when you use BYOK features, the necessary content is sent to that provider.",
        },
        {
          zh: "法律与安全：当我们善意认为法律要求，或为保护用户、公众与我们的权利、财产和安全所必需时。",
          en: "For legal and safety reasons: when we believe in good faith that the law requires it, or that it is necessary to protect the rights, property, and safety of users, the public, or us.",
        },
        {
          zh: "业务转移：在合并、收购、融资或资产出售中，个人信息可能作为资产的一部分转移，并继续受本政策约束。",
          en: "In a business transfer: in connection with a merger, acquisition, financing, or sale of assets, personal information may transfer as part of the assets and remain subject to this policy.",
        },
        {
          zh: "经你同意或按你的指示。",
          en: "With your consent or at your direction.",
        },
      ],
    },
    {
      heading: { zh: "5. Cookie 与本地存储", en: "5. Cookies and Local Storage" },
      paragraphs: [
        {
          zh: "我们使用必要的本地存储来保持登录状态、携带会话凭证，并记住你的语言、主题与快捷键偏好，同时缓存部分画布正文以便快速打开。社区版默认不集成广告 Cookie 或第三方行为分析；如果你的部署方自行接入分析工具，应由其向你披露。",
          en: "We use essential local storage to keep you signed in, carry session credentials, remember your language, theme, and shortcut preferences, and cache parts of canvas bodies for faster loading. The community edition does not include advertising cookies or third-party behavioral analytics by default; if your operator adds analytics, they must disclose it to you.",
        },
        {
          zh: "你可以在浏览器中清除这些数据，但清除后可能需要重新登录，偏好设置也会恢复默认。",
          en: "You can clear this data in your browser, but you may need to sign in again and your preferences will reset.",
        },
      ],
    },
    {
      heading: { zh: "6. 数据保留", en: "6. Data Retention" },
      paragraphs: [
        {
          zh: "账号信息与画布内容会保留至你删除它们或删除账号。删除画布时系统先做软删除标记，通常最多保留 30 天后从活跃数据库中清除；实际清理在后续访问时触发，时间取决于部署方的运行情况。界面当前不提供画布回收站。",
          en: "Account information and canvas content are kept until you delete them or your account. Deleting a canvas applies a soft-delete marker; the record is normally kept for up to 30 days and then removed from the active database. Cleanup runs on later access, so timing depends on how the operator runs the service. The interface does not currently provide a canvas recycle bin.",
        },
        {
          zh: "账号删除会移除活跃数据库中的账号记录及关联内容（画布、节点、评论等），并同时删除 Supabase Auth 中的登录账号；备份中的副本按部署方设定的备份周期过期。法律要求保留的记录会在法定期限内保留。",
          en: "Deleting an account removes the account record and related content (canvases, nodes, comments, and similar data) from the active database, and also deletes the sign-in account in Supabase Auth. Copies in backups expire on the backup schedule set by the operator. Records we must keep by law are retained for the required period.",
        },
        {
          zh: "目前账号删除需要联系部署方管理员处理；删除前请先导出需要保留的画布。",
          en: "Account deletion currently requires contacting the operator's administrator. Export any canvases you want to keep before requesting deletion.",
        },
      ],
    },
    {
      heading: { zh: "7. 安全", en: "7. Security" },
      paragraphs: [
        {
          zh: "我们采取合理的技术与组织措施保护你的信息，包括传输加密（HTTPS）、对服务器端保存的 API Key 使用 AES-256-GCM 加密，以及限制数据访问权限。浏览器本地保存的 API Key 副本不受服务器端加密保护，请在共用设备上使用后清除本地数据或退出登录。",
          en: "We use reasonable technical and organizational measures to protect your information, including encryption in transit (HTTPS), AES-256-GCM encryption for API keys stored on the server, and access controls. The local API key copy stored in your browser is not protected by server-side encryption; on shared devices, clear local data or sign out after use.",
        },
        {
          zh: "没有任何系统能保证绝对安全。如果你发现账号或数据可能已被泄露，请立即联系我们。",
          en: "No system is completely secure. If you believe your account or data may have been compromised, contact us immediately.",
        },
      ],
    },
    {
      heading: { zh: "8. 国际数据传输", en: "8. International Data Transfers" },
      paragraphs: [
        {
          zh: "你的数据可能存储或处理在你或部署方选择的地区。使用境外服务商（例如模型服务商或云托管）时，数据可能跨境传输；我们会要求服务商采取适当的保护措施。",
          en: "Your data may be stored or processed in the region chosen by you or your operator. When using providers in other countries (such as model providers or cloud hosting), data may be transferred across borders; we require providers to apply appropriate safeguards.",
        },
      ],
    },
    {
      heading: { zh: "9. 你的权利", en: "9. Your Rights" },
      paragraphs: [
        {
          zh: "你可以在应用内查看和修改账号信息与画布内容，并通过导出功能取回画布数据。你也可以要求访问、更正、删除或获取你的个人信息副本，或撤回此前的同意。",
          en: "You can view and edit your account information and canvas content in the app, and export your canvas data. You may also request access to, correction of, deletion of, or a copy of your personal information, or withdraw consent.",
        },
        {
          zh: `如需行使上述权利，请发送邮件至 ${LEGAL_META.email}。我们可能需要验证你的身份。我们不会因你行使权利而歧视你。`,
          en: `To exercise these rights, email ${LEGAL_META.email}. We may need to verify your identity. We will not discriminate against you for exercising your rights.`,
        },
      ],
    },
    {
      heading: { zh: "10. 儿童隐私", en: "10. Children's Privacy" },
      paragraphs: [
        {
          zh: "本服务不面向 13 岁以下儿童（欧洲经济区为 16 岁以下）。如果你未满 18 岁，只能在父母或监护人同意并监督下使用本服务。若我们发现收集了儿童的个人信息，会尽快删除。",
          en: "The Service is not intended for children under 13 (or under 16 in the European Economic Area). If you are under 18, you may use the Service only with the consent and supervision of a parent or guardian. If we learn that we collected a child's personal information, we will delete it promptly.",
        },
      ],
    },
    {
      heading: { zh: "11. 第三方链接与服务", en: "11. Third-Party Links and Services" },
      paragraphs: [
        {
          zh: "本服务可能包含指向第三方网站或服务的链接。这些第三方不受我们控制，其隐私做法适用其自己的政策，我们不承担责任。",
          en: "The Service may link to third-party websites or services. We do not control them, their privacy practices are governed by their own policies, and we are not responsible for them.",
        },
      ],
    },
    {
      heading: { zh: "12. 本政策的变更", en: "12. Changes to This Policy" },
      paragraphs: [
        {
          zh: "我们可能不时更新本政策。发生重大变更时，我们会更新本页面内容与“最后更新”日期，并在合理可行时通过应用内提示或邮件通知你。",
          en: "We may update this policy from time to time. If we make material changes, we will update this page and the \"Last updated\" date, and where reasonably practicable notify you in the app or by email.",
        },
      ],
    },
    {
      heading: { zh: "13. 联系我们", en: "13. Contact Us" },
      paragraphs: [
        {
          zh: `如对本政策或个人信息处理有疑问，请联系：${LEGAL_META.email}。`,
          en: `If you have questions about this policy or our handling of personal information, contact us at ${LEGAL_META.email}.`,
        },
      ],
    },
  ],
};

export const termsOfService: LegalDoc = {
  slug: "terms",
  title: { zh: "服务条款", en: "Terms of Service" },
  updated: "2026-12-12",
  intro: [
    {
      zh: `欢迎使用 GoDeeper。本服务条款（以下简称“条款”）是你与 ${LEGAL_META.operator}（以下简称“我们”）之间关于使用 GoDeeper 网站、Web 应用、公开分享页与相关接口的协议。`,
      en: `Welcome to GoDeeper. These Terms of Service ("Terms") are an agreement between you and ${LEGAL_META.operator} ("we", "us") governing your use of the GoDeeper website, web app, public share pages, and related APIs.`,
    },
    {
      zh: "创建账号或使用本服务，即表示你同意本条款与《隐私政策》。如果你不同意，请不要使用本服务。",
      en: "By creating an account or using the Service, you agree to these Terms and our Privacy Policy. If you do not agree, do not use the Service.",
    },
    {
      zh: "GoDeeper 社区版是开源软件。项目维护者只发布源代码，不运营面向公众的社区版托管服务；本条款中的“我们”指你所用实例的运营方。",
      en: "The GoDeeper community edition is open-source software. The project maintainers publish source code only and do not operate a public hosted community service; \"we\" in these Terms means the operator of the instance you use.",
    },
  ],
  sections: [
    {
      heading: { zh: "1. 资格", en: "1. Eligibility" },
      paragraphs: [
        {
          zh: "你需年满 13 岁（欧洲经济区为 16 岁）才能使用本服务。若你未满 18 岁，只能在父母或监护人同意并监督下使用。若法律禁止你使用本服务，则不得使用。",
          en: "You must be at least 13 years old (16 in the European Economic Area) to use the Service. If you are under 18, you may use the Service only with the consent and supervision of a parent or guardian. You may not use the Service if applicable law bars you from doing so.",
        },
      ],
    },
    {
      heading: { zh: "2. 账户与安全", en: "2. Accounts and Security" },
      paragraphs: [
        {
          zh: "你需要提供准确的账号信息并及时更新。你负责保管账号凭证，并对账号下发生的活动负责。如发现未经授权的使用，请立即通知我们。",
          en: "You must provide accurate account information and keep it up to date. You are responsible for safeguarding your credentials and for all activity under your account. Notify us immediately if you learn of unauthorized use.",
        },
      ],
    },
    {
      heading: { zh: "3. 服务内容与变更", en: "3. The Service and Changes" },
      paragraphs: [
        {
          zh: "GoDeeper 提供以画布为核心的深度思考与 AI 辅助功能。社区版是开源软件，你可以自行部署；不同部署实例的功能、数据与运营方可能不同。",
          en: "GoDeeper provides a canvas-based workspace for deep thinking with AI assistance. The community edition is open-source software that you may self-host; features, data, and operators may differ between deployments.",
        },
        {
          zh: "我们可能新增、调整或停止部分功能，包括标注为 beta、预览或实验性的功能。这类功能可能不稳定或随时变化。",
          en: "We may add, change, or discontinue features, including features labeled beta, preview, or experimental. Such features may be unstable or change at any time.",
        },
      ],
    },
    {
      heading: { zh: "4. 自带密钥（BYOK）与第三方 AI 服务", en: "4. BYOK and Third-Party AI Services" },
      paragraphs: [
        {
          zh: "社区版采用 BYOK 模式。你需要在模型服务商处自行注册并获取 API Key。你与该服务商之间的费用、配额、数据处理与合规责任，由你与服务商自行约定。",
          en: "The community edition uses BYOK. You must obtain an API key from a model provider. Fees, quotas, data processing, and compliance obligations between you and that provider are governed by your agreement with them.",
        },
        {
          zh: "部署方可能启用额外的第三方处理服务（如图片文字识别或问题深度评估）。这些处理的范围与目的会在隐私政策中说明。",
          en: "The operator may enable additional third-party processing services (such as image text recognition or question-depth evaluation). Their scope and purpose are described in the Privacy Policy.",
        },
        {
          zh: "你应确保 API Key 的保管与使用符合服务商条款，并自行承担由此产生的费用。AI 输出可能不准确、不完整或具有误导性，不应作为唯一依据或专业建议。",
          en: "You must keep and use your API key in compliance with the provider's terms and are responsible for charges it incurs. AI output may be inaccurate, incomplete, or misleading and should not be your only source of truth or a substitute for professional advice.",
        },
      ],
    },
    {
      heading: { zh: "5. 你的内容", en: "5. Your Content" },
      paragraphs: [
        {
          zh: "你保留你在本服务中创建内容的全部权利。你授予我们一项有限的、非独占的许可，仅为向你提供与保护服务而托管、存储、处理、传输和展示这些内容，包括按你的操作发送给 AI 服务商或公开分享给获得链接的人。",
          en: "You retain all rights in the content you create in the Service. You grant us a limited, non-exclusive license to host, store, process, transmit, and display that content solely to provide and secure the Service, including sending it to AI providers at your request or sharing it publicly with anyone who has the link.",
        },
        {
          zh: "你应确保你对上传的内容拥有必要权利，且内容与你的使用不违反法律或他人权利。公开分享后，我们无法收回他人已经复制或保存的内容。",
          en: "You must ensure you have the rights needed to upload your content and that it and your use of it do not violate any law or third-party rights. Once you share content publicly, we cannot recall copies others have already made.",
        },
      ],
    },
    {
      heading: { zh: "6. 可接受使用", en: "6. Acceptable Use" },
      paragraphs: [
        {
          zh: "你只能出于合法目的使用本服务。你不得：",
          en: "You may use the Service only for lawful purposes. You must not:",
        },
      ],
      bullets: [
        { zh: "违反任何适用法律或法规；", en: "violate any applicable law or regulation;" },
        { zh: "上传或传播侵权、威胁、欺诈、骚扰或违法内容；", en: "upload or distribute infringing, threatening, fraudulent, harassing, or unlawful content;" },
        { zh: "未经授权访问、攻击、干扰或破坏本服务及其服务器；", en: "access, attack, interfere with, or damage the Service or its servers without authorization;" },
        { zh: "使用爬虫、脚本或其他自动化方式绕过访问限制、速率限制或安全措施；", en: "use crawlers, scripts, or other automation to bypass access limits, rate limits, or security measures;" },
        { zh: "上传病毒、恶意代码或其他有害程序；", en: "introduce viruses, malware, or other harmful code;" },
        { zh: "冒充他人或侵犯他人的知识产权、隐私权或其他权利。", en: "impersonate others or infringe intellectual property, privacy, or other rights." },
      ],
    },
    {
      heading: { zh: "7. 开源许可与知识产权", en: "7. Open-Source License and Intellectual Property" },
      paragraphs: [
        {
          zh: "GoDeeper 社区版的源代码以 MIT 许可证发布，你可以按照该许可证的条款使用、修改和分发。本条款不改变你在该许可证下享有的权利。",
          en: "The source code of the GoDeeper community edition is released under the MIT License, and you may use, modify, and distribute it under that license. These Terms do not limit your rights under that license.",
        },
        {
          zh: "GoDeeper 的名称、标识、界面设计与文档（源代码除外）仍归其权利人所有。未经书面许可，不得将其用于暗示背书或关联。",
          en: "The GoDeeper name, logos, interface design, and documentation (excluding source code) remain the property of their owners. You may not use them to imply endorsement or affiliation without written permission.",
        },
      ],
    },
    {
      heading: { zh: "8. 费用", en: "8. Fees" },
      paragraphs: [
        {
          zh: "社区版本身不收取软件费用。你自行承担模型服务商的 API 费用，以及自行部署所需的服务器、数据库与网络费用。",
          en: "The community edition itself does not charge for the software. You are responsible for model provider API fees and for the servers, databases, and network costs of your deployment.",
        },
      ],
    },
    {
      heading: { zh: "9. 可用性与免责声明", en: "9. Availability and Disclaimers" },
      paragraphs: [
        {
          zh: "本服务按“现状”和“可获得”的基础提供，不附带任何明示或默示的保证，包括适销性、特定用途适用性与不侵权的保证。我们不保证服务不中断、无错误或数据永不丢失。请定期导出重要内容。",
          en: "The Service is provided \"as is\" and \"as available\", without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose, and non-infringement. We do not guarantee uninterrupted, error-free operation or that data will never be lost. Export important content regularly.",
        },
      ],
    },
    {
      heading: { zh: "10. 责任限制", en: "10. Limitation of Liability" },
      paragraphs: [
        {
          zh: "在法律允许的最大范围内，我们不对任何间接、附带、特殊、后果性或惩罚性损害承担责任，包括利润、数据、商誉或业务机会的损失。因本服务产生的累计责任不超过你在主张发生前十二个月内为使用本服务支付的费用（如未付费，则为 100 元人民币或等值货币）。",
          en: "To the maximum extent permitted by law, we are not liable for any indirect, incidental, special, consequential, or punitive damages, including lost profits, data, goodwill, or business opportunities. Our aggregate liability arising from the Service will not exceed the amount you paid for the Service in the twelve months before the claim arose (or CNY 100 or equivalent if you paid nothing).",
        },
      ],
    },
    {
      heading: { zh: "11. 暂停与终止", en: "11. Suspension and Termination" },
      paragraphs: [
        {
          zh: "你可以随时停止使用本服务。如需删除账号，请联系我们；删除前请先导出需要保留的内容。",
          en: "You may stop using the Service at any time. To delete your account, contact us; export anything you want to keep first.",
        },
        {
          zh: "如果你违反本条款、法律或我们的安全要求，我们可以限制、暂停或终止你对本服务的访问。",
          en: "We may limit, suspend, or terminate your access if you breach these Terms, the law, or our security requirements.",
        },
      ],
    },
    {
      heading: { zh: "12. 适用法律与争议", en: "12. Governing Law and Disputes" },
      paragraphs: [
        {
          zh: `本条款适用 ${LEGAL_META.jurisdiction} 的法律，不考虑法律冲突规则。因本条款产生的争议，双方应先友好协商；协商不成的，提交有管辖权的法院解决。`,
          en: `These Terms are governed by the laws of ${LEGAL_META.jurisdiction}, without regard to conflict-of-law rules. The parties will first try to resolve disputes in good faith; unresolved disputes will be submitted to a court of competent jurisdiction.`,
        },
      ],
    },
    {
      heading: { zh: "13. 条款变更", en: "13. Changes to These Terms" },
      paragraphs: [
        {
          zh: "我们可能更新本条款。发生重大变更时，我们会更新本页面内容与“最后更新”日期，并在合理可行时通过应用内提示或邮件通知你。变更生效后继续使用本服务，即表示你接受更新后的条款。",
          en: "We may update these Terms. If we make material changes, we will update this page and the \"Last updated\" date, and where reasonably practicable notify you in the app or by email. Continuing to use the Service after changes take effect means you accept the updated Terms.",
        },
      ],
    },
    {
      heading: { zh: "14. 联系我们", en: "14. Contact Us" },
      paragraphs: [
        {
          zh: `如对本条款有疑问，请联系：${LEGAL_META.email}。`,
          en: `If you have questions about these Terms, contact us at ${LEGAL_META.email}.`,
        },
      ],
    },
  ],
};

export const LEGAL_DOCS: Record<LegalDoc["slug"], LegalDoc> = {
  privacy: privacyPolicy,
  terms: termsOfService,
};
