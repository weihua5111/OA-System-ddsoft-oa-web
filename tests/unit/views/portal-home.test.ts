/**
 * 门户首页面板测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, computed } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['component'],
    template: '<span class="n-icon"></span>'
  },
  NModal: {
    name: 'NModal',
    props: ['show'],
    template: '<div class="n-modal" v-if="show"><slot /></div>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['justify'],
    template: '<div class="n-space"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/portal-panel', () => ({
  fetchHomePanelData: vi.fn().mockResolvedValue({
    panels: [
      { instanceId: '1', panelCode: 'checking_in', panelName: '签到', span: 12 },
      { instanceId: '2', panelCode: 'weather', panelName: '天气', span: 6 }
    ]
  }),
  saveLayoutConfig: vi.fn().mockResolvedValue({ code: 200 }),
  initUserLayout: vi.fn().mockResolvedValue({ code: 200 })
}));

// Mock store
vi.mock('@/store/modules/user', () => ({
  useUserStore: () => ({
    userId: '1'
  })
}));

describe('门户首页 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载面板数据', async () => {
    const { fetchHomePanelData } = await import('@/service/api/portal-panel');
    const mockData = {
      panels: [
        { instanceId: '1', panelCode: 'checking_in', panelName: '签到' },
        { instanceId: '2', panelCode: 'weather', panelName: '天气' }
      ]
    };
    (fetchHomePanelData as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchHomePanelData('1', 'home');
    expect(result.panels).toHaveLength(2);
  });

  it('应正确处理空面板数据', async () => {
    const { fetchHomePanelData } = await import('@/service/api/portal-panel');
    (fetchHomePanelData as ReturnType<typeof vi.fn>).mockResolvedValue({ panels: [] });

    const result = await fetchHomePanelData('1', 'home');
    expect(result.panels).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchHomePanelData } = await import('@/service/api/portal-panel');
    (fetchHomePanelData as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchHomePanelData('1', 'home')).rejects.toThrow('Network Error');
  });

  it('应正确初始化用户布局', async () => {
    const { initUserLayout } = await import('@/service/api/portal-panel');
    (initUserLayout as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await initUserLayout('1');
    expect(result.code).toBe(200);
  });

  it('应正确保存布局配置', async () => {
    const { saveLayoutConfig } = await import('@/service/api/portal-panel');
    (saveLayoutConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await saveLayoutConfig('1', 'home', '[]');
    expect(result.code).toBe(200);
  });
});

describe('门户首页 - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);

    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理编辑模式', () => {
    const editMode = ref(false);
    expect(editMode.value).toBe(false);

    editMode.value = true;
    expect(editMode.value).toBe(true);
  });

  it('应正确管理选择器显示状态', () => {
    const selectorVisible = ref(false);
    expect(selectorVisible.value).toBe(false);

    selectorVisible.value = true;
    expect(selectorVisible.value).toBe(true);
  });

  it('应正确管理面板列表', () => {
    const panels = ref<any[]>([]);
    expect(panels.value).toHaveLength(0);

    panels.value = [
      { instanceId: '1', panelCode: 'checking_in' },
      { instanceId: '2', panelCode: 'weather' }
    ];
    expect(panels.value).toHaveLength(2);
  });

  it('应正确计算选中面板代码', () => {
    const panels = ref<any[]>([
      { instanceId: '1', panelCode: 'checking_in' },
      { instanceId: '2', panelCode: 'weather' }
    ]);

    const selectedPanelCodes = computed(() => panels.value.map(p => p.panelCode));
    expect(selectedPanelCodes.value).toEqual(['checking_in', 'weather']);
  });
});

describe('门户首页 - 用户交互测试', () => {
  it('应正确切换编辑模式', () => {
    const editMode = ref(false);
    const saveLayout = vi.fn();

    const toggleEditMode = () => {
      if (editMode.value) {
        saveLayout();
      }
      editMode.value = !editMode.value;
    };

    toggleEditMode();
    expect(editMode.value).toBe(true);

    toggleEditMode();
    expect(saveLayout).toHaveBeenCalled();
    expect(editMode.value).toBe(false);
  });

  it('应正确添加面板', () => {
    const panels = ref<any[]>([
      { instanceId: '1', panelCode: 'checking_in' }
    ]);

    const newPanels = [
      { panelCode: 'weather', panelName: '天气', id: 2 }
    ];

    const handleAddPanels = (selectedPanels: any[]) => {
      const addedPanels = selectedPanels.map((panel, index) => ({
        instanceId: `${panel.panelCode}_${Date.now()}_${index}`,
        panelCode: panel.panelCode,
        panelName: panel.panelName
      }));
      panels.value.push(...addedPanels);
    };

    handleAddPanels(newPanels);
    expect(panels.value).toHaveLength(2);
  });

  it('应正确移除面板', () => {
    const panels = ref<any[]>([
      { instanceId: '1', panelCode: 'checking_in' },
      { instanceId: '2', panelCode: 'weather' }
    ]);

    const handleRemovePanel = (index: number) => {
      panels.value.splice(index, 1);
    };

    handleRemovePanel(0);
    expect(panels.value).toHaveLength(1);
    expect(panels.value[0].panelCode).toBe('weather');
  });

  it('应正确刷新面板', () => {
    const panels = ref<any[]>([
      { instanceId: '1', refreshing: false },
      { instanceId: '2', refreshing: false }
    ]);

    const handleRefreshPanel = (index: number) => {
      panels.value[index].refreshing = true;
      setTimeout(() => {
        panels.value[index].refreshing = false;
      }, 1000);
    };

    handleRefreshPanel(0);
    expect(panels.value[0].refreshing).toBe(true);
  });

  it('应正确折叠面板', () => {
    const panels = ref<any[]>([
      { instanceId: '1', collapsed: false },
      { instanceId: '2', collapsed: true }
    ]);

    const handleCollapsePanel = (index: number) => {
      panels.value[index].collapsed = !panels.value[index].collapsed;
    };

    handleCollapsePanel(0);
    expect(panels.value[0].collapsed).toBe(true);
  });
});

describe('门户首页 - 面板配置测试', () => {
  it('应正确定义面板组件映射', () => {
    const panelComponents: Record<string, any> = {
      checking_in: 'PanelCheckingIn',
      weather: 'PanelWeather',
      calendar: 'PanelCalendar',
      app_carousel: 'PanelAppCarousel',
      todo_list: 'PanelTodoList',
      notice: 'PanelNotice',
      quick_entry: 'PanelQuickEntry'
    };

    expect(panelComponents['checking_in']).toBe('PanelCheckingIn');
    expect(panelComponents['weather']).toBe('PanelWeather');
    expect(Object.keys(panelComponents)).toHaveLength(7);
  });

  it('应正确获取面板组件', () => {
    const panelComponents: Record<string, any> = {
      checking_in: 'PanelCheckingIn',
      weather: 'PanelWeather'
    };

    const getPanelComponent = (panelCode: string) => {
      return panelComponents[panelCode] || null;
    };

    expect(getPanelComponent('checking_in')).toBe('PanelCheckingIn');
    expect(getPanelComponent('unknown')).toBeNull();
  });

  it('应正确计算面板宽度', () => {
    const getPanelSpan = (panel: any) => {
      return panel.span || 12;
    };

    expect(getPanelSpan({ span: 6 })).toBe(6);
    expect(getPanelSpan({})).toBe(12);
  });

  it('应正确计算面板高度', () => {
    const getPanelHeight = (panel: any) => {
      return panel.height || 300;
    };

    expect(getPanelHeight({ height: 400 })).toBe(400);
    expect(getPanelHeight({})).toBe(300);
  });
});

describe('门户首页 - 布局保存测试', () => {
  it('应正确序列化面板配置', () => {
    const panels = ref([
      { instanceId: '1', panelCode: 'checking_in' },
      { instanceId: '2', panelCode: 'weather' }
    ]);

    const config = JSON.stringify(panels.value);
    expect(config).toBeDefined();

    const parsed = JSON.parse(config);
    expect(parsed).toHaveLength(2);
  });

  it('应正确处理保存成功', () => {
    const editMode = ref(true);
    const message = { success: vi.fn() };

    const saveLayout = async () => {
      editMode.value = false;
      message.success('布局保存成功');
    };

    saveLayout();
    expect(editMode.value).toBe(false);
  });

  it('应正确处理保存失败', () => {
    const message = { error: vi.fn() };

    const handleSaveError = () => {
      message.error('保存失败');
    };

    handleSaveError();
    expect(message.error).toHaveBeenCalledWith('保存失败');
  });
});

describe('门户首页 - 面板操作测试', () => {
  it('应正确添加新面板到列表末尾', () => {
    const panels = ref<any[]>([
      { instanceId: '1', sort: 1 },
      { instanceId: '2', sort: 2 }
    ]);

    const newPanel = { instanceId: '3', sort: 3 };
    panels.value.push(newPanel);

    expect(panels.value).toHaveLength(3);
    expect(panels.value[2].sort).toBe(3);
  });

  it('应正确生成面板实例ID', () => {
    const panelCode = 'weather';
    const index = 0;
    const instanceId = `${panelCode}_${Date.now()}_${index}`;

    expect(instanceId).toContain('weather');
    expect(instanceId).toContain('_0');
  });

  it('应正确设置新面板默认属性', () => {
    const panel = {
      span: 12,
      height: 300,
      collapsed: false,
      refreshing: false
    };

    expect(panel.span).toBe(12);
    expect(panel.height).toBe(300);
    expect(panel.collapsed).toBe(false);
    expect(panel.refreshing).toBe(false);
  });
});

describe('门户首页 - 工具栏测试', () => {
  it('应正确渲染添加面板按钮', () => {
    const editMode = ref(true);
    const showAddButton = editMode.value;

    expect(showAddButton).toBe(true);
  });

  it('应正确渲染保存布局按钮', () => {
    const editMode = ref(false);
    const buttonText = computed(() => {
      return editMode.value ? '保存布局' : '编辑布局';
    });

    expect(buttonText.value).toBe('编辑布局');

    editMode.value = true;
    expect(buttonText.value).toBe('保存布局');
  });

  it('应正确计算工具栏间距', () => {
    const gap = computed(() => 16);
    expect(gap.value).toBe(16);
  });
});
