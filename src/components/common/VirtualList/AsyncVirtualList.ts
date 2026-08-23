/**
 * 虚拟列表组件 - 异步入口
 * @description 使用 defineAsyncComponent 实现虚拟列表的异步加载，用于代码分割和按需加载
 */
import { defineAsyncComponent } from 'vue';

const AsyncVirtualList = defineAsyncComponent({
  loader: () => import('./index.vue'),
  delay: 200,
  timeout: 10000,
  suspensible: false,
  onError: (err, retry, fail, attempts) => {
    console.error('[VirtualList] Failed to load:', err);
    if (attempts < 3) {
      retry();
    } else {
      fail();
    }
  }
});

export default AsyncVirtualList;
