/**
 * 图集类型定义
 * FlowEngine 工具与配置模块
 * 生成时间: 2026-04-02
 * 同步自后端：PortalAtlas
 */

/**
 * 图集实体（同步自后端 PortalAtlas）
 */
export interface PortalAtlas {
  id?: string;
  atlasName: string;
  atlasDesc?: string;
  pictureUrl?: string;
  status?: string;
  sortNo?: number;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/**
 * 图集保存参数
 */
export interface AtlasSaveParams {
  id?: string;
  atlasName: string;
  atlasDesc?: string;
  pictureUrl?: string;
  status?: string;
  sortNo?: number;
}

/**
 * 状态选项
 */
export const STATUS_OPTIONS = [
  { value: '0', label: '禁用' },
  { value: '1', label: '启用' }
] as const;
