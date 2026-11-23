/**
 * 图标管理 API - Icon Management API
 *
 * 对接后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 后端接口: /system/icon
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';

// ==================== 类型定义 ====================

/** 图标实体 */
export interface SysIcon {
  /** 主键ID */
  id?: number;
  /** 图标名称 */
  name?: string;
  /** 图标代码 */
  code?: string;
  /** 图标类型 (system/user) */
  type?: string;
  /** 操作类型：system系统图标/user用户上传 */
  operation?: string;
  /** 图标颜色 */
  color?: string;
  /** 图标大小 */
  size?: number;
  /** 图标分类 */
  category?: string;
  /** SVG内容或图片URL */
  svgContent?: string;
  /** 图标URL（后端字段 image） */
  url?: string;
  /** 图标URL（后端实体/表字段 image，统一上传返回的 fileHref） */
  image?: string;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
}

/** 图标收藏实体 */
export interface SysIconCollection {
  /** 主键ID */
  id?: number;
  /** 用户ID */
  userId?: number;
  /** 用户名称 */
  userName?: string;
  /** 图标ID */
  iconId?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 图标查询参数 */
export interface IconQuery {
  /** 图标名称 */
  name?: string;
  /** 图标类型 */
  type?: string;
  /** 图标分类 */
  category?: string;
  /** 关键字 */
  keyword?: string;
}

// ==================== API 函数 ====================

/**
 * 获取图标列表
 *
 * 注意：项目 request 是 createFlatRequest，返回 { data, error, response } 包装对象，
 * 这里统一解包 data，保证调用方拿到的就是图标数组（避免调用方用 Array.isArray 误判为空）。
 */
export async function fetchIconList(params?: IconQuery): Promise<SysIcon[]> {
  const res = await request<SysIcon[]>({
    url: '/fe/business/icon/list',
    method: 'get',
    params
  });
  return Array.isArray(res?.data) ? res.data : [];
}

/**
 * 获取系统图标列表
 */
export async function fetchSystemIconList(): Promise<SysIcon[]> {
  const res = await request<SysIcon[]>({
    url: '/fe/business/icon/system',
    method: 'get'
  });
  return Array.isArray(res?.data) ? res.data : [];
}

/**
 * 获取我的收藏图标列表
 */
export async function fetchMyCollection(): Promise<SysIcon[]> {
  const res = await request<SysIcon[]>({
    url: '/fe/business/icon/collection',
    method: 'get'
  });
  return Array.isArray(res?.data) ? res.data : [];
}

/**
 * 获取图标详情
 */
export async function fetchIconDetail(id: number): Promise<SysIcon | null> {
  const res = await request<SysIcon>({
    url: `/fe/business/icon/${id}`,
    method: 'get'
  });
  return res?.data || null;
}

/**
 * 保存图标（新增 编辑）
 */
export function saveIcon(data: SysIcon) {
  return request<void>({
    url: '/fe/business/icon',
    method: data.id ? 'put' : 'post',
    data
  });
}

/**
 * 删除图标
 */
export function deleteIcon(id: number) {
  return request<void>({
    url: `/fe/business/icon/${id}`,
    method: 'delete'
  });
}

/**
 * 收藏图标
 */
export function addIconCollection(iconId: number) {
  return request<void>({
    url: '/fe/business/icon/collection/add',
    method: 'post',
    params: { iconId }
  });
}

/**
 * 取消收藏图标
 */
export function removeIconCollection(iconId: number) {
  return request<void>({
    url: '/fe/business/icon/collection/remove',
    method: 'post',
    params: { iconId }
  });
}

/**
 * 上传图标文件
 *
 * 20261123-chenweihua：字节流统一走 /admin/file_upload/direct（模块 avatar），
 * 本接口只做业务登记：把统一入口返回的 fileHref 交给后端写 sys_icon，
 * 后端会校验 fileHref 必须落在 avatar 目录且为图片后缀。
 *
 * @param file     图标图片
 * @param category 图标分类
 * @returns 后端返回的图标 ID
 */
export async function uploadIconFile(file: File, category?: string) {
  const info = await uploadFile(file, 'avatar');
  const res = await request<{ id: number }>({
    url: '/fe/business/icon/upload',
    method: 'post',
    params: {
      fileName: (info as any)?.fileName || file.name,
      fileHref: (info as any)?.fileHref,
      category: category || undefined
    }
  });
  return res;
}

/**
 * 获取图标分类列表
 *
 * 后端返回的是 List<String>（分类值数组），这里统一转成 { label, value } 结构，
 * 便于直接用于 Naive UI 的 Select / Tabs 选项。
 */
export async function fetchIconCategories() {
  const res = await request<Array<string | { label?: string; value?: string }>>({
    url: '/fe/business/icon/categories',
    method: 'get'
  });
  if (res && Array.isArray(res)) {
    return res
      .map((item: string | { label?: string; value?: string }) => {
        if (typeof item === 'string') return { label: item, value: item };
        if (item && typeof item.value === 'string' && item.value) {
          return { label: item.label || item.value, value: item.value };
        }
        return null;
      })
      .filter((item): item is { label: string; value: string } => Boolean(item));
  }
  return [] as { label: string; value: string }[];
}
