/**
 * Studio 图片上传单测。20260922-chenweihua
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/system/personal-setting', () => ({
  uploadFile: vi.fn()
}));

vi.mock('@/views/_business/im/im/utils/media-url', () => ({
  resolveImStaticUrl: (href: string) => (href.startsWith('/') ? `/dev-api${href}` : href)
}));

import { uploadFile } from '@/service/api/system/personal-setting';
import {
  StudioImageUploadFailure,
  resolveStudioMediaUrl,
  uploadStudioImage
} from './imageUpload';
import { readImageSrc } from './read';

describe('uploadStudioImage', () => {
  beforeEach(() => {
    vi.mocked(uploadFile).mockReset();
  });

  it('拒非图片与超大文件', async () => {
    await expect(uploadStudioImage(new File(['x'], 'a.txt', { type: 'text/plain' }))).rejects.toMatchObject({
      code: 'type'
    });
    const big = new File([new Uint8Array(9 * 1024 * 1024)], 'a.png', { type: 'image/png' });
    await expect(uploadStudioImage(big)).rejects.toMatchObject({ code: 'size' });
  });

  it('成功时存相对 filemanager 路径（不带 /dev-api）', async () => {
    vi.mocked(uploadFile).mockResolvedValue({
      id: '1',
      fileName: 'a.png',
      fileSize: 10,
      fileType: 'image/png',
      fileHref: '/filemanager/2026-09/a.png'
    });
    const file = new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' });
    const src = await uploadStudioImage(file);
    expect(uploadFile).toHaveBeenCalledWith(file, 'filemanager');
    expect(src).toBe('/filemanager/2026-09/a.png');
    expect(readImageSrc(src)).toBe(src);
    expect(resolveStudioMediaUrl(src)).toBe('/dev-api/filemanager/2026-09/a.png');
  });

  it('上传失败抛 upload', async () => {
    vi.mocked(uploadFile).mockRejectedValue(new Error('network'));
    const file = new File([new Uint8Array([1])], 'a.png', { type: 'image/png' });
    await expect(uploadStudioImage(file)).rejects.toBeInstanceOf(StudioImageUploadFailure);
    await expect(uploadStudioImage(file)).rejects.toMatchObject({ code: 'upload' });
  });
});

describe('readImageSrc filemanager', () => {
  it('接受相对与代理前缀路径', () => {
    expect(readImageSrc('/filemanager/2026-09/a.png')).toBe('/filemanager/2026-09/a.png');
    expect(readImageSrc('/dev-api/filemanager/2026-09/a.png')).toBe('/dev-api/filemanager/2026-09/a.png');
    expect(readImageSrc('/etc/passwd')).toBe('');
  });
});

describe('resolveStudioMediaUrl', () => {
  it('相对路径补代理；http/data 原样', () => {
    expect(resolveStudioMediaUrl('/filemanager/a.png')).toBe('/dev-api/filemanager/a.png');
    expect(resolveStudioMediaUrl('https://cdn.example/a.png')).toBe('https://cdn.example/a.png');
    expect(resolveStudioMediaUrl('data:image/png;base64,xx')).toBe('data:image/png;base64,xx');
  });
});