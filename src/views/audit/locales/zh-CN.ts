/**
 * 20261227-chenweihua：内控审计壳层简体中文词典（默认语言）。
 * 导航标题默认仍取 nav.ts 的中文 title；navTitles/categories/groups 留空时由 composable 回退 nav.ts，
 * 仅在英文词典中提供 path → English 映射，避免双份中文种子漂移。
 */
import type { AuditNavRole } from '../nav';
import { AUDIT_ROLE_LABELS } from '../nav';

/** 20261227-W5：主侧栏收敛（≤6 主入口 + 全部工具抽屉 + 命令入口）文案 */
export interface AuditSidebarMessages {
  primaryLabel: string;
  workspace: string;
  myTasks: string;
  objectCenter: string;
  objectCenterHint: string;
  reports: string;
  oversight: string;
  config: string;
  allTools: string;
  allToolsTitle: string;
  allToolsSearch: string;
  allToolsEmpty: string;
  allToolsLegacy: string;
  /** 未归入 7 大类 24 高频分组的低频工具兜底分类 */
  allToolsMore: string;
  /** 20261228-AUDIT-FALLBACK：显式传统视图（兜底）低权重入口 */
  traditionalFallback: string;
  traditionalFallbackHint: string;
  /** 传统菜单侧栏搜索框占位 */
  traditionalSearch: string;
  commandTrigger: string;
  commandTriggerAria: string;
  roleLabel: string;
  objectChildren: {
    risk: string;
    project: string;
    finding: string;
    remediation: string;
    workpaper: string;
    evidence: string;
    control: string;
  };
  close: string;
  current: string;
  openMenu: string;
}

/** 20261227-W5：AI 原生工作台文案（欢迎/输入/状态/上下文/命令面板/兜底/审批提示） */
export interface AuditWorkspaceMessages {
  title: string;
  subtitle: string;
  welcome: string;
  welcomeHint: string;
  inputPlaceholder: string;
  followupPlaceholder: string;
  send: string;
  cancel: string;
  retry: string;
  newTask: string;
  recentSessions: string;
  noSessions: string;
  sessionUntitled: string;
  quickTasks: string;
  roleQuickHint: string;
  statusLabel: string;
  stageUnderstand: string;
  stagePlan: string;
  stageCall: string;
  stageGenerate: string;
  status: Record<string, string>;
  runningHint: string;
  context: {
    title: string;
    collapse: string;
    expand: string;
    runStatus: string;
    runMode: string;
    planSteps: string;
    sourceRefs: string;
    blockCount: string;
    approval: string;
    approvalNotice: string;
    exports: string;
    noExports: string;
    sourcesEmpty: string;
    planEmpty: string;
    approvalState: Record<string, string>;
  };
  command: {
    trigger: string;
    placeholder: string;
    empty: string;
    groupObjects: string;
    groupCapabilities: string;
    groupViews: string;
    groupQuick: string;
    groupRedirects: string;
    /** 20261228-AUDIT-FALLBACK：命令面板传统视图兜底分组 */
    groupFallback: string;
    hint: string;
  };
  traditional: {
    switchTo: string;
    switchBack: string;
    allTools: string;
    fallbackTitle: string;
    fallbackDesc: string;
    fallbackRetry: string;
    aiDisabledTitle: string;
    aiDisabledDesc: string;
    openTraditional: string;
    /** 20261228-AUDIT-FALLBACK：传统路径壳层提示条 */
    fallbackCurrentTitle: string;
    backAi: string;
    directoryLink: string;
    saved: string;
    currentTraditional: string;
  };
  approval: {
    confirm: string;
    approve: string;
    reject: string;
    cancel: string;
    pending: string;
    confirmed: string;
    awaiting_approval: string;
    approved: string;
    rejected: string;
    cancelled: string;
    executed: string;
    failed: string;
    notice: string;
  };
  block: {
    openRoute: string;
    ask: string;
    runCapability: string;
    exportRecorded: string;
    viewSource: string;
    unsupported: string;
    fallback: string;
  };
  error: {
    initTitle: string;
    initDesc: string;
    retry: string;
    runtimeUnavailable: string;
  };
  drawer: {
    sessions: string;
    context: string;
    openSessions: string;
    openContext: string;
  };
  demoBadge: string;
  modeDemo: string;
  modeModel: string;
  /** v1.1 §1.6：Demo 模式完整标注（不得宣称 Model 已接通） */
  modeDemoFull: string;
  /** v1.1 §1.6/B.4：Model 未启用（后端 P1 未验收）提示 */
  modeModelUnavailable: string;
  /** v1.1 B.3：拒绝/取消/超时后明确“未执行写操作”，不得显示成功 */
  writeNotExecuted: string;
  /** v1.1 B.2：CAPABILITY 动作指向未注册能力时的拦截提示（{id} 占位） */
  capabilityUnregistered: string;
  /** v1.1 B.2：ROUTE 动作目标不存在时的拦截提示（{route} 占位） */
  routeMissing: string;
}

export interface AuditMessages {
  brand: {
    title: string;
    sub: string;
  };
  skip: {
    toMain: string;
    mainLabel: string;
  };
  nav: {
    ariaLabel: string;
    searchPlaceholder: string;
    searchAria: string;
    roleAria: string;
    moreLow: string;
    empty: string;
  };
  topbar: {
    crumbRoot: string;
    demoLabel: string;
    demoTip: string;
    themeSettings: string;
    themeLight: string;
    themeDark: string;
    langAria: string;
    langSwitch: string;
    /** 20261227-W5：工作台 ↔ 全部 AI 页面顶栏切换 */
    viewWorkspace: string;
    viewTraditional: string;
  };
  live: {
    routeChanged: string;
  };
  banner: {
    demoBoundary: string;
    demoOff: string;
    backendReady: string;
    backendNotReady: string;
  };
  actions: {
    save: string;
    cancel: string;
    delete: string;
    confirm: string;
    retry: string;
    refresh: string;
    back: string;
    export: string;
    print: string;
    close: string;
    edit: string;
    create: string;
    search: string;
    reset: string;
    submit: string;
    loading: string;
    ok: string;
    download: string;
  };
  state: {
    forbiddenTitle: string;
    forbiddenDesc: string;
    currentRole: string;
    switchRole: string;
    backHome: string;
    allMenus: string;
    errorTitle: string;
    errorDesc: string;
    errorSummary: string;
    emptyTitle: string;
    emptyDesc: string;
    infoTitle: string;
    notFoundTitle: string;
    notFoundDesc: string;
    notFoundPathLabel: string;
    notFoundOpenMenu: string;
    notFoundBackPrev: string;
    notFoundQuickTitle: string;
  };
  print: {
    headTitle: string;
    printedAt: string;
    footNote: string;
  };
  roles: Record<AuditNavRole, string>;
  categories: Record<string, string>;
  groups: Record<string, string>;
  navTitles: Record<string, string>;
  /** 20261227-W5：主侧栏收敛 + 全部工具抽屉 */
  sidebar: AuditSidebarMessages;
  /** 20261227-W5：AI 原生工作台 */
  workspace: AuditWorkspaceMessages;
}

export const zhCN: AuditMessages = {
  brand: {
    title: 'GRC（AI原生）',
    sub: '风险内控审计一体化'
  },
  skip: {
    toMain: '跳到主要内容',
    mainLabel: '内控审计主内容'
  },
  nav: {
    ariaLabel: '内控审计导航',
    searchPlaceholder: '搜索菜单',
    searchAria: '搜索审计菜单',
    roleAria: '切换角色菜单视角',
    moreLow: '更多（低频）',
    empty: '无匹配菜单'
  },
  topbar: {
    crumbRoot: '内控审计',
    demoLabel: '演示数据',
    demoTip:
      '开启：本地演示内存库，增删改仅本次会话有效、刷新复位，不作为合规证据；关闭：走后台 /audit/v1/** 接口（需已登录并具备 audit 权限，未就绪时明确报错不回退演示库）',
    themeSettings: '外观设置（与主系统共用）',
    themeLight: '切换浅色主题',
    themeDark: '切换深色主题',
    langAria: '切换界面语言（中文 / English）',
    langSwitch: 'EN',
    viewWorkspace: '返回智能工作台',
    viewTraditional: '全部 AI 页面'
  },
  live: {
    routeChanged: '当前页面：{title}'
  },
  banner: {
    demoBoundary:
      '当前为本地演示内存态：增删改仅本次会话有效，刷新后复位，不构成合规证据或已完成记录；关闭右上角「演示数据」开关后走后台 /audit/v1/** 接口。',
    demoOff: '演示数据已关闭：页面走后台 /audit/v1/** 接口',
    backendReady: '。',
    backendNotReady: '（后台未就绪或未登录，当前显示空数据）。'
  },
  actions: {
    save: '保存',
    cancel: '取消',
    delete: '删除',
    confirm: '确认',
    retry: '重试',
    refresh: '刷新页面',
    back: '返回',
    export: '导出',
    print: '打印',
    close: '关闭',
    edit: '编辑',
    create: '新增',
    search: '查询',
    reset: '重置',
    submit: '提交',
    loading: '加载中…',
    ok: '确定',
    download: '下载'
  },
  state: {
    forbiddenTitle: '当前视角无权限查看该页面',
    forbiddenDesc: '当前角色视角为「{role}」，该页面所属分组未对该视角开放。可切换到其他视角，或返回内控工作台。',
    currentRole: '当前视角',
    switchRole: '切换视角',
    backHome: '返回工作台',
    allMenus: '全部菜单（管理员）',
    errorTitle: '页面渲染异常',
    errorDesc: '页面组件在渲染时发生错误，可尝试重试当前页面；若多次失败请刷新整个页面。',
    errorSummary: '错误摘要',
    emptyTitle: '暂无数据',
    emptyDesc: '当前条件下没有可展示的内容，可调整筛选条件后重试。',
    infoTitle: '提示',
    notFoundTitle: '页面不存在或已迁移',
    notFoundDesc: '未找到该审计页面（路由未注册）。可返回内控工作台，或通过左侧菜单重新进入。',
    notFoundPathLabel: '请求路径',
    notFoundOpenMenu: '打开导航菜单',
    notFoundBackPrev: '返回上一页',
    notFoundQuickTitle: '常用入口'
  },
  print: {
    headTitle: '内控审计',
    printedAt: '打印时间：{time}',
    footNote: '本页由 DDSOFT-OA 内控审计子系统打印；页码可在浏览器打印对话框的页眉页脚中开启。'
  },
  roles: { ...AUDIT_ROLE_LABELS },
  categories: {},
  groups: {},
  navTitles: {},
  sidebar: {
    primaryLabel: '主导航',
    workspace: '智能工作台',
    myTasks: '我的任务/待办',
    objectCenter: '对象中心',
    objectCenterHint: '风险 / 项目 / 问题 / 整改 / 底稿',
    reports: '报告与成果',
    oversight: '监督与治理',
    config: '系统配置/视角',
    allTools: '全部 AI 页面',
    allToolsTitle: '全部 AI 页面目录',
    allToolsSearch: '搜索全部 AI 页面、分组或路径',
    allToolsEmpty: '没有匹配的 AI 页面',
    allToolsLegacy: '旧地址 → AI 原生入口（44 项）',
    allToolsMore: '更多低频页面',
    traditionalFallback: '传统视图（兜底）',
    traditionalFallbackHint: '旧审计页面兜底入口（默认仍进入 AI 原生）',
    traditionalSearch: '搜索传统菜单、分组或路径',
    commandTrigger: '搜索对象、能力、AI 页面…',
    commandTriggerAria: '打开命令面板（Ctrl+K / Cmd+K）',
    roleLabel: '角色视角',
    objectChildren: {
      risk: '风险',
      project: '审计项目',
      finding: '审计问题',
      remediation: '整改任务',
      workpaper: '审计底稿',
      evidence: '审计证据',
      control: '控制/RCM'
    },
    close: '关闭',
    current: '当前',
    openMenu: '展开对象中心'
  },
  workspace: {
    title: '智能工作台',
    subtitle: '任务优先 · 语义驱动 · 能力执行 · 受控生成界面（演示数据 / 本地规则引擎，不修改业务事实）',
    welcome: '你好，{role}。告诉我你想分析、查询或起草什么审计任务。',
    welcomeHint: '可直接输入自然语言，或点击下方角色快捷任务；所有结果由审计智能体经能力层生成，写操作需确认与审批。',
    inputPlaceholder: '输入审计任务，例如：分析工程审计超概项目，生成底稿提纲…（Enter 发送，Shift+Enter 换行）',
    followupPlaceholder: '继续追问，或输入新的任务（Enter 发送，Shift+Enter 换行）',
    send: '发送',
    cancel: '取消运行',
    retry: '重试',
    newTask: '新建任务',
    recentSessions: '最近任务',
    noSessions: '暂无最近任务，发起第一个审计任务吧',
    sessionUntitled: '未命名任务',
    quickTasks: '角色快捷任务',
    roleQuickHint: '当前视角：{role}，快捷任务与对象范围已按视角适配',
    statusLabel: '运行状态',
    stageUnderstand: '理解',
    stagePlan: '计划',
    stageCall: '调用能力',
    stageGenerate: '生成结果',
    status: {
      idle: '空闲',
      planning: '理解意图并制定计划…',
      calling: '正在调用审计能力…',
      streaming: '正在生成结果块…',
      awaiting_confirm: '等待确认写操作参数',
      awaiting_approval: '等待审批',
      executing: '审批通过，正在执行（仅一次）…',
      completed: '已完成',
      failed: '运行失败',
      cancelled: '已取消'
    },
    runningHint: '运行中可取消；块将逐块实时追加。',
    context: {
      title: '运行上下文',
      collapse: '收起上下文面板',
      expand: '展开上下文面板',
      runStatus: '运行状态',
      runMode: '运行模式',
      planSteps: '计划步骤',
      sourceRefs: '来源引用',
      blockCount: '块数量',
      approval: '审批上下文',
      approvalNotice: '写操作经「确认提交 → 审批通过」后只执行一次；当前为演示内存态，刷新复位，不构成合规证据。',
      exports: '草稿导出/反馈记录',
      noExports: '暂无导出记录；草稿块的导出操作会记录在这里。',
      sourcesEmpty: '本次运行暂无来源引用',
      planEmpty: '尚未生成计划',
      approvalState: {
        pending: '待确认',
        confirmed: '已确认，待审批',
        awaiting_approval: '待审批',
        approved: '已审批',
        rejected: '已拒绝（未执行）',
        cancelled: '已取消（未执行）',
        executed: '已执行一次',
        failed: '执行失败'
      }
    },
    command: {
      trigger: '命令面板',
      placeholder: '搜索对象、能力、AI 页面、快捷任务…',
      empty: '无匹配命令',
      groupObjects: '审计对象',
      groupCapabilities: '审计能力',
      groupViews: 'AI 页面 / 重定向入口',
      groupQuick: '快捷任务',
      groupRedirects: '旧链接重定向',
      groupFallback: '传统视图（兜底）',
      hint: '↑↓ 选择 · Enter 执行 · Esc 关闭'
    },
    traditional: {
      switchTo: '全部 AI 页面',
      switchBack: '返回智能工作台',
      allTools: '全部工具',
      fallbackTitle: '智能体运行时暂不可用',
      fallbackDesc:
        '智能体运行时初始化失败或当前已关闭 AI。可重试初始化，或打开全部 AI 页面继续浏览（全部页面均为 AI 原生页面）。',
      fallbackRetry: '重试初始化',
      aiDisabledTitle: 'AI 已关闭',
      aiDisabledDesc:
        '检测到 AI 开关关闭（audit-ai-enabled=0 或 ?ai=0）。AI 页面仍可浏览，路由页使用本地确定性模式产出，可在顶栏重新开启 AI。',
      openTraditional: '进入传统视图（兜底）',
      fallbackCurrentTitle: '当前为传统视图（兜底）',
      backAi: '返回 AI 原生',
      directoryLink: '传统页面目录',
      saved: '已记住视图偏好，可随时从顶栏切回工作台',
      currentTraditional: '当前为 AI 原生页面'
    },
    approval: {
      confirm: '确认提交',
      approve: '审批通过',
      reject: '拒绝',
      cancel: '取消',
      pending: '待确认',
      confirmed: '已确认',
      awaiting_approval: '待审批',
      approved: '已审批',
      rejected: '已拒绝',
      cancelled: '已取消',
      executed: '已执行',
      failed: '失败',
      notice: '写操作经确认与审批后只执行一次；演示内存态刷新复位。'
    },
    block: {
      openRoute: '打开 AI 页面',
      ask: '追问',
      runCapability: '执行能力',
      exportRecorded: '导出操作已记录到右侧上下文',
      viewSource: '查看来源',
      unsupported: '当前版本暂不支持该块类型，已显示安全摘要。',
      fallback: '前往 AI 页面核对'
    },
    error: {
      initTitle: '工作台运行时初始化异常',
      initDesc: '智能体运行时或块渲染器暂不可用。可重试初始化，或打开全部 AI 页面继续浏览。',
      retry: '重试',
      runtimeUnavailable: '运行时不可用'
    },
    drawer: {
      sessions: '任务会话',
      context: '上下文',
      openSessions: '打开任务栏',
      openContext: '打开上下文'
    },
    demoBadge: 'Demo 演示模式（本地规则引擎 + 演示数据，不修改业务事实）',
    modeDemo: 'Demo 演示模式',
    modeModel: 'Model 模式',
    modeDemoFull:
      'Demo 演示模式（本地规则引擎 + 演示数据，不修改业务事实）；后端审计 P1 能力尚未验收，Model 模式未启用。',
    modeModelUnavailable:
      'Model 模式未启用：后端审计 P1 能力尚未验收，当前不会展示任何模型结果；请使用 Demo 演示模式或 AI 页面，不会静默回退或伪造成功。',
    writeNotExecuted: '写操作未执行：已拒绝 / 取消 / 超时，零工具执行与零业务变更（审批与幂等记录仅作留痕）。',
    capabilityUnregistered: '能力未注册或后端未验收，已阻止该操作：{id}',
    routeMissing: '目标页面不存在或尚未发布，已阻止跳转：{route}'
  }
};
