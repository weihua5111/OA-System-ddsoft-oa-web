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
    readonly VITE_REMEMBER_ME_AES_KEY?: string;
    readonly VITE_APP_ENCRYPT?: CommonType.YesOrNo;
    readonly VITE_HEADER_FLAG?: string;
    readonly VITE_APP_RSA_PUBLIC_KEY?: string;
    readonly VITE_APP_RSA_PRIVATE_KEY?: string;
    readonly VITE_APP_WEBSOCKET: CommonType.YesOrNo;
    readonly VITE_APP_SSE: CommonType.YesOrNo;
    /** WebSocket 服务地址（用于前端 WebSocket 连接） */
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
    /** 在线预览大小上限（MB），可被后台 maxFileSize 覆盖 */
    readonly VITE_FILE_PREVIEW_MAX_MB?: string;
    /** 在线预览大小上限（字节），优先于 MB */
    readonly VITE_FILE_PREVIEW_MAX_BYTES?: string;
    /** 天气服务 appid，留空则天气面板不发起请求 */
    readonly VITE_WEATHER_APPID?: string;
    /** 天气服务密钥，留空则天气面板不发起请求 */
    readonly VITE_WEATHER_APPSECRET?: string;
  }
}

interface ImportMeta {
  readonly env: Env.ImportMeta;
}
