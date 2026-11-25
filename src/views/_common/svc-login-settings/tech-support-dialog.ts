/**
 * 登录页「技术支持」弹框（全模板共用，纯 DOM 实现）
 *
 * 20261116：许可条款要求「技术支持」字样及其弹框、链接不得移除（移除须书面授权）。
 * 原实现是点击直接跳外链；这里改为点击弹出本框，框内含：
 *   1) 源码仓库地址（GitCode / GitHub / Gitee）
 *   2) 著作权与许可权利说明
 *   3) 许可文件 PDF 链接（src/assets/legal 下由 LICENSE / EULA 原文排版生成，新窗口 pdf.js 查看器打开）
 *
 * WHY 不用框架组件：7 个登录模板各有一套布局与样式，弹框做成模块级单例，
 * 任何模板只要调用 openTechSupportDialog() 即可，不必塞进各自的 <template>，
 * 也不会因为模板改版被动丢失。样式全部内联，不依赖全局 CSS。
 *
 * 仓库地址待补充：把 GitHub / Gitee 的 URL 填进 SUPPORT_CHANNELS 即可，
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
  { name: 'GitHub', url: 'https://github.com/llm52283/oa-web' },
  { name: 'Gitee', url: '' }
];

/** 权利说明：与 LICENSE / EULA 的对外口径保持一致，不新增承诺。 */
export const RIGHTS_STATEMENT = [
  '本系统由 广东思软信息科技有限公司 开发并享有著作权，「DDSoft」为许可方商标。',
  '授权方式：源码可见商业许可（LicenseRef-DDSoft-3.0）+ 商业授权双轨。免费自用仅限被许可单位自身（单一法人或其他组织）内部使用，须在首次使用前完成自助登记（发邮件即完成、即时生效）；其母公司、子公司、兄弟公司、关联公司、集团内其他法人、合资 / 合作方、外包 / 代管 / 托管运营方及客户等关联主体不在授权范围，须各自登记并另行取得书面授权；对外服务、分发、OEM / 白标及二次开发须另行取得书面授权。',
  '二次开发：为自身内部使用所做的修改、定制无需事先授权，但成果著作财产权归许可方所有，使用方仅在被许可单位自身范围内保留内部实施许可；对外交付型二次开发或衍生品须事先取得书面授权，且不得向任何单位（含关联主体）分发、转售、托管或提供对外服务。',
  '标识保留：登录页与系统首页底部的「技术支持」字样、本弹框及其中的链接不得移除、遮挡或改写；所用版本原本没有该标识的，须按官方现行规范主动补齐，并在使用前确认点击可正常弹出本弹框，否则视为未取得使用许可。移除须事先取得许可方书面授权。',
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
      <a href="${import.meta.env.BASE_URL}legal.html?file=license" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;">《软件许可协议》LICENSE</a>
      <a href="${import.meta.env.BASE_URL}legal.html?file=eula" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;">《最终用户许可协议》EULA</a>
    </div>

    <div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      技术支持邮箱 <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(SUPPORT_EMAIL)}</a>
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


