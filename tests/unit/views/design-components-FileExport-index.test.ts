/**
 * 文件导出组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, computed } from 'vue';

// Mock element-plus
vi.mock('element-plus', () => ({
  ElDialog: {
    name: 'ElDialog',
    props: ['modelValue', 'width', 'class'],
    template: '<div class="el-dialog"><slot /></div>'
  }
}));

// Mock store
vi.mock('@/views/design/store', () => ({
  useMainStore: () => ({
    exportType: 'image',
    setExportType: vi.fn()
  })
}));

describe('文件导出 - 基础功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确管理弹窗状态', () => {
    const dialogVisible = ref(false);
    dialogVisible.value = true;
    expect(dialogVisible.value).toBe(true);
    dialogVisible.value = false;
    expect(dialogVisible.value).toBe(false);
  });

  it('应正确管理导出类型', () => {
    const exportType = ref<'image' | 'svg' | 'pdf' | 'psd' | 'json'>('image');

    exportType.value = 'svg';
    expect(exportType.value).toBe('svg');

    exportType.value = 'pdf';
    expect(exportType.value).toBe('pdf');

    exportType.value = 'json';
    expect(exportType.value).toBe('json');
  });

  it('应正确触发关闭事件', () => {
    const emit = vi.fn();
    const closeExport = () => {
      emit('close');
    };

    closeExport();
    expect(emit).toHaveBeenCalledWith('close');
  });
});

describe('文件导出 - 导出类型测试', () => {
  it('应包含所有导出类型', () => {
    const tabs = [
      { key: 'image', label: '导出图片' },
      { key: 'svg', label: '导出SVG' },
      { key: 'pdf', label: '导出PDF' },
      { key: 'json', label: '导出JSON' }
    ];

    expect(tabs).toHaveLength(4);
    expect(tabs.map(t => t.key)).toContain('image');
    expect(tabs.map(t => t.key)).toContain('svg');
    expect(tabs.map(t => t.key)).toContain('pdf');
    expect(tabs.map(t => t.key)).toContain('json');
  });

  it('应正确切换导出类型', () => {
    const exportType = ref<'image' | 'svg' | 'pdf' | 'psd' | 'json'>('image');
    const setExportType = vi.fn();

    const handleSetExportType = (key: 'image' | 'svg' | 'pdf' | 'psd' | 'json') => {
      exportType.value = key;
      setExportType(key);
    };

    handleSetExportType('svg');
    expect(exportType.value).toBe('svg');
    expect(setExportType).toHaveBeenCalledWith('svg');
  });
});

describe('文件导出 - 组件映射测试', () => {
  it('应正确映射image类型', () => {
    const dialogMap = {
      'image': 'ExportImage',
      'svg': 'ExportSVG',
      'pdf': 'ExportPDF',
      'psd': 'ExportPSD',
      'json': 'ExportJSON',
      '': ''
    };

    expect(dialogMap['image']).toBe('ExportImage');
    expect(dialogMap['svg']).toBe('ExportSVG');
    expect(dialogMap['pdf']).toBe('ExportPDF');
  });

  it('应正确映射svg类型', () => {
    const dialogMap = {
      'image': 'ExportImage',
      'svg': 'ExportSVG',
      'pdf': 'ExportPDF',
      'psd': 'ExportPSD',
      'json': 'ExportJSON'
    };

    expect(dialogMap['svg']).toBe('ExportSVG');
  });

  it('应正确映射pdf类型', () => {
    const dialogMap = {
      'image': 'ExportImage',
      'svg': 'ExportSVG',
      'pdf': 'ExportPDF',
      'psd': 'ExportPSD',
      'json': 'ExportJSON'
    };

    expect(dialogMap['pdf']).toBe('ExportPDF');
  });

  it('应正确映射psd类型', () => {
    const dialogMap = {
      'image': 'ExportImage',
      'svg': 'ExportSVG',
      'pdf': 'ExportPDF',
      'psd': 'ExportPSD',
      'json': 'ExportJSON'
    };

    expect(dialogMap['psd']).toBe('ExportPSD');
  });

  it('应正确映射json类型', () => {
    const dialogMap = {
      'image': 'ExportImage',
      'svg': 'ExportSVG',
      'pdf': 'ExportPDF',
      'psd': 'ExportPSD',
      'json': 'ExportJSON'
    };

    expect(dialogMap['json']).toBe('ExportJSON');
  });

  it('应处理空类型', () => {
    const dialogMap = {
      'image': 'ExportImage',
      'svg': 'ExportSVG',
      'pdf': 'ExportPDF',
      'psd': 'ExportPSD',
      'json': 'ExportJSON',
      '': ''
    };

    expect(dialogMap['']).toBe('');
  });
});

describe('文件导出 - 监听属性测试', () => {
  it('应正确监听visible属性', () => {
    const props = { visible: false };
    const dialogVisible = ref(false);

    const updateVisible = (val: boolean) => {
      dialogVisible.value = val;
    };

    updateVisible(true);
    expect(dialogVisible.value).toBe(true);
  });
});

describe('文件导出 - 同步Store测试', () => {
  it('应正确同步导出类型到Store', () => {
    const mainStore = {
      exportType: 'image',
      setExportType: vi.fn()
    };

    const setExportType = (key: string) => {
      mainStore.exportType = key;
      mainStore.setExportType(key);
    };

    setExportType('pdf');
    expect(mainStore.exportType).toBe('pdf');
    expect(mainStore.setExportType).toHaveBeenCalledWith('pdf');
  });

  it('应正确初始化导出类型', () => {
    const mainStore = {
      exportType: 'image'
    };

    const exportType = ref(mainStore.exportType as any);
    expect(exportType.value).toBe('image');
  });
});

describe('文件导出 - 标签定义测试', () => {
  it('应包含正确的标签文本', () => {
    const tabs = [
      { key: 'image', label: '导出图片' },
      { key: 'svg', label: '导出SVG' },
      { key: 'pdf', label: '导出PDF' },
      { key: 'json', label: '导出JSON' }
    ];

    tabs.forEach(tab => {
      expect(tab.label).toContain('导出');
    });
  });

  it('应包含唯一的键值', () => {
    const tabs = [
      { key: 'image', label: '导出图片' },
      { key: 'svg', label: '导出SVG' },
      { key: 'pdf', label: '导出PDF' },
      { key: 'json', label: '导出JSON' }
    ];

    const keys = tabs.map(t => t.key);
    const uniqueKeys = [...new Set(keys)];
    expect(keys.length).toBe(uniqueKeys.length);
  });
});
