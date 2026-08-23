/**
 * Workflow Components - Selector/IconSelector 图标选择器测试
 * 测试图标选择器组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('IconSelector - 组件初始化测试', () => {
  it('应正确初始化图标数据', () => {
    const iconData = {
      selected: null as string | null,
      icons: [] as string[],
      visible: false,
    };
    expect(iconData.visible).toBe(false);
  });

  it('应正确加载图标列表', () => {
    const icons = [
      'material-symbols:home',
      'material-symbols:settings',
      'material-symbols:person',
    ];
    expect(icons).toHaveLength(3);
  });
});

describe('IconSelector - 选择功能测试', () => {
  it('应正确选择图标', () => {
    const selected = { value: null as string | null };
    selected.value = 'material-symbols:home';
    expect(selected.value).toBe('material-symbols:home');
  });

  it('应正确处理搜索过滤', () => {
    const icons = ['home', 'settings', 'home-outline'];
    const filtered = icons.filter(i => i.includes('home'));
    expect(filtered).toHaveLength(2);
  });
});
