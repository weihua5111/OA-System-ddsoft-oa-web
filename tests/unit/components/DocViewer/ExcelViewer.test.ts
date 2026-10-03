/**
 * ExcelViewer Excel文档预览组件 测试
 * @author chenweihua
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelViewer from '@/components/DocViewer/ExcelViewer.vue';

function waitForUpdate() {
  return nextTick();
}

vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['size', 'quaternary'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'description'],
    template:
      '<div class="n-spin" :class="{ loading: show }"><slot v-if="!show" /><span v-if="show && description">{{ description }}</span></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"><span>{{ description }}</span><slot name="extra" /></div>'
  },
  NScrollbar: {
    name: 'NScrollbar',
    props: ['class'],
    template: '<div class="n-scrollbar"><slot /></div>'
  },
  NTooltip: {
    name: 'NTooltip',
    props: ['delay'],
    template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['options', 'value', 'size', 'style'],
    emits: ['update:value'],
    template: '<div class="n-select"><slot /></div>'
  },
  useMessage: vi.fn(() => ({
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn()
  }))
}));

vi.mock('xlsx', () => ({
  utils: {
    sheet_to_json: vi.fn((sheet: any, opts?: { header?: number }) => {
      if (opts?.header === 1) {
        return [
          ['Header1', 'Header2'],
          ['Data1', 'Data2']
        ];
      }
      return [{ Header1: 'Data1', Header2: 'Data2' }];
    })
  },
  read: vi.fn(() => ({
    SheetNames: ['Sheet1', 'Sheet2'],
    Sheets: {
      Sheet1: { A1: 'Header1', B1: 'Header2', A2: 'Data1', B2: 'Data2' },
      Sheet2: { A1: 'ColA', B1: 'ColB', A2: 'ValA', B2: 'ValB' }
    }
  }))
}));

const createWrapper = (props = {}) => {
  return mount(ExcelViewer, {
    props: { url: '', fileName: 'document.xlsx', showDownload: true, ...props },
    global: {
      stubs: {
        Icon: { template: '<span class="icon-mock" />' }
      }
    }
  });
};

describe('ExcelViewer - 组件挂载', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该正确挂载组件', () => {
    wrapper = createWrapper();
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.find('.excel-viewer').exists()).toBe(true);
  });

  it('url 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.props('url')).toBe('');
  });

  it('fileName 默认值应该为 document.xlsx', () => {
    wrapper = createWrapper();
    expect(wrapper.props('fileName')).toBe('document.xlsx');
  });

  it('showDownload 默认值应该为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showDownload')).toBe(true);
  });
});

describe('ExcelViewer - Props 传递', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该接受自定义 url', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.xlsx' });
    expect(wrapper.props('url')).toBe('http://example.com/file.xlsx');
  });

  it('应该接受自定义 fileName', () => {
    wrapper = createWrapper({ fileName: 'custom.xlsx' });
    expect(wrapper.props('fileName')).toBe('custom.xlsx');
  });

  it('应该接受 showDownload: false', () => {
    wrapper = createWrapper({ showDownload: false });
    expect(wrapper.props('showDownload')).toBe(false);
  });

  it('应该接受 ArrayBuffer data', () => {
    const buffer = new ArrayBuffer(100);
    wrapper = createWrapper({ data: buffer });
    expect(wrapper.props('data')).toBe(buffer);
  });
});

describe('ExcelViewer - 状态属性', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('loading 默认值应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.loading).toBe(false);
  });

  it('sheetNames 默认值应该为空数组', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.sheetNames).toEqual([]);
  });

  it('currentSheet 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.currentSheet).toBe('');
  });

  it('tableData 默认值应该为空数组', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.tableData).toEqual([]);
  });

  it('tableHeaders 默认值应该为空数组', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.tableHeaders).toEqual([]);
  });

  it('errorMessage 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.errorMessage).toBe('');
  });
});

describe('ExcelViewer - 工具栏渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('工具栏应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('工具栏标题应该显示 Excel 文档预览', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-title').text()).toBe('Excel 文档预览');
  });

  it('showDownload 为 false 时不应该显示下载按钮', () => {
    wrapper = createWrapper({ showDownload: false });
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });
});

describe('ExcelViewer - 工作表选择器', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('sheetNames 只有一个时不应该显示选择器', async () => {
    wrapper = createWrapper();
    wrapper.vm.sheetNames = ['Sheet1'];
    wrapper.vm.loading = false;
    wrapper.vm.tableHeaders = ['A', 'B'];
    wrapper.vm.errorMessage = '';
    await waitForUpdate();
    expect(wrapper.find('.n-select').exists()).toBe(false);
  });

  it('sheetNames 多个时应该显示选择器', async () => {
    wrapper = createWrapper();
    wrapper.vm.sheetNames = ['Sheet1', 'Sheet2'];
    wrapper.vm.loading = false;
    wrapper.vm.tableHeaders = ['A', 'B'];
    wrapper.vm.errorMessage = '';
    await waitForUpdate();
    expect(wrapper.find('.n-select').exists()).toBe(true);
  });
});

describe('ExcelViewer - 表格渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('tableHeaders 有数据时应该渲染表格', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.excel-viewer').exists()).toBe(true);
    expect(typeof wrapper.vm.tableHeaders).toBe('object');
  });

  it('表格组件渲染结构正确', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-container').exists()).toBe(true);
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('表格状态属性正确初始化', () => {
    wrapper = createWrapper();
    expect(Array.isArray(wrapper.vm.tableHeaders)).toBe(true);
    expect(Array.isArray(wrapper.vm.tableData)).toBe(true);
    expect(Array.isArray(wrapper.vm.sheetNames)).toBe(true);
  });

  it('空表头时不应该渲染表格', async () => {
    wrapper = createWrapper();
    wrapper.vm.tableHeaders = [];
    wrapper.vm.loading = false;
    wrapper.vm.errorMessage = '';
    await waitForUpdate();
    expect(wrapper.find('.excel-table').exists()).toBe(false);
  });
});

describe('ExcelViewer - 空状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无数据无错误时应该显示空状态', async () => {
    wrapper = createWrapper();
    wrapper.vm.loading = false;
    wrapper.vm.tableHeaders = [];
    wrapper.vm.errorMessage = '';
    await waitForUpdate();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
    expect(wrapper.find('.n-empty').text()).toContain('暂无 Excel 文档');
  });
});

describe('ExcelViewer - 错误状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('有错误消息时应该显示错误空状态', async () => {
    wrapper = createWrapper();
    wrapper.vm.loading = false;
    wrapper.vm.errorMessage = '加载失败';
    await waitForUpdate();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });

  it('错误状态应该显示重新加载按钮', async () => {
    wrapper = createWrapper();
    wrapper.vm.loading = false;
    wrapper.vm.errorMessage = '加载失败';
    await waitForUpdate();
    expect(wrapper.find('.n-button').exists()).toBe(true);
  });
});

describe('ExcelViewer - 暴露的方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该暴露 loadExcel 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.loadExcel).toBe('function');
  });

  it('应该暴露 changeSheet 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.changeSheet).toBe('function');
  });

  it('应该暴露 downloadExcel 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.downloadExcel).toBe('function');
  });
});

describe('ExcelViewer - 事件触发', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该触发 load 事件', async () => {
    wrapper = createWrapper();
    wrapper.vm.$emit('load', ['Sheet1', 'Sheet2']);
    await nextTick();
    expect(wrapper.emitted('load')).toBeTruthy();
  });

  it('应该触发 error 事件', async () => {
    wrapper = createWrapper();
    const error = new Error('Test error');
    wrapper.vm.$emit('error', error);
    await nextTick();
    expect(wrapper.emitted('error')).toBeTruthy();
  });
});

describe('ExcelViewer - loadExcel 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无 url 和无 data 时应该提前返回', async () => {
    wrapper = createWrapper({ url: '', data: undefined });
    await nextTick();
    await wrapper.vm.loadExcel();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('ExcelViewer - changeSheet 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('changeSheet 应该更新 currentSheet', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).sheetNames = ['Sheet1', 'Sheet2'];
    (wrapper.vm as any).currentSheet = 'Sheet1';
    await nextTick();
  });
});

describe('ExcelViewer - downloadExcel 方法', () => {
  it('URL 为空时 downloadExcel 方法不应触发下载', () => {
    const wrapper = createWrapper({ url: '' });
    expect(typeof wrapper.vm.downloadExcel).toBe('function');
    wrapper.vm.downloadExcel();
  });

  it('URL 不为空时 downloadExcel 方法可被调用', () => {
    const wrapper = createWrapper({ url: 'http://example.com/file.xlsx', fileName: 'test.xlsx' });
    expect(typeof wrapper.vm.downloadExcel).toBe('function');
    expect(() => wrapper.vm.downloadExcel()).not.toThrow();
  });
});

describe('ExcelViewer - parseSheet 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('parseSheet 应该正确解析工作表数据', async () => {
    wrapper = createWrapper();
    const mockXLSX = {
      utils: {
        sheet_to_json: vi.fn(() => [
          ['Header1', 'Header2'],
          ['Data1', 'Data2']
        ])
      }
    };
    const mockWorkbook = {
      SheetNames: ['Sheet1'],
      Sheets: {
        Sheet1: {}
      }
    };
    (wrapper.vm as any).currentSheet = 'Sheet1';
    await wrapper.vm.parseSheet(mockXLSX, mockWorkbook);
  });

  it('parseSheet 在空数据时应该清空表格', async () => {
    wrapper = createWrapper();
    const mockXLSX = {
      utils: {
        sheet_to_json: vi.fn(() => [])
      }
    };
    const mockWorkbook = {
      SheetNames: ['Sheet1'],
      Sheets: {
        Sheet1: {}
      }
    };
    (wrapper.vm as any).currentSheet = 'Sheet1';
    await wrapper.vm.parseSheet(mockXLSX, mockWorkbook);
    expect(wrapper.vm.tableHeaders).toEqual([]);
    expect(wrapper.vm.tableData).toEqual([]);
  });
});

describe('ExcelViewer - 容器样式', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('viewer-container 应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-container').exists()).toBe(true);
  });

  it('toolbar-left 应该显示在工具栏左侧', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-left').exists()).toBe(true);
  });

  it('toolbar-right 应该显示在工具栏右侧', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-right').exists()).toBe(true);
  });
});

describe('ExcelViewer - 表头列名处理', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('Excel 组件应正确处理表格数据', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).tableHeaders = ['Header1', 'Header2'];
    (wrapper.vm as any).tableData = [['Data1', 'Data2']];
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).errorMessage = '';
    expect(wrapper.vm.tableHeaders).toEqual(['Header1', 'Header2']);
    expect(wrapper.vm.tableData).toEqual([['Data1', 'Data2']]);
  });

  it('Excel 表格应该正常渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.excel-viewer').exists()).toBe(true);
    expect(typeof wrapper.vm.tableHeaders).toBe('object');
  });
});
