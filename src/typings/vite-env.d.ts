/// <reference types="vite/client" />
/// <reference types="@file-viewer/vite-plugin/client" />

/**
 * Namespace Env
 *
 * It is used to declare the type of the import.meta object
 */
declare namespace Env {
  /** The router history mode */
  type RouterHistoryMode = 'hash' | 'history' | 'memory';

  /** Interface for import.meta */
  // eslint-disable-next-line @typescript-eslint/no-shadow
  interface ImportMeta extends ImportMetaEnv {
    /** The base url of the application */
    readonly VITE_BASE_URL: string;
    /** The title of the application */
    readonly VITE_APP_TITLE: string;
    /** The description of the application */
    readonly VITE_APP_DESC: string;
    /** The router history mode */
    readonly VITE_ROUTER_HISTORY_MODE?: RouterHistoryMode;
    /** The prefix of the iconify icon */
    readonly VITE_ICON_PREFIX: 'icon';
    /**
     * The prefix of the local icon
     *
     * This prefix is start with the icon prefix
     */
    readonly VITE_ICON_LOCAL_PREFIX: 'icon-local';
    /** backend service base url */
    readonly VITE_SERVICE_BASE_URL: string;
    /**
     * success code of backend service
     *
     * when the code is received, the request is successful
     */
    readonly VITE_SERVICE_SUCCESS_CODE: string;
    /**
     * logout codes of backend service
     *
     * when the code is received, the user will be logged out and redirected to login page
     *
     * use "," to separate multiple codes
     */
    readonly VITE_SERVICE_LOGOUT_CODES: string;
    /**
     * modal logout codes of backend service
     *
     * when the code is received, the user will be logged out by displaying a modal
     *
     * use "," to separate multiple codes
     */
    readonly VITE_SERVICE_MODAL_LOGOUT_CODES: string;
    /**
     * token expired codes of backend service
     *
     * when the code is received, it will refresh the token and resend the request
     *
     * use "," to separate multiple codes
     */
    readonly VITE_SERVICE_EXPIRED_TOKEN_CODES: string;
    /** when the route mode is static, the defined super role */
    readonly VITE_STATIC_SUPER_ROLE: string;
    /**
     * other backend service base url
     *
     * the value is a json
     */
    readonly VITE_OTHER_SERVICE_BASE_URL: string;
    /**
     * Whether to enable the http proxy
     *
     * Only valid in the development environment
     */
    readonly VITE_HTTP_PROXY?: CommonType.YesOrNo;
    /**
     * The auth route mode
     *
     * - Static: the auth routes is generated in front-end
     * - Dynamic: the auth routes is generated in back-end
     */
    readonly VITE_AUTH_ROUTE_MODE: 'static' | 'dynamic';
    /**
     * The home route key
     *
     * It only has effect when the auth route mode is static, if the route mode is dynamic, the home route key is
     * defined in the back-end
     */
    readonly VITE_ROUTE_HOME: import('@elegant-router/types').LastLevelRouteKey;
    /**
     * Default menu icon if menu icon is not set
     *
     * Iconify icon name
     */
    readonly VITE_MENU_ICON: string;
    /** Whether to build with sourcemap */
    readonly VITE_SOURCE_MAP?: CommonType.YesOrNo;
    /**
     * Iconify api provider url
     *
     * If the project is deployed in intranet, you can set the api provider url to the local iconify server
     *
     * @link https://docs.iconify.design/api/providers.html
     */
    readonly VITE_ICONIFY_URL?: string;
    /** Used to differentiate storage across different domains */
    readonly VITE_STORAGE_PREFIX?: string;
    /** Whether to automatically detect updates after configuring application packaging */
    readonly VITE_AUTOMATICALLY_DETECT_UPDATE?: CommonType.YesOrNo;
    /** Whether to show watermark */
    readonly VITE_WATERMARK?: CommonType.YesOrNo;
    /** show proxy url log in terminal */
    readonly VITE_PROXY_LOG?: CommonType.YesOrNo;
    /** The launch editor */
    readonly VITE_DEVTOOLS_LAUNCH_EDITOR?: import('vite-plugin-vue-devtools').VitePluginVueDevToolsOptions['launchEditor'];
    readonly VITE_APP_CLIENT_ID?: string;
    /**
     * 「记住我」场景下加密本地凭据的 AES 密钥
     *
     * ⚠️ 生产部署前必读（详见 docs/安全部署指南.md 第 4 节）
     * 该值会被 Vite 内联进产物，公开的密钥加密本地保存的登录凭据只能防肉眼查看，
     * 防不了任何有产物访问权的人。生产请注入独立的强密钥并评估「记住我」是否必要
     * （长期凭据落盘本身就是风险，建议依赖 HttpOnly refresh cookie 的静默换发）。
     */
    readonly VITE_REMEMBER_ME_AES_KEY?: string;
    /** 是否开启接口加解密（生产开启前必须先完成密钥轮换，详见部署指南第 2 节） */
    readonly VITE_APP_ENCRYPT?: CommonType.YesOrNo;
    /**
     * CSP connect-src 第三方 https 域名白名单（空格分隔，构建期消费、不内联进产物）。
     * 未配置 = 维持 https://* 通配；详见 index.html CSP 注释与 build/plugins/html.ts。
     */
    readonly VITE_CSP_CONNECT_EXTRA?: string;
    readonly VITE_HEADER_FLAG?: string;
    /**
     * RSA 公钥：VITE_ 变量会被内联进产物，公钥本身可公开，无需保密
     * @see docs/安全部署指南.md 第 2 节
     */
    readonly VITE_APP_RSA_PUBLIC_KEY?: string;
    /**
     * RSA 私钥：⚠️ 会被 Vite 内联进产物，等同于公开发布。生产必须整对轮换或
     * 改为「后端独持私钥」的架构，详见 docs/安全部署指南.md 第 2 节
     */
    readonly VITE_APP_RSA_PRIVATE_KEY?: string;
    /** 设计器模板/剪贴板数据对称密钥，未配置时沿用内置值（向后兼容） */
    readonly VITE_DESIGN_CRYPTO_KEY?: string;
    readonly VITE_APP_WEBSOCKET: CommonType.YesOrNo;
    readonly VITE_APP_SSE: CommonType.YesOrNo;
    /**
     * IM 原生 WebSocket 的网关代理路径，默认 `/ws-im-native/websocket`
     * （历史字面量）。后端把 WS 挂在别的路径下时才需要配
     */
    readonly VITE_IM_WS_PATH?: string;
    /**
     * dev server 的 WebSocket 代理目标地址（仅 VITE_HTTP_PROXY=Y 时生效）。
     * vite.config.mts 的 /ws-im-native、/ws-redis、/studio/collab 三个 WS
     * 代理都指向它；不配置时依次回退 VITE_SERVICE_BASE_URL →
     * http://localhost:8083。生产不经过 dev server，此项无意义
     */
    readonly VITE_WEBSOCKET_URL?: string;
    /** EULA 协议详情地址（登录页勾选框的协议链接，默认指向仓库 EULA.md） */
    readonly VITE_EULA_URL?: string;
    /**
     * 20261013-chenweihua：登录页《DDSoft 软件许可及服务协议》勾选框的**初始**默认态。
     * Y = 默认勾选（仅建议开发环境用，省去每次点一下）；
     * N / false / 不配置 = 默认不勾选（**生产必须保持这个值**）。
     *
     * 只作用于「首次访问、localStorage 里还没有记录过」的浏览器。
     * 用户手动勾过/取消过之后以localStorage 为准，改这个开关不会翻掉他的选择。
     */
    readonly VITE_EULA_DEFAULT_AGREED?: CommonType.YesOrNo | 'false';
    /**
     * 是否启用 open-file-viewer 最优先预览（@open-file-viewer/*，okeyba）
     * Y/空=启用；N/false=跳过该引擎，直走 Flyfish/kkFileView/下载
     */
    readonly VITE_OPEN_FILE_VIEWER_ENABLED?: CommonType.YesOrNo | 'false';
    /**
     * 是否启用 Flyfish 前端预览（@file-viewer/vue3，第二通道）
     * Y/空=启用；N/false=跳过 Flyfish，直走 kkFileView/下载
     */
    readonly VITE_FILE_VIEWER_ENABLED?: CommonType.YesOrNo | 'false';
    /** kkFileView 服务地址（无 fileId 时前端拼 onlinePreview） */
    readonly VITE_KKFILEVIEW_SERVER_URL?: string;
    /**
     * 20261025-chenweihua：OnlyOffice Document Server 地址。
     *
     * 浏览器加载编辑器 SDK 的地址（DS 实际把 SDK 挂在 `/web-apps/...` 下），
     * 同时也是 vite `/onlyofficeds` 代理的转发目标。
     * 默认值对应本机 Docker Desktop 里的 DS 容器（宿主 8078 -> 容器 80）。
     */
    readonly VITE_ONLYOFFICE_URL?: string;
    /**
     * 20261025-chenweihua：OnlyOffice 开关（前端侧紧急阀）。
     *
     * 设 `N` 或 `false` 时前端完全不接 OnlyOffice：文件预览走原来的链路。
     * 口径与 {@link VITE_OPEN_FILE_VIEWER_ENABLED} 一致。
     *
     * 正常情况下由后端 `flowengine.onlyoffice.enabled` 决定；
     * 这个变量用于「只想临时停用、不想改后端配置并重启」的场景。
     */
    readonly VITE_ONLYOFFICE_ENABLED?: CommonType.YesOrNo | 'false';
    /**
     * 20261026-chenweihua：浏览器加载 OnlyOffice SDK 的基地址。
     *
     * <p><b>必须是 DS 的绝对地址</b>（如 {@code http://localhost:8078/}），
     * <b>不能是同源相对路径</b>（如 {@code /onlyofficeds/}）。</p>
     *
     * <p>原因：DS 会对编辑器页面 302 到它自己的源，而 DS 的 {@code api.js}
     * 是按「script[src] 推算出的源」做 postMessage 的 origin 校验的 ——
     * 走同源代理时 iframe 实际落在 DS 的源上、校验用的却是本站的源，对不上，
     * 编辑器回给页面的消息（含 onDocumentReady / onError）全被丢弃，
     * 表现为「一直显示正在打开文档…，且没有任何报错」。</p>
     *
     * <p>不配时自动退回 {@link VITE_ONLYOFFICE_URL}。详见 office-sdk.ts 顶部说明。</p>
     */
    readonly VITE_ONLYOFFICE_SDK_PATH?: string;
    /** 在线预览大小上限（MB），可被后台 maxFileSize 覆盖 */
    readonly VITE_FILE_PREVIEW_MAX_MB?: string;
    /** 在线预览大小上限（字节），优先于 MB */
    readonly VITE_FILE_PREVIEW_MAX_BYTES?: string;
    /** 天气服务 appid，留空则天气面板不发起请求 */
    readonly VITE_WEATHER_APPID?: string;
    /** 天气服务密钥，留空则天气面板不发起请求 */
    readonly VITE_WEATHER_APPSECRET?: string;
    /**
     * dev server 监听地址，默认 `127.0.0.1`（只有本机能访问）。
     *
     * ⚠️ 设为 `0.0.0.0` 会让开发实例对整网段开放：它常持有真实登录态，
     * 且代理（含 /ws-redis 的 Redis Web CLI）无鉴权，等同于把后端操作入口
     * 暴露给同网段的任何人。仅在真机/局域网联调时临时开启，用完恢复。
     * @see docs/安全部署指南.md 第 8.4 节
     */
    readonly VITE_DEV_HOST?: string;
    /**
     * dev server 额外放行的 Host 白名单，逗号分隔，如 `dev.oa.local,oa.example.com`。
     *
     * 为什么需要：Vite 只对「所有 IP」和 `localhost` / `*.localhost` 放行 Host 头，
     * 自定义域名一律 403 `Blocked request`（DNS rebinding 防护，见 vite 内部
     * isHostAllowedInternal）。公网 IP 访问不需要这一项，只有域名才需要。
     *
     * `.example.com` 形式按 Vite 语义表示「该域及其子域」；默认留空 = 行为不变。
     *
     * ⚠️ 域名访问还需后端放行同一来源，否则登录/接口 403：
     * `CORS_ALLOWED_ORIGINS=http://dev.oa.local:9527`（见 application-dev.yml）。
     * 两者都齐了才会「页面能打开 + 接口不报跨域」。
     */
    readonly VITE_ALLOWED_HOSTS?: string;
  }
}

interface ImportMeta {
  readonly env: Env.ImportMeta;
}

/**
 * vite-plugin-svg-icons 的客户端虚拟模块：默认导出全部雪碧图 symbol id。
 *
 * id 由 build/plugins/unplugin.ts 的 `symbolId: '${VITE_ICON_LOCAL_PREFIX}-[dir]-[name]'` 生成，
 * 例如 src/assets/svg-icon/menu/chart.svg → `icon-local-menu-chart`、根目录 no-icon.svg → `icon-local-no-icon`。
 * dev 与 build 都可用（构建期扫描目录生成，不产生网络请求），custom-svg-icon 组件据此判断「裸名有没有本地 SVG」。
 *
 * 这里就地声明而不是 `/// <reference types="vite-plugin-svg-icons/client" />`：该包 2.0.1 的 exports
 * 只暴露了 `.`，没有 `./client` 子路径，在 moduleResolution 下引用不到 client.d.ts。
 */
declare module 'virtual:svg-icons-names' {
  const iconsNames: string[];
  export default iconsNames;
}
