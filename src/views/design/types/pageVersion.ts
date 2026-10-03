/**
 * 20260321-开发-页面版本快照（本地 IndexedDB + 可选同步后端）类型定义
 */
import type { Template } from '@/views/design/types/canvas';

/** 单条版本记录（存档） */
export interface PageVersionRecord {
  /** Dexie 自增主键 */
  id?: number;
  /**
   * 版本所属页面：
   * - 子页面（多页模板内）绑 templateId（精确归属当前子页）
   * - 顶层页：绑 pageId（精确归属当前顶页）
   * 不同页面 key 不同，版本不会覆盖
   */
  pageKey: string;
  /** 页面名称（显示） */
  pageName: string;
  /** 创建时间戳 */
  createdAt: number;
  /** 手动 / 自动 */
  source: 'manual' | 'auto';
  /** 单页 Template 的 JSON 字符串 */
  templateJson: string;
  /** 用户备注（可选） */
  label?: string;
  /** 是否已经成功同步后端 */
  serverSynced?: boolean;
  /** 后台返回的版本记录 ID（若有） */
  serverRemoteId?: string;
}

/** 内存中使用的快照（与 Template 一致），便于类型约束 */
export type PageTemplateSnapshot = Template;
