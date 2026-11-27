/**
 * 20261127-chenweihua：文档 tab 内部共享工具（仅本簇使用，不放全局 utils）。
 * 下载走 SysOssController GET /resource/oss/download/{ossId}（已核对后端签名）。
 */

export function formatSize(bytes?: number | null): string {
  if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) return '—';
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function formatTime(t?: string | null): string {
  if (!t) return '—';
  return t.replace('T', ' ').slice(0, 16);
}

export function downloadOss(ossId?: string | null) {
  if (!ossId) return;
  const base = import.meta.env.VITE_APP_BASE_API || '/dev-api';
  window.open(`${base}/resource/oss/download/${ossId}`);
}

export const DOC_TYPE_LABELS: Record<string, string> = {
  general: '普通文档',
  deliverable: '交付物'
};

export const ACCEPT_STATUS: Record<string, { label: string; type: 'default' | 'warning' | 'success' | 'error' }> = {
  pending: { label: '待验收', type: 'warning' },
  accepted: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'error' }
};

/** 附件上限 50MB（FR-12.3，与后端 PmAttachmentApplicationService.MAX_FILE_SIZE 对齐） */
export const MAX_ATTACHMENT_SIZE = 50 * 1024 * 1024;
