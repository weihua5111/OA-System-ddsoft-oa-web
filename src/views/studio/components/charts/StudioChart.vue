<script setup lang="ts">
/**
 * Studio 图表渲染器（STUDIO-AI-02-B1-WP1，统一 chart 组件，12 类 chartType）。
 *
 * 渲染链路：node.props → buildChartOption（含白名单校验）→ echarts.setOption。
 * - 空态：无数据时渲染空态提示（不 init echarts）；
 * - 加载态：props.loading=true 时渲染加载提示（不 setOption）；
 * - 安全降级：option 未通过白名单时记录错误并显示空态，绝不把非法 option 传给 echarts；
 * - 暗色适配：读取宿主 [data-theme] 与 --st-* 令牌，主题切换时重建图表；
 * - 响应式：ResizeObserver + 节点宽高变化触发 resize；
 * - 点击：echarts click 事件经组件 emit('chartClick') 并在根节点冒泡 studio-chart-click。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ComponentSchema } from '../../types/schema';
import { type ChartClickDetail, type ChartType, chartTypeOfProps } from '../../core/chart/types';
import {
  type ChartBuildResult,
  buildChartOption,
  chartThemeModeOfProps,
  hasChartData
} from '../../core/chart/buildOption';
import { detectChartThemeMode, readChartCssTokens, resolveChartThemeTokens } from '../../core/chart/theme';
import { type StudioChartInstance, initChart } from '../../core/chart/engine';

const props = defineProps<{
  node: ComponentSchema;
  /** 文档版本号：节点是普通对象，靠它触发重算 */
  revision?: number;
  /** 预览/只读态为 true：允许图表交互（tooltip/点击）；编辑态禁用指针避免抢拖拽 */
  interactive?: boolean;
  /** 显式主题覆盖；缺省跟随节点 props.theme 与宿主 data-theme */
  theme?: 'auto' | 'light' | 'dark';
}>();

const emit = defineEmits<{
  (e: 'chartClick', detail: ChartClickDetail): void;
}>();

const rootRef = ref<HTMLElement | null>(null);
const canvasRef = ref<HTMLElement | null>(null);
const themeTick = ref(0);
const runtimeError = ref('');

let instance: StudioChartInstance | null = null;
let instanceDark: boolean | null = null;
let resizeObserver: ResizeObserver | null = null;
let themeObserver: MutationObserver | null = null;
let lastRejectedKey = '';

const chartType = computed<ChartType>(() => {
  void props.revision;
  return chartTypeOfProps(props.node?.props);
});

const isLoading = computed(() => {
  void props.revision;
  return props.node?.props?.loading === true;
});

const loadingText = computed(() => {
  void props.revision;
  const value = props.node?.props?.loadingText;
  return typeof value === 'string' && value.trim() ? value : '加载中…';
});

const emptyText = computed(() => {
  void props.revision;
  const value = props.node?.props?.emptyText;
  return typeof value === 'string' && value.trim() ? value : '暂无数据';
});

const dataEmpty = computed(() => {
  void props.revision;
  return !hasChartData(chartType.value, props.node?.props);
});

function resolveDarkMode(): boolean {
  const override = props.theme ?? chartThemeModeOfProps(props.node?.props);
  return detectChartThemeMode(rootRef.value, override) === 'dark';
}

const buildResult = computed<ChartBuildResult>(() => {
  void props.revision;
  void themeTick.value;
  const dark = resolveDarkMode();
  const tokens = resolveChartThemeTokens(dark ? 'dark' : 'light', readChartCssTokens(rootRef.value));
  return buildChartOption({ chartType: chartType.value, props: props.node?.props, theme: tokens });
});

/** 安全降级状态（不含 runtimeError，避免初始化失败的 watcher 自触发循环） */
const state = computed<'loading' | 'empty' | 'blocked' | 'ready'>(() => {
  if (isLoading.value) return 'loading';
  if (dataEmpty.value) return 'empty';
  if (!buildResult.value.ok) return 'blocked';
  return 'ready';
});

const displayState = computed(() => (runtimeError.value && state.value === 'ready' ? 'error' : state.value));

function reportRejected(errors: string[]) {
  if (errors.length === 0) return;
  const key = errors.join('|');
  if (key === lastRejectedKey) return;
  lastRejectedKey = key;
  console.warn(`[studio-chart] option 被安全白名单拒绝，已降级为空态：${errors.slice(0, 5).join('；')}`);
}

function onChartClick(params: unknown) {
  const raw = (params && typeof params === 'object' ? params : {}) as Record<string, unknown>;
  const detail: ChartClickDetail = {
    chartType: chartType.value,
    name: typeof raw.name === 'string' || typeof raw.name === 'number' ? String(raw.name) : '',
    seriesName: typeof raw.seriesName === 'string' ? raw.seriesName : '',
    dataIndex: typeof raw.dataIndex === 'number' && Number.isFinite(raw.dataIndex) ? raw.dataIndex : null,
    seriesIndex: typeof raw.seriesIndex === 'number' && Number.isFinite(raw.seriesIndex) ? raw.seriesIndex : null,
    value: raw.value ?? null
  };
  emit('chartClick', detail);
  rootRef.value?.dispatchEvent(new CustomEvent('studio-chart-click', { bubbles: true, detail }));
}

function disposeInstance() {
  const inst = instance;
  instance = null;
  instanceDark = null;
  if (!inst) return;
  try {
    inst.off('click', onChartClick);
  } catch {
    /* 某些实例/桩不支持 off */
  }
  try {
    inst.dispose();
  } catch {
    /* 容器已卸载 */
  }
}

async function syncChart() {
  const result = buildResult.value;
  const current = state.value;
  if (current !== 'ready') {
    if (!result.ok) reportRejected(result.errors);
    disposeInstance();
    runtimeError.value = '';
    return;
  }
  if (!result.ok || !result.option) return;
  runtimeError.value = '';
  await nextTick();
  const el = canvasRef.value;
  if (!el) return;

  const dark = resolveDarkMode();
  if (instance && instanceDark !== dark) disposeInstance();
  if (!instance) {
    try {
      instance = initChart(el, dark ? 'dark' : 'light');
      instanceDark = dark;
    } catch (error) {
      runtimeError.value = error instanceof Error ? error.message : '图表初始化失败';
      return;
    }
    try {
      instance.on('click', onChartClick);
    } catch {
      /* 桩实例可能未实现事件绑定 */
    }
  }
  try {
    instance.setOption(result.option, { notMerge: true });
  } catch (error) {
    runtimeError.value = error instanceof Error ? error.message : '图表渲染失败';
    disposeInstance();
  }
}

watch(
  [buildResult, state, () => props.revision],
  () => {
    void syncChart();
  },
  { flush: 'post' }
);

watch(
  [() => props.node?.width, () => props.node?.height],
  () => {
    if (!instance) return;
    try {
      instance.resize();
    } catch {
      /* 忽略桩/卸载后的 resize 异常 */
    }
  },
  { flush: 'post' }
);

watch(
  () => props.theme,
  () => {
    themeTick.value += 1;
  }
);

onMounted(() => {
  // 挂载后根元素才可读宿主主题/CSS 令牌；自增 themeTick 走同一 syncChart 入口
  themeTick.value += 1;
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (!instance) return;
      try {
        instance.resize();
      } catch {
        /* 忽略 */
      }
    });
    resizeObserver.observe(rootRef.value);
  }
  if (typeof MutationObserver !== 'undefined') {
    const host = rootRef.value?.closest('[data-theme]') ?? rootRef.value;
    if (host) {
      themeObserver = new MutationObserver(() => {
        themeTick.value += 1;
      });
      themeObserver.observe(host, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
  }
});

onBeforeUnmount(() => {
  disposeInstance();
  resizeObserver?.disconnect();
  resizeObserver = null;
  themeObserver?.disconnect();
  themeObserver = null;
});
</script>

<template>
  <div
    ref="rootRef"
    class="studio-chart"
    :class="{ 'is-interactive': Boolean(interactive) }"
    :data-chart-type="chartType"
    :data-chart-state="displayState"
    :aria-label="`${chartType} 图表`"
    role="img"
  >
    <div v-if="displayState === 'loading'" class="studio-chart__state studio-chart__loading" role="status">
      <i class="studio-chart__spinner" aria-hidden="true" />
      <span>{{ loadingText }}</span>
    </div>
    <div
      v-else-if="displayState === 'empty' || displayState === 'blocked'"
      class="studio-chart__state studio-chart__empty"
      role="status"
    >
      <span class="studio-chart__empty-icon i-lucide-chart-no-axes-combined" aria-hidden="true" />
      <span>{{ emptyText }}</span>
    </div>
    <div v-else-if="displayState === 'error'" class="studio-chart__state studio-chart__error" role="status">
      <span>图表渲染失败</span>
    </div>
    <div
      v-show="displayState === 'ready'"
      ref="canvasRef"
      class="studio-chart__canvas"
      :style="{ pointerEvents: interactive ? 'auto' : 'none' }"
    />
  </div>
</template>

<style scoped>
.studio-chart {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: inherit;
}

.studio-chart__canvas {
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-height: 0;
}

.studio-chart__state {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px;
  color: var(--st-text-muted, #6b7280);
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  user-select: none;
}

.studio-chart__spinner {
  width: 16px;
  height: 16px;
  border: 2px solid currentcolor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: studio-chart-spin 0.8s linear infinite;
}

.studio-chart__empty-icon {
  font-size: 20px;
  opacity: 0.6;
}

.studio-chart__error {
  color: var(--st-danger, #d92d20);
}

@keyframes studio-chart-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
