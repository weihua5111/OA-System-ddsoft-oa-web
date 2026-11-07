/**
 * OKR 目标附件 <-> JSON 文本 的互转
 *
 * 20261107-chenweihua：附件在后端是 attach_json 文本列（见 V20261107_04 迁移），
 * 前端上传组件拿到的是 NUpload 的 UploadFileInfo，两边形状不一致，
 * 集中在这里转换，避免新建弹框与详情页各写一遍解析（口径一漂就会出现「详情看不到附件」）。
 */
import type { UploadFileInfo } from 'naive-ui';

/** 附件 JSON 数组元素，ossId 用于复用 OSS 管理端的预览/删除能力 */
export interface OkrAttachItem {
  ossId?: string;
  name: string;
  url: string;
}

/**
 * 解析 attach_json。
 * 后端历史数据可能有 null / 空串 / 非数组 / 手工改坏的内容，
 * 这里逐项过滤掉没有 url 的元素，解析失败返回空数组 —— 页面只负责展示，不该因脏数据整页报错。
 */
export function parseAttachments(json: string | null | undefined): OkrAttachItem[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map(item => ({
        ossId: item.ossId === undefined || item.ossId === null ? undefined : String(item.ossId),
        name: String(item.name ?? ''),
        url: String(item.url ?? '')
      }))
      .filter(item => item.url);
  } catch {
    return [];
  }
}

/**
 * 上传组件文件列表 -> attach_json 文本。
 * 只收 status === 'finished' 的文件：上传中/失败的文件没有可访问 url，
 * 写进库只会得到「点开是 404」的死链。
 * 空列表输出 "[]" 而不是 undefined，这样编辑时删光附件能被后端识别为显式清空。
 */
export function serializeAttachments(files: UploadFileInfo[]): string {
  const items: OkrAttachItem[] = files
    .filter(file => file.status === 'finished' && typeof file.url === 'string' && file.url)
    .map(file => ({
      ossId: file.id === undefined || file.id === null ? undefined : String(file.id),
      name: file.name || String(file.url),
      url: String(file.url)
    }));
  return JSON.stringify(items);
}

/** 已存附件 -> 上传组件的文件列表（编辑回显用，status 置 finished 才不会触发重新上传） */
export function toUploadFileList(json: string | null | undefined): UploadFileInfo[] {
  return parseAttachments(json).map(item => ({
    id: item.ossId ?? item.url,
    name: item.name || item.url,
    url: item.url,
    status: 'finished'
  }));
}
