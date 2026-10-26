/**
 * 20261025-chenweihua：OnlyOffice SDK 加载器。
 *
 * <p><b>为什么单独抽一个模块</b>：DS 的 {@code api.js} 是一份不小的脚本，
 * 而「打开文档」这个动作对用户来说是点击后立刻要看到东西的。
 * 把加载时机从「用户点开文件」提前到「用户还没点」，
 * 是压缩这段等待最直接的一招 —— 而且不需要改 DS、不需要改后端。</p>
 *
 * <p><b>单例语义</b>：同一时刻只允许一个 script 标签在飞。
 * 多个组件同时调 {@link loadOnlyOfficeSdk} 时共享同一个 Promise，
 * 不会各自插一个 script（重复插入会重复下载并重复执行 SDK 初始化）。</p>
 *
 * <p><b>失败可重试</b>：加载失败时把 Promise 置空，
 * 下次调用会重新插一个 script —— 否则一次网络抖动会让整个会话再也用不了 OnlyOffice。</p>
 */

/**
 * 浏览器加载 OnlyOffice SDK 的基地址。
 *
 * <p><b>20261026-chenweihua：必须是「同源相对路径」。</b></p>
 *
 * <p><b>约束一：CSP 决定了只能同源</b>（硬约束，不该放宽）。
 * {@code index.html} 的 meta CSP 是：
 * <pre>
 *   script-src 'self' 'unsafe-inline' 'unsafe-eval'
 *   frame-src  'self' https://*
 * </pre>
 * 浏览器会直接拦掉跨源脚本与跨源 iframe：
 * <pre>
 *   Loading the script 'http://localhost:8078/.../api.js' violates ...
 *     Content Security Policy directive: "script-src 'self' ..."
 * </pre>
 * ⇒ SDK 脚本与编辑器 iframe 都必须留在本站的源上（默认 {@code /onlyofficeds/}）。</p>
 *
 * <p><b>约束二：同源代理必须保留原始 Host</b>，否则照样打不开。
 * DS 对编辑器页面会 302 到「版本化路径」（脚本缓存保护）：
 * <pre>
 *   GET /web-apps/apps/documenteditor/main/index.html
 *   → 302 Location: http://&lt;请求的 Host&gt;/10.0.0-&lt;hash&gt;/web-apps/apps/documenteditor/main/index.html
 * </pre>
 * 这个 {@code &lt;请求的 Host&gt;} 取自请求的 <b>Host 头</b>。所以：
 * <ul>
 *   <li>代理若把 Host 改写成 DS 的地址（vite 的 {@code changeOrigin: true}），
 *       302 就会跳到 DS 的源 ⇒ 编辑器 iframe 变成跨源：
 *       一来被 CSP 的 frame-src 拦掉，二来 DS 的 {@code api.js} 用
 *       「script[src] 推算的源」做 postMessage 的 origin 校验，
 *       iframe 实际在 DS 的源、校验用的却是本站的源 ⇒ 对不上
 *       ⇒ 编辑器回给页面的消息（含 onDocumentReady / onError）全被丢弃
 *       ⇒ 表现是「一直显示正在打开文档…，且控制台一条报错都没有」。</li>
 *   <li>代理保留原始 Host（vite: {@code changeOrigin: false}；
 *       nginx: {@code proxy_set_header Host $host}）时，302 留在本站的源，
 *       iframe 与父页同源 ⇒ origin 校验通过 ⇒ 消息正常送达。</li>
 * </ul>
 * 配套还要代理两类路径：DS 的「版本化路径」（{@code /10.0.0-<hash>/...}，
 * 含编辑器页面、静态资源，以及与 docservice 的 WebSocket）
 * 与 docservice 的动态路径（{@code /coauthoring}、{@code /cache} 等）。</p>
 *
 * <p>代理规则见 {@code vite.config.mts} 与
 * {@code oa-web/deploy/templates/default.conf.template}。</p>
 */
export function getOnlyOfficeSdkPath(): string {
  const configured = import.meta.env.VITE_ONLYOFFICE_SDK_PATH?.trim();
  const base = configured || '/onlyofficeds/';
  const path = base.endsWith('/') ? base : `${base}/`;
  // 跨源地址会被 CSP 的 script-src 'self' 直接拦掉，这里明确提示一次
  if (/^https?:\/\//i.test(path)) {
    // eslint-disable-next-line no-console
    console.warn(
      "[OnlyOffice] SDK 不能用跨源地址加载：index.html 的 meta CSP 是 script-src 'self' + frame-src 'self'，" +
        '跨源脚本与跨源 iframe 都会被浏览器拦掉（表现为 "violates ... script-src \'self\'"）。' +
        '请把 VITE_ONLYOFFICE_SDK_PATH 改回同源相对路径（如 /onlyofficeds/），并让代理保留原始 Host。',
      path
    );
  }
  return path;
}

/** SDK 脚本的完整地址 */
export function getOnlyOfficeSdkUrl(): string {
  return `${getOnlyOfficeSdkPath()}web-apps/apps/api/documents/api.js`;
}

/** 正在进行的加载 Promise；null 表示当前没有在加载 */
let loadPromise: Promise<void> | null = null;

/** SDK 是否已经可用 */
export function isOnlyOfficeSdkReady(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).DocsAPI);
}

/**
 * 加载 OnlyOffice SDK。
 *
 * <p>重复调用共享同一个 Promise；SDK 已在页面里时直接 resolve。</p>
 */
export function loadOnlyOfficeSdk(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('当前环境不支持加载 OnlyOffice SDK'));
  }
  if ((window as any).DocsAPI) {
    return Promise.resolve();
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = getOnlyOfficeSdkUrl();
    script.async = true;
    // 20261025-chenweihua：标出这是 SDK 脚本，便于出问题时在浏览器里一眼认出来
    script.setAttribute('data-onlyoffice-sdk', 'true');

    script.onload = () => {
      loadPromise = null;
      if ((window as any).DocsAPI) {
        resolve();
      } else {
        reject(new Error('OnlyOffice SDK 加载完成但未挂载 DocsAPI'));
      }
    };

    script.onerror = () => {
      // 置空以允许重试：一次网络抖动不应该让整个会话都开不了文档
      loadPromise = null;
      script.remove();
      reject(new Error('OnlyOffice SDK 加载失败'));
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}

/**
 * 预热 SDK：在用户真正点开文件之前就把脚本拉下来。
 *
 * <p><b>为什么不再用 link rel=preload</b>：preload 只下载不执行，
 * 用户这一轮没打开文档时，浏览器会直接报一条控制台错误
 * “The resource ... was preloaded using link preload but not used”。
 * 改成直接插 async script —— 与正式加载同一个 URL、同一份浏览器缓存，
 * preload 不再悬空，警告随之消失；script 仍是 async，不阻塞首屏渲染。</p>
 *
 * <p><b>什么时候调</b>：用户悬停到可预览的文件上（意图通道）、
 * 或页面空闲时。都不合适时就不预热 —— 预热本身不能拖慢首屏。</p>
 */
export function prefetchOnlyOfficeSdk(): void {
  if (typeof document === 'undefined') return;
  if (isOnlyOfficeSdkReady()) return;
  // 走同一个单例 loader：预热与正式加载共用一个 script 标签、一个 Promise
  // 失败静默吞掉：预热失败不该打扰用户，真正打开文档时 loader 会重试
  loadOnlyOfficeSdk().catch(() => undefined);
}
