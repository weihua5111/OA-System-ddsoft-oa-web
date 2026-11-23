/**
 * 登录页「技术支持」弹框（全模板共用，纯 DOM 实现）
 *
 * 20261116：许可条款要求「技术支持」字样及其弹框、链接不得移除（移除须书面授权）。
 * 原实现是点击直接跳外链；这里改为点击弹出本框，框内含：
 *   1) 源码仓库地址（GitCode / GitHub / Gitee）
 *   2) 著作权与许可权利说明
 *   3) 本地许可文件链接（public/legal 下的 LICENSE 与 EULA 副本）
 *
 * WHY 不用框架组件：7 个登录模板各有一套布局与样式，弹框做成模块级单例，
 * 任何模板只要调用 openTechSupportDialog() 即可，不必塞进各自的 <template>，
 * 也不会因为模板改版被动丢失。样式全部内联，不依赖全局 CSS。
 *
 * 仓库地址待补充：把 GitHub / Gitee 的 URL 填进 SUPPORT_CHANNELS 即可，
 * 留空则该项不渲染（不展示占位假链接）。
 */

export interface SupportChannel {
  name: string;
  url: string;
}

/** 源码仓库通道。留空 = 不展示该项。 */
export const SUPPORT_CHANNELS: SupportChannel[] = [
  { name: 'GitCode', url: 'https://gitcode.com/chen-weihua/oa-web' },
  { name: 'GitHub', url: 'https://github.com/llm52283/oa-web' },
  { name: 'Gitee', url: '' }
];

/** 权利说明：与 LICENSE / EULA 的对外口径保持一致，不新增承诺。 */
export const RIGHTS_STATEMENT = [
  '本系统由 广东思软信息科技有限公司 开发并享有著作权，「DDSoft」为许可方商标。',
  '授权方式：源码可见许可（LicenseRef-DDSoft-2.2）+ 商业授权双轨。合并系统用户数少于 1000 人的单位可免费在内部商用；超出该规模或需对外提供服务，须另行取得书面商业授权。',
  '二次开发：基于本系统二次开发形成的成果，其著作财产权归许可方所有；乙方仅可在本单位内部使用，不得向任何单位分发、转售、托管或提供对外服务。',
  '标识保留：登录页与系统首页底部的「技术支持」字样、本弹框及其中的链接不得移除、遮挡或改写，移除须事先取得许可方书面授权。',
  '第三方组件按其原仓库协议授权，不受本许可限制。'
];

export const SUPPORT_EMAIL = '18826425029@qq.com';

const OVERLAY_ID = 'ddsoft-tech-support-overlay';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function channelRows(): string {
  const rows = SUPPORT_CHANNELS.filter(item => item.url.trim()).map(item => {
    const href = escapeHtml(item.url.trim());
    return `<div style="display:flex;gap:10px;align-items:baseline;margin:6px 0;">
      <span style="flex:0 0 64px;color:#64748b;">${escapeHtml(item.name)}</span>
      <a href="${href}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;word-break:break-all;">${href}</a>
    </div>`;
  });
  if (rows.length) return rows.join('');
  return '<div style="color:#94a3b8;">仓库地址以备案系统公示为准。</div>';
}

// 20261123-chenweihua：许可文件用「同步新标签 + 写入 UTF-8 文档」方式打开。
// 直接跳转 txt/md 依赖服务器声明 charset，缺失时浏览器按本地编码猜码产生乱码；
// 且部分浏览器里 target=_blank 的新页会跑到后台。这里点击时同步 window.open 保证前台新标签，
// 再 fetch 文件内容写成 UTF-8 HTML 文档（pre 保留原文排版），内容与 public 文件逐字一致。
function openLegalFile(url: string, title: string): void {
  const win = window.open('about:blank', '_blank');
  if (!win) return;
  const write = (html: string) => {
    win.document.write(html);
    win.document.close();
  };
  fetch(url)
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    })
    .then(text => {
      write(
        `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>` +
        '<style>body{margin:0;padding:24px;background:#fff;color:#1f2937;font:14px/1.8 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;}pre{margin:0;white-space:pre-wrap;word-break:break-word;font:inherit;}</style>' +
        `</head><body><pre>${escapeHtml(text)}</pre></body></html>`
      );
    })
    .catch(() => {
      write(
        `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>` +
        `<body style="padding:24px;font:14px/1.8 sans-serif;">许可文件加载失败：${escapeHtml(url)}</body></html>`
      );
    });
}

/**
 * 打开「技术支持」弹框。重复调用不会叠加（同一时刻只保留一个）。
 */
export function openTechSupportDialog(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(OVERLAY_ID)) return;

  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute(
    'style',
    'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:24px;'
  );

  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', '技术支持');
  card.setAttribute(
    'style',
    'width:min(600px,100%);max-height:82vh;overflow:auto;background:#fff;color:#1f2937;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,.28);font:14px/1.7 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px 26px;'
  );

  // 20261123-chenweihua：许可文件 href 用 base 绝对路径。原先相对路径 legal/ 会在登录路由
  // （/login/xxx）下解析成 /login/legal/...，命中 SPA 兜底返回应用 HTML，点开没有文件内容
  const legalBase = import.meta.env.BASE_URL || '/';

  card.innerHTML = `
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;">
      <div>
        <div style="font-size:18px;font-weight:600;color:#0f172a;">技术支持</div>
        <div style="margin-top:2px;font-size:12px;color:#94a3b8;">广东思软信息科技有限公司 · DDSoft</div>
      </div>
      <button type="button" id="ddsoft-tech-support-close" aria-label="关闭"
        style="border:0;background:transparent;font-size:22px;line-height:1;color:#94a3b8;cursor:pointer;padding:2px 6px;">×</button>
    </div>

    <div style="margin-top:18px;font-size:13px;font-weight:600;color:#334155;">源码仓库</div>
    <div style="margin-top:6px;">${channelRows()}</div>

    <div style="margin-top:18px;font-size:13px;font-weight:600;color:#334155;">著作权与授权说明</div>
    <div style="margin-top:6px;">
      ${RIGHTS_STATEMENT.map(text => `<p style="margin:0 0 8px;">${escapeHtml(text)}</p>`).join('')}
    </div>

    <div style="margin-top:18px;font-size:13px;font-weight:600;color:#334155;">许可文件</div>
    <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:16px;">
      <a href="${escapeHtml(`${legalBase}legal/LICENSE.txt`)}" data-legal-link target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;">《软件许可协议》LICENSE</a>
      <a href="${escapeHtml(`${legalBase}legal/EULA.md`)}" data-legal-link target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;">《最终用户许可协议》EULA</a>
    </div>

    <div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      技术支持邮箱 <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(SUPPORT_EMAIL)}</a>
    </div>
  `;

  // 20261123-chenweihua：许可文件点击走 openLegalFile（前台新标签 + UTF-8 无乱码），
  // 只绑定这两个链接，不影响弹框内仓库地址等其它链接
  card.querySelectorAll<HTMLAnchorElement>('a[data-legal-link]').forEach(anchor => {
    anchor.addEventListener('click', event => {
      event.preventDefault();
      openLegalFile(anchor.href, anchor.textContent || '');
    });
  });

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };

  function close(): void {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  }

  overlay.addEventListener('click', event => {
    if (event.target === overlay) close();
  });
  card.querySelector('#ddsoft-tech-support-close')?.addEventListener('click', close);
  document.addEventListener('keydown', onKey);

  overlay.appendChild(card);
  document.body.appendChild(overlay);
}
