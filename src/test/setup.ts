// React JSX shim for classic JSX runtime (used when Fragment symbol is not present)
import { nextTick } from 'vue';
import { config } from '@vue/test-utils';
import { vi } from 'vitest';

const ReactShim = {
  Fragment: Symbol('Fragment'),
  createElement(type: string | symbol, props: Record<string, any> | null, ...children: any[]) {
    if (type === ReactShim.Fragment) {
      return { type, props: { ...props, children }, __v_isVNode: true };
    }
    return { type, props: props || {}, children, __v_isVNode: true };
  },
  isValidElement(obj: any) {
    return obj && obj.__v_isVNode === true;
  }
};
(globalThis as any).React = ReactShim;
(globalThis as any).React.createElement = ReactShim.createElement;
// Add commonly used JSX component aliases (NP = NPopover in Naive UI JSX)
(globalThis as any).NP = 'n-popover';

// Vue Test Utils 配置
config.global.config.warnHandler = () => null;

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
    dispatchEvent: vi.fn()
  }))
});

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn()
}));

// Mock IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn()
}));

// Mock HTMLCanvasElement（仅提供测试用到的 2D 上下文方法，整体经 unknown 收窄到真实重载签名）
HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
  fillRect: vi.fn(),
  clearRect: vi.fn(),
  getImageData: vi.fn(() => ({ data: [] })),
  putImageData: vi.fn(),
  createImageData: vi.fn(() => []),
  setTransform: vi.fn(),
  drawImage: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  closePath: vi.fn(),
  stroke: vi.fn(),
  fill: vi.fn(),
  translate: vi.fn(),
  scale: vi.fn(),
  rotate: vi.fn(),
  arc: vi.fn(),
  measureText: vi.fn(() => ({ width: 0 }))
})) as unknown as typeof HTMLCanvasElement.prototype.getContext;

// Mock nextTick for Vue 3
vi.mock('vue', async () => {
  const actual = await vi.importActual('vue');
  return {
    ...actual,
    nextTick: (fn?: () => void) => Promise.resolve().then(() => fn?.())
  };
});

// Mock axios
vi.mock('@/service/request', () => ({
  request: vi.fn(),
  createRequest: vi.fn()
}));

// Mock router
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    go: vi.fn(),
    back: vi.fn()
  }),
  useRoute: () => ({
    path: '/',
    name: 'home',
    params: {},
    query: {}
  }),
  RouterLink: {
    name: 'RouterLink',
    render: () => null
  }
}));

// Mock @/enum and @/sa/utils before importing @/store/plugins (hoisted before any imports)
vi.mock('@/enum', () => ({
  SetupStoreId: {
    Auth: 'auth',
    Route: 'route',
    Tab: 'tab',
    Theme: 'theme',
    App: 'app',
    Dict: 'dict',
    Notice: 'notice',
    Workflow: 'workflow',
    File: 'file',
    Im: 'im'
  }
}));
vi.mock('@sa/utils', () => ({
  jsonClone: (obj: unknown) => JSON.parse(JSON.stringify(obj))
}));

// Mock pinia - forward to real pinia, auto-register resetSetupStore plugin
vi.mock('pinia', async importOriginal => {
  const actual = await importOriginal<typeof import('pinia')>();
  const { resetSetupStore } = await import('@/store/plugins');
  const realCreatePinia = actual.createPinia;
  return {
    ...actual,
    createPinia: () => {
      const pinia = realCreatePinia();
      pinia.use(resetSetupStore);
      return pinia;
    },
    setActivePinia: actual.setActivePinia,
    getActivePinia: actual.getActivePinia
  };
});

// Mock ElMessage
vi.mock('element-plus', async () => {
  const actual = await vi.importActual('element-plus');
  return {
    ...actual,
    ElMessage: {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn()
    },
    ElMessageBox: {
      confirm: vi.fn(),
      alert: vi.fn(),
      prompt: vi.fn()
    }
  };
});

// Mock naive-ui (only provide useMessage, individual components resolved via unplugin-vue-components)
vi.mock('naive-ui', async () => {
  const actual = await vi.importActual<typeof import('naive-ui')>('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn()
    })
  };
});

// Mock performance
if (typeof performance !== 'undefined') {
  performance.mark = vi.fn();
  performance.measure = vi.fn();
  performance.getEntriesByType = vi.fn(() => []);
}

// Mock localStorage - 使用实际存储的Map来模拟真实行为
const localStorageStore = new Map<string, string>();
const localStorageMock = {
  getItem: vi.fn((key: string) => localStorageStore.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => localStorageStore.set(key, value)),
  removeItem: vi.fn((key: string) => localStorageStore.delete(key)),
  clear: vi.fn(() => localStorageStore.clear()),
  get length() {
    return localStorageStore.size;
  },
  key: vi.fn((index: number) => Array.from(localStorageStore.keys())[index] ?? null)
};
vi.stubGlobal('localStorage', localStorageMock);

// Mock sessionStorage
const sessionStorageStore = new Map<string, string>();
const sessionStorageMock = {
  getItem: vi.fn((key: string) => sessionStorageStore.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => sessionStorageStore.set(key, value)),
  removeItem: vi.fn((key: string) => sessionStorageStore.delete(key)),
  clear: vi.fn(() => sessionStorageStore.clear()),
  get length() {
    return sessionStorageStore.size;
  },
  key: vi.fn((index: number) => Array.from(sessionStorageStore.keys())[index] ?? null)
};
vi.stubGlobal('sessionStorage', sessionStorageMock);

// Mock document
HTMLDocument.prototype.querySelector = vi.fn();
HTMLDocument.prototype.querySelectorAll = vi.fn(() => []) as unknown as typeof HTMLDocument.prototype.querySelectorAll;
HTMLDocument.prototype.getElementById = vi.fn();
