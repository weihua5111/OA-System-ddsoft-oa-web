/**
 * 客户详情页签的共享类型
 *
 * 20261029-chenweihua：客户详情是「一张客户卡片 + 16 个页签」，
 * 其中 8 个页签是同构的业务记录列表（取数方式一致、列不同）。
 * 把这些页签共有的概念集中到这个文件，
 * 免得加一个页签要同时改 8 份联合类型 —— 漏一处就是一个页签的 kind 编译不过。
 */

/** 业务记录页签类型（决定取数接口与列） */
export type CustomerDetailRecordKind =
  'opportunity' | 'order' | 'task' | 'workOrder' | 'invoice' | 'refund' | 'expense' | 'call';

/** 行内动作 */
export type CustomerDetailActionKey = 'detail' | 'remove' | 'call' | 'sms' | 'preview' | 'download';

/**
 * 行内动作回调。
 *
 * 20261029-chenweihua：动作由页签面板注入 —— 商机要跳商机详情、工单要跳工单详情，
 * 联系人要拨电话，各不相同；列渲染只负责画按钮，不关心跳哪里。
 */
export interface CustomerDetailHandlers {
  /** 详情 */
  onDetail?: (id: string) => void;
  /** 删除 */
  onRemove?: (id: string) => void;
  /** 拨打 */
  onCall?: (phone?: string | null) => void;
  /** 短信 */
  onSms?: (phone?: string | null) => void;
  /** 预览 */
  onPreview?: (url: string) => void;
  /** 下载 */
  onDownload?: (url: string) => void;
}

/** 行内动作需要的行的最小形状 */
export interface CustomerDetailActionRow {
  id: string;
  phone?: string | null;
  url?: string | null;
}
