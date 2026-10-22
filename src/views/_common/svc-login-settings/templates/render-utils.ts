/**
 * 登录模板静态渲染（iframe srcdoc 预览）共用工具
 *
 * 20261019-chenweihua：登录页全内容可配置整改时新建。
 * 7 个模板的 renderStaticHtml 都要做同一批文本处理，抽成一处避免 7 份实现漂移。
 */

/**
 * HTML 转义。
 * 管理员配置的文案会原样注入 iframe srcdoc，不转义时一个 `<` 就能破坏预览结构，
 * 引号能 breakout 属性。配置后台仅限管理员，风险低但破损是必然的。
 */
export function esc(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 换行转 <br/>：heroDesc 这类多行文案用 \n 表达换行（静态预览里没有 pre-line） */
export function nl2br(text: unknown): string {
  return esc(text).replace(/\r\n|\r|\n/g, '<br/>');
}

/**
 * 欢迎语 + 表单副标题拼接（系统当前版）。
 * 欢迎语为空时剥掉副标题前导标点，避免出现「，请输入您的账户信息」这种残句；
 * 两者都为空返回空串，由调用方决定是否渲染整个副标题行。
 */
export function joinWelcomeSubtitle(welcome: unknown, subtitle: unknown): string {
  const w = String(welcome ?? '').trim();
  const s = String(subtitle ?? '');
  if (w && s) return `${esc(w)}${esc(s)}`;
  if (s) return esc(s.replace(/^[，,。、；;：:\s]+/, ''));
  return esc(w);
}

/** 品牌区副标语：`{系统名} · {标语}`，标语为空时只显示系统名 */
export function brandTaglineHtml(systemName: unknown, tagline: unknown): string {
  const name = String(systemName ?? '').trim();
  const tag = String(tagline ?? '').trim();
  if (name && tag) return `${esc(name)} · ${esc(tag)}`;
  return esc(name || tag);
}

/** 品牌区副标语（Vue 模板用，Vue 自动转义，不能再 esc） */
export function brandTaglineText(systemName: unknown, tagline: unknown): string {
  const name = String(systemName ?? '').trim();
  const tag = String(tagline ?? '').trim();
  if (name && tag) return `${name} · ${tag}`;
  return name || tag;
}

/** 欢迎语 + 表单副标题拼接（Vue 模板用，不做 HTML 转义） */
export function joinWelcomeSubtitleText(welcome: unknown, subtitle: unknown): string {
  const w = String(welcome ?? '').trim();
  const s = String(subtitle ?? '');
  if (w && s) return `${w}${s}`;
  if (s) return s.replace(/^[，,。、；;：:\s]+/, '');
  return w;
}

/**
 * {systemName} 占位符替换。
 * 京东风格版的扫码文案默认值里带系统名，用占位符表达才能在改系统名时自动跟随，
 * 同时管理员又可以整体改写这些文案。
 */
export function fillSystemName(text: unknown, systemName: unknown): string {
  return String(text ?? '').replace(/\{systemName\}/g, String(systemName ?? ''));
}

/** 第三方按钮的圆形缩写（极简/渐变模板的「微」「Q」圆钮）：取配置文字首字符 */
export function firstChar(text: unknown, fallback: string): string {
  const t = String(text ?? '').trim();
  return t ? [...t][0] : fallback;
}

/**
 * 页脚「技术支持」链接 HTML（不带分隔符，由各模板按自己的分隔符样式拼接）。
 * 文字为空 → 不渲染；链接为空 → 退化为纯文字 span。
 */
export function techSupportHtml(text: unknown, link: unknown): string {
  const t = String(text ?? '').trim();
  const l = String(link ?? '').trim();
  if (!t) return '';
  if (!l) return `<span class="footer-link">${esc(t)}</span>`;
  return `<a href="${esc(l)}" class="footer-link" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
}

/** 页脚链接拼接：把「技术支持」与自定义链接用统一分隔符连起来，空项自动过滤 */
export function joinFooterLinks(parts: (string | false)[], separator: string): string {
  return parts.filter(Boolean).join(separator);
}

/**
 * 主题色转半透明 rgba：品牌区背景叠在背景图上，需要按透明度混色。
 *
 * 20261022-chenweihua-从 template-3-modern.vue 的 <script setup> 块搬到这里：
 * setup 块里的顶层函数是 setup() 的局部变量，普通 <script> 块（模块级）里的
 * renderStaticHtml 引用不到，会抛 ReferenceError: lightenColor is not defined。
 * import 会被编译到模块顶层（两个块共享），函数定义不会 —— 所以纯函数必须放模块里。
 */
export function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full =
    h.length === 3
      ? h
          .split('')
          .map(c => c + c)
          .join('')
      : h;
  const r = Number.parseInt(full.substring(0, 2), 16);
  const g = Number.parseInt(full.substring(2, 4), 16);
  const b = Number.parseInt(full.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** 主题色提亮：与背景图混色时避免整块过暗 */
export function lightenColor(hex: string): string {
  const h = hex.replace('#', '');
  const full =
    h.length === 3
      ? h
          .split('')
          .map(c => c + c)
          .join('')
      : h;
  let r = Number.parseInt(full.substring(0, 2), 16);
  let g = Number.parseInt(full.substring(2, 4), 16);
  let b = Number.parseInt(full.substring(4, 6), 16);
  r = Math.min(255, Math.round(r + (255 - r) * 0.5));
  g = Math.min(255, Math.round(g + (255 - g) * 0.5));
  b = Math.min(255, Math.round(b + (255 - b) * 0.5));
  return `#${[r, g, b].map(x => x.toString(16).padStart(2, '0')).join('')}`;
}
