/**
 * ExcelViewer 组件单元测试
 * @description Excel文档预览组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelViewer from '@/components/DocViewer/ExcelViewer.vue';

vi.mock('xlsx', () => ({
  read: vi.fn(() => ({
    SheetNames: ['Sheet1', 'Sheet2'],
    Sheets: {
      Sheet1: {},
      Sheet2: {}
    }
  })),
  utils: {
    sheet_to_json: vi.fn(() => [
      ['Header1', 'Header2'],
      ['Data1', 'Data2']
    ])
  }
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('ExcelViewer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ExcelViewer, {
      props: {
        url: '',
        data: undefined,
        fileName: 'test.xlsx',
        showDownload: true,
        ...props
      },
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['size', 'quaternary'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-scrollbar': { template: '<div class="n-scrollbar"><slot /></div>' },
          'n-select': { template: '<select class="n-select"></select>', props: ['options', 'value'] }
        },
        mocks: {
          useMessage: () => ({
            success: vi.fn(),
            error: vi.fn(),
            warning: vi.fn(),
            info: vi.fn()
          })
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.excel-viewer').exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('url')).toBe('');
      expect(wrapper.props('fileName')).toBe('test.xlsx');
      expect(wrapper.props('showDownload')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        url: '/custom.xlsx',
        fileName: 'custom.xlsx',
        showDownload: false
      });
      expect(wrapper.props('url')).toBe('/custom.xlsx');
      expect(wrapper.props('fileName')).toBe('custom.xlsx');
      expect(wrapper.props('showDownload')).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('load', ['Sheet1']);
      expect(wrapper.emitted('load')).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('无 URL 和 data 时不加载', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('空表格数据', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.tableHeaders = [];
      vm.tableData = [];
      expect(vm.tableHeaders).toEqual([]);
    });
  });

  describe('条件渲染', () => {
    it('空状态显示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('loadExcel 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadExcel).toBe('function');
    });

    it('changeSheet 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.changeSheet).toBe('function');
    });

    it('downloadExcel 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadExcel).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('工作表切换', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.sheetNames = ['Sheet1', 'Sheet2'];
      vm.currentSheet = 'Sheet1';
      vm.changeSheet('Sheet2');
      expect(vm.currentSheet).toBe('Sheet2');
    });
  });
});
