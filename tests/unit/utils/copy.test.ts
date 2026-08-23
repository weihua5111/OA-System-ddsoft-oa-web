/**
 * Copy 复制工具测试
 * 测试 src/utils/copy.ts 中的复制功能
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockCopy = vi.fn().mockResolvedValue(undefined);
let mockIsSupported = true;

vi.mock('@vueuse/core', () => ({
  useClipboard: vi.fn(() => ({
    copy: mockCopy,
    isSupported: mockIsSupported
  }))
}));

vi.stubGlobal('window', {
  ...window,
  $message: {
    error: vi.fn(),
    success: vi.fn()
  }
});

import { handleCopy } from '@/utils/copy';

describe('工具: copy 复制', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCopy.mockResolvedValue(undefined);
    mockIsSupported = true;
  });

  describe('handleCopy', () => {
    it('浏览器支持 Clipboard API 时应调用 copy', async () => {
      mockIsSupported = true;
      mockCopy.mockResolvedValue(undefined);

      await handleCopy('测试文本');

      expect(mockCopy).toHaveBeenCalledWith('测试文本');
    });

    it('浏览器支持 Clipboard API 时应显示成功提示', async () => {
      mockIsSupported = true;
      mockCopy.mockResolvedValue(undefined);

      await handleCopy('测试文本');

      expect(window.$message?.success).toHaveBeenCalledWith('复制成功');
    });

    it('source 为空字符串时不应调用 copy', async () => {
      mockIsSupported = true;
      mockCopy.mockResolvedValue(undefined);

      await handleCopy('');

      expect(mockCopy).not.toHaveBeenCalled();
    });

    it('source 为 undefined 时不应调用 copy', async () => {
      mockIsSupported = true;
      mockCopy.mockResolvedValue(undefined);

      await handleCopy(undefined);

      expect(mockCopy).not.toHaveBeenCalled();
    });

    it('浏览器不支持 Clipboard API 时应显示错误提示', async () => {
      mockIsSupported = false;

      await handleCopy('测试文本');

      expect(window.$message?.error).toHaveBeenCalledWith('您的浏览器不支持 Clipboard API');
    });

    it('复制成功时不应显示错误提示', async () => {
      mockIsSupported = true;
      mockCopy.mockResolvedValue(undefined);

      await handleCopy('测试文本');

      expect(window.$message?.error).not.toHaveBeenCalled();
    });

    it('Clipboard API 支持时应返回成功状态', async () => {
      mockIsSupported = true;
      mockCopy.mockResolvedValue(undefined);

      await handleCopy('copy content');

      expect(window.$message?.success).toHaveBeenCalled();
    });
  });
});
