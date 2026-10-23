/**
 * 企业微信 - 专业级静态数据与类型定义
 * 纯前端静态数据，后续可替换为 @/service/request 接口
 * 用户可见文案统一写成 { zh, en } 语言对，渲染时经 utils/localize 的 localizeDeep 按界面语言取值。
 */
import type { Localized } from './utils/localize';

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
  /** 财务类待办判别字段（工作台「财务」数据源筛选用，与语言无关，避免按标题字符串匹配） */
  finance?: boolean;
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

export const currentUser: Localized<CurrentUser> = {
  id: 0,
  name: { zh: '林晓明', en: 'Lin Xiaoming' },
  avatar: 'L',
  avatarColor: 'rgb(var(--primary-color))',
  company: { zh: '广东思软信息科技有限公司', en: 'Guangdong Siruan Information Technology Co., Ltd.' },
  dept: { zh: '云产品部 · 产品中心', en: 'Cloud Product Dept · Product Center' },
  position: { zh: '高级产品经理', en: 'Senior Product Manager' },
  email: 'linxiaoming@tencent.com',
  phone: '138****8888',
  wecomId: 'linxiaoming',
  gender: 'male',
  qrCode: '',
  signature: { zh: '专注企业级 SaaS 产品设计', en: 'Focused on enterprise SaaS product design' }
};

/* ───── 会话列表（含完整消息记录） ───── */
export const chatList: ChatItem[] = [
  {
    id: 1,
    type: 'group',
    name: 'Cloud Product - Tech Discussion',
    avatar: 'C',
    avatarColor: '#3B82F6',
    lastMessage: '[Image]',
    lastTime: '14:32',
    unread: 3,
    pinned: true,
    muted: false,
    members: 28,
    groupNotice: 'Iteration review this Friday afternoon, please prepare materials in advance',
    typingUsers: ['Zhang Wei'],
    messages: [
      {
        id: 1,
        senderId: 2,
        senderName: 'Zhang Wei',
        senderAvatar: 'Z',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: "Good morning everyone. Today's iteration review is at 3:00 PM in Meeting Room A, please be on time.",
        time: '10:15',
        isSelf: false,
        read: true
      },
      {
        id: 2,
        senderId: 3,
        senderName: 'Li Na',
        senderAvatar: 'L',
        senderColor: '#FF9D3B',
        type: 'file',
        content: 'Requirements_v2.4.pdf',
        time: '10:18',
        isSelf: false,
        read: true,
        fileInfo: { name: 'Requirements_v2.4.pdf', size: '2.8 MB', icon: '📄' }
      },
      {
        id: 3,
        senderId: 4,
        senderName: 'Wang Qiang',
        senderAvatar: 'W',
        senderColor: '#6366F1',
        type: 'text',
        content: 'The frontend API integration is nearly done, we can walk through the core flows today.',
        time: '10:25',
        isSelf: false,
        read: true
      },
      {
        id: 4,
        senderId: 0,
        senderName: 'Me',
        senderAvatar: 'L',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: 'Sure, I will prepare the review materials and the demo.',
        time: '10:30',
        isSelf: true
      },
      {
        id: 5,
        senderId: 2,
        senderName: 'Zhang Wei',
        senderAvatar: 'Z',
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
        senderName: 'Zhang Wei',
        senderAvatar: 'Z',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: '@Lin Xiaoming what do you think of this interaction proposal?',
        time: '14:32',
        isSelf: false,
        read: false
      }
    ]
  },
  {
    id: 2,
    type: 'single',
    name: 'Zhang Wei',
    avatar: 'Z',
    avatarColor: 'rgb(var(--primary-color))',
    lastMessage: 'OK, see you at 3:00 in Meeting Room A 👍',
    lastTime: '14:20',
    unread: 0,
    pinned: true,
    muted: false,
    onlineStatus: 'online',
    messages: [
      {
        id: 1,
        senderId: 2,
        senderName: 'Zhang Wei',
        senderAvatar: 'Z',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: 'Are you joining the review this afternoon? We need you to walk through the product proposal.',
        time: '14:10',
        isSelf: false,
        read: true
      },
      {
        id: 2,
        senderId: 0,
        senderName: 'Me',
        senderAvatar: 'L',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: 'Yes, I have the materials and demo ready, should take about 20 minutes.',
        time: '14:15',
        isSelf: true
      },
      {
        id: 3,
        senderId: 2,
        senderName: 'Zhang Wei',
        senderAvatar: 'Z',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: 'OK, see you at 3:00 in Meeting Room A 👍',
        time: '14:20',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 3,
    type: 'single',
    name: 'Li Na',
    avatar: 'L',
    avatarColor: '#FF9D3B',
    lastMessage: 'The requirements doc has been updated, please check the attachment 📎',
    lastTime: '13:45',
    unread: 1,
    pinned: false,
    muted: false,
    onlineStatus: 'online',
    messages: [
      {
        id: 1,
        senderId: 3,
        senderName: 'Li Na',
        senderAvatar: 'L',
        senderColor: '#FF9D3B',
        type: 'file',
        content: 'Requirements_v2.4_final.pdf',
        time: '13:45',
        isSelf: false,
        read: false,
        fileInfo: { name: 'Requirements_v2.4_final.pdf', size: '3.1 MB', icon: '📄' }
      }
    ]
  },
  {
    id: 4,
    type: 'group',
    name: 'Product Weekly',
    avatar: 'P',
    avatarColor: '#8B5CF6',
    lastMessage: "Chen Chen: next week's product planning review has been scheduled",
    lastTime: '12:30',
    unread: 0,
    pinned: false,
    muted: false,
    members: 12,
    groupNotice: 'Recurring meeting every Monday at 10:00 AM',
    messages: [
      {
        id: 1,
        senderId: 5,
        senderName: 'Chen Chen',
        senderAvatar: 'C',
        senderColor: '#EF4444',
        type: 'link',
        content: '',
        time: '12:30',
        isSelf: false,
        read: true,
        linkInfo: {
          title: 'Q3 Product Planning Review Invitation',
          desc: 'Time: next Wednesday 14:00-16:00, Location: Meeting Room 3',
          url: '',
          image: ''
        }
      }
    ]
  },
  {
    id: 5,
    type: 'single',
    name: 'Wang Qiang',
    avatar: 'W',
    avatarColor: '#6366F1',
    lastMessage: 'API docs updated in the knowledge base',
    lastTime: 'Yesterday',
    unread: 0,
    pinned: false,
    muted: false,
    onlineStatus: 'busy',
    messages: [
      {
        id: 1,
        senderId: 4,
        senderName: 'Wang Qiang',
        senderAvatar: 'W',
        senderColor: '#6366F1',
        type: 'text',
        content:
          'I posted the API docs in the group, please check if anything looks off — mainly changed the user module endpoints.',
        time: 'Yesterday 18:30',
        isSelf: false,
        read: true
      },
      {
        id: 2,
        senderId: 0,
        senderName: 'Me',
        senderAvatar: 'L',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: 'Got it, I will review tonight and comment directly in the doc if anything is off.',
        time: 'Yesterday 18:35',
        isSelf: true
      },
      {
        id: 3,
        senderId: 4,
        senderName: 'Wang Qiang',
        senderAvatar: 'W',
        senderColor: '#6366F1',
        type: 'text',
        content: 'API docs updated in the knowledge base, added error code descriptions.',
        time: 'Yesterday 20:10',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 6,
    type: 'group',
    name: 'Department Announcements',
    avatar: 'A',
    avatarColor: '#EF4444',
    lastMessage: '[System] Friday team building notice',
    lastTime: 'Yesterday',
    unread: 5,
    pinned: true,
    muted: true,
    members: 56,
    groupNotice: 'Important notices, please stay tuned',
    messages: [
      {
        id: 1,
        senderId: -1,
        senderName: 'System Notice',
        senderAvatar: '📢',
        senderColor: '#EF4444',
        type: 'system',
        content:
          '[Notice] All-hands team building this Friday at 2:00 PM\nLocation: gather in the lobby on the 1st floor\nActivities: outdoor challenges + dinner\nPlease arrange your work accordingly',
        time: 'Yesterday 16:00',
        isSelf: false,
        read: false
      }
    ]
  },
  {
    id: 7,
    type: 'single',
    name: 'Chen Chen',
    avatar: 'C',
    avatarColor: '#EF4444',
    lastMessage: 'Project plan v2 has been emailed',
    lastTime: 'Yesterday',
    unread: 0,
    pinned: false,
    muted: false,
    onlineStatus: 'away',
    messages: [
      {
        id: 1,
        senderId: 5,
        senderName: 'Chen Chen',
        senderAvatar: 'C',
        senderColor: '#EF4444',
        type: 'text',
        content: 'Project plan v2 has been emailed, please review and confirm the milestone dates.',
        time: 'Yesterday 14:00',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 8,
    type: 'group',
    name: 'Frontend Tech Sharing',
    avatar: 'F',
    avatarColor: '#14B8A6',
    lastMessage: 'Wang Qiang: Vue 3.5 new features slides uploaded',
    lastTime: 'Monday',
    unread: 0,
    pinned: false,
    muted: false,
    members: 15,
    messages: [
      {
        id: 1,
        senderId: 4,
        senderName: 'Wang Qiang',
        senderAvatar: 'W',
        senderColor: '#6366F1',
        type: 'file',
        content: 'Vue3.5_New_Features.pptx',
        time: 'Monday 10:00',
        isSelf: false,
        read: true,
        fileInfo: { name: 'Vue3.5_New_Features.pptx', size: '8.5 MB', icon: '📊' }
      },
      {
        id: 2,
        senderId: 4,
        senderName: 'Wang Qiang',
        senderAvatar: 'W',
        senderColor: '#6366F1',
        type: 'voice',
        content: '',
        time: 'Monday 10:01',
        isSelf: false,
        read: true,
        voiceInfo: { duration: 18 }
      }
    ]
  },
  {
    id: 9,
    type: 'single',
    name: 'Zhao Min',
    avatar: 'Z',
    avatarColor: '#14B8A6',
    lastMessage: 'Your leave request has been approved ✅',
    lastTime: 'Monday',
    unread: 0,
    pinned: false,
    muted: false,
    onlineStatus: 'online',
    messages: [
      {
        id: 1,
        senderId: 6,
        senderName: 'Zhao Min',
        senderAvatar: 'Z',
        senderColor: '#14B8A6',
        type: 'text',
        content: 'Your leave request has been approved ✅\nLeave dates: Aug 15-17 (3 days total)',
        time: 'Monday 09:15',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 10,
    type: 'group',
    name: 'Daily Stand-up',
    avatar: 'D',
    avatarColor: '#06B6D4',
    lastMessage: 'Zhang Wei: starts tomorrow at 9:30 sharp',
    lastTime: 'Last week',
    unread: 0,
    pinned: false,
    muted: true,
    members: 8,
    messages: [
      {
        id: 1,
        senderId: 2,
        senderName: 'Zhang Wei',
        senderAvatar: 'Z',
        senderColor: 'rgb(var(--primary-color))',
        type: 'text',
        content: 'Starts tomorrow at 9:30 sharp, please prepare your progress from yesterday and plans for today.',
        time: 'Last Fri 17:00',
        isSelf: false,
        read: true
      }
    ]
  },
  {
    id: 11,
    type: 'group',
    name: 'Project A - Customer Sync',
    avatar: 'C',
    avatarColor: '#F59E0B',
    lastMessage: 'Wu Fang: contract draft sent',
    lastTime: 'Last week',
    unread: 2,
    pinned: false,
    muted: false,
    members: 6,
    messages: [
      {
        id: 1,
        senderId: 10,
        senderName: 'Wu Fang',
        senderAvatar: 'W',
        senderColor: '#06B6D4',
        type: 'file',
        content: 'Cooperation_Framework_Agreement_draft.docx',
        time: 'Last Thu 15:30',
        isSelf: false,
        read: false,
        fileInfo: { name: 'Cooperation_Framework_Agreement_draft.docx', size: '156 KB', icon: '📝' }
      }
    ]
  }
];

/* ───── 部门树形结构 ───── */
export const deptTree: DeptNode[] = [
  {
    id: 1,
    name: 'Guangdong Siruan Information Technology Co., Ltd.',
    count: 320,
    expanded: true,
    children: [
      {
        id: 10,
        name: 'Cloud Product Dept',
        count: 68,
        expanded: true,
        children: [
          { id: 101, name: 'Product Center', count: 18 },
          { id: 102, name: 'R&D Center', count: 35 },
          { id: 103, name: 'Design Center', count: 8 },
          { id: 104, name: 'QA Center', count: 7 }
        ]
      },
      {
        id: 20,
        name: 'Sales Dept',
        count: 85,
        children: [
          { id: 201, name: 'East China Region', count: 28 },
          { id: 202, name: 'South China Region', count: 32 },
          { id: 203, name: 'North China Region', count: 25 }
        ]
      },
      { id: 30, name: 'HR Dept', count: 22 },
      { id: 40, name: 'Finance Dept', count: 18 },
      { id: 50, name: 'Marketing Dept', count: 25 },
      { id: 60, name: 'Legal & Compliance Dept', count: 12 },
      { id: 70, name: 'Operations & Support Dept', count: 90 }
    ]
  }
];

/* ───── 联系人列表 ───── */
export const contactList: ContactItem[] = [
  {
    id: 2,
    name: 'Zhang Wei',
    avatar: 'Z',
    avatarColor: 'rgb(var(--primary-color))',
    pinyin: 'zhangwei',
    gender: 'male',
    dept: 'Cloud Product Dept/R&D Center',
    deptId: 11,
    position: 'Tech Lead',
    email: 'zhangwei@tencent.com',
    phone: '139****1234',
    wecomId: 'zhangw',
    onlineStatus: 'online',
    added: true,
    isExternal: false,
    tags: ['Tech Committee']
  },
  {
    id: 3,
    name: 'Li Na',
    avatar: 'L',
    avatarColor: '#FF9D3B',
    pinyin: 'lina',
    gender: 'female',
    dept: 'Cloud Product Dept/Product Center',
    deptId: 12,
    position: 'Senior Product Manager',
    email: 'lina@tencent.com',
    phone: '137****5678',
    wecomId: 'lina',
    onlineStatus: 'online',
    added: true,
    isExternal: false
  },
  {
    id: 4,
    name: 'Wang Qiang',
    avatar: 'W',
    avatarColor: '#6366F1',
    pinyin: 'wangqiang',
    gender: 'male',
    dept: 'Cloud Product Dept/R&D Center',
    deptId: 11,
    position: 'Frontend Engineer',
    email: 'wangqiang@tencent.com',
    phone: '135****9012',
    wecomId: 'wangq',
    onlineStatus: 'busy',
    added: true,
    isExternal: false,
    tags: ['Frontend Team']
  },
  {
    id: 5,
    name: 'Chen Chen',
    avatar: 'C',
    avatarColor: '#EF4444',
    pinyin: 'chenchen',
    gender: 'female',
    dept: 'Cloud Product Dept/Product Center',
    deptId: 12,
    position: 'Product Director',
    email: 'chenchen@tencent.com',
    phone: '136****3456',
    wecomId: 'chenc',
    onlineStatus: 'away',
    added: true,
    isExternal: false
  },
  {
    id: 6,
    name: 'Zhao Min',
    avatar: 'Z',
    avatarColor: '#14B8A6',
    pinyin: 'zhaomin',
    gender: 'female',
    dept: 'HR Dept',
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
    name: 'Liu Yang',
    avatar: 'L',
    avatarColor: '#8B5CF6',
    pinyin: 'liuyang',
    gender: 'male',
    dept: 'Marketing Dept',
    deptId: 4,
    position: 'Marketing Manager',
    email: 'liuyang@tencent.com',
    phone: '137****2345',
    wecomId: 'liuy',
    onlineStatus: 'offline',
    added: true,
    isExternal: false
  },
  {
    id: 8,
    name: 'Sun Lin',
    avatar: 'S',
    avatarColor: '#EC4899',
    pinyin: 'sunlin',
    gender: 'female',
    dept: 'Finance Dept',
    deptId: 3,
    position: 'Finance Supervisor',
    email: 'sunlin@tencent.com',
    phone: '139****6789',
    wecomId: 'sunl',
    onlineStatus: 'online',
    added: true,
    isExternal: false
  },
  {
    id: 9,
    name: 'Zhou Jie',
    avatar: 'Z',
    avatarColor: '#F59E0B',
    pinyin: 'zhoujie',
    gender: 'male',
    dept: 'Design Dept',
    deptId: 5,
    position: 'UI/UX Designer',
    email: 'zhoujie@tencent.com',
    phone: '135****1230',
    wecomId: 'zhouj',
    onlineStatus: 'away',
    added: true,
    isExternal: false
  },
  {
    id: 10,
    name: 'Wu Fang',
    avatar: 'W',
    avatarColor: '#06B6D4',
    pinyin: 'wufang',
    gender: 'female',
    dept: 'Zhiyun Tech (External)',
    deptId: 0,
    position: 'Project Manager',
    email: 'wufang@zhiyun.com',
    phone: '186****0001',
    wecomId: 'wuf_wy',
    onlineStatus: 'offline',
    added: true,
    isExternal: true,
    companyName: 'Zhiyun Tech'
  },
  {
    id: 11,
    name: 'Zheng Kai',
    avatar: 'Z',
    avatarColor: '#14B8A6',
    pinyin: 'zhengkai',
    gender: 'male',
    dept: 'Zhiyun Tech (External)',
    deptId: 0,
    position: 'Technical Director',
    email: 'zhengkai@zhiyun.com',
    phone: '186****0002',
    wecomId: 'zhengk_zy',
    onlineStatus: 'online',
    added: true,
    isExternal: true,
    companyName: 'Zhiyun Tech'
  },
  {
    id: 12,
    name: 'Huang Lei',
    avatar: 'H',
    avatarColor: '#64748B',
    pinyin: 'huanglei',
    gender: 'male',
    dept: 'East China Region/Sales Dept',
    deptId: 0,
    position: 'Key Account Manager',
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
    name: 'Cloud Product Dept All Hands',
    avatar: 'C',
    avatarColor: 'rgb(var(--primary-color))',
    memberCount: 30,
    lastMessage: 'Chen Chen: [File] Q3_Product_Plan_v2.pdf',
    lastTime: '14:28',
    ownerName: 'Zhang Wei',
    type: 'internal',
    pinned: true
  },
  {
    id: 102,
    name: 'R&D Center Tech Exchange',
    avatar: 'R',
    avatarColor: '#3B82F6',
    memberCount: 15,
    lastMessage: 'Wang Qiang: this bug is fixed, please pull the latest code',
    lastTime: '13:56',
    ownerName: 'Zhang Wei',
    type: 'internal'
  },
  {
    id: 103,
    name: 'Product Requirements Review',
    avatar: 'P',
    avatarColor: '#FF9D3B',
    memberCount: 12,
    lastMessage: "Li Na: @everyone please be on time for tomorrow's 3:00 PM review",
    lastTime: '12:30',
    ownerName: 'Li Na',
    type: 'internal',
    muted: true
  },
  {
    id: 104,
    name: 'Q3 Key Project Sprint',
    avatar: 'Q',
    avatarColor: '#EF4444',
    memberCount: 8,
    lastMessage: 'Zhang Wei: milestone 2 achieved, thanks everyone',
    lastTime: '11:45',
    ownerName: 'Zhang Wei',
    type: 'project',
    pinned: true
  },
  {
    id: 105,
    name: 'UI Design Review',
    avatar: 'UI',
    avatarColor: '#8B5CF6',
    memberCount: 6,
    lastMessage: 'Zhou Jie: new homepage mockups uploaded to WeDrive',
    lastTime: '10:20',
    ownerName: 'Zhou Jie',
    type: 'internal'
  },
  {
    id: 106,
    name: 'Zhiyun Tech - Contact Group',
    avatar: 'Z',
    avatarColor: '#06B6D4',
    memberCount: 10,
    lastMessage: 'Wu Fang: visiting your office next Monday to confirm',
    lastTime: '09:15',
    ownerName: 'Wu Fang',
    type: 'external'
  },
  {
    id: 107,
    name: 'HR Recruiting Team',
    avatar: 'R',
    avatarColor: '#EC4899',
    memberCount: 5,
    lastMessage: 'Zhao Min: 3 new resumes received and forwarded',
    lastTime: '08:40',
    ownerName: 'Zhao Min',
    type: 'internal'
  },
  {
    id: 108,
    name: 'Frontend Tech Sharing',
    avatar: 'F',
    avatarColor: '#6366F1',
    memberCount: 22,
    lastMessage: 'Wang Qiang: sharing React 19 new features next week',
    lastTime: 'Yesterday',
    ownerName: 'Wang Qiang',
    type: 'internal'
  }
];

/* ───── 工作台应用（分类+徽章） ───── */
export const workbenchCategories: Localized<WorkbenchCategory>[] = [
  {
    id: 1,
    name: { zh: '推荐应用', en: 'Recommended' },
    icon: '⭐',
    iconName: 'star',
    badge: 3,
    apps: [
      {
        id: 101,
        name: { zh: '审批', en: 'Approvals' },
        icon: '📋',
        iconName: 'clipboard-check',
        color: '#3B82F6',
        desc: { zh: '待办审批 3 项', en: '3 pending approvals' },
        badge: '3',
        isNew: false
      },
      {
        id: 102,
        name: { zh: '日报', en: 'Daily Report' },
        icon: '📊',
        iconName: 'edit-3',
        color: 'rgb(var(--primary-color))',
        desc: { zh: '填写今日工作汇报', en: "Fill in today's work report" },
        badge: '',
        isNew: false
      },
      {
        id: 103,
        name: { zh: '考勤打卡', en: 'Attendance' },
        icon: '🕐',
        iconName: 'clock',
        color: '#FF9D3B',
        desc: { zh: '上班打卡', en: 'Clock in for work' },
        badge: { zh: '打', en: 'In' },
        isNew: false
      },
      {
        id: 104,
        name: { zh: '日程', en: 'Calendar' },
        icon: '📅',
        iconName: 'calendar',
        color: '#8B5CF6',
        desc: { zh: '今日 3 个日程', en: '3 events today' },
        badge: '3',
        isNew: false
      }
    ]
  },
  {
    id: 2,
    name: { zh: '协同办公', en: 'Collaboration' },
    icon: '💼',
    iconName: 'briefcase',
    badge: 1,
    apps: [
      {
        id: 201,
        name: { zh: '腾讯文档', en: 'Tencent Docs' },
        icon: '📝',
        iconName: 'file-text',
        color: '#3B82F6',
        desc: { zh: '在线协作文档', en: 'Online collaborative docs' },
        badge: '',
        isNew: false
      },
      {
        id: 202,
        name: { zh: '腾讯会议', en: 'Tencent Meeting' },
        icon: '🎥',
        iconName: 'video',
        color: 'rgb(var(--primary-color))',
        desc: { zh: '视频会议', en: 'Video meetings' },
        badge: '',
        isNew: false
      },
      {
        id: 203,
        name: { zh: '企业邮箱', en: 'Company Mailbox' },
        icon: '✉️',
        iconName: 'mail',
        color: '#6366F1',
        desc: { zh: '12 封未读', en: '12 unread' },
        badge: '12',
        isNew: false
      },
      {
        id: 204,
        name: { zh: '微盘', en: 'WeDrive' },
        icon: '☁️',
        iconName: 'cloud',
        color: '#14B8A6',
        desc: { zh: '企业网盘', en: 'Enterprise cloud drive' },
        badge: '',
        isNew: false
      },
      {
        id: 205,
        name: { zh: '在线表格', en: 'Online Sheets' },
        icon: '📈',
        iconName: 'table',
        color: '#F59E0B',
        desc: { zh: '协作表格', en: 'Collaborative spreadsheets' },
        badge: '',
        isNew: false
      },
      {
        id: 206,
        name: { zh: '知识库', en: 'Knowledge Base' },
        icon: '📚',
        iconName: 'book-open',
        color: '#8B5CF6',
        desc: { zh: '团队知识沉淀', en: 'Team knowledge hub' },
        badge: { zh: '新', en: 'New' },
        isNew: true
      },
      {
        id: 207,
        name: { zh: '看板', en: 'Kanban' },
        icon: '🗂️',
        iconName: 'layout',
        color: '#EF4444',
        desc: { zh: '项目管理看板', en: 'Project management board' },
        badge: '',
        isNew: false
      },
      {
        id: 208,
        name: { zh: '脑图', en: 'Mind Map' },
        icon: '🧠',
        iconName: 'git-branch',
        color: '#EC4899',
        desc: { zh: '思维导图', en: 'Mind mapping' },
        badge: '',
        isNew: false
      }
    ]
  },
  {
    id: 3,
    name: { zh: '人事行政', en: 'HR & Admin' },
    icon: '👥',
    iconName: 'users',
    badge: 1,
    apps: [
      {
        id: 301,
        name: { zh: '请假', en: 'Leave' },
        icon: '🏖️',
        iconName: 'umbrella',
        color: '#3B82F6',
        desc: { zh: '申请休假', en: 'Request time off' },
        badge: '',
        isNew: false
      },
      {
        id: 302,
        name: { zh: '报销', en: 'Reimbursement' },
        icon: '💰',
        iconName: 'wallet',
        color: 'rgb(var(--primary-color))',
        desc: { zh: '费用报销', en: 'Expense claims' },
        badge: '',
        isNew: false
      },
      {
        id: 303,
        name: { zh: '加班', en: 'Overtime' },
        icon: '🌙',
        iconName: 'moon',
        color: '#8B5CF6',
        desc: { zh: '加班申请', en: 'Overtime requests' },
        badge: '',
        isNew: false
      },
      {
        id: 304,
        name: { zh: '出差', en: 'Business Trip' },
        icon: '✈️',
        iconName: 'plane',
        color: '#06B6D4',
        desc: { zh: '出差申请', en: 'Trip requests' },
        badge: '',
        isNew: false
      },
      {
        id: 305,
        name: { zh: '薪资单', en: 'Payslip' },
        icon: '💵',
        iconName: 'coins',
        color: '#F59E0B',
        desc: { zh: '查看工资明细', en: 'View salary details' },
        badge: '',
        isNew: false
      },
      {
        id: 306,
        name: { zh: '招聘', en: 'Recruiting' },
        icon: '🎯',
        iconName: 'target',
        color: '#EF4444',
        desc: { zh: '内推职位', en: 'Referral openings' },
        badge: { zh: '热', en: 'Hot' },
        isNew: false
      }
    ]
  },
  {
    id: 4,
    name: { zh: '业务应用', en: 'Business Apps' },
    icon: '🔧',
    iconName: 'tool',
    apps: [
      {
        id: 401,
        name: { zh: 'CRM客户管理', en: 'CRM' },
        icon: '🤝',
        iconName: 'users',
        color: '#3B82F6',
        desc: { zh: '客户关系管理', en: 'Customer relationship management' },
        badge: '',
        isNew: false
      },
      {
        id: 402,
        name: { zh: '数据分析', en: 'Data Analytics' },
        icon: '📉',
        iconName: 'trending-up',
        color: 'rgb(var(--primary-color))',
        desc: { zh: '业务数据报表', en: 'Business data reports' },
        badge: '',
        isNew: false
      },
      {
        id: 403,
        name: { zh: '项目管理', en: 'Projects' },
        icon: '📦',
        iconName: 'package',
        color: '#FF9D3B',
        desc: { zh: '项目全生命周期', en: 'Full project lifecycle' },
        badge: '',
        isNew: false
      },
      {
        id: 404,
        name: { zh: '合同管理', en: 'Contracts' },
        icon: '📜',
        iconName: 'file-signature',
        color: '#8B5CF6',
        desc: { zh: '电子合同签署', en: 'E-contract signing' },
        badge: '',
        isNew: false
      },
      {
        id: 405,
        name: { zh: '发票管理', en: 'Invoices' },
        icon: '🧾',
        iconName: 'receipt',
        color: '#EF4444',
        desc: { zh: '电子发票', en: 'E-invoices' },
        badge: '',
        isNew: false
      },
      {
        id: 406,
        name: { zh: '工单系统', en: 'Tickets' },
        icon: '🎫',
        iconName: 'ticket',
        color: '#14B8A6',
        desc: { zh: 'IT服务工单', en: 'IT service tickets' },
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
export const quickAppList: Localized<QuickApp>[] = [
  { id: 1, name: { zh: '发起审批', en: 'New Approval' }, iconName: 'clipboard-check', color: '#3B82F6', badge: 5 },
  { id: 2, name: { zh: '预约会议', en: 'Book Meeting' }, iconName: 'video', color: 'rgb(var(--primary-color))' },
  { id: 3, name: { zh: '发公告', en: 'Post Notice' }, iconName: 'megaphone', color: '#FF9D3B', badge: 3 },
  { id: 4, name: { zh: '数据报表', en: 'Data Reports' }, iconName: 'bar-chart', color: '#8B5CF6' },
  { id: 5, name: { zh: '日程管理', en: 'Manage Schedule' }, iconName: 'calendar', color: '#EC4899' },
  { id: 6, name: { zh: '写日报', en: 'Write Daily Report' }, iconName: 'file-text', color: '#14B8A6' },
  { id: 7, name: { zh: '考勤打卡', en: 'Clock In' }, iconName: 'clock', color: '#F59E0B' },
  { id: 8, name: { zh: '请假申请', en: 'Request Leave' }, iconName: 'umbrella', color: '#6366F1' },
  { id: 9, name: { zh: '费用报销', en: 'Expense Claim' }, iconName: 'wallet', color: '#EF4444', badge: 2 }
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
export const materialList: Localized<MaterialItem>[] = [
  // ── 文件夹 ──
  {
    id: 1,
    name: { zh: '提交商标局', en: 'Trademark Office Submission' },
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-15'
  },
  {
    id: 2,
    name: { zh: '新建文件夹', en: 'New Folder' },
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-14'
  },
  {
    id: 3,
    name: { zh: '应用图标-深背景 - 方形', en: 'App Icons - Dark Background - Square' },
    type: 'folder',
    iconName: 'folder',
    color: '#F59E0B',
    modifiedTime: '2026-08-10'
  },
  {
    id: 4,
    name: { zh: '鱼你在一起', en: 'Yu Ni Zai Yi Qi' },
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
    name: {
      zh: '商家服务大厅-淘宝网Taobao.com-淘！我喜欢.html',
      en: 'Merchant Service Hall - Taobao.com - Tao I Love It.html'
    },
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '45 KB',
    modifiedTime: '2026-08-12'
  },
  {
    id: 9,
    name: { zh: '新建 文本文档 (10) - 副本.html', en: 'New Text Document (10) - Copy.html' },
    type: 'html',
    iconName: 'file-code',
    color: '#E44D26',
    size: '1 KB',
    modifiedTime: '2026-08-11'
  },
  {
    id: 10,
    name: { zh: '新建 文本文档 (10).html', en: 'New Text Document (10).html' },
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
    name: {
      zh: '电子台账应用系统需求概述V2.0.doc',
      en: 'Electronic Ledger System Requirements Overview v2.0.doc'
    },
    type: 'doc',
    iconName: 'file-text',
    color: '#2563EB',
    size: '128 KB',
    modifiedTime: '2026-08-14'
  },
  {
    id: 14,
    name: { zh: '新建 DOC 文档.doc', en: 'New DOC Document.doc' },
    type: 'doc',
    iconName: 'file-text',
    color: '#2563EB',
    size: '32 KB',
    modifiedTime: '2026-08-13'
  },
  {
    id: 15,
    name: { zh: '2026-开发计划.docx', en: '2026-Development-Plan.docx' },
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
    name: { zh: '报警说明 (1).docx', en: 'Alarm Instructions (1).docx' },
    type: 'docx',
    iconName: 'file-text',
    color: '#2563EB',
    size: '48 KB',
    modifiedTime: '2026-08-08'
  },
  {
    id: 18,
    name: { zh: '报警说明2.docx', en: 'Alarm Instructions 2.docx' },
    type: 'docx',
    iconName: 'file-text',
    color: '#2563EB',
    size: '46 KB',
    modifiedTime: '2026-08-07'
  }
];

/* ───── 待办事项 ───── */
export const todoList: Localized<TodoItem>[] = [
  {
    id: 1,
    title: { zh: '采购申请单审批 - 云服务器续费', en: 'Purchase Request Approval - Cloud Server Renewal' },
    from: { zh: '张伟', en: 'Zhang Wei' },
    fromAvatar: 'Z',
    fromColor: 'rgb(var(--primary-color))',
    time: { zh: '10分钟前', en: '10 minutes ago' },
    urgent: true,
    type: 'approval',
    origin: 'handle',
    finance: true
  },
  {
    id: 2,
    title: { zh: '差旅报销审批 - 上海出差费用', en: 'Travel Expense Report Approval - Shanghai Trip' },
    from: { zh: '李娜', en: 'Li Na' },
    fromAvatar: 'L',
    fromColor: '#FF9D3B',
    time: { zh: '30分钟前', en: '30 minutes ago' },
    urgent: true,
    type: 'approval',
    origin: 'handle',
    finance: true
  },
  {
    id: 3,
    title: { zh: 'Q3产品规划报告提交', en: 'Q3 Product Planning Report Submission' },
    from: { zh: '陈晨', en: 'Chen Chen' },
    fromAvatar: 'C',
    fromColor: '#EF4444',
    time: { zh: '1小时前', en: '1 hour ago' },
    urgent: false,
    type: 'task',
    origin: 'handle'
  },
  {
    id: 4,
    title: { zh: '新员工入职指引确认', en: 'New Hire Onboarding Guide Confirmation' },
    from: { zh: '赵敏', en: 'Zhao Min' },
    fromAvatar: 'Z',
    fromColor: '#14B8A6',
    time: { zh: '2小时前', en: '2 hours ago' },
    urgent: false,
    type: 'notice',
    origin: 'created'
  },
  {
    id: 5,
    title: { zh: '合同法务审核 - 智云科技', en: 'Contract Legal Review - Zhiyun Tech' },
    from: { zh: '法务部', en: 'Legal Dept' },
    fromAvatar: '⚖️',
    fromColor: '#64748B',
    time: { zh: '昨天', en: 'Yesterday' },
    urgent: false,
    type: 'cc',
    origin: 'cc'
  },
  {
    id: 6,
    title: { zh: '借款申请审批 - 市场活动经费', en: 'Loan Request Approval - Marketing Event Budget' },
    from: { zh: '刘洋', en: 'Liu Yang' },
    fromAvatar: 'L',
    fromColor: '#8B5CF6',
    time: { zh: '昨天', en: 'Yesterday' },
    urgent: true,
    type: 'approval',
    origin: 'handle',
    finance: true
  },
  {
    id: 7,
    title: { zh: '加班申请审批 - 周末系统上线', en: 'Overtime Request Approval - Weekend System Launch' },
    from: { zh: '王强', en: 'Wang Qiang' },
    fromAvatar: 'W',
    fromColor: '#6366F1',
    time: { zh: '2天前', en: '2 days ago' },
    urgent: false,
    type: 'approval',
    origin: 'created'
  },
  {
    id: 8,
    title: { zh: 'IT资源申请 - 测试服务器', en: 'IT Resource Request - Test Server' },
    from: { zh: '周杰', en: 'Zhou Jie' },
    fromAvatar: 'Z',
    fromColor: '#F59E0B',
    time: { zh: '3天前', en: '3 days ago' },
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
export const noticeList: Localized<NoticeListItem>[] = [
  {
    id: 1,
    icon: '📢',
    color: '#EF4444',
    title: { zh: '办公楼网络升级维护公告', en: 'Office Network Upgrade Maintenance Notice' },
    summary: {
      zh: '信息中心将于本周末（8月10日-11日）进行核心网络升级，届时部分楼层将暂停网络服务，请相关部门提前做好工作安排。',
      en: 'The IT Center will perform a core network upgrade this weekend (Aug 10-11). Network service on some floors will be suspended during that time, please plan your work accordingly.'
    },
    from: { zh: '信息中心', en: 'IT Center' },
    time: '14:30'
  },
  {
    id: 2,
    icon: '🏥',
    color: '#3B82F6',
    title: { zh: '2026年度员工体检安排通知', en: '2026 Annual Employee Health Check-up Schedule' },
    summary: {
      zh: '本年度员工体检将于8月20日至9月20日进行，请各位同事登录OA系统预约体检时间段，体检地点为协和医院体检中心。',
      en: "This year's health check-up runs from Aug 20 to Sep 20. Please log in to the OA system to book a time slot. Location: Union Hospital Health Check Center."
    },
    from: { zh: '人力资源部', en: 'HR Dept' },
    time: '11:20'
  },
  {
    id: 3,
    icon: '🎉',
    color: 'rgb(var(--primary-color))',
    title: { zh: '公司团建活动报名启动', en: 'Company Team Building Sign-up Open' },
    summary: {
      zh: '秋季团建活动定于8月24日举行，地点为密云拓展基地，活动内容包括户外拓展、团队游戏和烧烤晚宴，请于8月18日前完成报名。',
      en: 'The autumn team building is scheduled for Aug 24 at the Miyun Outdoor Base, featuring outdoor challenges, team games and a BBQ dinner. Please sign up before Aug 18.'
    },
    from: { zh: '行政部', en: 'Admin Dept' },
    time: '09:15'
  },
  {
    id: 4,
    icon: '📝',
    color: '#8B5CF6',
    title: { zh: 'Q3绩效考核工作启动通知', en: 'Q3 Performance Review Kickoff Notice' },
    summary: {
      zh: '2026年Q3绩效考核将于8月15日正式启动，请各部门负责人提前准备考核材料，考核结果将作为年度评优重要依据。',
      en: 'The 2026 Q3 performance review officially starts on Aug 15. Department leads should prepare review materials in advance; results will be a key basis for annual awards.'
    },
    from: { zh: '人力资源部', en: 'HR Dept' },
    time: { zh: '昨天', en: 'Yesterday' }
  },
  {
    id: 5,
    icon: '🔒',
    color: '#F59E0B',
    title: { zh: '信息安全培训通知', en: 'Information Security Training Notice' },
    summary: {
      zh: '根据公司信息安全管理制度要求，全体员工需在本月内完成信息安全在线培训课程，培训内容包括数据保护、密码安全、钓鱼邮件识别等。',
      en: 'Per company information security policy, all employees must complete the online security training course this month, covering data protection, password safety and phishing email recognition.'
    },
    from: { zh: '信息安全部', en: 'Information Security Dept' },
    time: { zh: '昨天', en: 'Yesterday' }
  },
  {
    id: 6,
    icon: '📊',
    color: '#6366F1',
    title: { zh: '8月经营分析会会议通知', en: 'August Business Review Meeting Notice' },
    summary: {
      zh: '定于8月12日下午2点在3号会议室召开8月经营分析会，请各部门负责人准备上月工作汇报材料并按时参会。',
      en: "The August business review will be held at 2:00 PM on Aug 12 in Meeting Room 3. Department leads should prepare last month's work reports and attend on time."
    },
    from: { zh: '总裁办', en: "President's Office" },
    time: { zh: '2天前', en: '2 days ago' }
  },
  {
    id: 7,
    icon: '🎓',
    color: '#14B8A6',
    title: { zh: '腾讯云认证培训报名通知', en: 'Tencent Cloud Certification Training Sign-up' },
    summary: {
      zh: '腾讯云将举办2026年度云产品认证培训，涵盖云计算、大数据、AI等方向，培训费用由公司承担，请有意向的同事于8月20日前报名。',
      en: 'Tencent Cloud will hold the 2026 cloud product certification training covering cloud computing, big data and AI. Fees are covered by the company; please sign up before Aug 20 if interested.'
    },
    from: { zh: '培训发展部', en: 'Training & Development Dept' },
    time: { zh: '3天前', en: '3 days ago' }
  },
  {
    id: 8,
    icon: '🌧️',
    color: '#06B6D4',
    title: { zh: '台风天气防范通知', en: 'Typhoon Weather Advisory' },
    summary: {
      zh: '据气象台预报，台风"海燕"将于明晚开始影响我市，预计带来强降雨和大风天气，请各部门做好防风防汛准备，注意出行安全。',
      en: 'According to the meteorological office, typhoon "Haiyan" will affect the city tomorrow evening, bringing heavy rain and strong winds. Please prepare for wind and flood protection and stay safe when traveling.'
    },
    from: { zh: '行政部', en: 'Admin Dept' },
    time: { zh: '5天前', en: '5 days ago' }
  }
];

/* ───── 个人设置分组 ───── */
export const profileSettingGroups: Localized<SettingGroup>[] = [
  {
    label: { zh: '账号设置', en: 'Account' },
    items: [
      {
        icon: '👤',
        iconName: 'user-circle',
        label: { zh: '个人信息', en: 'Profile' },
        value: '',
        arrow: true,
        action: 'profile'
      },
      {
        icon: '🔐',
        iconName: 'lock',
        label: { zh: '账号与安全', en: 'Account & Security' },
        value: '',
        arrow: true,
        action: 'security'
      },
      {
        icon: '🔔',
        iconName: 'bell',
        label: { zh: '新消息通知', en: 'New Message Notifications' },
        value: { zh: '已开启', en: 'On' },
        arrow: true,
        action: 'notification'
      },
      {
        icon: '🔒',
        iconName: 'shield',
        label: { zh: '隐私', en: 'Privacy' },
        value: '',
        arrow: true,
        action: 'privacy'
      }
    ]
  },
  {
    label: { zh: '通用设置', en: 'General' },
    items: [
      {
        icon: '🌐',
        iconName: 'globe',
        label: { zh: '语言', en: 'Language' },
        value: { zh: '简体中文', en: 'English' },
        arrow: true,
        action: 'language'
      },
      {
        icon: '🎨',
        iconName: 'palette',
        label: { zh: '外观', en: 'Appearance' },
        value: { zh: '跟随系统', en: 'Follow System' },
        arrow: true,
        action: 'theme'
      },
      {
        icon: '💾',
        iconName: 'hard-drive',
        label: { zh: '通用存储空间', en: 'Storage' },
        value: '1.2 GB / 10 GB',
        arrow: true,
        action: 'storage'
      },
      {
        icon: '🔄',
        iconName: 'refresh-cw',
        label: { zh: '数据同步', en: 'Data Sync' },
        value: { zh: '已同步', en: 'Synced' },
        arrow: true,
        action: 'sync'
      }
    ]
  },
  {
    label: { zh: '关于', en: 'About' },
    items: [
      {
        icon: '❓',
        iconName: 'help-circle',
        label: { zh: '帮助与反馈', en: 'Help & Feedback' },
        value: '',
        arrow: true,
        action: 'help'
      },
      {
        icon: '⭐',
        iconName: 'star',
        label: { zh: '给我们评分', en: 'Rate Us' },
        value: '',
        arrow: true,
        action: 'rate'
      },
      {
        icon: 'ℹ️',
        iconName: 'info-circle',
        label: { zh: '关于企业微信', en: 'About WeCom' },
        value: 'v4.1.30',
        arrow: true,
        action: 'about'
      }
    ]
  }
];
