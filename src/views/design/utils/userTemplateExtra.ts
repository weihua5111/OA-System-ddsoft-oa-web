/**
 * 20260322-修复：用户模板 extraJson：介绍图、简介、附件
 */

export interface UserTemplateAttachment {
  name: string;
  /** 文件 URL 或历史 data URL / base64 */
  data: string;
}

export interface UserTemplateExtraPayload {
  introImages: string[];
  brief: string;
  attachments: UserTemplateAttachment[];
}

export function parseUserTemplateExtra(raw: string | null | undefined): UserTemplateExtraPayload {
  if (!raw || !String(raw).trim()) {
    return { introImages: [], brief: '', attachments: [] };
  }
  try {
    const o = JSON.parse(raw) as Partial<UserTemplateExtraPayload>;
    return {
      introImages: Array.isArray(o.introImages) ? o.introImages.filter(x => typeof x === 'string').slice(0, 3) : [],
      brief: typeof o.brief === 'string' ? o.brief : '',
      attachments: Array.isArray(o.attachments)
        ? o.attachments.filter(a => a && typeof a.name === 'string' && typeof a.data === 'string')
        : []
    };
  } catch {
    return { introImages: [], brief: '', attachments: [] };
  }
}

export function serializeUserTemplateExtra(p: UserTemplateExtraPayload): string {
  return JSON.stringify({
    introImages: (p.introImages || []).filter(Boolean).slice(0, 3),
    brief: (p.brief || '').slice(0, 16000),
    attachments: (p.attachments || []).slice(0, 30)
  });
}

/** 从 data URL 或 base64 生成 Blob 并触发下载 */
export function downloadUserAttachment(att: UserTemplateAttachment) {
  const data = att.data || '';
  if (/^https?:\/\//i.test(data) || data.startsWith('/') || data.startsWith('blob:')) {
    const a = document.createElement('a');
    a.href = data;
    a.download = att.name || 'download';
    a.target = '_blank';
    a.rel = 'noopener';
    a.click();
    return;
  }
  let mime = 'application/octet-stream';
  let b64 = data;
  const dataUrlIdx = data.indexOf('base64,');
  if (data.startsWith('data:') && dataUrlIdx !== -1) {
    const head = data.slice(0, dataUrlIdx);
    const mimeMatch = head.match(/^data:([^;]+)/);
    if (mimeMatch) mime = mimeMatch[1];
    b64 = data.slice(dataUrlIdx + 'base64,'.length);
  }
  try {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.name || 'download';
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error('downloadUserAttachment', e);
  }
}
