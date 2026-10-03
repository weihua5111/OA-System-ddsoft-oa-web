/**
 * 轮播图类型定义
 * FlowEngine 工具与配置模块
 * 同步自后端 HomeCarouselDTO
 * 生成时间：2026-04-02
 */

/**
 * 轮播图（同步自后端 HomeCarouselDTO）
 */
export interface HomeCarousel {
  id?: string | number;
  /** 轮播图标题 */
  title: string;
  /** 图片URL */
  imageUrl: string;
  /** 跳转链接 */
  linkUrl?: string;
  /** 跳转方式：_self=当前窗口，_blank=新窗口 */
  target?: string;
  /** 排序值，越小越靠前 */
  sortOrder?: number;
  /** 状态：0=隐藏，1=显示 */
  status?: number;
  /** 备注 */
  remark?: string;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
}

/**
 * 轮播图查询参数
 */
export interface CarouselQuery {
  pageNum?: number;
  pageSize?: number;
  title?: string;
  status?: number;
}

/**
 * 轮播图列表响应
 */
export interface CarouselListResp {
  list: HomeCarousel[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/**
 * 轮播图保存参数
 */
export interface CarouselSaveParams {
  id?: number;
  title: string;
  imageUrl: string;
  linkUrl?: string;
  target?: string;
  sortOrder?: number;
  status?: number;
  remark?: string;
}

/**
 * 轮播图特惠排序参数
 */
export interface CarouselBatchSortParams {
  /** 轮播图ID列表，按新顺序排列 */
  ids: Array<string | number>;
}

/**
 * 轮播图导入参数
 */
export interface CarouselImportParams {
  /** 导入文件 */
  file: File;
}

/**
 * 状态选项
 */
export const STATUS_OPTIONS = [
  { value: 1, label: '显示' },
  { value: 0, label: '隐藏' }
] as const;

/**
 * 跳转方式选项
 */
export const TARGET_OPTIONS = [
  { value: '_self', label: '当前窗口' },
  { value: '_blank', label: '新窗口' }
] as const;

/**
 * 轮播图类型（可扩展）
 */
export const CAROUSEL_TYPE_OPTIONS = [
  { value: 'banner', label: 'Banner' },
  { value: 'advertisement', label: '广告' },
  { value: 'notice', label: '公告' }
] as const;
