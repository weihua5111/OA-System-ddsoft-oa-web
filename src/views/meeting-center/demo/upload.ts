// 20261218-chenweihua：会议中心统一附件上传封装（会议材料 / 纪要附件共用）。
// 依赖：@/service/api/system/personal-setting 的 uploadFile（统一写盘入口 POST /admin/file_upload/direct）。
// 约束：模块标识固定 meeting（见 docs/20260812-统一附件上传使用指南.md）；不自行拼请求、不设 Content-Type。
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';

export interface UploadedMeetingFile {
  /** 原始文件名（展示用） */
  name: string;
  /** 站内相对访问地址（fileHref，如 /meeting/2026-12/xxx.pdf） */
  url: string;
  size: number;
  fileType: string;
}

export async function uploadMeetingFile(file: File): Promise<UploadedMeetingFile> {
  const raw: any = await uploadFile(file, 'meeting');
  // uploadFile 已归一到 FileInfo；这里再兜一层 { data } / 数组形态，避免后端包装差异导致取空
  const info: Partial<FileInfo> | undefined = Array.isArray(raw)
    ? raw[0]
    : raw?.fileHref
      ? raw
      : Array.isArray(raw?.data)
        ? raw.data[0]
        : raw?.data || raw;
  if (!info?.fileHref) throw new Error('上传成功但未返回文件地址');
  const href = info.fileHref.startsWith('/') ? info.fileHref : `/${info.fileHref}`;
  return {
    name: info.fileName || file.name,
    url: href,
    size: typeof info.fileSize === 'number' ? info.fileSize : file.size,
    fileType: info.fileType || ''
  };
}

export function formatFileSize(size: number): string {
  if (!Number.isFinite(size) || size < 0) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}
