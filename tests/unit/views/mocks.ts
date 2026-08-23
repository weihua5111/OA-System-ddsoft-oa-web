/**
 * Vitest 全局 Mock 配置
 * 为所有视图页面测试提供统一的 Mock 环境
 *
 * @author chenweihua
 */
import { vi } from 'vitest';

// ==================== 基础环境 Mock ====================

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Mock IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// ==================== API Mock ====================

vi.mock('@/service/request', () => ({
  request: vi.fn(),
  createRequest: vi.fn(),
}));

vi.mock('@/service/api/contract', () => ({
  fetchContractList: vi.fn(),
  fetchContractDetail: vi.fn(),
  fetchContractSave: vi.fn(),
  fetchContractUpdate: vi.fn(),
  fetchContractDelete: vi.fn(),
  fetchContractHomeStats: vi.fn(),
  fetchContractStatusStats: vi.fn(),
}));

vi.mock('@/service/api/workflow', () => ({
  fetchTodoTasks: vi.fn(),
  fetchDoneTasks: vi.fn(),
  fetchMyProcess: vi.fn(),
  fetchMyCC: vi.fn(),
  fetchCategoryInstTree: vi.fn(),
  fetchTaskCounts: vi.fn(),
  fetchWithdrawProcess: vi.fn(),
  fetchBackPrevStep: vi.fn(),
  fetchAddSign: vi.fn(),
  fetchAddSignTyped: vi.fn(),
  fetchUrgeProcess: vi.fn(),
  fetchDelegateTask: vi.fn(),
  fetchTransferTask: vi.fn(),
  fetchBackProcess: vi.fn(),
  fetchSubmitTask: vi.fn(),
}));

vi.mock('@/service/api/bi', () => ({
  fetchBiOverview: vi.fn(),
  fetchBiChartData: vi.fn(),
  fetchBiReportList: vi.fn(),
}));

vi.mock('@/service/api/recruit', () => ({
  fetchRecruitList: vi.fn(),
  fetchRecruitDetail: vi.fn(),
  fetchPostList: vi.fn(),
  fetchResumeList: vi.fn(),
}));

vi.mock('@/service/api/service', () => ({
  fetchServiceList: vi.fn(),
  fetchServiceDetail: vi.fn(),
  fetchPlatformList: vi.fn(),
}));

vi.mock('@/service/api/file', () => ({
  fetchFileList: vi.fn(),
  fetchFileDetail: vi.fn(),
  fetchUploadUrl: vi.fn(),
}));

vi.mock('@/service/api/library', () => ({
  fetchLibraryList: vi.fn(),
  fetchDocumentList: vi.fn(),
  fetchEbookList: vi.fn(),
}));

vi.mock('@/service/api/monitor', () => ({
  fetchOnlineUsers: vi.fn(),
  fetchCacheStats: vi.fn(),
  fetchServerMetrics: vi.fn(),
}));

vi.mock('@/service/api/personnel', () => ({
  fetchPersonnelList: vi.fn(),
  fetchPersonnelDetail: vi.fn(),
}));

vi.mock('@/service/api/product', () => ({
  fetchProductList: vi.fn(),
  fetchProductDetail: vi.fn(),
}));

// ==================== 路由 Mock ====================

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    go: vi.fn(),
    back: vi.fn(),
  }),
  useRoute: () => ({
    path: '/',
    name: 'home',
    params: {},
    query: {},
  }),
  RouterLink: {
    name: 'RouterLink',
    render: () => null,
  },
}));

// ==================== Store Mock ====================

vi.mock('pinia', () => ({
  createPinia: () => ({
    install: vi.fn(),
  }),
  defineStore: vi.fn(() => vi.fn()),
  storeToRefs: (store: any) => store,
}));

vi.mock('@/store', () => ({
  useAppStore: () => ({
    getDictData: vi.fn().mockResolvedValue([]),
  }),
  useUserStore: () => ({
    userInfo: {},
    token: 'mock-token',
  }),
}));

// ==================== UI 框架 Mock ====================

vi.mock('naive-ui', async () => {
  const actual = await vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    }),
    useDialog: () => ({
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    }),
    useNotification: () => ({
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    }),
    NCard: {
      name: 'NCard',
      props: ['bordered', 'hoverable', 'title'],
      emits: ['click'],
      template: '<div class="n-card" @click="$emit(\'click\')"><slot /></div>',
    },
    NGrid: {
      name: 'NGrid',
      props: ['cols', 'xGap', 'yGap'],
      template: '<div class="n-grid"><slot /></div>',
    },
    NGi: {
      name: 'NGi',
      props: ['span'],
      template: '<div class="n-gi"><slot /></div>',
    },
    NTabs: {
      name: 'NTabs',
      props: ['type', 'animated'],
      template: '<div class="n-tabs"><slot /></div>',
    },
    NTabPane: {
      name: 'NTabPane',
      props: ['name', 'tab'],
      template: '<div class="n-tab-pane"><slot /></div>',
    },
    NDataTable: {
      name: 'NDataTable',
      props: ['columns', 'data', 'pagination', 'loading'],
      template: '<div class="n-data-table"><slot /></div>',
    },
    NButton: {
      name: 'NButton',
      props: ['type', 'loading', 'disabled'],
      emits: ['click'],
      template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>',
    },
    NInput: {
      name: 'NInput',
      props: ['value', 'placeholder', 'disabled'],
      emits: ['update:value', 'keyup'],
      template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" />',
    },
    NIcon: {
      name: 'NIcon',
      props: ['component', 'size'],
      template: '<span class="n-icon"></span>',
    },
    NTag: {
      name: 'NTag',
      props: ['type', 'size'],
      template: '<span class="n-tag"><slot /></span>',
    },
    NEmpty: {
      name: 'NEmpty',
      props: ['description'],
      template: '<div class="n-empty">{{ description }}</div>',
    },
    NSpin: {
      name: 'NSpin',
      props: ['show'],
      template: '<div class="n-spin"><slot /></div>',
    },
    NResult: {
      name: 'NResult',
      props: ['status', 'title', 'description'],
      template: '<div class="n-result"></div>',
    },
    NSelect: {
      name: 'NSelect',
      props: ['value', 'options'],
      emits: ['update:value'],
      template: '<select class="n-select" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>',
    },
    NTree: {
      name: 'NTree',
      props: ['data', 'selectedKeys'],
      template: '<div class="n-tree"><slot /></div>',
    },
    NForm: {
      name: 'NForm',
      props: ['model'],
      template: '<form class="n-form"><slot /></form>',
    },
    NFormItem: {
      name: 'NFormItem',
      props: ['label'],
      template: '<div class="n-form-item"><label>{{ label }}</label><slot /></div>',
    },
    NModal: {
      name: 'NModal',
      props: ['show', 'preset'],
      emits: ['update:show'],
      template: '<div class="n-modal" v-if="show"><slot /></div>',
    },
    NPopconfirm: {
      name: 'NPopconfirm',
      template: '<div class="n-popconfirm"><slot /></div>',
    },
    NSpace: {
      name: 'NSpace',
      props: ['align', 'size', 'vertical'],
      template: '<div class="n-space"><slot /></div>',
    },
    NBadge: {
      name: 'NBadge',
      props: ['value', 'max', 'type'],
      template: '<span class="n-badge"><slot /></span>',
    },
    NDatePicker: {
      name: 'NDatePicker',
      props: ['value', 'type'],
      emits: ['update:value'],
      template: '<input class="n-date-picker" />',
    },
    NDropdown: {
      name: 'NDropdown',
      props: ['options', 'trigger'],
      template: '<div class="n-dropdown"><slot /></div>',
    },
    NInputNumber: {
      name: 'NInputNumber',
      props: ['value'],
      emits: ['update:value'],
      template: '<input class="n-input-number" type="number" />',
    },
  };
});

// ==================== i18n Mock ====================

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { value: 'zh-CN' },
  }),
}));

// ==================== 其他 Mock ====================

vi.mock('@/locales', () => ({
  $t: (key: string) => key,
}));

vi.mock('@vicons/ionicons5', () => ({
  DocumentTextOutline: { name: 'DocumentTextOutline' },
  ListOutline: { name: 'ListOutline' },
  AddOutline: { name: 'AddOutline' },
  StatsChartOutline: { name: 'StatsChartOutline' },
  CalendarOutline: { name: 'CalendarOutline' },
  ClockCircleOutlined: { name: 'ClockCircleOutlined' },
  CheckCircleOutlined: { name: 'CheckCircleOutlined' },
  ExclamationCircleOutlined: { name: 'ExclamationCircleOutlined' },
  EyeOutlined: { name: 'EyeOutlined' },
  MoreOutlined: { name: 'MoreOutlined' },
  SendOutlined: { name: 'SendOutlined' },
  UserAddOutlined: { name: 'UserAddOutlined' },
  UndoOutlined: { name: 'UndoOutlined' },
}));

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
vi.stubGlobal('localStorage', localStorageMock);

// Mock sessionStorage
const sessionStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
vi.stubGlobal('sessionStorage', sessionStorageMock);

// ==================== 导出测试工具函数 ====================

export const createMockResponse = <T>(data: T, code = 200, msg = 'success') => ({
  code,
  msg,
  data,
});

export const createPaginatedResponse = <T>(
  list: T[],
  total: number,
  pageNum = 1,
  pageSize = 20
) => ({
  code: 200,
  msg: 'success',
  data: {
    list,
    total,
    pageNum,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  },
});
