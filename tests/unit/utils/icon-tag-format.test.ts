/**
 * Icon Tag Format 图标标签格式化工具测试
 * 测试 src/utils/icon-tag-format.ts 中的工具函数
 */
import { describe, expect, it } from 'vitest';
import { getBrowserIcon, getOsIcon, getRequestMethodTagType } from '@/utils/icon-tag-format';

describe('工具: icon-tag-format 图标标签格式化', () => {
  describe('getRequestMethodTagType', () => {
    it('GET 请求应返回 success 标签类型', () => {
      expect(getRequestMethodTagType('GET')).toBe('success');
    });

    it('GET 小写应返回 success 标签类型', () => {
      expect(getRequestMethodTagType('get')).toBe('success');
    });

    it('POST 请求应返回 primary 标签类型', () => {
      expect(getRequestMethodTagType('POST')).toBe('primary');
    });

    it('POST 小写应返回 primary 标签类型', () => {
      expect(getRequestMethodTagType('post')).toBe('primary');
    });

    it('PUT 请求应返回 warning 标签类型', () => {
      expect(getRequestMethodTagType('PUT')).toBe('warning');
    });

    it('PUT 小写应返回 warning 标签类型', () => {
      expect(getRequestMethodTagType('put')).toBe('warning');
    });

    it('DELETE 请求应返回 error 标签类型', () => {
      expect(getRequestMethodTagType('DELETE')).toBe('error');
    });

    it('DELETE 小写应返回 error 标签类型', () => {
      expect(getRequestMethodTagType('delete')).toBe('error');
    });

    it('未知请求方法应返回 default 标签类型', () => {
      expect(getRequestMethodTagType('PATCH')).toBe('default');
      expect(getRequestMethodTagType('OPTIONS')).toBe('default');
      expect(getRequestMethodTagType('HEAD')).toBe('default');
    });

    it('空字符串应返回 default 标签类型', () => {
      expect(getRequestMethodTagType('')).toBe('default');
    });

    it('应忽略大小写', () => {
      expect(getRequestMethodTagType('Get')).toBe('success');
      expect(getRequestMethodTagType('Post')).toBe('primary');
      expect(getRequestMethodTagType('Put')).toBe('warning');
      expect(getRequestMethodTagType('Delete')).toBe('error');
    });
  });

  describe('getBrowserIcon', () => {
    it('Chrome 浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('chrome')).toBe('logos:chrome');
      expect(getBrowserIcon('Chrome')).toBe('logos:chrome');
      expect(getBrowserIcon('google chrome')).toBe('logos:chrome');
    });

    it('Edge 浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('edge')).toBe('logos:microsoft-edge');
      expect(getBrowserIcon('Microsoft Edge')).toBe('logos:microsoft-edge');
    });

    it('Firefox 浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('firefox')).toBe('logos:firefox');
      expect(getBrowserIcon('Mozilla Firefox')).toBe('logos:firefox');
    });

    it('Opera 浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('opera')).toBe('logos:opera');
      expect(getBrowserIcon('Opera')).toBe('logos:opera');
    });

    it('Safari 浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('safari')).toBe('logos:safari');
      expect(getBrowserIcon('Safari')).toBe('logos:safari');
    });

    it('微信浏览器应返回 wechat 图标', () => {
      expect(getBrowserIcon('micromessenger')).toBe('ic:baseline-wechat');
      expect(getBrowserIcon('MicroMessenger')).toBe('ic:baseline-wechat');
    });

    it('企业微信应返回 wechat 图标', () => {
      expect(getBrowserIcon('wxwork')).toBe('ic:baseline-wechat');
    });

    it('QQ 浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('qq')).toBe('simple-icons:tencentqq');
      expect(getBrowserIcon('QQ')).toBe('simple-icons:tencentqq');
    });

    it('钉钉浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('dingtalk')).toBe('arcticons:dingtalk');
      expect(getBrowserIcon('钉钉')).toBe('arcticons:dingtalk');
    });

    it('UC 浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('uc')).toBe('arcticons:uc-browser');
      expect(getBrowserIcon('UCBrowser')).toBe('arcticons:uc-browser');
    });

    it('百度浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('baidu')).toBe('ri:baidu-fill');
      expect(getBrowserIcon('百度')).toBe('ri:baidu-fill');
    });

    it('夸克浏览器应返回正确的图标', () => {
      expect(getBrowserIcon('quark')).toBe('arcticons:quark-browser');
    });

    it('未知浏览器应返回默认图标', () => {
      expect(getBrowserIcon('unknown')).toBe('stash:browser-light');
      expect(getBrowserIcon('')).toBe('stash:browser-light');
      expect(getBrowserIcon('ie')).toBe('stash:browser-light');
    });
  });

  describe('getOsIcon', () => {
    it('Windows 系统应返回正确的图标', () => {
      expect(getOsIcon('windows')).toBe('devicon:windows8');
      expect(getOsIcon('Windows')).toBe('devicon:windows8');
    });

    it('macOS 系统应返回正确的图标', () => {
      expect(getOsIcon('osx')).toBe('cbi:imac');
      expect(getOsIcon('mac')).toBe('cbi:imac');
      expect(getOsIcon('darwin')).toBe('cbi:imac');
    });

    it('Linux 系统应返回正确的图标', () => {
      expect(getOsIcon('linux')).toBe('devicon:linux');
      expect(getOsIcon('Linux')).toBe('devicon:linux');
    });

    it('Android 系统应返回正确的图标', () => {
      expect(getOsIcon('android')).toBe('logos:android-icon');
      expect(getOsIcon('Android')).toBe('logos:android-icon');
    });

    it('iOS 系统应返回正确的图标', () => {
      expect(getOsIcon('ios')).toBe('file-icons:apple');
      expect(getOsIcon('iOS')).toBe('file-icons:apple');
    });

    it('未知系统应返回默认图标', () => {
      expect(getOsIcon('unknown')).toBe('mingcute:device-fill');
      expect(getOsIcon('')).toBe('mingcute:device-fill');
    });
  });

  describe('浏览器选项列表', () => {
    it('浏览器选项列表应包含必要的浏览器', () => {
      const browsers = ['chrome', 'edge', 'firefox', 'opera', 'safari', 'micromessenger', 'qq', 'dingtalk'];
      browsers.forEach(browser => {
        const icon = getBrowserIcon(browser);
        expect(icon).not.toBe('stash:browser-light');
      });
    });
  });

  describe('操作系统选项列表', () => {
    it('操作系统选项列表应包含必要的系统', () => {
      const systems = ['windows', 'osx', 'linux', 'android', 'ios'];
      systems.forEach(system => {
        const icon = getOsIcon(system);
        expect(icon).not.toBe('mingcute:device-fill');
      });
    });
  });
});
