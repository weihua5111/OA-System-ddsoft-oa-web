/**
 * 设计编辑器 BusinessContainer 工作台卡片 - 预览静态目录
 * 20261106-chenweihua（T6）：从 src/views/wecom/data.ts 迁出的「工作台卡片外观预览」专用静态目录。
 * 仅供设计器画布/预览的卡片外观渲染与配置面板下拉选项使用，不接入任何用户可见业务页面；
 * /wecom 系列页面（工作台/应用页）已全部改为真实接口数据。
 * 文案为编辑器预览口径（中文固定串），不再使用 { zh, en } 语言对。
 */

/* ── 类型定义（原 wecom/data.ts 同名接口，string 字段已定稿为预览文案） ── */

export interface WorkbenchApp {
  id: number;
  name: string;
  icon: string;
  /** SVG 图标名称（对应 wecom/icons.ts 中的 key） */
  iconName: string;
  color: string;
  desc?: string;
  badge?: number | string;
  isNew?: boolean;
}

export interface WorkbenchCategory {
  id: number;
  name: string;
  icon: string;
  iconName: string;
  badge?: number | string;
  apps: WorkbenchApp[];
}

/** 快捷应用项（常用入口卡片预览目录） */
export interface QuickApp {
  id: number;
  name: string;
  iconName: string;
  color: string;
  badge?: number | string;
}

/** 资料项类型：folder=文件夹, html=网页, css=样式表, config=配置, doc/docx=Word文档 */
export interface MaterialItem {
  id: number;
  name: string;
  type: 'folder' | 'html' | 'css' | 'config' | 'doc' | 'docx';
  iconName: string;
  color: string;
  size?: string;
  modifiedTime?: string;
}

/** 待办演示项（待办卡外观预览用） */
export interface TodoItem {
  id: number;
  title: string;
  from: string;
  fromAvatar: string;
  fromColor: string;
  time: string;
  urgent: boolean;
  type: 'approval' | 'task' | 'notice' | 'cc';
  /** 待办归属：created=我发起 / handle=我办理 / cc=抄送我的（原 wecom/data.ts 同名字段） */
  origin?: 'created' | 'handle' | 'cc';
  finance?: boolean;
}

/* ══════════ 以下为从 wecom/data.ts 原文迁移的静态目录（条目内容不变，语言对已折叠为中文） ══════════ */

export const workbenchCategories: WorkbenchCategory[] = [
  {
    id: 1,
    name: '推荐应用',
    icon: '⭐',
    iconName: 'star',
    badge: 3,
    apps: [
      {
        id: 101,
        name: '审批',
        icon: '📋',
        iconName: 'clipboard-check',
        color: '#3B82F6',
        desc: '待办审批 3 项',
        badge: '3',
        isNew: false
      },
      {
        id: 102,
        name: '日报',
        icon: '📊',
        iconName: 'edit-3',
        color: 'rgb(var(--primary-color))',
        desc: '填写今日工作汇报',
        badge: '',
        isNew: false
      },
      {
        id: 103,
        name: '考勤打卡',
        icon: '🕐',
        iconName: 'clock',
        color: '#FF9D3B',
        desc: '上班打卡',
        badge: '打',
        isNew: false
      },
      {
        id: 104,
        name: '日程',
        icon: '📅',
        iconName: 'calendar',
        color: '#8B5CF6',
        desc: '今日 3 个日程',
        badge: '3',
        isNew: false
      }
    ]
  },
  {
    id: 2,
    name: '协同办公',
    icon: '💼',
    iconName: 'briefcase',
    badge: 1,
    apps: [
      {
        id: 201,
        name: '腾讯文档',
        icon: '📝',
        iconName: 'file-text',
        color: '#3B82F6',
        desc: '在线协作文档',
        badge: '',
        isNew: false
      },
      {
        id: 202,
        name: '腾讯会议',
        icon: '🎥',
        iconName: 'video',
        color: 'rgb(var(--primary-color))',
        desc: '视频会议',
        badge: '',
        isNew: false
      },
      {
        id: 203,
        name: '企业邮箱',
        icon: '✉️',
        iconName: 'mail',
        color: '#6366F1',
        desc: '12 封未读',
        badge: '12',
        isNew: false
      },
      {
        id: 204,
        name: '微盘',
        icon: '☁️',
        iconName: 'cloud',
        color: '#14B8A6',
        desc: '企业网盘',
        badge: '',
        isNew: false
      },
      {
        id: 205,
        name: '在线表格',
        icon: '📈',
        iconName: 'table',
        color: '#F59E0B',
        desc: '协作表格',
        badge: '',
        isNew: false
      },
      {
        id: 206,
        name: '知识库',
        icon: '📚',
        iconName: 'book-open',
        color: '#8B5CF6',
        desc: '团队知识沉淀',
        badge: '新',
        isNew: true
      },
      {
        id: 207,
        name: '看板',
        icon: '🗂️',
        iconName: 'layout',
        color: '#EF4444',
        desc: '项目管理看板',
        badge: '',
        isNew: false
      },
      {
        id: 208,
        name: '脑图',
        icon: '🧠',
        iconName: 'git-branch',
        color: '#EC4899',
        desc: '思维导图',
        badge: '',
        isNew: false
      }
    ]
  },
  {
    id: 3,
    name: '人事行政',
    icon: '👥',
    iconName: 'users',
    badge: 1,
    apps: [
      {
        id: 301,
        name: '请假',
        icon: '🏖️',
        iconName: 'umbrella',
        color: '#3B82F6',
        desc: '申请休假',
        badge: '',
        isNew: false
      },
      {
        id: 302,
        name: '报销',
        icon: '💰',
        iconName: 'wallet',
        color: 'rgb(var(--primary-color))',
        desc: '费用报销',
        badge: '',
        isNew: false
      },
      {
        id: 303,
        name: '加班',
        icon: '🌙',
        iconName: 'moon',
        color: '#8B5CF6',
        desc: '加班申请',
        badge: '',
        isNew: false
      },
      {
        id: 304,
        name: '出差',
        icon: '✈️',
        iconName: 'plane',
        color: '#06B6D4',
        desc: '出差申请',
        badge: '',
        isNew: false
      },
      {
        id: 305,
        name: '薪资单',
        icon: '💵',
        iconName: 'coins',
        color: '#F59E0B',
        desc: '查看工资明细',
        badge: '',
        isNew: false
      },
      {
        id: 306,
        name: '招聘',
        icon: '🎯',
        iconName: 'target',
        color: '#EF4444',
        desc: '内推职位',
        badge: '热',
        isNew: false
      }
    ]
  },
  {
    id: 4,
    name: '业务应用',
    icon: '🔧',
    iconName: 'tool',
    apps: [
      {
        id: 401,
        name: 'CRM客户管理',
        icon: '🤝',
        iconName: 'users',
        color: '#3B82F6',
        desc: '客户关系管理',
        badge: '',
        isNew: false
      },
      {
        id: 402,
        name: '数据分析',
        icon: '📉',
        iconName: 'trending-up',
        color: 'rgb(var(--primary-color))',
        desc: '业务数据报表',
        badge: '',
        isNew: false
      },
      {
        id: 403,
        name: '项目管理',
        icon: '📦',
        iconName: 'package',
        color: '#FF9D3B',
        desc: '项目全生命周期',
        badge: '',
        isNew: false
      },
      {
        id: 404,
        name: '合同管理',
        icon: '📜',
        iconName: 'file-signature',
        color: '#8B5CF6',
        desc: '电子合同签署',
        badge: '',
        isNew: false
      },
      {
        id: 405,
        name: '发票管理',
        icon: '🧾',
        iconName: 'receipt',
        color: '#EF4444',
        desc: '电子发票',
        badge: '',
        isNew: false
      },
      {
        id: 406,
        name: '工单系统',
        icon: '🎫',
        iconName: 'ticket',
        color: '#14B8A6',
        desc: 'IT服务工单',
        badge: '',
        isNew: false
      }
    ]
  }
];

/* ───── 常用应用（快捷入口） ───── */

export const quickAppList: QuickApp[] = [
  { id: 1, name: '发起审批', iconName: 'clipboard-check', color: '#3B82F6', badge: 5 },
  { id: 2, name: '预约会议', iconName: 'video', color: 'rgb(var(--primary-color))' },
  { id: 3, name: '发公告', iconName: 'megaphone', color: '#FF9D3B', badge: 3 },
  { id: 4, name: '数据报表', iconName: 'bar-chart', color: '#8B5CF6' },
  { id: 5, name: '日程管理', iconName: 'calendar', color: '#EC4899' },
  { id: 6, name: '写日报', iconName: 'file-text', color: '#14B8A6' },
  { id: 7, name: '考勤打卡', iconName: 'clock', color: '#F59E0B' },
  { id: 8, name: '请假申请', iconName: 'umbrella', color: '#6366F1' },
  { id: 9, name: '费用报销', iconName: 'wallet', color: '#EF4444', badge: 2 }
];

/* ───── 常用资料 ───── */

export const materialList: MaterialItem[] = [
  // ── 文件夹 ──
  {
    id: 1,
    name: '提交商标局',
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-15'
  },
  {
    id: 2,
    name: '新建文件夹',
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-14'
  },
  {
    id: 3,
    name: '应用图标-深背景 - 方形',
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-10'
  },
  {
    id: 4,
    name: '鱼你在一起',
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-08'
  },
  // ── HTML 文件 ──
  {
    id: 5,
    name: 'ceshi.html',
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '2 KB',
    modifiedTime: '2026-08-16'
  },
  {
    id: 6,
    name: 'seting.html',
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '3 KB',
    modifiedTime: '2026-08-15'
  },
  {
    id: 7,
    name: 'seting2.html',
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '3 KB',
    modifiedTime: '2026-08-15'
  },
  {
    id: 8,
    name: '商家服务大厅-淘宝网Taobao.com-淘！我喜欢.html',
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '45 KB',
    modifiedTime: '2026-08-12'
  },
  {
    id: 9,
    name: '新建 文本文档 (10) - 副本.html',
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '1 KB',
    modifiedTime: '2026-08-11'
  },
  {
    id: 10,
    name: '新建 文本文档 (10).html',
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '1 KB',
    modifiedTime: '2026-08-11'
  },
  // ── 配置/样式文件 ──
  {
    id: 11,
    name: 'my.cnf',
    type: 'config',
    iconName: 'file-text',
    color: '#6B7280',
    size: '1 KB',
    modifiedTime: '2026-08-09'
  },
  {
    id: 12,
    name: 'pagination-232.css',
    type: 'css',
    iconName: 'file-code',
    color: '#2965F1',
    size: '8 KB',
    modifiedTime: '2026-08-09'
  },
  // ── Word 文档 ──
  {
    id: 13,
    name: '电子台账应用系统需求概述V2.0.doc',
    type: 'doc',
    iconName: 'file-text',
    color: '#2563EB',
    size: '128 KB',
    modifiedTime: '2026-08-14'
  },
  {
    id: 14,
    name: '新建 DOC 文档.doc',
    type: 'doc',
    iconName: 'file-text',
    color: '#2563EB',
    size: '32 KB',
    modifiedTime: '2026-08-13'
  },
  {
    id: 15,
    name: '2026-开发计划.docx',
    type: 'docx',
    iconName: 'file-text',
    color: '#2563EB',
    size: '64 KB',
    modifiedTime: '2026-08-16'
  },
  {
    id: 16,
    name: 'org.docx',
    type: 'docx',
    iconName: 'file-text',
    color: '#2563EB',
    size: '24 KB',
    modifiedTime: '2026-08-10'
  },
  {
    id: 17,
    name: '报警说明 (1).docx',
    type: 'docx',
    iconName: 'file-text',
    color: '#2563EB',
    size: '48 KB',
    modifiedTime: '2026-08-08'
  },
  {
    id: 18,
    name: '报警说明2.docx',
    type: 'docx',
    iconName: 'file-text',
    color: '#2563EB',
    size: '46 KB',
    modifiedTime: '2026-08-07'
  }
];

/* ───── 待办事项（外观预览目录） ───── */

export const todoList: TodoItem[] = [
  {
    id: 1,
    title: '采购申请单审批 - 云服务器续费',
    from: '张伟',
    fromAvatar: 'Z',
    fromColor: 'rgb(var(--primary-color))',
    time: '10分钟前',
    urgent: true,
    type: 'approval',
    origin: 'handle',
    finance: true
  },
  {
    id: 2,
    title: '差旅报销审批 - 上海出差费用',
    from: '李娜',
    fromAvatar: 'L',
    fromColor: '#FF9D3B',
    time: '30分钟前',
    urgent: true,
    type: 'approval',
    origin: 'handle',
    finance: true
  },
  {
    id: 3,
    title: 'Q3产品规划报告提交',
    from: '陈晨',
    fromAvatar: 'C',
    fromColor: '#EF4444',
    time: '1小时前',
    urgent: false,
    type: 'task',
    origin: 'handle'
  },
  {
    id: 4,
    title: '新员工入职指引确认',
    from: '赵敏',
    fromAvatar: 'Z',
    fromColor: '#14B8A6',
    time: '2小时前',
    urgent: false,
    type: 'notice',
    origin: 'created'
  },
  {
    id: 5,
    title: '合同法务审核 - 智云科技',
    from: '法务部',
    fromAvatar: '⚖️',
    fromColor: '#64748B',
    time: '昨天',
    urgent: false,
    type: 'cc',
    origin: 'cc'
  },
  {
    id: 6,
    title: '借款申请审批 - 市场活动经费',
    from: '刘洋',
    fromAvatar: 'L',
    fromColor: '#8B5CF6',
    time: '昨天',
    urgent: true,
    type: 'approval',
    origin: 'handle',
    finance: true
  },
  {
    id: 7,
    title: '加班申请审批 - 周末系统上线',
    from: '王强',
    fromAvatar: 'W',
    fromColor: '#6366F1',
    time: '2天前',
    urgent: false,
    type: 'approval',
    origin: 'created'
  },
  {
    id: 8,
    title: 'IT资源申请 - 测试服务器',
    from: '周杰',
    fromAvatar: 'Z',
    fromColor: '#F59E0B',
    time: '3天前',
    urgent: false,
    type: 'task',
    origin: 'created'
  }
];
