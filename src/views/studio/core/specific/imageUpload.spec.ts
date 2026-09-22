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
  STUDIO_UPLOAD_MODULE,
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

  it('成功时走 common 模块，存相对 fileHref（不带 /dev-api）', async () => {
    vi.mocked(uploadFile).mockResolvedValue({
      id: 1,
      fileName: 'a.png',
      fileSize: 10,
      fileType: 'image',
      fileHref: 'common/2026-09/a.png'
    });
    const file = new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' });
    const src = await uploadStudioImage(file);
    expect(uploadFile).toHaveBeenCalledWith(file, STUDIO_UPLOAD_MODULE);
    expect(STUDIO_UPLOAD_MODULE).toBe('common');
    expect(src).toBe('/common/2026-09/a.png');
    expect(readImageSrc(src)).toBe(src);
    expect(resolveStudioMediaUrl(src)).toBe('/dev-api/common/2026-09/a.png');
  });

  it('兼容数组返回与已有 filemanager 路径', async () => {
    vi.mocked(uploadFile).mockResolvedValue([
      {
        id: 2,
        fileName: 'b.png',
        fileSize: 4,
        fileType: 'image',
        fileHref: '/filemanager/2026-09/b.png'
      }
    ] as never);
    const file = new File([new Uint8Array([1])], 'b.png', { type: 'image/png' });
    const src = await uploadStudioImage(file);
    expect(src).toBe('/filemanager/2026-09/b.png');
  });

  it('上传失败抛 upload', async () => {
    vi.mocked(uploadFile).mockRejectedValue(new Error('network'));
    const file = new File([new Uint8Array([1])], 'a.png', { type: 'image/png' });
    await expect(uploadStudioImage(file)).rejects.toBeInstanceOf(StudioImageUploadFailure);
    await expect(uploadStudioImage(file)).rejects.toMatchObject({ code: 'upload' });
  });
});

describe('readImageSrc 附件根', () => {
  it('接受 common / filemanager 与代理前缀', () => {
    expect(readImageSrc('/common/2026-09/a.png')).toBe('/common/2026-09/a.png');
    expect(readImageSrc('/filemanager/2026-09/a.png')).toBe('/filemanager/2026-09/a.png');
    expect(readImageSrc('/dev-api/common/2026-09/a.png')).toBe('/dev-api/common/2026-09/a.png');
    expect(readImageSrc('/etc/passwd')).toBe('');
  });
});

describe('resolveStudioMediaUrl', () => {
  it('相对路径补代理；http/data 原样', () => {
    expect(resolveStudioMediaUrl('/common/a.png')).toBe('/dev-api/common/a.png');
    expect(resolveStudioMediaUrl('https://cdn.example/a.png')).toBe('https://cdn.example/a.png');
    expect(resolveStudioMediaUrl('data:image/png;base64,xx')).toBe('data:image/png;base64,xx');
  });
});
