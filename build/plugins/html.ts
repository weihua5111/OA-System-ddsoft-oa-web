import type { Plugin } from 'vite';

/**
 * index.html 构建期处理：
 *   1. 注入 buildTime 元信息；
 *   2. CSP connect-src 通配收敛（20261029-安全审计 L-5）；
 *   3. 20261114（开源前独立安全审计 H1 / M2）：frame-src 与 WS 白名单同样改为
 *      env 驱动，移除 index.html 里写死的 `frame-src https://*` 与内网地址——
 *      前者等于允许把任意 https 站点嵌进 iframe（钓鱼/点击劫持面），
 *      后者把生产内网拓扑写进了公开产物。
 *
 * 四个占位符都在 index.html 的 meta CSP 里，dev 与 build 都会经过本插件替换：
 *   __CSP_CONNECT_WILDCARD__ ← VITE_CSP_CONNECT_EXTRA
 *   __CSP_FRAME_EXTRA__      ← VITE_CSP_FRAME_EXTRA（+ 配置的 kk/Teable 源）
 *   __CSP_WS_EXTRA__         ← VITE_CSP_WS_EXTRA
 *   __CSP_SCRIPT_EXTRA__     ← VITE_CSP_UNSAFE_EVAL（20261115 审计 H1）
 *
 * 安全默认：frame-src 只放行 'self' 加显式配置的源，**不再回落 https://***。
 * 有独立域名的预览/嵌入服务（kkFileView、Teable、OnlyOffice）必须在
 * VITE_CSP_FRAME_EXTRA 中列出，见 .env.prod.example 说明。
 *
 * 20261115（审计 H1 收尾）：script-src 的 unsafe-* 也从 HTML 里抽走，改由构建期决定。
 * 生产产物默认 `script-src 'self'`，两处内联首帧脚本已外置为 public/boot/*.js；
 * 详细理由与「表单设计器自定义函数」的放行开关见 resolveScriptSrcExtra。
 */

/** CSP 占位符：必须与 index.html 完全一致 */
const CONNECT_WILDCARD_TOKEN = '__CSP_CONNECT_WILDCARD__';
const FRAME_EXTRA_TOKEN = '__CSP_FRAME_EXTRA__';
const WS_EXTRA_TOKEN = '__CSP_WS_EXTRA__';
const SCRIPT_EXTRA_TOKEN = '__CSP_SCRIPT_EXTRA__';

/** 过滤出合法的 https origin / 源表达式，拒绝通配与非 https 条目 */
function filterCspSources(raw: string | undefined, protocols: RegExp, label: string): string {
  if (!raw || !raw.trim()) return '';
  const accepted: string[] = [];
  for (const entry of raw
    .split(/\s+/)
    .map(s => s.trim())
    .filter(Boolean)) {
    if (entry.includes('*') || !protocols.test(entry)) {
      // eslint-disable-next-line no-console
      console.warn(`[csp] ${label} 丢弃非法或含通配的条目: ${entry}`);
    } else {
      accepted.push(entry);
    }
  }
  return accepted.join(' ');
}

/**
 * 由 VITE_CSP_CONNECT_EXTRA 计算占位符替换值。
 * 导出供单测直接断言（不必起 vite）。
 */
export function resolveConnectSrcValue(raw: string | undefined): string {
  if (!raw || !raw.trim()) return 'https://*';
  const accepted = filterCspSources(raw, /^https:\/\//, 'VITE_CSP_CONNECT_EXTRA');
  // 全部被丢弃时回落通配：宁可与历史一致，也不产出「什么都不放行」把 dev 打挂
  return accepted || 'https://*';
}

/**
 * frame-src 附加源。与 connect-src 不同，**没有**通配回落：
 * 配置为空就是只有 'self'，避免把任意外部站点塞进 iframe。
 */
export function resolveFrameSrcValue(raw: string | undefined, extraOrigins: string[] = []): string {
  const fromEnv = filterCspSources(raw, /^https:\/\//, 'VITE_CSP_FRAME_EXTRA');
  const fromConfig = extraOrigins
    .map(origin => {
      try {
        const url = new URL(origin);
        return url.protocol === 'https:' ? url.origin : '';
      } catch {
        return '';
      }
    })
    .filter(Boolean);
  return Array.from(new Set([fromEnv, ...fromConfig].filter(Boolean))).join(' ');
}

/** connect-src 里额外的 ws/wss 源；只接受 ws(s):// 且不含通配 */
export function resolveWsSrcValue(raw: string | undefined): string {
  return filterCspSources(raw, /^wss?:\/\//, 'VITE_CSP_WS_EXTRA');
}

/**
 * script-src 的附加指令（20261115 审计 H1 收尾）。
 *
 * 为什么不能直接删掉 unsafe-eval：表单设计器的函数编辑器（FnEditor.vue）与
 * @form-create/utils 的 parseFn/makeFn 仍会在**设计态**用 new Function 编译作者写的
 * 语句体；渲染态虽已由 formCreateRuleSecurity 剥离函数字符串，但硬删会让设计器
 * 的函数编辑/预览直接抛 EvalError。因此采取「默认严格 + 显式开关」：
 *
 *   - 生产（mode=prod）默认返回 ''，产物 script-src 只有 'self'；
 *   - 生产且 VITE_CSP_UNSAFE_EVAL=Y：返回 'unsafe-eval'，供确实需要设计器自定义
 *     函数的部署方显式接受风险（必须在 SECURITY.md 风险登记表登记）；
 *   - 非生产（dev/test）返回两个 unsafe-*：Vite HMR / 运行时模板编译需要，
 *     且这些值不会进入对外发布的构建产物。
 *
 * 注意：'unsafe-inline' 在任何生产模式下都不再放行 —— 两处首帧内联脚本已外置为
 * public/boot/first-paint.js 与 public/boot/loading-brand.js（同源外部脚本）。
 */
export function resolveScriptSrcExtra(raw: string | undefined, mode?: string): string {
  const isProd = mode === 'prod';
  if (!isProd) return "'unsafe-inline' 'unsafe-eval'";
  const enabled = /^(y|yes|true|1)$/iu.test(raw?.trim() ?? '');
  if (!enabled) return '';
  // eslint-disable-next-line no-console
  console.warn(
    '[csp] 已显式开启 VITE_CSP_UNSAFE_EVAL=Y：生产 script-src 含 unsafe-eval，' +
      '表单设计器自定义函数可用，但 XSS 可用 eval 绕过其它限制。' +
      '请在 SECURITY.md 风险登记表登记该风险接受，并优先把设计器部署在独立域名/内网。'
  );
  return "'unsafe-eval'";
}

export interface HtmlPluginOptions {
  connectExtra?: string;
  frameExtra?: string;
  wsExtra?: string;
  /** VITE_CSP_UNSAFE_EVAL：生产是否显式放行 unsafe-eval（设计器自定义函数） */
  unsafeEval?: string;
  /** 需要自动加入 frame-src 的业务源（kkFileView / Teable 等） */
  frameOrigins?: string[];
  mode?: string;
}

export function setupHtmlPlugin(buildTime: string, options: HtmlPluginOptions | string = {}, mode?: string) {
  // 兼容旧的三参数调用：setupHtmlPlugin(buildTime, connectExtra, mode)
  const opts: HtmlPluginOptions =
    typeof options === 'string' ? { connectExtra: options, mode } : { ...options, mode: options.mode ?? mode };

  // 20261112-chenweihua：生产构建下白名单配置全部非法时直接报错（审计 L11）——
  // 原实现静默回落 https://* 通配，配置错误会把外联面悄悄放宽（fail-open）
  if (opts.mode === 'prod' && opts.connectExtra?.trim() && resolveConnectSrcValue(opts.connectExtra) === 'https://*') {
    throw new Error('[csp] VITE_CSP_CONNECT_EXTRA 配置了值但全部非法，生产构建拒绝回落通配，请检查配置');
  }

  // 20261115（审计 H1 收尾）：**未配置**时 connect-src 仍是 https://* 通配。
  // 这里不改生产行为（直接收紧会拦掉部署方尚未枚举的第三方直连），
  // 但必须在构建日志里显式提醒，避免「以为配置了 CSP 其实等于没配」。
  if (opts.mode === 'prod' && !opts.connectExtra?.trim()) {
    // eslint-disable-next-line no-console
    console.warn(
      '[csp] 生产构建未配置 VITE_CSP_CONNECT_EXTRA：connect-src 仍为 https://* 通配（历史兼容）。' +
        '上线前请在 .env.prod 枚举实际第三方域名，否则 CSP 无法限制 XSS 外带数据。'
    );
  }

  const connectValue = resolveConnectSrcValue(opts.connectExtra);
  const frameValue = resolveFrameSrcValue(opts.frameExtra, opts.frameOrigins);
  const wsValue = resolveWsSrcValue(opts.wsExtra);
  const scriptValue = resolveScriptSrcExtra(opts.unsafeEval, opts.mode);

  const plugin: Plugin = {
    name: 'html-plugin',
    transformIndexHtml(html) {
      let out = html.replace('<head>', `<head>\n    <meta name="buildTime" content="${buildTime}">`);
      const replacements: Array<[string, string, string]> = [
        [CONNECT_WILDCARD_TOKEN, connectValue, 'VITE_CSP_CONNECT_EXTRA'],
        [FRAME_EXTRA_TOKEN, frameValue, 'VITE_CSP_FRAME_EXTRA'],
        [WS_EXTRA_TOKEN, wsValue, 'VITE_CSP_WS_EXTRA'],
        [SCRIPT_EXTRA_TOKEN, scriptValue, 'VITE_CSP_UNSAFE_EVAL']
      ];
      for (const [token, value, envName] of replacements) {
        if (out.includes(token)) {
          out = out.replaceAll(token, value);
        } else if (value) {
          // index.html 被改动丢了占位符时显式告警，不让开关静默失效
          // eslint-disable-next-line no-console
          console.warn(`[csp] index.html 未找到 ${token} 占位符，${envName} 未生效`);
        }
      }
      return out;
    }
  };

  return plugin;
}
