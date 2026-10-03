/**
 * useSaveOptimizer - 保存性能优化 Hook
 *
 * 20260321-开发-提供保存优化的集合接口：
 *
 * 背景说明（本模块不修改的功能）：
 * - 不修改现有 Store 保存逻辑
 * - 不修改现有 API 调用
 * - 本模块提供可选的性能增强
 *
 * 核心功能：
 * 1. 增量保存 - 仅保存变化的部件
 * 2. Web Worker 序列化 - 避免主线程阻塞
 * 3. 批量节流 - 合并频繁保存请求
 * 4. 离线队列 - 网络不佳时的请求暂存
 *
 * 使用方式：100% 不改变现有功能级别！
 * ```typescript
 * // 在组件中引入
 * import { useSaveOptimizer } from '@/views/design/hooks/useSaveOptimizer'
 *
 * // 使用 hooks
 * const {
 *   optimizer,
 *   cachePageData,
 *   calculateDiff,
 *   enable,
 *   disable
 * } = useSaveOptimizer()
 *
 * // 启用优化
 * enable()
 *
 * // 缓存当前页面数据（用于差异比较）
 * cachePageData(currentPage)
 *
 * // 获取差异（用于决定是全量还是增量保存）
 * const diff = calculateDiff(currentPage, newData)
 * ```
 */
import { computed, onUnmounted, ref } from 'vue';
import type { SaveOptimizer, SaveOptimizerConfig } from '@/views/design/app/SaveOptimizer';
import { disposeSaveOptimizer, initSaveOptimizer } from '@/views/design/app/SaveOptimizer';

/**
 * 20260321-开发-useSaveOptimizer 组合式函数
 *
 * 提供保存优化的 Vue 响应式接口 */
export function useSaveOptimizer(config?: SaveOptimizerConfig) {
  /** 20260321-开发-优化器实例 */
  const optimizer = ref<SaveOptimizer | null>(null);

  /** 20260321-开发-是否已初始化 */
  const initialized = ref(false);

  /** 20260321-开发-是否已启用 */
  const enabled = ref(false);

  /** 20260321-开发-初始化优化器 */
  const init = () => {
    if (initialized.value) return;

    // 20260321-开发-创建优化器实例
    optimizer.value = initSaveOptimizer({
      batchInterval: config?.batchInterval ?? 500,
      diffThreshold: config?.diffThreshold ?? 0.3,
      enableWorkerSerialization: config?.enableWorkerSerialization ?? true,
      enableDiffSave: config?.enableDiffSave ?? true,
      offlineQueueMaxSize: config?.offlineQueueMaxSize ?? 50,
      cacheMaxSize: config?.cacheMaxSize ?? 100
    });

    initialized.value = true;

    console.log('[useSaveOptimizer] 初始化完成');
  };

  /** 20260321-开发-启用优化 */
  const enable = () => {
    if (!optimizer.value) {
      init();
    }
    optimizer.value?.enable();
    enabled.value = true;
  };

  /** 20260321-开发-禁用优化 */
  const disable = () => {
    optimizer.value?.disable();
    enabled.value = false;
  };

  /** 20260321-开发-缓存页面数据 */
  const cachePageData = (pageId: string, data: any) => {
    optimizer.value?.cachePageData(pageId, data);
  };

  /** 20260321-开发-计算差异 */
  const calculateDiff = (pageId: string, newData: any) => {
    return (
      optimizer.value?.calculateDiff(pageId, newData) || {
        hasDiff: true,
        added: [],
        updated: [],
        deleted: []
      }
    );
  };

  /** 20260321-开发-记录变化 */
  const recordChange = (
    pageId: string,
    elementId: string,
    type: 'add' | 'update' | 'delete' | 'move' | 'resize' | 'rotate',
    before?: any,
    after?: any,
    index?: number
  ) => {
    optimizer.value?.recordChange(pageId, elementId, type, before, after, index);
  };

  /** 20260321-开发-使用 Worker 序列化 */
  const serializeWithWorker = async (data: any): Promise<string> => {
    if (!optimizer.value) {
      // 20260321-开发-无优化器时使用原始方法
      return JSON.stringify(data);
    }
    return optimizer.value.serializeWithWorker(data);
  };

  /** 20260321-开发-清理缓存 */
  const clearCache = (pageId?: string) => {
    optimizer.value?.clearPageCache(pageId);
  };

  /** 20260321-开发-获取统计 */
  const getStats = () => {
    return optimizer.value?.getStats() || null;
  };

  /** 20260321-开发-打印统计 */
  const logStats = () => {
    optimizer.value?.setDebug(true);
  };

  /** 20260321-开发-销毁 */
  const dispose = () => {
    if (optimizer.value) {
      optimizer.value.dispose();
      optimizer.value = null;
    }
    initialized.value = false;
    enabled.value = false;
  };

  /** 20260321-开发-组件卸载时自动销毁 */
  onUnmounted(() => {
    dispose();
  });

  return {
    optimizer: computed(() => optimizer.value),
    initialized,
    enabled,
    init,
    enable,
    disable,
    cachePageData,
    calculateDiff,
    recordChange,
    serializeWithWorker,
    clearCache,
    getStats,
    logStats,
    dispose
  };
}

/**
 * 20260321-开发-创建全局保存优化器（单例）
 *
 * 适用于需要在多个组件间共享优化器实例的场景 */
let globalOptimizer: SaveOptimizer | null = null;

/**
 * 20260321-开发-初始化全局优化器 */
export function initGlobalSaveOptimizer(config?: SaveOptimizerConfig): SaveOptimizer {
  if (globalOptimizer) {
    globalOptimizer.dispose();
  }
  globalOptimizer = initSaveOptimizer(config);
  return globalOptimizer;
}

/**
 * 20260321-开发-获取全局优化器 */
export function getGlobalSaveOptimizer(): SaveOptimizer | null {
  return globalOptimizer;
}

/**
 * 20260321-开发-销毁全局优化器 */
export function disposeGlobalSaveOptimizer(): void {
  if (globalOptimizer) {
    globalOptimizer.dispose();
    globalOptimizer = null;
  }
}

/**
 * 20260321-开发-差异保存辅助函数
 *
 * 20260321-开发-这是一个便捷函数，用于在现有保存逻辑中添加差异保存能力
 * 不修改原有保存逻辑，只在保存前检查是否可使用差异保存
 *
 * @param currentData - 当前页面数据
 * @param newData - 新的页面数据
 * @param optimizer - 优化器实例
 * @returns 差异保存所需的最小数据 */
export function prepareDiffSave(
  pageId: string,
  currentData: any,
  newData: any,
  optimizer: SaveOptimizer | null
): {
  /** 是否使用差异保存 */
  useDiff: boolean;
  /** 保存数据 */
  data: any;
  /** 差异信息 */
  diff: {
    added: number;
    updated: number;
    deleted: number;
    total: number;
  };
} {
  // 20260321-开发-检查优化器是否可用
  if (!optimizer) {
    return {
      useDiff: false,
      data: newData,
      diff: { added: 0, updated: 0, deleted: 0, total: 0 }
    };
  }

  // 20260321-开发-计算差异
  const diffResult = optimizer.calculateDiff(pageId, newData);

  if (!diffResult.hasDiff) {
    // 20260321-开发-无差异，无需保存
    return {
      useDiff: true,
      data: null,
      diff: {
        added: diffResult.added.length,
        updated: diffResult.updated.length,
        deleted: diffResult.deleted.length,
        total: diffResult.added.length + diffResult.updated.length + diffResult.deleted.length
      }
    };
  }

  // 20260321-开发-检查是否应使用差异保存
  const diff = {
    added: diffResult.added.length,
    updated: diffResult.updated.length,
    deleted: diffResult.deleted.length,
    total: diffResult.added.length + diffResult.updated.length + diffResult.deleted.length
  };

  // 20260321-开发-如果变化太多，使用全量保存
  if (diffResult.fullData) {
    return {
      useDiff: false,
      data: diffResult.fullData,
      diff
    };
  }

  // 20260321-开发-使用差异保存
  return {
    useDiff: true,
    data: diffResult,
    diff
  };
}

/**
 * 20260321-开发-Worker 序列化辅助函数
 *
 * 20260321-开发-便捷函数，用于在现有序列化逻辑中使用 Worker
 *
 * @param data - 要序列化的数据
 * @param optimizer - 优化器实例
 * @returns 序列化后的 JSON 字符串 */
export async function serializeData(data: any, optimizer: SaveOptimizer | null): Promise<string> {
  if (!optimizer) {
    return JSON.stringify(data);
  }
  return optimizer.serializeWithWorker(data);
}
