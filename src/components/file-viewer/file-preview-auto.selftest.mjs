/**
 * 自动预览拦截 — 快速自检
 * 运行：node src/components/file-viewer/file-preview-auto.selftest.mjs
 */
import assert from 'node:assert/strict';

const AUTO_PREVIEW_EXT_RE =
  /\.(pdf|docx?|xlsx?|pptx?|csv|txt|md|rtf|odt|ods|odp|wps|et|dps|pages|numbers|key|jpe?g|png|gif|bmp|webp|svg)$/i;
const DANGEROUS_EXT_RE = /\.(exe|msi|bat|cmd|ps1|sh|dll|vbs|jar|apk|com|scr)$/i;

function lastPathSegment(pathname) {
  const clean = pathname.split('/').filter(Boolean).pop() || '';
  try {
    return decodeURIComponent(clean);
  } catch {
    return clean;
  }
}

function fileExtFromUrl(raw) {
  if (!raw) return '';
  let pathname = '';
  try {
    if (/^https?:\/\//i.test(raw)) pathname = new URL(raw).pathname;
    else if (/^(blob:|data:|javascript:)/i.test(raw)) return '';
    else {
      pathname = raw.split('?')[0].split('#')[0];
      if (!pathname.startsWith('/')) pathname = `/${pathname}`;
    }
  } catch {
    pathname = raw.split('?')[0].split('#')[0];
  }
  pathname = pathname.replace(/^\/(api|dev-api|prod-api|test-api)(?=\/)/, '');
  const seg = lastPathSegment(pathname);
  const m = seg.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : '';
}

function looksLikeAutoPreviewUrl(raw) {
  if (!raw || raw === '#' || /^(javascript:|mailto:|data:|blob:)/i.test(raw)) return false;
  const ext = fileExtFromUrl(raw);
  if (!ext) return false;
  if (DANGEROUS_EXT_RE.test(`.${ext}`)) return false;
  return AUTO_PREVIEW_EXT_RE.test(`.${ext}`);
}

assert.equal(looksLikeAutoPreviewUrl('/im/2026-09/a.docx'), true);
assert.equal(looksLikeAutoPreviewUrl('/dev-api/im/2026-09/a.pdf'), true);
assert.equal(looksLikeAutoPreviewUrl('http://localhost:8083/filemanager/x.xlsx'), true);
assert.equal(looksLikeAutoPreviewUrl('https://view.officeapps.live.com/op/view.aspx?src=http://x.com/a.docx'), false);
assert.equal(looksLikeAutoPreviewUrl('/file?folderId=1'), false);
assert.equal(looksLikeAutoPreviewUrl('/wecom'), false);
assert.equal(looksLikeAutoPreviewUrl('/im/2026-09/a.zip'), false);
assert.equal(looksLikeAutoPreviewUrl('/im/2026-09/a.mp4'), false);
assert.equal(looksLikeAutoPreviewUrl('/im/2026-09/a.exe'), false);
assert.equal(looksLikeAutoPreviewUrl('/docs/readme.html'), false);
assert.equal(fileExtFromUrl('/api/im/2026-09/%E5%90%88%E5%90%8C.docx'), 'docx');
assert.equal(looksLikeAutoPreviewUrl('menu'), false);
assert.equal(looksLikeAutoPreviewUrl('/im/2026-09/report.PDF'), true);

// download 属性不应被当成自动预览目标（逻辑在 shouldSkip；此处只保 URL 判定仍成立）
assert.equal(looksLikeAutoPreviewUrl('/im/a.docx'), true);

console.log('file-preview-auto selftest: OK');
