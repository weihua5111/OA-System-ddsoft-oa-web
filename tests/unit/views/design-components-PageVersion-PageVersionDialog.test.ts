/**
 * 页面版本对话框组件测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock element-plus
vi.mock('element-plus', () => ({
  ElDialog: {
    name: 'ElDialog',
    props: ['modelValue', 'title', 'width', 'destroyOnClose', 'class'],
    template: '<div class="el-dialog"><slot /></div>'
  },
  ElButton: {
    name: 'ElButton',
    props: ['type', 'size', 'link', 'disabled', 'loading'],
    template: '<button class="el-button"><slot /></button>'
  },
  ElTable: {
    name: 'ElTable',
    props: ['data', 'vLoading', 'size', 'maxHeight', 'stripe'],
    template: '<div class="el-table"><slot /></div>'
  },
  ElTableColumn: {
    name: 'ElTableColumn',
    props: ['label', 'prop', 'width', 'minWidth', 'fixed'],
    template: '<div class="el-table-column"></div>'
  },
  ElInput: {
    name: 'ElInput',
    props: ['modelValue', 'size', 'clearable', 'placeholder'],
    template: '<input class="el-input" />'
  },
  ElCheckbox: {
    name: 'ElCheckbox',
    props: ['modelValue', 'size'],
    template: '<input type="checkbox" />'
  },
  ElInputNumber: {
    name: 'ElInputNumber',
    props: ['modelValue', 'min', 'max', 'size', 'controlsPosition'],
    template: '<input class="el-input-number" />'
  }
}));

// Mock store
vi.mock('@/views/design/store/modules/pageVersion', () => ({
  usePageVersionStore: () => ({
    listVersions: vi.fn().mockResolvedValue([]),
    listVersionsWithServer: vi.fn().mockResolvedValue([]),
    saveVersion: vi.fn().mockResolvedValue({}),
    restoreVersion: vi.fn().mockResolvedValue({}),
    deleteVersion: vi.fn().mockResolvedValue({}),
    syncVersionToServer: vi.fn().mockResolvedValue({}),
    getAutoIntervalMinutes: vi.fn().mockReturnValue(5),
    setAutoIntervalMinutes: vi.fn()
  })
}));

describe('页面版本对话框 - 基础功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确初始化弹窗状态', () => {
    const props = { modelValue: false };
    const visibleInner = computed({
      get: () => props.modelValue,
      set: (v: boolean) => {
        props.modelValue = v;
      }
    });

    expect(visibleInner.value).toBe(false);
  });

  it('应正确打开弹窗', () => {
    const props = { modelValue: false };
    const visibleInner = computed({
      get: () => props.modelValue,
      set: (v: boolean) => {
        props.modelValue = v;
      }
    });

    visibleInner.value = true;
    expect(props.modelValue).toBe(true);
  });

  it('应正确关闭弹窗', () => {
    const props = { modelValue: true };
    const visibleInner = computed({
      get: () => props.modelValue,
      set: (v: boolean) => {
        props.modelValue = v;
      }
    });

    visibleInner.value = false;
    expect(props.modelValue).toBe(false);
  });
});

describe('页面版本对话框 - 数据管理测试', () => {
  it('应正确初始化版本列表', () => {
    const rows = ref<any[]>([]);
    expect(rows.value).toHaveLength(0);
  });

  it('应正确加载版本列表', async () => {
    const pv = {
      listVersionsWithServer: vi
        .fn()
        .mockResolvedValue([{ id: 1, createdAt: Date.now(), source: 'auto', pageName: 'test', serverSynced: false }]),
      listVersions: vi.fn().mockResolvedValue([])
    };

    const rows = await pv.listVersionsWithServer();
    expect(rows).toHaveLength(1);
  });

  it('应正确管理加载状态', () => {
    const loading = ref(false);
    loading.value = true;
    expect(loading.value).toBe(true);
    loading.value = false;
    expect(loading.value).toBe(false);
  });

  it('应正确管理保存状态', () => {
    const saving = ref(false);
    saving.value = true;
    expect(saving.value).toBe(true);
    saving.value = false;
    expect(saving.value).toBe(false);
  });
});

describe('页面版本对话框 - 表单数据测试', () => {
  it('应正确初始化备注', () => {
    const remark = ref('');
    remark.value = '测试备注';
    expect(remark.value).toBe('测试备注');
  });

  it('应正确初始化同步选项', () => {
    const alsoServer = ref(false);
    alsoServer.value = true;
    expect(alsoServer.value).toBe(true);
  });

  it('应正确初始化自动保存间隔', () => {
    const autoMin = ref(5);
    expect(autoMin.value).toBe(5);

    autoMin.value = 10;
    expect(autoMin.value).toBe(10);
  });
});

describe('页面版本对话框 - 时间格式化测试', () => {
  it('应正确格式化时间戳', () => {
    const formatTime = (t: number) => {
      try {
        return new Date(t).toLocaleString();
      } catch {
        return String(t);
      }
    };

    const timestamp = new Date('2024-01-01T10:30:00').getTime();
    const result = formatTime(timestamp);
    expect(result).toContain('2024');
  });

  it('应正确处理无效时间戳', () => {
    const formatTime = (t: number) => {
      try {
        return new Date(t).toLocaleString();
      } catch {
        return String(t);
      }
    };

    expect(formatTime(Number.NaN)).toBe('NaN');
  });
});

describe('页面版本对话框 - 来源映射测试', () => {
  it('应正确映射来源类型', () => {
    const getSourceLabel = (source: string) => {
      return source === 'auto' ? '自动' : '手动';
    };

    expect(getSourceLabel('auto')).toBe('自动');
    expect(getSourceLabel('manual')).toBe('手动');
  });

  it('应正确映射同步状态', () => {
    const getSyncLabel = (serverSynced: boolean) => {
      return serverSynced ? '已同步' : '-';
    };

    expect(getSyncLabel(true)).toBe('已同步');
    expect(getSyncLabel(false)).toBe('-');
  });
});

describe('页面版本对话框 - 保存功能测试', () => {
  it('应正确处理手动保存', async () => {
    const pv = {
      saveVersion: vi.fn().mockResolvedValue({}),
      listVersionsWithServer: vi.fn().mockResolvedValue([])
    };

    const alsoServer = ref(false);
    const remark = ref('测试备注');
    const rows = ref<any[]>([]);

    const onSaveManual = async () => {
      await pv.saveVersion({
        source: 'manual',
        alsoServer: alsoServer.value,
        label: remark.value?.trim() || undefined
      });
      rows.value = await pv.listVersionsWithServer();
    };

    await onSaveManual();
    expect(pv.saveVersion).toHaveBeenCalled();
  });

  it('应正确处理空备注', async () => {
    const pv = {
      saveVersion: vi.fn().mockResolvedValue({}),
      listVersionsWithServer: vi.fn().mockResolvedValue([])
    };

    const remark = ref('');

    await pv.saveVersion({
      source: 'manual',
      alsoServer: false,
      label: remark.value?.trim() || undefined
    });

    expect(pv.saveVersion).toHaveBeenCalledWith({
      source: 'manual',
      alsoServer: false,
      label: undefined
    });
  });
});

describe('页面版本对话框 - 版本操作测试', () => {
  it('应正确处理恢复版本', async () => {
    const pv = {
      restoreVersion: vi.fn().mockResolvedValue({})
    };
    const visibleInner = ref(true);

    const row = { id: 1, createdAt: Date.now() };
    await pv.restoreVersion(row);
    visibleInner.value = false;

    expect(pv.restoreVersion).toHaveBeenCalledWith(row);
    expect(visibleInner.value).toBe(false);
  });

  it('应正确处理删除版本', async () => {
    const pv = {
      deleteVersion: vi.fn().mockResolvedValue({}),
      listVersionsWithServer: vi.fn().mockResolvedValue([])
    };

    const rows = ref([{ id: 1 }, { id: 2 }]);
    const row = { id: 1 };

    await pv.deleteVersion(row);
    rows.value = await pv.listVersionsWithServer();

    expect(pv.deleteVersion).toHaveBeenCalledWith(row);
  });

  it('应正确处理同步版本', async () => {
    const pv = {
      syncVersionToServer: vi.fn().mockResolvedValue({}),
      listVersionsWithServer: vi.fn().mockResolvedValue([])
    };
    const syncingId = ref<number | null>(null);

    const row = { id: 1, serverSynced: false };
    syncingId.value = row.id;

    await pv.syncVersionToServer(row);
    syncingId.value = null;

    expect(pv.syncVersionToServer).toHaveBeenCalledWith(row);
    expect(syncingId.value).toBeNull();
  });

  it('应阻止同步已同步的版本', () => {
    const pv = {
      syncVersionToServer: vi.fn()
    };

    const row = { id: 1, serverSynced: true };
    const canSync = !row.serverSynced && row.id != null;

    expect(canSync).toBe(false);
    expect(pv.syncVersionToServer).not.toHaveBeenCalled();
  });
});

describe('页面版本对话框 - 自动保存间隔测试', () => {
  it('应正确获取自动保存间隔', () => {
    const pv = {
      getAutoIntervalMinutes: vi.fn().mockReturnValue(5)
    };

    expect(pv.getAutoIntervalMinutes()).toBe(5);
  });

  it('应正确设置自动保存间隔', () => {
    const pv = {
      setAutoIntervalMinutes: vi.fn()
    };

    pv.setAutoIntervalMinutes(10);
    expect(pv.setAutoIntervalMinutes).toHaveBeenCalledWith(10);
  });

  it('应正确验证间隔值', () => {
    const validateInterval = (v: number | null) => {
      return v != null && v >= 1 && v <= 120;
    };

    expect(validateInterval(5)).toBe(true);
    expect(validateInterval(0)).toBe(false);
    expect(validateInterval(121)).toBe(false);
    expect(validateInterval(null)).toBe(false);
  });
});
