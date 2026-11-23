/**
 * 登录页「技术支持」弹框（全模板共用，纯 DOM 实现）
 *
 * 20261116：许可条款要求「技术支持」字样及其弹框、链接不得移除（移除须书面授权）。
 * 原实现是点击直接跳外链；这里改为点击弹出本框，框内含：
 *   1) 源码仓库地址（GitCode / GitHub / Gitee）
 *   2) 著作权与许可权利说明
 *   3) 许可文件 PDF 预览（src/assets/legal 下由 LICENSE / EULA 原文排版生成）
 *
 * WHY 不用框架组件：7 个登录模板各有一套布局与样式，弹框做成模块级单例，
 * 任何模板只要调用 openTechSupportDialog() 即可，不必塞进各自的 <template>，
 * 也不会因为模板改版被动丢失。样式全部内联，不依赖全局 CSS。
 *
 * 仓库地址待补充：把 GitHub / Gitee 的 URL 填进 SUPPORT_CHANNELS 即可，
 * 留空则该项不渲染（不展示占位假链接）。
 */

// 20261124-chenweihua：PDF 走 vite 资产管线（?url 导入）。public 目录在 dev server 有启动期缓存，
// 新增文件会落 SPA 兜底返回 index.html 致 iframe ERR_ABORTED；资产导入 dev/build 都保证 application/pdf
import eulaPdfUrl from '@/assets/legal/EULA.pdf?url';
import licensePdfUrl from '@/assets/legal/LICENSE.pdf?url';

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

// 20261123-chenweihua：许可文件改为 PDF（src/assets/legal 下由原文排版生成），点击在
// 技术支持弹框「上方」开 PDF 预览层，iframe 走浏览器内置 PDF 阅读器，
// 中文与排版由 PDF 自身保证，不再依赖服务器 charset 或新标签行为。
const PDF_OVERLAY_ID = 'ddsoft-legal-pdf-overlay';

function openLegalPdf(url: string, title: string): void {
  if (document.getElementById(PDF_OVERLAY_ID)) return;

  const overlay = document.createElement('div');
  overlay.id = PDF_OVERLAY_ID;
  overlay.setAttribute(
    'style',
    'position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:24px;'
  );

  const card = document.createElement('div');
  card.setAttribute(
    'style',
    'width:min(960px,100%);height:min(92vh,100%);background:#fff;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,.35);'
  );
  card.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px;border-bottom:1px solid #e2e8f0;">
      <div style="font-size:15px;font-weight:600;color:#0f172a;">${escapeHtml(title)}</div>
      <button type="button" id="ddsoft-legal-pdf-close" aria-label="关闭"
        style="border:0;background:transparent;font-size:22px;line-height:1;color:#94a3b8;cursor:pointer;padding:2px 6px;">×</button>
    </div>
    <iframe src="${escapeHtml(url)}" title="${escapeHtml(title)}" style="flex:1;border:0;width:100%;"></iframe>
  `;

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
  card.querySelector('#ddsoft-legal-pdf-close')?.addEventListener('click', close);
  document.addEventListener('keydown', onKey);

  overlay.appendChild(card);
  // 20261124-chenweihua：预览层挂到技术支持弹框 overlay 子级（父层 z-index 99999），
  // 子层 100000 在父层堆叠上下文内稳定盖住弹框卡片，保证 PDF 在弹框上方；无弹框时兜底挂 body
  (document.getElementById(OVERLAY_ID) || document.body).appendChild(overlay);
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
      <a href="${escapeHtml(licensePdfUrl)}" data-legal-link target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;">《软件许可协议》LICENSE</a>
      <a href="${escapeHtml(eulaPdfUrl)}" data-legal-link target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;">《最终用户许可协议》EULA</a>
    </div>

    <div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      技术支持邮箱 <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(SUPPORT_EMAIL)}</a>
    </div>
  `;

  // 20261123-chenweihua：许可文件点击走 openLegalPdf（弹框上方 PDF 预览层），
  // 只绑定这两个链接，不影响弹框内仓库地址等其它链接
  card.querySelectorAll<HTMLAnchorElement>('a[data-legal-link]').forEach(anchor => {
    anchor.addEventListener('click', event => {
      event.preventDefault();
      openLegalPdf(anchor.href, anchor.textContent || '');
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
