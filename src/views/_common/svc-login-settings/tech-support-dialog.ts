/**
 * 登录页「技术支持」弹框（全模板共用，纯 DOM 实现）
 *
 * 20261116：许可条款要求「技术支持」字样及其弹框、链接不得移除（移除须书面授权）。
 * 原实现是点击直接跳外链；这里改为点击弹出本框，框内含：
 *   1) 源码仓库地址（GitCode / GitHub）
 *   2) 著作权与许可权利说明
 *   3) 许可文件 PDF 链接（src/assets/legal 下由 LICENSE 原文排版生成，新窗口 pdf.js 查看器打开）
 *
 * WHY 不用框架组件：7 个登录模板各有一套布局与样式，弹框做成模块级单例，
 * 任何模板只要调用 openTechSupportDialog() 即可，不必塞进各自的 <template>，
 * 也不会因为模板改版被动丢失。样式全部内联，不依赖全局 CSS。
 *
 * 仓库地址待补充：把 GitHub 的 URL 填进 SUPPORT_CHANNELS 即可，
 * 留空则该项不渲染（不展示占位假链接）。
 */

// 20261124-chenweihua：许可文件指向独立入口 legal.html（pdf.js canvas 渲染，不用系统/浏览器
// 原生阅读器），target=_blank 普通新标签导航，不经过应用路由与登录守卫，无 JS 拦截

export interface SupportChannel {
  name: string;
  url: string;
}

/** 源码仓库通道。留空 = 不展示该项。 */
export const SUPPORT_CHANNELS: SupportChannel[] = [
  { name: 'GitCode', url: 'https://gitcode.com/chen-weihua/oa-web' },
  { name: 'GitHub', url: 'https://github.com/llm52283/ddsoft-oa-web' }
];

/** 权利说明：与 LICENSE 的对外口径保持一致，不新增承诺。 */
export const RIGHTS_STATEMENT = [
  '本系统由 广东思软信息科技有限公司 开发并享有著作权。',
  '授权方式：《思软开放许可协议 1.0》。就使用、复制、修改、合并、发布、分发、再许可与商业利用本软件这些行为而言，无需付费、无需登记、无需另行取得书面许可。',
  '唯一条件：保留登录页面与登录后首页右上角的「技术支持」入口字样和本说明对话框，不得删除、隐藏、置空、改写链接。未保留的，不构成本协议项下的授权使用。移除该标识不属于前述免费范围，须事先取得著作权人书面授权并支付授权费用。',
  '第三方组件按其原仓库协议授权，不受本协议约束。'
];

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
  return '<div style="color:#94a3b8;">源码仓库地址请见官方仓库公布。</div>';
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
    'width:min(600px,100%);max-height:82vh;overflow:auto;background:#fff;color:#1f2937;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,.28);font:14px/1.7 system-ui,-apple-system,"Noto Sans SC","Noto Sans",sans-serif,"Noto Color Emoji";padding:24px 26px;'
  );

  card.innerHTML = `
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;">
      <div>
        <div style="font-size:18px;font-weight:600;color:#0f172a;">技术支持</div>
        <div style="margin-top:2px;font-size:12px;color:#94a3b8;">广东思软信息科技有限公司</div>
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
      <a href="${import.meta.env.BASE_URL}legal.html?file=license" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;">《思软开放许可协议 1.0》LICENSE</a>
    </div>

    <div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      技术支持邮箱 <a href="mailto:czyweihua@vip.qq.com" style="color:#2563eb;text-decoration:none;">czyweihua@vip.qq.com</a>
    </div>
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
  card.querySelector('#ddsoft-tech-support-close')?.addEventListener('click', close);
  document.addEventListener('keydown', onKey);

  overlay.appendChild(card);
  document.body.appendChild(overlay);
}
