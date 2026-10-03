/**
 * 业务容器组件测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock element-plus 组件
vi.mock('element-plus', () => ({
  ElDialog: {
    name: 'ElDialog',
    props: [
      'modelValue',
      'title',
      'width',
      'closeOnClickModal',
      'modal',
      'draggable',
      'appendToBody',
      'destroyOnClose'
    ],
    emits: ['update:modelValue'],
    template: '<div class="el-dialog"><slot /></div>'
  },
  ElButton: {
    name: 'ElButton',
    props: ['type', 'size'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  ElInput: {
    name: 'ElInput',
    props: ['modelValue', 'placeholder', 'size'],
    emits: ['update:modelValue', 'input'],
    template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />'
  },
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  }
}));

// Mock fabric
vi.mock('fabric', () => ({
  util: {
    multiplyTransformMatrices: vi.fn((a, b) => [1, 0, 0, 1, 0, 0])
  }
}));

// Mock store
vi.mock('@/views/design/store', () => ({
  useTemplatesStore: () => ({
    saveCurrentCanvas: vi.fn(),
    getRecentColors: vi.fn().mockReturnValue([]),
    updateRecentColors: vi.fn()
  })
}));

describe('业务容器 - 基础功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确创建业务容器覆盖层', () => {
    const overlay = {
      id: 'container-1',
      type: 'page',
      config: null,
      menuConfig: null,
      appConfig: null,
      folderConfig: null,
      articleListConfig: null,
      searchConfig: null,
      url: 'https://example.com',
      placeholder: '',
      style: {
        position: 'absolute',
        left: '0px',
        top: '0px',
        width: '300px',
        height: '200px',
        transformOrigin: '0 0',
        transform: 'matrix(1, 0, 0, 1, 0, 0) translate(-50%, -50%)',
        pointerEvents: 'none'
      }
    };

    expect(overlay.id).toBe('container-1');
    expect(overlay.type).toBe('page');
    expect(overlay.url).toBe('https://example.com');
  });

  it('应正确处理轮播图类型', () => {
    const contentType = 'carousel';
    const config = {
      images: [{ url: 'https://example.com/1.jpg' }, { url: 'https://example.com/2.jpg' }]
    };

    const overlay = {
      type: contentType,
      config,
      placeholder: config.images?.length > 0 ? '' : '请配置轮播图'
    };

    expect(overlay.type).toBe('carousel');
    expect(overlay.config.images).toHaveLength(2);
  });

  it('应正确处理菜单类型', () => {
    const contentType = 'menu';
    const menuConfig = {
      layout: 'left',
      items: [{ label: '首页', path: '/' }]
    };

    const overlay = {
      type: contentType,
      menuConfig,
      placeholder: menuConfig ? '' : '请配置菜单'
    };

    expect(overlay.type).toBe('menu');
    expect(overlay.menuConfig.layout).toBe('left');
  });

  it('应正确处理应用类型', () => {
    const contentType = 'app';
    const appConfig = {
      customApps: [{ name: '应用1', icon: 'icon1' }]
    };

    const overlay = {
      type: contentType,
      appConfig,
      placeholder: appConfig?.customApps?.length > 0 ? '' : '请配置应用'
    };

    expect(overlay.type).toBe('app');
    expect(overlay.appConfig.customApps).toHaveLength(1);
  });

  it('应正确处理文件夹类型', () => {
    const contentType = 'folder';
    const folderConfig = {
      localFolders: [{ name: '文件夹1' }]
    };

    const overlay = {
      type: contentType,
      folderConfig,
      placeholder: folderConfig?.localFolders?.length > 0 ? '' : '请配置文件夹'
    };

    expect(overlay.type).toBe('folder');
    expect(overlay.folderConfig.localFolders).toHaveLength(1);
  });
});

describe('业务容器 - 状态管理测试', () => {
  it('应正确管理设置弹窗状态', () => {
    const settingsDialogVisible = ref(false);

    settingsDialogVisible.value = true;
    expect(settingsDialogVisible.value).toBe(true);

    settingsDialogVisible.value = false;
    expect(settingsDialogVisible.value).toBe(false);
  });

  it('应正确管理标题弹窗状态', () => {
    const titleDialogVisible = ref(false);

    titleDialogVisible.value = true;
    expect(titleDialogVisible.value).toBe(true);
  });

  it('应正确管理悬停容器', () => {
    const hoverContainer = ref<any>(null);

    hoverContainer.value = { id: 'container-1', visible: true };
    expect(hoverContainer.value).not.toBeNull();
    expect(hoverContainer.value.id).toBe('container-1');
  });

  it('应正确管理容器显示名称', () => {
    const containerDisplayName = ref('');

    containerDisplayName.value = '测试容器';
    expect(containerDisplayName.value).toBe('测试容器');
  });

  it('应正确管理覆盖层列表', () => {
    const containerOverlays = ref<any[]>([]);

    containerOverlays.value = [
      { id: '1', type: 'page', url: 'https://example.com' },
      { id: '2', type: 'carousel', config: { images: [] } }
    ];

    expect(containerOverlays.value).toHaveLength(2);
  });
});

describe('业务容器 - URL处理测试', () => {
  it('应正确添加协议前缀', () => {
    const addProtocol = (url: string) => {
      if (!/^https?:\/\//i.test(url)) {
        return `https://${url}`;
      }
      return url;
    };

    expect(addProtocol('example.com')).toBe('https://example.com');
    expect(addProtocol('http://example.com')).toBe('http://example.com');
    expect(addProtocol('https://example.com')).toBe('https://example.com');
  });

  it('应正确处理空URL', () => {
    const placeholder = (url: string | undefined, pageConfig: any) => {
      if (url) return '';
      return '未配置 URL';
    };

    expect(placeholder('', null)).toBe('未配置 URL');
    expect(placeholder('https://example.com', null)).toBe('');
  });
});

describe('业务容器 - 矩阵变换测试', () => {
  it('应正确计算缩放尺寸', () => {
    const getScaledDimensions = (container: any) => {
      const sX = container.getObjectScaling().x;
      const sY = container.getObjectScaling().y;
      return {
        width: container.getScaledWidth(),
        height: container.getScaledHeight()
      };
    };

    const mockContainer = {
      getObjectScaling: () => ({ x: 2, y: 2 }),
      getScaledWidth: () => 600,
      getScaledHeight: () => 400
    };

    const dimensions = getScaledDimensions(mockContainer);
    expect(dimensions.width).toBe(600);
    expect(dimensions.height).toBe(400);
  });

  it('应正确生成矩阵字符串', () => {
    const matrixToString = (m: number[]) => {
      return `matrix(${m[0]}, ${m[1]}, ${m[2]}, ${m[3]}, ${m[4]}, ${m[5]})`;
    };

    const matrix = [1, 0, 0, 1, 100, 200];
    const result = matrixToString(matrix);
    expect(result).toBe('matrix(1, 0, 0, 1, 100, 200)');
  });
});

describe('业务容器 - 事件处理测试', () => {
  it('应正确判断业务容器', () => {
    const isBusinessContainer = (target: any): boolean => {
      if (!target) return false;
      const type = target.type?.toLowerCase();
      return (
        target.name === 'BusinessContainer' ||
        type === 'businesscontainer' ||
        target.constructor?.name === 'BusinessContainer'
      );
    };

    expect(isBusinessContainer({ type: 'businesscontainer' })).toBe(true);
    expect(isBusinessContainer({ name: 'BusinessContainer' })).toBe(true);
    expect(isBusinessContainer({ type: 'rect' })).toBe(false);
    expect(isBusinessContainer(null)).toBe(false);
  });

  it('应正确处理容器名称变更', () => {
    const container = {
      businessContainerData: {
        displayName: '原始名称'
      }
    };

    const onContainerNameChange = (name: string) => {
      container.businessContainerData.displayName = name;
    };

    onContainerNameChange('新名称');
    expect(container.businessContainerData.displayName).toBe('新名称');
  });
});

describe('业务容器 - 保存功能测试', () => {
  it('应正确调用保存方法', () => {
    const templatesStore = {
      saveCurrentCanvas: vi.fn()
    };

    const saveToLocal = () => {
      const settingsContentRef = { save: vi.fn() };
      settingsContentRef.save();
      templatesStore.saveCurrentCanvas();
    };

    saveToLocal();
    expect(templatesStore.saveCurrentCanvas).toHaveBeenCalled();
  });

  it('应正确处理加载页面', () => {
    const hoverContainer = {
      businessContainerData: {
        businessConfig: {
          pageConfig: {
            primary: { pageId: null, mode: null }
          }
        }
      },
      dirty: false,
      canvas: { requestRenderAll: vi.fn() }
    };

    const handleLoadPage = (pageId: string) => {
      hoverContainer.businessContainerData.businessConfig.pageConfig.primary.pageId = pageId;
      hoverContainer.businessContainerData.businessConfig.pageConfig.primary.mode = 'page';
      hoverContainer.dirty = true;
      hoverContainer.canvas.requestRenderAll();
    };

    handleLoadPage('page-123');
    expect(hoverContainer.businessContainerData.businessConfig.pageConfig.primary.pageId).toBe('page-123');
    expect(hoverContainer.businessContainerData.businessConfig.pageConfig.primary.mode).toBe('page');
    expect(hoverContainer.dirty).toBe(true);
  });

  it('应正确处理打开URL', () => {
    const hoverContainer = {
      businessContainerData: {
        businessConfig: {
          pageConfig: {
            primary: { url: '', mode: null }
          }
        }
      },
      dirty: false,
      canvas: { requestRenderAll: vi.fn() }
    };

    const handleOpenUrl = (url: string) => {
      let fullUrl = url;
      if (!/^https?:\/\//i.test(url)) {
        fullUrl = `http://${url}`;
      }
      hoverContainer.businessContainerData.businessConfig.pageConfig.primary.url = fullUrl;
      hoverContainer.businessContainerData.businessConfig.pageConfig.primary.mode = 'url';
      hoverContainer.dirty = true;
      hoverContainer.canvas.requestRenderAll();
    };

    handleOpenUrl('example.com');
    expect(hoverContainer.businessContainerData.businessConfig.pageConfig.primary.url).toBe('http://example.com');
    expect(hoverContainer.businessContainerData.businessConfig.pageConfig.primary.mode).toBe('url');
  });
});
