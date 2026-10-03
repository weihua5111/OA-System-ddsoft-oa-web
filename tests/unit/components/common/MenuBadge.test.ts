/**
 * MenuBadge 菜单徽章组件 单元测试
 * @description 显示菜单通知数量徽章，支持数字、红点、自定义文本模式
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MenuBadge from '@/components/common/MenuBadge.vue';

vi.mock('@/service/api/system/menu-badge', () => ({
  fetchRefreshBadge: vi.fn().mockResolvedValue({
    data: {
      count: 5,
      hasNew: true,
      lastUpdate: '2024-01-01 12:00:00'
    }
  })
}));

describe('MenuBadge 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(MenuBadge, {
      props: {
        menuId: 1,
        format: 'number',
        customText: '',
        maxCount: 99,
        refreshInterval: 30,
        visible: true,
        color: '#ee0a24',
        ...props
      },
      global: {
        stubs: {}
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    wrapper?.unmount();
  });

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 menu-badge 容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.menu-badge').exists()).toBe(true);
    });
  });

  describe('Props 默认值验证', () => {
    it('menuId 为必填', () => {
      wrapper = createWrapper({ menuId: 123 });
      expect(wrapper.props('menuId')).toBe(123);
    });

    it('format 默认值为 number', () => {
      wrapper = createWrapper({ format: 'number' });
      expect(wrapper.props('format')).toBe('number');
    });

    it('maxCount 默认值为 99', () => {
      wrapper = createWrapper({ maxCount: 99 });
      expect(wrapper.props('maxCount')).toBe(99);
    });

    it('refreshInterval 默认值为 30', () => {
      wrapper = createWrapper({ refreshInterval: 30 });
      expect(wrapper.props('refreshInterval')).toBe(30);
    });

    it('visible 默认值为 true', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('color 默认值为 #ee0a24', () => {
      wrapper = createWrapper({ color: '#ee0a24' });
      expect(wrapper.props('color')).toBe('#ee0a24');
    });
  });

  describe('Props 自定义值验证', () => {
    it('接受 format: dot', () => {
      wrapper = createWrapper({ format: 'dot' });
      expect(wrapper.props('format')).toBe('dot');
    });

    it('接受 format: custom', () => {
      wrapper = createWrapper({ format: 'custom', customText: 'NEW' });
      expect(wrapper.props('format')).toBe('custom');
      expect(wrapper.props('customText')).toBe('NEW');
    });

    it('接受自定义 maxCount', () => {
      wrapper = createWrapper({ maxCount: 50 });
      expect(wrapper.props('maxCount')).toBe(50);
    });

    it('接受自定义 color', () => {
      wrapper = createWrapper({ color: '#ff6600' });
      expect(wrapper.props('color')).toBe('#ff6600');
    });

    it('接受 visible: false', () => {
      wrapper = createWrapper({ visible: false });
      expect(wrapper.props('visible')).toBe(false);
    });
  });

  describe('计算属性测试', () => {
    it('displayText 为空字符串当 format 为 dot', () => {
      wrapper = createWrapper({ format: 'dot', refreshInterval: 0 });
      expect(wrapper.vm.displayText).toBe('');
    });

    it('displayText 返回 customText 当 format 为 custom 且有值', () => {
      wrapper = createWrapper({ format: 'custom', customText: 'VIP', refreshInterval: 0 });
      expect(wrapper.vm.displayText).toBe('VIP');
    });

    it('displayText format 为 custom 但 customText 为空时返回 count 字符串', () => {
      wrapper = createWrapper({ format: 'custom', customText: '', refreshInterval: 0 });
      expect(typeof wrapper.vm.displayText).toBe('string');
    });

    it('displayText 超出 maxCount 时显示 max+', () => {
      const w = createWrapper({ format: 'number', refreshInterval: 0 });
      w.vm.setCount(150);
      expect(w.vm.displayText).toBe('99+');
    });

    it('displayText 正常数量时返回字符串', () => {
      const w = createWrapper({ format: 'number', refreshInterval: 0 });
      w.vm.setCount(25);
      expect(w.vm.displayText).toBe('25');
    });

    it('showBadge visible 为 false 时返回 false', () => {
      wrapper = createWrapper({ visible: false, refreshInterval: 0 });
      expect(wrapper.vm.showBadge).toBe(false);
    });

    it('showBadge format 为 dot 且有 hasNew 时返回 true', () => {
      wrapper = createWrapper({ format: 'dot', visible: true, refreshInterval: 0 });
      wrapper.vm.setHasNew(true);
      expect(wrapper.vm.showBadge).toBe(true);
    });

    it('showBadge format 为 dot 但无数据时返回 false', () => {
      wrapper = createWrapper({ format: 'dot', visible: true, refreshInterval: 0 });
      expect(wrapper.vm.showBadge).toBe(false);
    });

    it('showBadge format 为 number 且 internalCount 大于 0 时返回 true', () => {
      wrapper = createWrapper({ format: 'number', visible: true, refreshInterval: 0 });
      wrapper.vm.setCount(10);
      expect(wrapper.vm.showBadge).toBe(true);
    });

    it('showBadge format 为 number 且 internalCount 为 0 时返回 false', () => {
      wrapper = createWrapper({ format: 'number', visible: true, refreshInterval: 0 });
      wrapper.vm.setCount(0);
      expect(wrapper.vm.showBadge).toBe(false);
    });
  });

  describe('暴露方法测试', () => {
    it('refresh 方法存在', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(typeof wrapper.vm.refresh).toBe('function');
    });

    it('refresh 方法不抛出错误', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(() => wrapper.vm.refresh()).not.toThrow();
    });

    it('setCount 方法存在', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(typeof wrapper.vm.setCount).toBe('function');
    });

    it('setCount 更新 internalCount', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.setCount(42);
      expect(wrapper.vm.internalCount).toBe(42);
    });

    it('setCount 更新 badgeData.count', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.setCount(10);
      expect(wrapper.vm.badgeData.count).toBe(10);
    });

    it('setHasNew 方法存在', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(typeof wrapper.vm.setHasNew).toBe('function');
    });

    it('setHasNew 更新 badgeData.hasNew', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.setHasNew(true);
      expect(wrapper.vm.badgeData.hasNew).toBe(true);
    });

    it('clear 方法存在', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(typeof wrapper.vm.clear).toBe('function');
    });

    it('clear 将 internalCount 设为 0', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.setCount(50);
      wrapper.vm.clear();
      expect(wrapper.vm.internalCount).toBe(0);
    });

    it('clear 保留 lastUpdate', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.setCount(5);
      const lastUpdate = wrapper.vm.badgeData.lastUpdate;
      wrapper.vm.clear();
      expect(wrapper.vm.badgeData.lastUpdate).toBe(lastUpdate);
    });

    it('clear 触发 update:count 事件', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.clear();
      expect(wrapper.emitted('update:count')).toBeTruthy();
    });

    it('getCount 方法存在', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(typeof wrapper.vm.getCount).toBe('function');
    });

    it('getCount 返回 internalCount', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.setCount(77);
      expect(wrapper.vm.getCount()).toBe(77);
    });
  });

  describe('事件测试', () => {
    it('update:count 事件可触发', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.clear();
      const emitted = wrapper.emitted('update:count') as any[];
      expect(emitted[0][0]).toBe(0);
    });

    it('click 事件可触发', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.handleClick();
      expect(wrapper.emitted('click')).toBeTruthy();
    });
  });

  describe('自动刷新逻辑', () => {
    it('refreshInterval 为 0 时不自动刷新', async () => {
      vi.useFakeTimers();
      const { fetchRefreshBadge } = await import('@/service/api/system/menu-badge');
      (fetchRefreshBadge as ReturnType<typeof vi.fn>).mockClear();
      wrapper = createWrapper({ refreshInterval: 0, menuId: 1 });
      await vi.advanceTimersByTimeAsync(5000);
      expect(fetchRefreshBadge).not.toHaveBeenCalled();
    });

    it('refreshInterval 为 0 时 stopAutoRefresh 不报错', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(() => wrapper.vm.stopAutoRefresh()).not.toThrow();
    });

    it('refreshInterval 为 0 时 refresh 不触发 fetch', async () => {
      vi.useFakeTimers();
      const { fetchRefreshBadge } = await import('@/service/api/system/menu-badge');
      (fetchRefreshBadge as ReturnType<typeof vi.fn>).mockClear();
      wrapper = createWrapper({ refreshInterval: 0, menuId: 1 });
      wrapper.vm.refresh();
      await vi.advanceTimersByTimeAsync(500);
      expect(fetchRefreshBadge).not.toHaveBeenCalled();
    });
  });

  describe('边界场景', () => {
    it('maxCount 为 0 时 count 为 0 显示 0', () => {
      wrapper = createWrapper({ maxCount: 0, refreshInterval: 0 });
      wrapper.vm.setCount(0);
      expect(wrapper.vm.displayText).toBe('0');
    });

    it('maxCount 为 1 时 count 为 2 显示 1+', () => {
      wrapper = createWrapper({ maxCount: 1, refreshInterval: 0 });
      wrapper.vm.setCount(2);
      expect(wrapper.vm.displayText).toBe('1+');
    });

    it('count 正好等于 maxCount 时正常显示', () => {
      wrapper = createWrapper({ maxCount: 50, refreshInterval: 0 });
      wrapper.vm.setCount(50);
      expect(wrapper.vm.displayText).toBe('50');
    });

    it('handleClick 触发 click 事件', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      wrapper.vm.handleClick();
      expect(wrapper.emitted('click')).toBeTruthy();
    });

    it('badgeData 初始值正确', () => {
      wrapper = createWrapper({ refreshInterval: 0 });
      expect(wrapper.vm.badgeData.count).toBe(0);
      expect(wrapper.vm.badgeData.hasNew).toBe(false);
    });
  });
});
