/**
 * 企业微信 - 专业级静态数据与类型定义
 * 纯前端静态数据，后续可替换为 @/service/request 接口
 */

/* ──────────── 消息类型枚举 ──────────── */
export type MessageType = 'text' | 'image' | 'file' | 'voice' | 'video' | 'link' | 'system' | 'recall';
export type OnlineStatus = 'online' | 'busy' | 'away' | 'offline';

/* ──────────── 消息条目 ──────────── */
export interface MessageItem {
  id: number;
  senderId: number;
  senderName: string;
  senderAvatar: string;
  senderColor: string;
  /** 消息类型 */
  type: MessageType;
  content: string;
  time: string;
  isSelf: boolean;
  /** 是否已读（仅他人消息） */
  read?: boolean;
  /** 图片/文件/语音/链接卡片扩展字段 */
  fileInfo?: { name: string; size: string; icon: string };
  linkInfo?: { title: string; desc: string; url: string; image?: string };
  voiceInfo?: { duration: number };
}

/* ──────────── 会话项 ──────────── */
export interface ChatItem {
  /** 会话唯一标识（字符串，与 store.messageList 中 sessionId / id 对应） */
  id: string | number;
  type: 'group' | 'single';
  name: string;
  avatar: string;
  avatarColor: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
  pinned: boolean;
  muted: boolean;
  members?: number;
  /** 群公告 */
  groupNotice?: string;
  /** 在线状态（单聊） */
  onlineStatus?: OnlineStatus;
  messages: MessageItem[];
  /** 正在输入中的人名列表 */
  typingUsers?: string[];
}

/* ──────────── 联系人 ──────────── */
export interface ContactItem {
  /** 【2026-08-08 修复】支持字符串 id（后端 user.id 可能是 UUID/"u-101"） */
  id: string | number;
  name: string;
  avatar: string;
  avatarColor: string;
  pinyin: string;
  gender: 'male' | 'female' | 'unknown';
  dept: string;
  position: string;
  email: string;
  phone: string;
  wecomId: string;
  onlineStatus: OnlineStatus;
  /** 是否已添加到通讯录 */
  added: boolean;
  isExternal: boolean;
  companyName?: string;
  tags?: string[];
  /** 所属部门ID（对应 DeptNode.id） */
  deptId: string | number;
}

/* ──────────── 群聊项 ──────────── */
export interface GroupItem {
  /** 【2026-08-08 修复】支持字符串 id */
  id: string | number;
  name: string;
  avatar: string;
  avatarColor: string;
  memberCount: number;
  lastMessage: string;
  lastTime: string;
  ownerName: string;
  type: 'internal' | 'external' | 'project';
  pinned?: boolean;
  muted?: boolean;
}

/* ──────────── 部门树节点 ──────────── */
export interface DeptNode {
  /** 【2026-08-08 修复】支持字符串 id（后端 deptData 通常是 UUID/"dept-101"） */
  id: string | number;
  name: string;
  count: number;
  children?: DeptNode[];
  expanded?: boolean;
  /** 【2026-09-11 新增】本部门直属成员原始列表（兼容 list/users/userList），点击节点时直接扁平化 */
  users?: any[];
}

/* ──────────── 工作台应用 ──────────── */
export interface WorkbenchApp {
  id: number;
  name: string;
  icon: string;
  /** SVG 图标名称（对应 icons.ts 中的 key） */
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

/* ──────────── 待办事项 ──────────── */
/**
 * 20261013-待办归属维度：用于工作台日历卡片下方的占比饼图。
 * created=我新建（我发起的）/ handle=我办理（需要我处理的）/ cc=抄送我的。
 * 字段可选，缺失时按 handle 处理，保证老数据不出错。
 */
export type TodoOrigin = 'created' | 'handle' | 'cc';

export interface TodoItem {
  id: number;
  title: string;
  from: string;
  fromAvatar: string;
  fromColor: string;
  time: string;
  urgent: boolean;
  type: 'approval' | 'task' | 'notice' | 'cc';
  origin?: TodoOrigin;
}

/* ──────────── 设置分组 ──────────── */
export interface SettingGroup {
  label: string;
  items: SettingItem[];
}
export interface SettingItem {
  icon: string;
  /** SVG 图标名称 */
  iconName: string;
  label: string;
  value?: string;
  badge?: string;
  arrow?: boolean;
  action?: string;
}

/* ──────────── 当前用户 ──────────── */
export interface CurrentUser {
  id: number;
  name: string;
  avatar: string;
  avatarColor: string;
  company: string;
  dept: string;
  position: string;
  email: string;
  phone: string;
  wecomId: string;
  gender: 'male' | 'female';
  qrCode: string;
  signature: string;
}

/* ══════════════════════════════════════
   静态数据
   ══════════════════════════════════════ */

export const currentUser: CurrentUser = {
  id: 0,
  name: '林晓明',
  avatar: '林',
  avatarColor: 'rgb(var(--primary-color))',
  company: '广东思软信息科技有限公司',
  dept: '云产品部 · 产品中心',
  position: '高级产品经理',
  email: 'linxiaoming@tencent.com',
  phone: '138****8888',
  wecomId: 'linxiaoming',
  gender: 'male',
  qrCode: '',
  signature: '专注企业级 SaaS 产品设计'
};

/* ───── 会话列表（含完整消息记录） ───── */
export const chatList: ChatItem[] = [
  {
    id: 1,
    type: 'group',
    name: '云产品-技术讨论群',
    avatar: '云',
    avatarColor: '#3B82F6',
    lastMessage: '[图片]',
    lastTime: '14:32',
    unread: 3,
    pinned: true,
    muted: false,
    members: 28,
    groupNotice: '本周五下午迭代评审，请提前准备材料',
    typingUsers: ['张伟'],
    messages: [
      {
        id: 1,
        senderId: 2,
        senderName: '张伟',
        senderAvatar: '张',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '大家上午好，今天的迭代评审安排在下午3点会议室A，请大家准时参加',
        time: '10:15',
        isSelf: false,
        read: true
      },
      {
        id: 2,
        senderId: 3,
        senderName: '李娜',
        senderAvatar: '李',
        senderColor: '#FF9D3B',
        type: 'file',
        content: '需求文档V2.4.pdf',
        time: '10:18',
        isSelf: false,
        read: true,
        fileInfo: { name: '需求文档V2.4.pdf', size: '2.8 MB', icon: '📄' }
      },
      {
        id: 3,
        senderId: 4,
        senderName: '王强',
        senderAvatar: '王',
        senderColor: '#6366F1',
        type: 'text',
        content: '前端那边接口联调差不多了，今天可以过一下核心流程',
        time: '10:25',
        isSelf: false,
        read: true
      },
      {
        id: 4,
        senderId: 0,
        senderName: '我',
        senderAvatar: '林',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '好的，我准备一下评审材料和演示Demo',
        time: '10:30',
        isSelf: true
      },
      {
        id: 5,
        senderId: 2,
        senderName: '张伟',
        senderAvatar: '张',
        senderColor: 'rgb(var(--primary-color))',
        type: 'image',
        content: '',
        time: '14:30',
        isSelf: false,
        read: false,
        linkInfo: { title: '', desc: '', url: '' }
      },
      {
        id: 6,
        senderId: 2,
        senderName: '张伟',
        senderAvatar: '张',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '@林晓明 这个交互方案你觉得怎么样？',
        time: '14:32',
        isSelf: false,
        read: false
      }
    ]
  },
  {
    id: 2,
    type: 'single',
    name: '张伟',
    avatar: '张',
    avatarColor: 'rgb(var(--primary-color))',
    lastMessage: '好的，那我们3点会议室A见 👍',
    lastTime: '14:20',
    unread: 0,
    pinned: true,
    muted: false,
    onlineStatus: 'online',
    messages: [
      {
        id: 1,
        senderId: 2,
        senderName: '张伟',
        senderAvatar: '张',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '下午的评审你参加吗？需要你那边过一下产品方案',
        time: '14:10',
        isSelf: false,
        read: true
      },
      {
        id: 2,
        senderId: 0,
        senderName: '我',
        senderAvatar: '林',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '参加的，我准备好了材料和Demo，大概需要20分钟',
        time: '14:15',
        isSelf: true
      },
      {
        id: 3,
        senderId: 2,
        senderName: '张伟',
        senderAvatar: '张',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '好的，那我们3点会议室A见 👍',
        time: '14:20',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 3,
    type: 'single',
    name: '李娜',
    avatar: '李',
    avatarColor: '#FF9D3B',
    lastMessage: '需求文档已经更新了，请查收附件 📎',
    lastTime: '13:45',
    unread: 1,
    pinned: false,
    muted: false,
    onlineStatus: 'online',
    messages: [
      {
        id: 1,
        senderId: 3,
        senderName: '李娜',
        senderAvatar: '李',
        senderColor: '#FF9D3B',
        type: 'file',
        content: '需求文档V2.4_最终版.pdf',
        time: '13:45',
        isSelf: false,
        read: false,
        fileInfo: { name: '需求文档V2.4_最终版.pdf', size: '3.1 MB', icon: '📄' }
      }
    ]
  },
  {
    id: 4,
    type: 'group',
    name: '产品周会',
    avatar: '产',
    avatarColor: '#8B5CF6',
    lastMessage: '陈晨：下周的产品规划评审已安排',
    lastTime: '12:30',
    unread: 0,
    pinned: false,
    muted: false,
    members: 12,
    groupNotice: '每周一上午10点例行会议',
    messages: [
      {
        id: 1,
        senderId: 5,
        senderName: '陈晨',
        senderAvatar: '陈',
        senderColor: '#EF4444',
        type: 'link',
        content: '',
        time: '12:30',
        isSelf: false,
        read: true,
        linkInfo: {
          title: 'Q3产品规划评审会议邀请',
          desc: '时间：下周三 14:00-16:00 地点：3号会议室',
          url: '',
          image: ''
        }
      }
    ]
  },
  {
    id: 5,
    type: 'single',
    name: '王强',
    avatar: '王',
    avatarColor: '#6366F1',
    lastMessage: '接口文档已更新到知识库',
    lastTime: '昨天',
    unread: 0,
    pinned: false,
    muted: false,
    onlineStatus: 'busy',
    messages: [
      {
        id: 1,
        senderId: 4,
        senderName: '王强',
        senderAvatar: '王',
        senderColor: '#6366F1',
        type: 'text',
        content: '接口文档我发到群里了，你看看有没有问题？主要改了用户模块那几个接口',
        time: '昨天 18:30',
        isSelf: false,
        read: true
      },
      {
        id: 2,
        senderId: 0,
        senderName: '我',
        senderAvatar: '林',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '好的，我晚上看一下，有问题直接在文档里批注',
        time: '昨天 18:35',
        isSelf: true
      },
      {
        id: 3,
        senderId: 4,
        senderName: '王强',
        senderAvatar: '王',
        senderColor: '#6366F1',
        type: 'text',
        content: '接口文档已更新到知识库，新增了错误码说明',
        time: '昨天 20:10',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 6,
    type: 'group',
    name: '部门通知公告',
    avatar: '通',
    avatarColor: '#EF4444',
    lastMessage: '【系统消息】周五团建活动通知',
    lastTime: '昨天',
    unread: 5,
    pinned: true,
    muted: true,
    members: 56,
    groupNotice: '重要通知请关注',
    messages: [
      {
        id: 1,
        senderId: -1,
        senderName: '系统通知',
        senderAvatar: '📢',
        senderColor: '#EF4444',
        type: 'system',
        content:
          '【公告】本周五下午2点全员团建活动\n地点：公司一楼大厅集合\n内容：户外拓展 + 晚餐\n请各位同事合理安排工作',
        time: '昨天 16:00',
        isSelf: false,
        read: false
      }
    ]
  },
  {
    id: 7,
    type: 'single',
    name: '陈晨',
    avatar: '陈',
    avatarColor: '#EF4444',
    lastMessage: '项目计划V2版本已发邮件',
    lastTime: '昨天',
    unread: 0,
    pinned: false,
    muted: false,
    onlineStatus: 'away',
    messages: [
      {
        id: 1,
        senderId: 5,
        senderName: '陈晨',
        senderAvatar: '陈',
        senderColor: '#EF4444',
        type: 'text',
        content: '项目计划V2版本已发邮件，请查收并确认里程碑时间节点',
        time: '昨天 14:00',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 8,
    type: 'group',
    name: '前端技术分享',
    avatar: '前',
    avatarColor: '#14B8A6',
    lastMessage: '王强：Vue3.5新特性分享PPT已上传',
    lastTime: '周一',
    unread: 0,
    pinned: false,
    muted: false,
    members: 15,
    messages: [
      {
        id: 1,
        senderId: 4,
        senderName: '王强',
        senderAvatar: '王',
        senderColor: '#6366F1',
        type: 'file',
        content: 'Vue3.5新特性分享.pptx',
        time: '周一 10:00',
        isSelf: false,
        read: true,
        fileInfo: { name: 'Vue3.5新特性分享.pptx', size: '8.5 MB', icon: '📊' }
      },
      {
        id: 2,
        senderId: 4,
        senderName: '王强',
        senderAvatar: '王',
        senderColor: '#6366F1',
        type: 'voice',
        content: '',
        time: '周一 10:01',
        isSelf: false,
        read: true,
        voiceInfo: { duration: 18 }
      }
    ]
  },
  {
    id: 9,
    type: 'single',
    name: '赵敏',
    avatar: '赵',
    avatarColor: '#14B8A6',
    lastMessage: '你的请假流程已审批通过 ✅',
    lastTime: '周一',
    unread: 0,
    pinned: false,
    muted: false,
    onlineStatus: 'online',
    messages: [
      {
        id: 1,
        senderId: 6,
        senderName: '赵敏',
        senderAvatar: '赵',
        senderColor: '#14B8A6',
        type: 'text',
        content: '你的请假流程已审批通过 ✅\n请假时间：8月15日-8月17日（共3天）',
        time: '周一 09:15',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 10,
    type: 'group',
    name: '每日站会',
    avatar: '站',
    avatarColor: '#06B6D4',
    lastMessage: '张伟：明天9:30准时开始',
    lastTime: '上周',
    unread: 0,
    pinned: false,
    muted: true,
    members: 8,
    messages: [
      {
        id: 1,
        senderId: 2,
        senderName: '张伟',
        senderAvatar: '张',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '明天9:30准时开始，大家提前准备好昨日进展和今日计划',
        time: '上周五 17:00',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 11,
    type: 'group',
    name: '项目-A客户对接群',
    avatar: '客',
    avatarColor: '#F59E0B',
    lastMessage: '吴芳：合同初稿已发送',
    lastTime: '上周',
    unread: 2,
    pinned: false,
    muted: false,
    members: 6,
    messages: [
      {
        id: 1,
        senderId: 10,
        senderName: '吴芳',
        senderAvatar: '吴',
        senderColor: '#06B6D4',
        type: 'file',
        content: '合作框架协议_初稿.docx',
        time: '上周四 15:30',
        isSelf: false,
        read: false,
        fileInfo: { name: '合作框架协议_初稿.docx', size: '156 KB', icon: '📝' }
      }
    ]
  }
];

/* ───── 部门树形结构 ───── */
export const deptTree: DeptNode[] = [
  {
    id: 1,
    name: '广东思软信息科技有限公司',
    count: 320,
    expanded: true,
    children: [
      {
        id: 10,
        name: '云产品部',
        count: 68,
        expanded: true,
        children: [
          { id: 101, name: '产品中心', count: 18 },
          { id: 102, name: '研发中心', count: 35 },
          { id: 103, name: '设计中心', count: 8 },
          { id: 104, name: '测试中心', count: 7 }
        ]
      },
      {
        id: 20,
        name: '销售部',
        count: 85,
        children: [
          { id: 201, name: '华东大区', count: 28 },
          { id: 202, name: '华南大区', count: 32 },
          { id: 203, name: '华北大区', count: 25 }
        ]
      },
      { id: 30, name: '人力资源部', count: 22 },
      { id: 40, name: '财务部', count: 18 },
      { id: 50, name: '市场部', count: 25 },
      { id: 60, name: '法务合规部', count: 12 },
      { id: 70, name: '运维保障部', count: 90 }
    ]
  }
];

/* ───── 联系人列表 ───── */
export const contactList: ContactItem[] = [
  {
    id: 2,
    name: '张伟',
    avatar: '张',
    avatarColor: 'rgb(var(--primary-color))',
    pinyin: 'zhangwei',
    gender: 'male',
    dept: '云产品部/研发中心',
    deptId: 11,
    position: '技术负责人',
    email: 'zhangwei@tencent.com',
    phone: '139****1234',
    wecomId: 'zhangw',
    onlineStatus: 'online',
    added: true,
    isExternal: false,
    tags: ['技术委员会']
  },
  {
    id: 3,
    name: '李娜',
    avatar: '李',
    avatarColor: '#FF9D3B',
    pinyin: 'lina',
    gender: 'female',
    dept: '云产品部/产品中心',
    deptId: 12,
    position: '高级产品经理',
    email: 'lina@tencent.com',
    phone: '137****5678',
    wecomId: 'lina',
    onlineStatus: 'online',
    added: true,
    isExternal: false
  },
  {
    id: 4,
    name: '王强',
    avatar: '王',
    avatarColor: '#6366F1',
    pinyin: 'wangqiang',
    gender: 'male',
    dept: '云产品部/研发中心',
    deptId: 11,
    position: '前端开发工程师',
    email: 'wangqiang@tencent.com',
    phone: '135****9012',
    wecomId: 'wangq',
    onlineStatus: 'busy',
    added: true,
    isExternal: false,
    tags: ['前端组']
  },
  {
    id: 5,
    name: '陈晨',
    avatar: '陈',
    avatarColor: '#EF4444',
    pinyin: 'chenchen',
    gender: 'female',
    dept: '云产品部/产品中心',
    deptId: 12,
    position: '产品总监',
    email: 'chenchen@tencent.com',
    phone: '136****3456',
    wecomId: 'chenc',
    onlineStatus: 'away',
    added: true,
    isExternal: false
  },
  {
    id: 6,
    name: '赵敏',
    avatar: '赵',
    avatarColor: '#14B8A6',
    pinyin: 'zhaomin',
    gender: 'female',
    dept: '人力资源部',
    deptId: 2,
    position: 'HRBP',
    email: 'zhaomin@tencent.com',
    phone: '138****7890',
    wecomId: 'zhaom',
    onlineStatus: 'online',
    added: true,
    isExternal: false
  },
  {
    id: 7,
    name: '刘洋',
    avatar: '刘',
    avatarColor: '#8B5CF6',
    pinyin: 'liuyang',
    gender: 'male',
    dept: '市场部',
    deptId: 4,
    position: '市场经理',
    email: 'liuyang@tencent.com',
    phone: '137****2345',
    wecomId: 'liuy',
    onlineStatus: 'offline',
    added: true,
    isExternal: false
  },
  {
    id: 8,
    name: '孙琳',
    avatar: '孙',
    avatarColor: '#EC4899',
    pinyin: 'sunlin',
    gender: 'female',
    dept: '财务部',
    deptId: 3,
    position: '财务主管',
    email: 'sunlin@tencent.com',
    phone: '139****6789',
    wecomId: 'sunl',
    onlineStatus: 'online',
    added: true,
    isExternal: false
  },
  {
    id: 9,
    name: '周杰',
    avatar: '周',
    avatarColor: '#F59E0B',
    pinyin: 'zhoujie',
    gender: 'male',
    dept: '设计部',
    deptId: 5,
    position: 'UI/UX设计师',
    email: 'zhoujie@tencent.com',
    phone: '135****1230',
    wecomId: 'zhouj',
    onlineStatus: 'away',
    added: true,
    isExternal: false
  },
  {
    id: 10,
    name: '吴芳',
    avatar: '吴',
    avatarColor: '#06B6D4',
    pinyin: 'wufang',
    gender: 'female',
    dept: '智云科技（外部）',
    deptId: 0,
    position: '项目经理',
    email: 'wufang@zhiyun.com',
    phone: '186****0001',
    wecomId: 'wuf_wy',
    onlineStatus: 'offline',
    added: true,
    isExternal: true,
    companyName: '智云科技'
  },
  {
    id: 11,
    name: '郑凯',
    avatar: '郑',
    avatarColor: '#14B8A6',
    pinyin: 'zhengkai',
    gender: 'male',
    dept: '智云科技（外部）',
    deptId: 0,
    position: '技术总监',
    email: 'zhengkai@zhiyun.com',
    phone: '186****0002',
    wecomId: 'zhengk_zy',
    onlineStatus: 'online',
    added: true,
    isExternal: true,
    companyName: '智云科技'
  },
  {
    id: 12,
    name: '黄磊',
    avatar: '黄',
    avatarColor: '#64748B',
    pinyin: 'huanglei',
    gender: 'male',
    dept: '华东大区/销售部',
    deptId: 0,
    position: '大客户经理',
    email: 'huanglei@tencent.com',
    phone: '133****5566',
    wecomId: 'huangl',
    onlineStatus: 'busy',
    added: true,
    isExternal: false
  }
];

/* ──────────── 群聊列表 ──────────── */
export const groupList: GroupItem[] = [
  {
    id: 101,
    name: '云产品部全员群',
    avatar: '云',
    avatarColor: 'rgb(var(--primary-color))',
    memberCount: 30,
    lastMessage: '陈晨：[文件] Q3产品规划v2.pdf',
    lastTime: '14:28',
    ownerName: '张伟',
    type: 'internal',
    pinned: true
  },
  {
    id: 102,
    name: '研发中心技术交流',
    avatar: '研',
    avatarColor: '#3B82F6',
    memberCount: 15,
    lastMessage: '王强：这个bug已经修复了，大家拉下最新代码',
    lastTime: '13:56',
    ownerName: '张伟',
    type: 'internal'
  },
  {
    id: 103,
    name: '产品需求评审群',
    avatar: '产',
    avatarColor: '#FF9D3B',
    memberCount: 12,
    lastMessage: '李娜：@所有人 明天下午3点评审请准时参加',
    lastTime: '12:30',
    ownerName: '李娜',
    type: 'internal',
    muted: true
  },
  {
    id: 104,
    name: 'Q3重点项目攻坚',
    avatar: '项',
    avatarColor: '#EF4444',
    memberCount: 8,
    lastMessage: '张伟：里程碑2已达成，辛苦大家',
    lastTime: '11:45',
    ownerName: '张伟',
    type: 'project',
    pinned: true
  },
  {
    id: 105,
    name: 'UI设计走查群',
    avatar: 'UI',
    avatarColor: '#8B5CF6',
    memberCount: 6,
    lastMessage: '周杰：新版首页设计稿已上传微盘',
    lastTime: '10:20',
    ownerName: '周杰',
    type: 'internal'
  },
  {
    id: 106,
    name: '智云科技-对接群',
    avatar: '智',
    avatarColor: '#06B6D4',
    memberCount: 10,
    lastMessage: '吴芳：下周一到贵司拜访确认',
    lastTime: '09:15',
    ownerName: '吴芳',
    type: 'external'
  },
  {
    id: 107,
    name: 'HR招聘小组',
    avatar: '招',
    avatarColor: '#EC4899',
    memberCount: 5,
    lastMessage: '赵敏：新收到3份简历已转发',
    lastTime: '08:40',
    ownerName: '赵敏',
    type: 'internal'
  },
  {
    id: 108,
    name: '前端技术分享',
    avatar: '前',
    avatarColor: '#6366F1',
    memberCount: 22,
    lastMessage: '王强：下周分享 React 19 新特性',
    lastTime: '昨天',
    ownerName: '王强',
    type: 'internal'
  }
];

/* ───── 工作台应用（分类+徽章） ───── */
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

/* ──────────── 常用应用（快捷入口） ──────────── */
/** 快捷应用项（工作台比较常用应用；静态数据，后续对接后台） */
export interface QuickApp {
  id: number;
  name: string;
  /** SVG 图标名称（对应 icons.ts 中的 key） */
  iconName: string;
  /** 图标颜色 */
  color: string;
  /** 角标（数字或文字） */
  badge?: number | string;
}

/** 常用应用静态数据（供设置选择 + 工作台渲染共用） */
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

/* ──────────── 常用资料 ──────────── */
/** 资料项类型：folder=文件夹, html=网页, css=样式表, config=配置, doc/docx=Word文档 */
export interface MaterialItem {
  id: number;
  name: string;
  type: 'folder' | 'html' | 'css' | 'config' | 'doc' | 'docx';
  /** SVG 图标名称（对应 icons.ts 中的 key） */
  iconName: string;
  /** 图标颜色 */
  color: string;
  /** 文件大小（文件夹无此字段） */
  size?: string;
  /** 修改时间 */
  modifiedTime?: string;
}

/** 常用资料静态数据（文件夹 + 各类文件的组合） */
export const materialList: MaterialItem[] = [
  // ── 文件夹 ──
  { id: 1, name: '提交商标局', type: 'folder', iconName: 'folder', color: '#F59E0B', modifiedTime: '2026-08-15' },
  { id: 2, name: '新建文件夹', type: 'folder', iconName: 'folder', color: '#F59E0B', modifiedTime: '2026-08-14' },
  {
    id: 3,
    name: '应用图标-深背景 - 方形',
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-10'
  },
  { id: 4, name: '鱼你在一起', type: 'folder', iconName: 'folder', color: '#F59E0B', modifiedTime: '2026-08-08' },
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

/* ───── 待办事项 ───── */
export const todoList: TodoItem[] = [
  {
    id: 1,
    title: '采购申请单审批 - 云服务器续费',
    from: '张伟',
    fromAvatar: '张',
    fromColor: 'rgb(var(--primary-color))',
    time: '10分钟前',
    urgent: true,
    type: 'approval',
    origin: 'handle'
  },
  {
    id: 2,
    title: '差旅报销审批 - 上海出差费用',
    from: '李娜',
    fromAvatar: '李',
    fromColor: '#FF9D3B',
    time: '30分钟前',
    urgent: true,
    type: 'approval',
    origin: 'handle'
  },
  {
    id: 3,
    title: 'Q3产品规划报告提交',
    from: '陈晨',
    fromAvatar: '陈',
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
    fromAvatar: '赵',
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
    fromAvatar: '刘',
    fromColor: '#8B5CF6',
    time: '昨天',
    urgent: true,
    type: 'approval',
    origin: 'handle'
  },
  {
    id: 7,
    title: '加班申请审批 - 周末系统上线',
    from: '王强',
    fromAvatar: '王',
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
    fromAvatar: '周',
    fromColor: '#F59E0B',
    time: '3天前',
    urgent: false,
    type: 'task',
    origin: 'created'
  }
];

/* ──────────── 通知项 ──────────── */
export interface NoticeListItem {
  id: number;
  icon: string;
  color: string;
  title: string;
  summary: string;
  from: string;
  time: string;
}

/* ───── 系统通知 ───── */
export const noticeList: NoticeListItem[] = [
  {
    id: 1,
    icon: '📢',
    color: '#EF4444',
    title: '办公楼网络升级维护公告',
    summary:
      '信息中心将于本周末（8月10日-11日）进行核心网络升级，届时部分楼层将暂停网络服务，请相关部门提前做好工作安排。',
    from: '信息中心',
    time: '14:30'
  },
  {
    id: 2,
    icon: '🏥',
    color: '#3B82F6',
    title: '2026年度员工体检安排通知',
    summary: '本年度员工体检将于8月20日至9月20日进行，请各位同事登录OA系统预约体检时间段，体检地点为协和医院体检中心。',
    from: '人力资源部',
    time: '11:20'
  },
  {
    id: 3,
    icon: '🎉',
    color: 'rgb(var(--primary-color))',
    title: '公司团建活动报名启动',
    summary:
      '秋季团建活动定于8月24日举行，地点为密云拓展基地，活动内容包括户外拓展、团队游戏和烧烤晚宴，请于8月18日前完成报名。',
    from: '行政部',
    time: '09:15'
  },
  {
    id: 4,
    icon: '📝',
    color: '#8B5CF6',
    title: 'Q3绩效考核工作启动通知',
    summary: '2026年Q3绩效考核将于8月15日正式启动，请各部门负责人提前准备考核材料，考核结果将作为年度评优重要依据。',
    from: '人力资源部',
    time: '昨天'
  },
  {
    id: 5,
    icon: '🔒',
    color: '#F59E0B',
    title: '信息安全培训通知',
    summary:
      '根据公司信息安全管理制度要求，全体员工需在本月内完成信息安全在线培训课程，培训内容包括数据保护、密码安全、钓鱼邮件识别等。',
    from: '信息安全部',
    time: '昨天'
  },
  {
    id: 6,
    icon: '📊',
    color: '#6366F1',
    title: '8月经营分析会会议通知',
    summary: '定于8月12日下午2点在3号会议室召开8月经营分析会，请各部门负责人准备上月工作汇报材料并按时参会。',
    from: '总裁办',
    time: '2天前'
  },
  {
    id: 7,
    icon: '🎓',
    color: '#14B8A6',
    title: '腾讯云认证培训报名通知',
    summary:
      '腾讯云将举办2026年度云产品认证培训，涵盖云计算、大数据、AI等方向，培训费用由公司承担，请有意向的同事于8月20日前报名。',
    from: '培训发展部',
    time: '3天前'
  },
  {
    id: 8,
    icon: '🌧️',
    color: '#06B6D4',
    title: '台风天气防范通知',
    summary:
      '据气象台预报，台风"海燕"将于明晚开始影响我市，预计带来强降雨和大风天气，请各部门做好防风防汛准备，注意出行安全。',
    from: '行政部',
    time: '5天前'
  }
];

/* ───── 类型标签映射（待办/通知组件使用） ───── */
export const typeLabelMap: Record<string, string> = {
  approval: '审批',
  task: '任务',
  notice: '知会',
  cc: '抄送'
};

/* ───── 个人设置分组 ───── */
export const profileSettingGroups: SettingGroup[] = [
  {
    label: '账号设置',
    items: [
      { icon: '👤', iconName: 'user-circle', label: '个人信息', value: '', arrow: true, action: 'profile' },
      { icon: '🔐', iconName: 'lock', label: '账号与安全', value: '', arrow: true, action: 'security' },
      { icon: '🔔', iconName: 'bell', label: '新消息通知', value: '已开启', arrow: true, action: 'notification' },
      { icon: '🔒', iconName: 'shield', label: '隐私', value: '', arrow: true, action: 'privacy' }
    ]
  },
  {
    label: '通用设置',
    items: [
      { icon: '🌐', iconName: 'globe', label: '语言', value: '简体中文', arrow: true, action: 'language' },
      { icon: '🎨', iconName: 'palette', label: '外观', value: '跟随系统', arrow: true, action: 'theme' },
      {
        icon: '💾',
        iconName: 'hard-drive',
        label: '通用存储空间',
        value: '1.2 GB / 10 GB',
        arrow: true,
        action: 'storage'
      },
      { icon: '🔄', iconName: 'refresh-cw', label: '数据同步', value: '已同步', arrow: true, action: 'sync' }
    ]
  },
  {
    label: '关于',
    items: [
      { icon: '❓', iconName: 'help-circle', label: '帮助与反馈', value: '', arrow: true, action: 'help' },
      { icon: '⭐', iconName: 'star', label: '给我们评分', value: '', arrow: true, action: 'rate' },
      { icon: 'ℹ️', iconName: 'info-circle', label: '关于企业微信', value: 'v4.1.30', arrow: true, action: 'about' }
    ]
  }
];
