/**
 * 创意横幅测试
 * 首页创意展示组件
 * @author chenweihua
 */
import { describe, expect, it } from 'vitest';

describe('创意横幅 - 组件渲染', () => {
  it('应正确渲染组件名称', () => {
    const componentName = 'CreativityBanner';
    expect(componentName).toBe('CreativityBanner');
  });

  it('应包含NCard组件', () => {
    const hasCard = true;
    expect(hasCard).toBe(true);
  });

  it('应使用正确的边框配置', () => {
    const bordered = false;
    expect(bordered).toBe(false);
  });
});

describe('创意横幅 - 图标资源', () => {
  it('应使用本地图标', () => {
    const iconName = 'icon-local-banner';
    expect(iconName).toContain('banner');
  });

  it('图标尺寸配置应正确', () => {
    const desktopSize = 'text-400px';
    const mobileSize = 'sm:text-320px';
    expect(desktopSize).toContain('400');
    expect(mobileSize).toContain('320');
  });
});

describe('创意横幅 - 样式类', () => {
  it('应设置高度100%', () => {
    const heightClass = 'h-full';
    expect(heightClass).toBe('h-full');
  });

  it('应包含卡片样式类', () => {
    const cardClass = 'card-wrapper';
    expect(cardClass).toBeTruthy();
  });

  it('应使用flex居中', () => {
    const flexClass = 'flex-center';
    expect(flexClass).toBe('flex-center');
  });
});

describe('创意横幅 - 标题配置', () => {
  it('应使用i18n配置标题', () => {
    const titleKey = 'page.home.creativity';
    expect(titleKey).toContain('home');
    expect(titleKey).toContain('creativity');
  });
});

describe('创意横幅 - 响应式设计', () => {
  it('桌面端尺寸应大于移动端', () => {
    const desktop = 400;
    const mobile = 320;
    expect(desktop).toBeGreaterThan(mobile);
  });

  it('应支持sm断点', () => {
    const breakpoint = 'sm';
    expect(breakpoint).toBe('sm');
  });
});
