/**
 * 订单详情（7 个状态变体）的共享类型
 *
 * 20261029-chenweihua：
 * - 原型把同一张订单详情页导出了 7 个状态变体（未提交 / 待审批 / 审批中 / 已通过 /
 *   已撤销 / 被否决 / 被驳回），后端只有一个 `orderStatus` 枚举，
 *   所以「待审批」与「审批中」是前端按「当前用户是不是这张审批单的当前审批人」拆出来的；
 * - 这些类型全部放在本目录的独立 .ts 里 —— `<script setup>` 内不允许 export，
 *   跨文件共享的类型必须有自己的文件。
 */

/**
 * 订单详情的状态变体。
 *
 * 20261029-chenweihua：与后端 `CrmOrderStatus` 一一对应，
 * 只有 `approving` 被拆成 pending（待审批）/ inProgress（审批中）两个变体。
 */
export type OrderDetailVariant =
  'unsubmitted' | 'pending' | 'inProgress' | 'approved' | 'revoked' | 'rejected' | 'returned';

/** 信息段里的一行（基本信息 / 回款信息 / 审批信息 / 系统信息） */
export interface OrderInfoItem {
  /** 字段名（原型带全角冒号，如「订单标题：」） */
  label: string;
  /** 字段值（缺后端字段时给「—」，不隐藏字段） */
  value: string;
  /** 值是否可点（关联客户 / 关联商机） */
  link?: 'customer' | 'opportunity';
}

/** 一个信息段 */
export interface OrderInfoSection {
  /** 段标题（基本信息 / 回款信息 / 审批信息 / 系统信息） */
  title: string;
  /** 段内的字段 */
  items: OrderInfoItem[];
  /** 后端缺字段时的如实说明 */
  tip?: string;
}

/** 弹窗字段的控件类型 */
export type OrderModalControl =
  'text' | 'textarea' | 'number' | 'money' | 'select' | 'person' | 'date' | 'file' | 'checkbox' | 'readonly';

/** 弹窗字段 */
export interface OrderModalField {
  /** 字段键 */
  key: string;
  /** 字段名（原型带全角冒号，如「费用名称：」） */
  label: string;
  /** 控件 */
  control: OrderModalControl;
  /** 占位文案 */
  placeholder?: string;
  /** 下拉选项 */
  options?: { label: string; value: string }[];
  /** 是否必填 */
  required?: boolean;
  /** 字数上限（原型右上角有「已输入0/300」计数） */
  maxLength?: number;
  /** 文本域行数 */
  rows?: number;
  /** 数字后缀（元 / 米） */
  suffix?: string;
  /** 字段下方的补充说明 */
  tip?: string;
  /** 人员 / 选项是否可多选 */
  multiple?: boolean;
}

/** 一个弹窗的定义（原型里的隐藏动态面板） */
export interface OrderModalSpec {
  /** 弹窗标题 */
  title: string;
  /** 弹窗副标题 */
  description?: string;
  /** 提交按钮文案 */
  submitText: string;
  /** 字段 */
  fields: OrderModalField[];
}

/**
 * 弹窗提交的值。
 *
 * 20261029-chenweihua：多选控件（人员多选 / 选项多选）回传的是 (string | number)[]，
 * 早期这里只写 string[]，多选一开就装不下 —— 统一放宽成 (string | number)[]，
 * 字符串数组是它的子集，不用单独列。
 */
export type OrderModalValues = Record<string, string | number | boolean | null | (string | number)[]>;

/** 页头动作 */
export interface OrderActionView {
  /** 动作键，页面按它分发 */
  key: string;
  /** 按钮文案 */
  label: string;
  /** 按钮类型 */
  type?: 'default' | 'primary';
  /** 禁用态 */
  disabled?: boolean;
  /** 禁用原因（tooltip） */
  tooltip?: string;
  /** 下拉项（有值就渲染成下拉按钮） */
  dropdown?: { label: string; key: string }[];
}

/** 订单动态（时间轴）里的一条 */
export interface OrderDynamicItem {
  /** 行主键 */
  id: string;
  /** 类型标签（跟进 / 资料） */
  kindLabel: string;
  /** 正文 */
  title: string;
  /** 操作人 */
  operator: string;
  /** 时间 */
  time: string;
  /** 来源（来自订单：xxx / 来自客户：xxx） */
  source: string;
  /** 是否跟进类（跟进类才给「详情 / 评论」两个行内动作） */
  isFollowup: boolean;
  /** 关联的跟进记录 id */
  followupId?: string;
  /** 评论条数 */
  commentCount?: number;
}

/**
 * 页面提供给各面板的动作回调。
 *
 * 20261029-chenweihua：面板只管摆位，具体动作（跳页面 / 调接口 / 弹确认）都在页面里，
 * 面板不直接引 service —— 七个变体共用同一批面板，动作集中在一处好排查。
 */
export interface OrderDetailActions {
  /** 写跟进 */
  writeFollowup: () => void;
  /** 新建任务 */
  createTask: (taskType: 'followup' | 'normal') => void;
  /** 看任务详情 */
  openTask: (taskId: string) => void;
  /** 点关联客户 / 关联商机 */
  linkClick: (kind: 'customer' | 'opportunity') => void;
  /** 「添加」下拉 */
  add: (kind: string) => void;
  /** 导出某张表 */
  exportRecords: (kind: string) => void;
  /** 看某一行的详情 */
  openRow: (kind: string, rowId: string) => void;
  /** 删除某一行 */
  removeRow: (kind: string, rowId: string) => void;
  /** 批量删除 */
  removeSelected: (kind: string, rowIds: string[]) => void;
  /** 看某条跟进的详情 */
  openFollowup: (followupId: string) => void;
  /** 看某条跟进的评论 */
  openComment: (followupId: string) => void;
}
