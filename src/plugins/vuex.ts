/**
 * FlowEngine Vuex-compatibility Store 插件
 * 提供 $store 全局接口，兼容旧jees-系统调用方式
 * 必须在 setupStore(app) 之后调用
 * @author chenweihua
 */
import type { Pinia } from 'pinia';

let piniaInstance: Pinia | null = null;
let systemDesignStore: any = null;
let msgStore: any = null;
let formDesignStore: any = null;

async function ensureStores() {
  if (systemDesignStore) return;

  const [systemModule, msgModule, formDesignModule] = await Promise.all([
    import('../store/modules/systemDesign'),
    import('../store/modules/msg'),
    import('../store/modules/formDesign')
  ]);

  systemDesignStore = systemModule.useSystemDesignStore();
  msgStore = msgModule.useMsgStore();
  formDesignStore = formDesignModule.useFormDesignStore();
}

function getStore(module: string) {
  if (module === 'systemDesign') return systemDesignStore;
  if (module === 'msg') return msgStore;
  if (module === 'formDesign') return formDesignStore;
  return null;
}

/**
 * 初始化兼容层 store（在 pinia 安装到 app 之后调用）
 * @param p pinia 实例
 */
export function setupVuexCompat(p: Pinia) {
  piniaInstance = p;
  // 异步预初始化 stores
  ensureStores().catch(e => console.error('[vuex-compat] Store init failed:', e));
  // 20261016-chenweihua：把兼容层挂到 window 上。
  // 原因：本文件从建档起就声明要「提供 $store 全局接口」，但 lazyProxy 此前只被 export、
  // 从未被任何地方注册，导致全项目所有 `(window as any).$store` 读取恒为 undefined。
  // IM 模块有 8 处这样的调用（监控页统计与强制重连、建群后刷新群列表、组织树切换 Tab、
  // 群弹窗操作、小助手状态读取），全部静默失效——不报错、点了没反应、统计恒为 0。
  // 模块外没有任何 $store 引用，所以这里只做挂载、不改动 store 结构与业务逻辑。
  (globalThis as any).$store = lazyProxy;
}

/** 获取已初始化的系统 store */
export async function getSystemDesignStore() {
  await ensureStores();
  return systemDesignStore;
}

/** 获取已初始化的消息 store */
export async function getMsgStore() {
  await ensureStores();
  return msgStore;
}

// ========== Lazy Proxy Store（兼容 Vuex 接口）==========

/**
 * 懒加载代理 store — 默认导出
 * 在首次 commit/dispatch 时自动初始化
 * 兼容 base-layout 的动态 import 模式
 */
const lazyProxy = {
  _ready: false,
  _initPromise: null as Promise<void> | null,

  async _ensure() {
    if (this._ready) return;
    if (!this._initPromise) {
      this._initPromise = ensureStores().then(() => {
        this._ready = true;
      });
    }
    await this._initPromise;
  },

  get state() {
    // 同步访问 state 时返回空对象（stores 尚未初始化）
    // 组件应通过 $store.commit / $store.dispatch 访问
    return {
      systemDesign: systemDesignStore?.$state ?? {},
      msg: msgStore?.$state ?? {},
      formDesign: formDesignStore?.$state ?? {}
    };
  },

  async commit(mutation: string, payload?: any) {
    await this._ensure();
    const [module, method] = mutation.split('/');
    const store = getStore(module);
    if (!store) {
      console.warn(`[vuex-compat] Unknown module: ${module}`);
      return;
    }
    if (typeof store[method] === 'function') {
      store[method](payload);
    } else {
      console.warn(`[vuex-compat] Unknown mutation: ${mutation}`);
    }
  },

  async dispatch(action: string, payload?: any) {
    await this._ensure();
    const [module, method] = action.split('/');
    const store = getStore(module);
    if (!store) {
      console.warn(`[vuex-compat] Unknown module: ${module}`);
      return Promise.resolve();
    }
    if (typeof store[method] === 'function') {
      return store[method](payload);
    }
    console.warn(`[vuex-compat] Unknown action: ${action}`);
    return Promise.resolve();
  },

  get getters() {
    return {
      systemDesign: systemDesignStore?.$state ?? {},
      msg: msgStore?.$state ?? {},
      formDesign: formDesignStore?.$state ?? {}
    };
  }
};

export default lazyProxy;
