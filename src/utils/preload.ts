/**
 * 设计器模块预加载工具
 * 在浏览器空闲时预加载设计器资源，提升打开速度
 */
import { performanceMonitor } from './performance';

/**
 * 预加载设计器模块
 * 在浏览器空闲时加载，不影响主页面性能
 */
export async function preloadDesignerModule() {
  // 检查是否已经预加载过
  if (window.__DESIGNER_PRELOADED__) {
    console.log('[预加载] 设计器模块已预加载，跳过');
    return;
  }

  const startTime = performance.now();

  try {
    console.log('[预加载] 开始预加载设计器模块...');
    performanceMonitor.start('设计器模块预加载');

    // 使用 requestIdleCallback 在浏览器空闲时预加载
    if ('requestIdleCallback' in window) {
      await new Promise<void>(resolve => {
        requestIdleCallback(
          async () => {
            try {
              await loadDesignerModules();
              resolve();
            } catch (error) {
              console.warn('[预加载] 模块加载失败:', error);
              resolve(); // 失败也继续，不影响主功能
            }
          },
          { timeout: 3000 }
        ); // 3秒后强制执行，避免一直不执行
      });
    } else {
      // 降级方案：直接加载
      await loadDesignerModules();
    }

    const duration = performance.now() - startTime;
    performanceMonitor.end('设计器模块预加载');
    console.log(`[预加载] 设计器模块预加载完成，耗时: ${duration.toFixed(0)}ms`);
  } catch (error) {
    console.error('[预加载] 预加载过程异常:', error);
    performanceMonitor.end('设计器模块预加载');
    // 标记为未预加载，下次可以重试
    window.__DESIGNER_PRELOADED__ = false;
  }
}

/**
 * 加载设计器关键模块
 */
async function loadDesignerModules() {
  console.log('[预加载] 开始加载设计器模块...');

  const moduleStartTime = performance.now();

  // 并行加载关键模块
  await Promise.all([
    // 设计器核心组件
    import('@/views/design/views/Editor/computer.vue').catch(err => {
      console.warn('[预加载] computer.vue 加载失败:', err);
    }),
    import('@/views/design/views/Editor/mobile.vue').catch(err => {
      console.warn('[预加载] mobile.vue 加载失败:', err);
    }),

    // 设计器插件
    import('@/views/design/plugins/component').catch(err => {
      console.warn('[预加载] component 插件加载失败:', err);
    }),
    import('@/views/design/plugins/directive').catch(err => {
      console.warn('[预加载] directive 插件加载失败:', err);
    }),

    // 设计器图标
    import('@/plugins/designIcons').catch(err => {
      console.warn('[预加载] designIcons 加载失败:', err);
    }),

    // 设计器 Store
    import('@/store').catch(err => {
      console.warn('[预加载] store 加载失败:', err);
    }),

    // 20260913-性能优化：预加载设计器 API 和数据模块
    import('@/views/design/api/design').catch(err => {
      console.warn('[预加载] design API 加载失败:', err);
    }),
    import('@/views/design/store/modules/template').catch(err => {
      console.warn('[预加载] template store 加载失败:', err);
    })
  ]);

  const moduleDuration = performance.now() - moduleStartTime;
  console.log(`[预加载] 设计器模块加载完成，耗时: ${moduleDuration.toFixed(0)}ms`);

  // 20260913-性能优化：预加载完成后设置全局标记
  window.__DESIGNER_PRELOADED__ = true;
}

/**
 * 预加载设计器数据
 * 预先加载设计数据API，减少打开时的等待时间
 */
export async function preloadDesignerData(projectId?: string) {
  if (window.__DESIGNER_DATA_PRELOADED__) {
    console.log('[预加载] 设计器数据已预加载，跳过');
    return;
  }

  const startTime = performance.now();

  try {
    console.log('[预加载] 开始预加载设计器数据...');
    performanceMonitor.start('设计器数据预加载', { projectId });

    // 预加载 getDesignData API
    const { getDesignData } = await import('@/views/design/api/design');
    const response = await getDesignData(projectId);

    // 缓存数据到全局变量
    if (response && response.data) {
      window.__DESIGNER_DATA_CACHE__ = response.data;
      window.__DESIGNER_DATA_PRELOADED__ = true;
    }

    const duration = performance.now() - startTime;
    performanceMonitor.end('设计器数据预加载');
    console.log(`[预加载] 设计器数据预加载完成，耗时: ${duration.toFixed(0)}ms`);
  } catch (error) {
    console.warn('[预加载] 设计器数据预加载失败:', error);
    performanceMonitor.end('设计器数据预加载');
    window.__DESIGNER_DATA_PRELOADED__ = false;
  }
}

// 扩展 Window 接口
declare global {
  interface Window {
    __DESIGNER_PRELOADED__?: boolean;
    __DESIGNER_DATA_PRELOADED__?: boolean;
    __DESIGNER_DATA_CACHE__?: any;
  }
}
