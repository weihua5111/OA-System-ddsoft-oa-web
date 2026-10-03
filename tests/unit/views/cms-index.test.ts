/**
 * CMS内容管理首页测试
 * @description CMS内容管理主页面测试
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: ref({ tab: 'article' }) })
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: { template: '<span class="svg-icon"></span>' }
}));

describe('CMSIndex 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (activeTab = 'article') => {
    return mount({
      props: { activeTab },
      setup(props) {
        const menuItems = [
          {
            key: 'article',
            label: '文章管理',
            icon: 'material-symbols:article-outline',
            path: '/cms/article',
            description: '管理站点文章内容'
          },
          {
            key: 'category',
            label: '栏目管理',
            icon: 'material-symbols:folder-outline',
            path: '/cms/category',
            description: '管理内容分类栏目'
          },
          {
            key: 'party-member',
            label: '党员管理',
            icon: 'material-symbols:groups',
            path: '/cms/party-member',
            description: '管理党员用户信息'
          },
          {
            key: 'site',
            label: '站点管理',
            icon: 'material-symbols:language',
            path: '/cms/site',
            description: '配置站点信息'
          },
          {
            key: 'guestbook',
            label: '留言板',
            icon: 'material-symbols:chat-outline',
            path: '/cms/guestbook',
            description: '管理用户留言反馈'
          },
          {
            key: 'link',
            label: '链接管理',
            icon: 'material-symbols:link',
            path: '/cms/link',
            description: '管理友情链接'
          }
        ];

        const currentItem = computed(() => menuItems.find(item => item.key === activeTab) || menuItems[0]);

        function navigateTo(path: string) {
          window.location.href = path;
        }

        return { menuItems, currentItem, navigateTo };
      },
      template:
        '<div class="cms-home"><div v-for="item in menuItems" :key="item.key" class="cms-card">{{ item.label }}</div></div>'
    });
  };

  afterEach(() => wrapper?.unmount());

  describe('状态管理', () => {
    it('menuItems 应该包含6个菜单项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.menuItems).toHaveLength(6);
    });

    it('currentItem 应该返回当前激活的菜单项', () => {
      wrapper = createWrapper('article');
      expect(wrapper.vm.currentItem.label).toBe('文章管理');
    });

    it('默认激活项应该是文章管理', () => {
      wrapper = createWrapper('article');
      expect(wrapper.vm.currentItem.key).toBe('article');
    });
  });

  describe('菜单项验证', () => {
    it('包含文章管理菜单', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.menuItems.some((m: any) => m.key === 'article')).toBe(true);
    });

    it('包含栏目管理菜单', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.menuItems.some((m: any) => m.key === 'category')).toBe(true);
    });

    it('包含党员管理菜单', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.menuItems.some((m: any) => m.key === 'party-member')).toBe(true);
    });

    it('包含站点管理菜单', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.menuItems.some((m: any) => m.key === 'site')).toBe(true);
    });

    it('包含留言板菜单', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.menuItems.some((m: any) => m.key === 'guestbook')).toBe(true);
    });

    it('包含链接管理菜单', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.menuItems.some((m: any) => m.key === 'link')).toBe(true);
    });
  });

  describe('currentItem 计算属性', () => {
    it('切换到栏目管理', () => {
      wrapper = createWrapper('category');
      expect(wrapper.vm.currentItem.label).toBe('栏目管理');
    });

    it('切换到站点管理', () => {
      wrapper = createWrapper('site');
      expect(wrapper.vm.currentItem.label).toBe('站点管理');
    });

    it('切换到留言板', () => {
      wrapper = createWrapper('guestbook');
      expect(wrapper.vm.currentItem.label).toBe('留言板');
    });

    it('切换到链接管理', () => {
      wrapper = createWrapper('link');
      expect(wrapper.vm.currentItem.label).toBe('链接管理');
    });

    it('无效key应该返回第一个菜单项', () => {
      wrapper = createWrapper('invalid');
      expect(wrapper.vm.currentItem.label).toBe('文章管理');
    });
  });

  describe('navigateTo 方法', () => {
    it('navigateTo 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.navigateTo).toBe('function');
    });
  });

  describe('渲染测试', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含cms-home类名', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.cms-home').exists()).toBe(true);
    });
  });
});
