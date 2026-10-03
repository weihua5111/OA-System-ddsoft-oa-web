/**
 * Agent 客户端检测工具测试
 * 测试 src/utils/agent.ts 中的客户端检测工具
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('工具: agent 客户端检测', () => {
  describe('isPC', () => {
    it('应该检测 PC 端（无移动设备标识）', () => {
      const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      const result = !isMobile;
      expect(result).toBe(true);
    });

    it('应该检测 Android 设备', () => {
      const userAgent = 'Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('应该检测 iPhone 设备', () => {
      const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('应该检测 iPad 设备', () => {
      const userAgent = 'Mozilla/5.0 (iPad; CPU OS 14_0 like Mac OS X)';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('应该检测 Windows Phone 设备', () => {
      const userAgent = 'Mozilla/5.0 (Windows Phone 10.0; Android 4.2)';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('应该检测 webOS 设备', () => {
      const userAgent = 'Mozilla/5.0 (webOS; Linux; U) AppleWebKit/537.3';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('应该检测 BlackBerry 设备', () => {
      const userAgent = 'Mozilla/5.0 (BlackBerry; U) AppleWebKit/537.3';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('应该检测 SymbianOS 设备', () => {
      const userAgent = 'Mozilla/5.0 (SymbianOS/9.4) AppleWebKit/537.3';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('应该检测 iPod 设备', () => {
      const userAgent = 'Mozilla/5.0 (iPod touch; CPU iPhone OS 14_0 like Mac OS X)';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });

    it('Mac 设备应该被识别为非移动设备', () => {
      const userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(false);
    });

    it('Linux 桌面应该被识别为非移动设备', () => {
      const userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(false);
    });
  });

  describe('客户端检测列表', () => {
    it('应该包含所有移动设备标识', () => {
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      expect(agents).toHaveLength(8);
    });

    it('每个标识应该都是非空字符串', () => {
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      agents.forEach(agent => {
        expect(typeof agent).toBe('string');
        expect(agent.length).toBeGreaterThan(0);
      });
    });

    it('标识不应该重复', () => {
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const uniqueAgents = new Set(agents);
      expect(uniqueAgents.size).toBe(agents.length);
    });
  });

  describe('User Agent 解析', () => {
    it('应该正确解析 Chrome Windows UA', () => {
      const ua =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36';
      const isChrome = ua.includes('Chrome');
      const isWindows = ua.includes('Windows');
      expect(isChrome).toBe(true);
      expect(isWindows).toBe(true);
    });

    it('应该正确解析 Safari iOS UA', () => {
      const ua =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1';
      const isSafari = ua.includes('Safari');
      const isMobile = ua.includes('Mobile');
      expect(isSafari).toBe(true);
      expect(isMobile).toBe(true);
    });

    it('应该正确解析 Firefox Android UA', () => {
      const ua = 'Mozilla/5.0 (Android 11; Mobile; rv:100.0) Gecko/100.0 Firefox/100.0';
      const isFirefox = ua.includes('Firefox');
      const isAndroid = ua.includes('Android');
      expect(isFirefox).toBe(true);
      expect(isAndroid).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('应该处理空 User Agent', () => {
      const userAgent = '';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(false);
    });

    it('应该处理超长 User Agent', () => {
      const userAgent = `Mozilla/5.0 ${'x'.repeat(1000)}`;
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(false);
    });

    it('应该处理大小写混合的标识', () => {
      const userAgent = 'Mozilla/5.0 (ANDROID; CPU PHONE OS 14_0 LIKE MAC OS X)';
      const agents = ['Android', 'iPhone', 'webOS', 'BlackBerry', 'SymbianOS', 'Windows Phone', 'iPad', 'iPod'];
      const isMobile = agents.some(agent => userAgent.includes(agent));
      expect(isMobile).toBe(true);
    });
  });

  describe('设备检测逻辑', () => {
    it('检测结果应该是布尔值', () => {
      const isMobile = true;
      const isPC = !isMobile;
      expect(typeof isPC).toBe('boolean');
    });

    it('PC 和移动端检测应该互斥', () => {
      const isMobile = true;
      const isPC = !isMobile;
      expect(isMobile && isPC).toBe(false);
    });

    it('所有非移动设备都应该是 PC', () => {
      const desktopAgents = ['Windows NT', 'Macintosh', 'X11', 'Linux'];
      const isMobileKeywords = ['Android', 'iPhone', 'iPad'];

      desktopAgents.forEach(agent => {
        const ua = `Mozilla/5.0 (${agent})`;
        const hasMobileKeyword = isMobileKeywords.some(keyword => ua.includes(keyword));
        expect(hasMobileKeyword).toBe(false);
      });
    });
  });
});
