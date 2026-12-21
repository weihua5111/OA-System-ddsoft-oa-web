/**
 * 20261220-chenweihua：资产详情页接口（独立成文件，避免与并行修改中的 asset.ts 冲突）。
 * 依赖：@/service/request（统一请求层，不新建 axios 实例）、@/types/api/asset-detail。
 * 约束：URL 与详情契约一致；错误由请求层原样上抛，页面自行区分加载/失败/空态。
 */
import { request as flatRequest } from '@/service/request';
import type {
  AssetAttachmentSaveDTO,
  AssetAttachmentVO,
  AssetAuditVO,
  AssetBillVO,
  AssetCardVO,
  AssetCategoryAttrVO,
  AssetDepreciationVO,
  AssetEventQuery,
  AssetEventVO,
  AssetLabelGenerateDTO,
  AssetLabelVO,
  AssetLifecycleVO,
  AssetPageResult
} from '@/types/api/asset-detail';

/** 统一请求层成功/失败都 resolve 包装，失败必须显式抛出，否则页面会拿到 undefined 当成空数据 */
export async function api<T>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

export function getAssetDetailCard(id: string): Promise<AssetCardVO> {
  return api<AssetCardVO>({ url: `/asset/info/${id}`, method: 'get' });
}

export function getAssetDetailEvents(id: string, params: AssetEventQuery): Promise<AssetPageResult<AssetEventVO>> {
  return api<AssetPageResult<AssetEventVO>>({ url: `/asset/info/${id}/events`, method: 'get', params });
}

export function getAssetDetailBills(id: string): Promise<AssetBillVO[]> {
  return api<AssetBillVO[]>({ url: `/asset/info/${id}/bills`, method: 'get' });
}

export function getAssetDetailDepreciations(id: string): Promise<AssetDepreciationVO[]> {
  return api<AssetDepreciationVO[]>({ url: `/asset/info/${id}/depreciations`, method: 'get' });
}

export function getAssetDetailAudit(id: string): Promise<AssetAuditVO[]> {
  return api<AssetAuditVO[]>({ url: `/asset/info/${id}/audit`, method: 'get' });
}

export function getAssetDetailLifecycle(id: string): Promise<AssetLifecycleVO> {
  return api<AssetLifecycleVO>({ url: `/asset/info/${id}/lifecycle`, method: 'get' });
}

export function getAssetDetailAttachments(id: string): Promise<AssetAttachmentVO[]> {
  return api<AssetAttachmentVO[]>({ url: `/asset/info/${id}/attachments`, method: 'get' });
}

export function addAssetDetailAttachment(id: string, data: AssetAttachmentSaveDTO): Promise<AssetAttachmentVO> {
  return api<AssetAttachmentVO>({ url: `/asset/info/${id}/attachments`, method: 'post', data });
}

export function removeAssetDetailAttachment(id: string, fid: string): Promise<void> {
  return api<undefined>({ url: `/asset/info/${id}/attachments/${fid}`, method: 'delete' });
}

export function getAssetDetailLabels(id: string): Promise<AssetLabelVO[]> {
  return api<AssetLabelVO[]>({ url: `/asset/info/${id}/labels`, method: 'get' });
}

export function generateAssetDetailLabel(id: string, data: AssetLabelGenerateDTO): Promise<AssetLabelVO> {
  return api<AssetLabelVO>({ url: `/asset/info/${id}/labels`, method: 'post', data });
}

/** 详情页扩展属性停用标注需要分类属性模板（模板按分类取，不依赖 asset.ts） */
export function getAssetDetailCategoryAttrs(categoryId: string): Promise<AssetCategoryAttrVO[]> {
  return api<AssetCategoryAttrVO[]>({ url: `/asset/category/${categoryId}/attrs`, method: 'get' });
}
