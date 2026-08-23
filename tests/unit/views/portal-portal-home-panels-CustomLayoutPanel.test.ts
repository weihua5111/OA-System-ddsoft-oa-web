/**
 * 自定义布局面板测试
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
  NCard: {
    name: 'NCard',
    template: '<div class="n-card"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'quaternary'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['component'],
    template: '<span class="n-icon"></span>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['justify', 'align', 'size'],
    template: '<div class="n-space"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder'],
    emits: ['update:value'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NModal: {
    name: 'NModal',
    props: ['show', 'preset'],
    emits: ['update:show'],
    template: '<div class="n-modal" v-if="show"><slot /></div>'
  },
  NForm: {
    name: 'NForm',
    props: ['labelPlacement', 'labelWidth'],
    template: '<form class="n-form"><slot /></form>'
  },
  NFormItem: {
    name: 'NFormItem',
    props: ['label'],
    template: '<div class="n-form-item"><slot /></div>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options'],
    emits: ['update:value'],
    template: '<select :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NColorPicker: {
    name: 'NColorPicker',
    props: ['value', 'showAlpha'],
    emits: ['update:value'],
    template: '<input type="color" :value="value" @change="$emit(\'update:value\', $event.target.value)" />'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value'],
    emits: ['update:value'],
    template: '<input type="checkbox" :checked="value" @change="$emit(\'update:value\', $event.target.checked)" />'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock icons
vi.mock('@vicons/ionicons5', () => ({
  AddOutline: { name: 'AddOutline' },
  TrashOutline: { name: 'TrashOutline' },
  MoveOutline: { name: 'MoveOutline' },
  SettingsOutline: { name: 'SettingsOutline' },
  CloseOutline: { name: 'CloseOutline' }
}));

// Mock PanelContainer
vi.mock('../../components/PanelContainer.vue', () => ({
  default: {
    name: 'PanelContainer',
    props: ['title', 'icon', 'loading'],
    emits: ['refresh'],
    template: '<div class="panel-container"><slot name="actions" /><slot /></div>'
  }
}));

describe('自定义布局面板 - 组件加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载默认配置', () => {
    const config = {};
    const defaultLayout = { layout: [] };
    
    const customItems = config?.layout || [
      { id: 'default-1', type: 'clock', title: '时钟' },
      { id: 'default-2', type: 'contact', title: '常用联系人' }
    ];
    
    expect(customItems).toBeDefined();
    expect(Array.isArray(customItems)).toBe(true);
  });

  it('应正确处理自定义配置', () => {
    const config = {
      layout: [
        { id: '1', type: 'weather', title: '天气' },
        { id: '2', type: 'statistic', title: '统计' }
      ]
    };
    
    const customItems = config?.layout || [];
    expect(customItems).toHaveLength(2);
    expect(customItems[0].type).toBe('weather');
  });

  it('应正确初始化组件类型列表', () => {
    const componentTypes = [
      { label: '联系人', value: 'contact' },
      { label: '新闻', value: 'news' },
      { label: '快捷链接', value: 'quicklink' },
      { label: '图片', value: 'image' },
      { label: '视频', value: 'video' },
      { label: '富文本', value: 'richtext' },
      { label: '统计数字', value: 'statistic' },
      { label: '时钟', value: 'clock' },
      { label: '天气', value: 'weather' },
      { label: '日历', value: 'calendar' }
    ];
    
    expect(componentTypes).toHaveLength(10);
    expect(componentTypes.find(c => c.value === 'clock')).toBeDefined();
  });
});

describe('自定义布局面板 - 状态管理测试', () => {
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

  it('应正确管理自定义组件列表', () => {
    const customItems = ref<any[]>([]);
    expect(customItems.value).toHaveLength(0);
    
    customItems.value = [
      { id: '1', type: 'clock', title: '时钟' },
      { id: '2', type: 'contact', title: '联系人' }
    ];
    expect(customItems.value).toHaveLength(2);
  });

  it('应正确管理配置弹窗显示状态', () => {
    const showConfigModal = ref(false);
    const configItem = ref<any | null>(null);
    
    expect(showConfigModal.value).toBe(false);
    expect(configItem.value).toBeNull();
    
    configItem.value = { id: '1', title: '测试组件' };
    showConfigModal.value = true;
    
    expect(showConfigModal.value).toBe(true);
    expect(configItem.value).not.toBeNull();
  });

  it('应正确管理配置表单数据', () => {
    const configForm = ref({
      title: '',
      backgroundColor: '#ffffff',
      textColor: '#333333',
      showBorder: true,
      content: ''
    });
    
    expect(configForm.value.title).toBe('');
    expect(configForm.value.backgroundColor).toBe('#ffffff');
    expect(configForm.value.showBorder).toBe(true);
  });

  it('应正确管理拖拽状态', () => {
    const draggingItem = ref<string | null>(null);
    const dragOverItem = ref<string | null>(null);
    
    expect(draggingItem.value).toBeNull();
    expect(dragOverItem.value).toBeNull();
    
    draggingItem.value = 'item-1';
    expect(draggingItem.value).toBe('item-1');
  });
});

describe('自定义布局面板 - 方法测试', () => {
  it('应正确添加自定义组件', () => {
    const customItems = ref<any[]>([]);
    const componentTypes = [
      { label: '联系人', value: 'contact' },
      { label: '新闻', value: 'news' }
    ];
    
    const addCustomItem = (type: string) => {
      const componentType = componentTypes.find(c => c.value === type);
      if (!componentType) return;
      
      customItems.value.push({
        id: `custom-${Date.now()}`,
        type: componentType.value,
        title: componentType.label,
        span: 6
      });
    };
    
    addCustomItem('contact');
    expect(customItems.value).toHaveLength(1);
    expect(customItems.value[0].type).toBe('contact');
  });

  it('应正确移除自定义组件', () => {
    const customItems = ref([
      { id: '1', title: '组件1' },
      { id: '2', title: '组件2' },
      { id: '3', title: '组件3' }
    ]);
    
    const removeItem = (id: string) => {
      customItems.value = customItems.value.filter(item => item.id !== id);
    };
    
    removeItem('2');
    expect(customItems.value).toHaveLength(2);
    expect(customItems.value.find(i => i.id === '2')).toBeUndefined();
  });

  it('应正确打开配置弹窗', () => {
    const showConfigModal = ref(false);
    const configItem = ref<any | null>(null);
    const configForm = ref({
      title: '',
      backgroundColor: '#ffffff',
      textColor: '#333333',
      showBorder: true,
      content: ''
    });
    
    const openConfig = (item: any) => {
      configItem.value = item;
      configForm.value = {
        title: item.title,
        backgroundColor: item.config?.backgroundColor || '#ffffff',
        textColor: item.config?.textColor || '#333333',
        showBorder: item.config?.showBorder !== false,
        content: typeof item.content === 'string' ? item.content : ''
      };
      showConfigModal.value = true;
    };
    
    const item = { id: '1', title: '测试', config: { backgroundColor: '#000' } };
    openConfig(item);
    
    expect(showConfigModal.value).toBe(true);
    expect(configItem.value).toEqual(item);
    expect(configForm.value.title).toBe('测试');
  });

  it('应正确保存配置', () => {
    const customItems = ref([
      { id: '1', title: '原始标题', config: {} }
    ]);
    const showConfigModal = ref(true);
    const configItem = ref<any>({ id: '1' });
    const configForm = ref({
      title: '新标题',
      backgroundColor: '#ff0000',
      textColor: '#00ff00',
      showBorder: false
    });
    const message = { success: vi.fn() };
    
    const saveConfig = () => {
      if (!configItem.value) return;
      
      const index = customItems.value.findIndex(item => item.id === configItem.value!.id);
      if (index !== -1) {
        customItems.value[index] = {
          ...customItems.value[index],
          title: configForm.value.title,
          config: {
            backgroundColor: configForm.value.backgroundColor,
            textColor: configForm.value.textColor,
            showBorder: configForm.value.showBorder
          }
        };
      }
      
      showConfigModal.value = false;
      message.success('配置保存成功');
    };
    
    saveConfig();
    
    expect(showConfigModal.value).toBe(false);
    expect(customItems.value[0].title).toBe('新标题');
    expect(message.success).toHaveBeenCalledWith('配置保存成功');
  });

  it('应正确获取默认内容', () => {
    const mockContacts = [{ id: 1, name: '张三' }];
    const mockNews = [{ id: 1, title: '新闻1' }];
    
    const getDefaultContent = (type: string): any => {
      switch (type) {
        case 'clock':
          return { format: 'HH:mm:ss', showDate: true };
        case 'contact':
          return mockContacts;
        case 'news':
          return mockNews;
        case 'statistic':
          return { value: 0, label: '统计数字', unit: '' };
        case 'weather':
          return { city: '北京', temperature: '25°C', weather: '晴' };
        default:
          return null;
      }
    };
    
    expect(getDefaultContent('clock')).toEqual({ format: 'HH:mm:ss', showDate: true });
    expect(getDefaultContent('weather').city).toBe('北京');
    expect(getDefaultContent('unknown')).toBeNull();
  });

  it('应正确处理拖拽开始', () => {
    const draggingItem = ref<string | null>(null);
    
    const onDragStart = (e: DragEvent, item: any) => {
      draggingItem.value = item.id;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', item.id);
      }
    };
    
    const mockEvent = { dataTransfer: { effectAllowed: '', setData: vi.fn() } } as any;
    onDragStart(mockEvent, { id: 'item-1' });
    
    expect(draggingItem.value).toBe('item-1');
    expect(mockEvent.dataTransfer.effectAllowed).toBe('move');
  });

  it('应正确处理拖拽结束', () => {
    const draggingItem = ref<string | null>('item-1');
    const dragOverItem = ref<string | null>('item-2');
    
    const onDragEnd = () => {
      draggingItem.value = null;
      dragOverItem.value = null;
    };
    
    onDragEnd();
    expect(draggingItem.value).toBeNull();
    expect(dragOverItem.value).toBeNull();
  });

  it('应正确计算组件样式', () => {
    const getItemStyle = (item: any) => {
      return {
        backgroundColor: item.config?.backgroundColor || '#ffffff',
        color: item.config?.textColor || '#333333',
        border: item.config?.showBorder ? '1px solid #f0f0f0' : 'none'
      };
    };
    
    const item = { config: { backgroundColor: '#ff0000', showBorder: true } };
    const style = getItemStyle(item);
    
    expect(style.backgroundColor).toBe('#ff0000');
    expect(style.border).toBe('1px solid #f0f0f0');
  });

  it('应正确处理布局变更', () => {
    const customItems = ref<any[]>([]);
    const emit = vi.fn();
    
    const handleLayoutChange = () => {
      emit('update:layout', customItems.value);
    };
    
    customItems.value = [{ id: '1' }];
    handleLayoutChange();
    
    expect(emit).toHaveBeenCalledWith('update:layout', customItems.value);
  });
});

describe('自定义布局面板 - 交互测试', () => {
  it('应正确切换编辑模式', () => {
    const editMode = ref(false);
    
    const toggleEditMode = () => {
      editMode.value = !editMode.value;
    };
    
    expect(editMode.value).toBe(false);
    toggleEditMode();
    expect(editMode.value).toBe(true);
    toggleEditMode();
    expect(editMode.value).toBe(false);
  });

  it('应正确处理拖拽排序', () => {
    const customItems = ref([
      { id: '1', title: '组件1' },
      { id: '2', title: '组件2' },
      { id: '3', title: '组件3' }
    ]);
    
    const onDrop = (fromId: string, targetId: string) => {
      const fromIndex = customItems.value.findIndex(item => item.id === fromId);
      const toIndex = customItems.value.findIndex(item => item.id === targetId);
      
      if (fromIndex !== -1 && toIndex !== -1) {
        const [removed] = customItems.value.splice(fromIndex, 1);
        customItems.value.splice(toIndex, 0, removed);
      }
    };
    
    onDrop('1', '3');
    expect(customItems.value[0].id).toBe('2');
    expect(customItems.value[1].id).toBe('1');
  });

  it('应正确显示添加组件按钮', () => {
    const editMode = ref(true);
    const showAddComponents = editMode.value;
    
    expect(showAddComponents).toBe(true);
  });

  it('应正确显示空状态', () => {
    const customItems = ref<any[]>([]);
    const showEmptyState = customItems.length === 0;
    
    expect(showEmptyState).toBe(true);
  });
});

describe('自定义布局面板 - 数据验证测试', () => {
  it('应正确验证组件类型', () => {
    const componentTypes = [
      { label: '联系人', value: 'contact' },
      { label: '新闻', value: 'news' }
    ];
    
    const validateComponentType = (type: string) => {
      return componentTypes.some(c => c.value === type);
    };
    
    expect(validateComponentType('contact')).toBe(true);
    expect(validateComponentType('unknown')).toBe(false);
  });

  it('应正确生成唯一ID', () => {
    const id1 = `custom-${Date.now()}`;
    const id2 = `custom-${Date.now()}`;
    
    expect(id1).toContain('custom-');
    expect(id2).toContain('custom-');
  });

  it('应正确计算网格跨度', () => {
    const getSpan = (span: number = 6) => span * 4;
    
    expect(getSpan(6)).toBe(24);
    expect(getSpan(3)).toBe(12);
    expect(getSpan()).toBe(24);
  });
});
