<script setup lang="ts">
/**
 * 子树错误边界：后代渲染/生命周期异常时降级展示，避免整页白屏。
 *
 * 20260922-chenweihua
 * 依赖：core/errorBoundary.ts
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 默认吞掉错误（return false），保住边界外的壳；需要上报时用 @error。
 *   2. 重试靠 epoch 强制重挂子树；包装层 display:contents，不破坏三栏布局。
 *   3. 捕不到：边界自身、异步裸 Promise、与 Vue 无关的原生事件。
 */

import { onErrorCaptured, ref, shallowRef } from 'vue';
import { formatBoundaryError } from '../core/errorBoundary';

const props = withDefaults(
  defineProps<{
    /** 降级标题 */
    title?: string;
    /** true：继续向上冒泡（画布层保持 false，避免顶掉整壳） */
    rethrow?: boolean;
  }>(),
  {
    title: '这部分出了问题',
    rethrow: false
  }
);

const emit = defineEmits<{
  (e: 'error', err: unknown): void;
}>();

defineOptions({ name: 'StudioErrorBoundary' });

const failed = ref(false);
const detail = shallowRef('');
/**
 * 20261216-chenweihua：本次降级是否由「模块图落后于源码」类异常触发。
 * 浏览器对 ESM 模块记录有缓存：一个 URL 在一个文档里只解析/链接一次，链接失败后这条记录
 * 就被永久标记为已出错，之后再 import 同一个 URL 拿到的是同一份失败结果。所以这类异常靠
 * epoch 重挂子树是治不好的（用户实测「点重试没效果、还是报一样的」），只能重建文档；
 * 界面上据此把「重试」换成真正有效的「刷新页面」。
 */
const staleModule = ref(false);
/** 每次重试 +1，逼子树重新挂载 */
const epoch = ref(0);

/**
 * 20261215-chenweihua：模块图与源码不一致类异常的自愈兜底（重载限频键）。
 *
 * 「The requested module ... does not provide an export named ...」/
 * 「Failed to fetch dynamically imported module」都不是代码错误，而是浏览器已执行的模块
 * 实例（或磁盘上的旧 chunk）落后于当前源码：dev 下 HMR 长连接断了就收不到刷新指令，
 * 生产环境发布后停留在旧页面也会取不到已改名的 chunk。两种情况重建文档即可恢复，
 * 所以这里自动重载一次；限频是为了防止「导出名真写错了」时被打成无限刷新，
 * 超出限额就退回普通降级界面，交给人工硬刷新。
 */
const RELOAD_KEY = 'studio:stale-module-reload';

/** 判定是否属于「重载就能好」的模块加载类异常（只认 message，不做栈匹配） */
function isStaleModuleError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('does not provide an export named') ||
    msg.includes('The requested module') ||
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('error loading dynamically imported module')
  );
}

/** 60 秒窗口内最多自动重载 2 次；返回 true 表示本次允许重载 */
function allowAutoReload(): boolean {
  const now = Date.now();
  try {
    const raw = sessionStorage.getItem(RELOAD_KEY);
    const [start = now, count = 0] = raw ? (JSON.parse(raw) as [number, number]) : [];
    const inWindow = now - start <= 60_000;
    const next = inWindow ? count + 1 : 1;
    sessionStorage.setItem(RELOAD_KEY, JSON.stringify([inWindow ? start : now, next]));
    return next <= 2;
  } catch {
    // 隐私模式等读不到 sessionStorage：放行一次，最坏由人工刷新兜底
    return true;
  }
}

onErrorCaptured((err, instance, info) => {
  failed.value = true;
  staleModule.value = false;
  detail.value = formatBoundaryError(err);
  // 20260929-chenweihua：边界默认吞掉异常（下面 return false），控制台不留任何痕迹，
  // 排查时只剩界面上那一句 message，看不出是谁崩的、崩在哪个阶段。
  // 这里补一条自解释日志：边界名 / 阶段（render、setup 等）/ 来源组件 / 原始错误对象（含栈）。
  const componentName = instance?.$options.name || '(未命名组件)';
  console.error(`[studio] 错误边界「${props.title}」捕获异常｜阶段：${info}｜来源组件：${componentName}`, err);
  // 模块加载类异常走重载恢复，不上报为业务错误，避免污染 @error 的统计与告警
  if (isStaleModuleError(err)) {
    staleModule.value = true;
    if (allowAutoReload()) {
      detail.value = '检测到模块缓存与源码不一致，正在自动重新加载页面…';
      console.warn('[studio] 模块图落后于源码，已触发整页重载（HMR 未把变更后的依赖地址交给浏览器）');
      window.location.reload();
    } else {
      // 重载已达限频：说明多半不是缓存陈旧（例如导出名真被改错了），不再自动刷，交给人工判断
      detail.value = `${formatBoundaryError(err)}｜自动刷新次数已用完，请手动刷新页面（Ctrl+F5）；若仍报错，则是该导出确实不存在。`;
    }
    return false;
  }
  emit('error', err);
  return props.rethrow;
});

function retry() {
  failed.value = false;
  detail.value = '';
  epoch.value += 1;
}

/** 模块陈旧类异常的唯一有效恢复手段：重建文档，连带丢弃浏览器里的整张模块表 */
function reloadPage() {
  window.location.reload();
}
</script>

<template>
  <div v-if="failed" class="studio-error-boundary" role="alert">
    <p class="studio-error-boundary__title">
      <span class="i-lucide-triangle-alert" aria-hidden="true" />
      {{ title }}
    </p>
    <p class="studio-error-boundary__detail">{{ detail }}</p>
    <!--
 模块记录一旦被浏览器缓存成「链接失败」，重挂子树拿到的还是同一份失败结果，
         「重试」在这类异常下必然无效；只有重建文档有效，所以换成「刷新页面」 
-->
    <button v-if="staleModule" type="button" class="studio-text-btn" @click="reloadPage">刷新页面</button>
    <button v-else type="button" class="studio-text-btn" @click="retry">重试</button>
  </div>
  <!-- contents：不占 flex/grid 格子，子树布局与未包边界时一致 -->
  <div v-else :key="epoch" class="studio-error-boundary__host">
    <slot />
  </div>
</template>
