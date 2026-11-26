import 'vue-router';

declare module 'vue-router' {
  interface RouteMeta {
    /**
     * Title of the route
     *
     * It can be used in document title
     */
    title: string;
    /**
     * I18n key of the route
     *
     * It's used in i18n, if it is set, the title will be ignored
     */
    i18nKey?: App.I18n.I18nKey | null;
    /**
     * Roles of the route
     *
     * Route can be accessed if the current user has at least one of the roles
     *
     * It only works when the route mode is "static", if the route mode is "dynamic", it will be ignored
     */
    roles?: string[];
    /** Whether to cache the route */
    keepAlive?: boolean | null;
    /**
     * Is constant route
     *
     * when it is set to true, there will be no login verification and no permission verification to access the route
     */
    constant?: boolean | null;
    /**
     * Iconify icon
     *
     * It can be used in the menu or breadcrumb
     */
    icon?: string;
    /**
     * Local icon
     *
     * In "src/assets/svg-icon", if it is set, the icon will be ignored
     */
    localIcon?: string;
    /** Icon size. width and height are the same. */
    iconFontSize?: number;
    /** Router order */
    order?: number | null;
    /** The outer link of the route */
    href?: string | null;
    /** Whether to hide the route in the menu */
    hideInMenu?: boolean | null;
    /**
     * The menu key will be activated when entering the route
     *
     * The route is not in the menu
     *
     * @example
     *   the route is "user_detail", if it is set to "user_list", the menu "user_list" will be activated
     */
    activeMenu?: import('@elegant-router/types').RouteKey | null;
    /**
     * By default, the same route path will use one tab, even with different query, if set true, the route with
     * different query will use different tabs
     */
    multiTab?: boolean | null;
    /** If set, the route will be fixed in tabs, and the value is the order of fixed tabs */
    fixedIndexInTab?: number | null;
    /** if set query parameters, it will be automatically carried when entering the route */
    query?: { key: string; value: string }[] | null;
    /**
     * 办公申请单类型（BP-03）。
     *
     * 20261103-chenweihua（BP-03）：原型里五类申请单（请假 / 出差 / 借款 / 请示 / 拜访）
     * 各是一张**独立页面**，列与表单字段都不一样，但版式相同 ——
     * 所以实现上是一个组件 + 路由上的类型标记，而不是复制五份组件。
     *
     * <p>与 `query.applyType` 的分工：
     * ① `meta.applyKind` 是**路由自带**的类型（进这个 URL 就一定是这类申请单），
     *    直接输 URL 也能落到对的类型上；
     * ② `query.applyType` 是合并页（/crms/request/list）里切页签用的，
     *    页签切换时改 URL 用的就是它。
     * 页面解析顺序：meta.applyKind → query.applyType。
     */
    applyKind?: string | null;
    /**
     * 审批单业务类型（BP-03）。
     *
     * 20261103-chenweihua（BP-03）：原型里九张审批列表页（请假 / 出差 / 借款 / 请示 /
     * 拜访 / 回款 / 退款 / 报销 / 订单）是同一套版式、九套列，各是一张独立页面。
     * 同样用「一个组件 + 路由上的类型标记」实现，语义同 {@link RouteMeta.applyKind}。
     */
    bizType?: string | null;
    /**
     * 是否取消布局为内容区注入的统一 16px 边距（页面贴边铺满整个内容区）。
     *
     * 20261104-chenweihua：间距从 20260902 起改由 page-host 容器（GlobalContent 的 p-16px）注入，
     * 页面自己写 padding:0 无效。「全屏模式（新窗口/直接访问）」下有一套
     * FULLSCREEN_NO_PADDING_PREFIXES 名单可以豁免，但框架（顶部 Tab 标签页）模式下
     * GlobalContent 用的是默认 show-padding=true，名单不参与判断，于是同一个页面
     * 在新窗口里贴边、在标签页里左右各空 16px，观感不一致。
     * 该标记是对**所有布局模式**生效的页面级声明：为 true 时两种模式都贴边铺满。
     */
    noPadding?: boolean | null;
    /**
     * 独立访问页：默认全屏、不带后台框架（左侧菜单 + 头部 + 顶部标签栏）。
     *
     * 20261112-chenweihua：取代此前手工维护的 constants/dual-mode-routes.ts 名单。
     * 为什么要这个字段：菜单里选【tab标签页】/【当前窗口】时，前端必须在导航时补 `_nav=1`
     * 才能拿到框架（顶部标签栏由 BaseLayout 渲染，BlankLayout 里压根没有标签栏组件），
     * 而「该不该补」完全取决于页面自身是不是独立访问页 —— 这是页面属性，不该散落到另一份名单里。
     * 旧写法每新增一个页面都要去名单登记一次，漏登记就表现为「打开方式设了却不生效」
     * （/wecom/chat、/svc/basic 都是这么踩的）；改成路由自带声明后不可能漏。
     *
     * 判定链（BaseLayout 的 isFullscreenContent，优先级从高到低）：
     *   _full=1 强制全屏 > _nav=1 强制框架 > standalone 全屏 > 按是否应用内导航决定
     * 所以标了 standalone 的路由：地址栏直连 / 新窗口 / 页内跳转都是全屏，
     * 只有菜单点击（自动补 _nav=1）才出现框架，两种形态共用同一个组件与同一份数据。
     *
     * 原先用 layout.blank 表达「无框架」的路由，改写成 layout.base + standalone 即可：
     * 本布局的全屏分支容器与 BlankLayout 等价，观感不变，同时白捡菜单 tab 能力。
     */
    standalone?: boolean | null;
    /**
     * 只读页面标记（如流程图查看器 workflow_simple_flow_viewer）。
     *
     * 为什么用路由 meta 而不是 query 参数：query 由地址栏控制，用户去掉 readonly=1
     * 就能重新编辑，等于没有只读。meta 来自前端路由表，URL 改不了，是页面级的硬约束。
     */
    readonly?: boolean | null;
    /**
     * 页面级权限点（守卫 hasRoutePermission 消费，任一命中即放行，*:*:* 超管放行）。
     *
     * 20261126-chenweihua：问答重构 T19。后端菜单的 perms 只约束 getRouters 下发（菜单可见性），
     * 前端深链路由（如 /answer/admin）不经菜单，须在 meta 上声明同一权限点才能被守卫拦截；
     * 与 meta.roles 的区别：roles 只在 static 模式生效，perms 两种模式都生效。
     */
    perms?: string[] | null;
  }
}
