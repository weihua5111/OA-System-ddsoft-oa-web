import { type Ref, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import echarts, { type EChartsOption } from '../utils/echarts';

/**
 * ECharts 挂载 hooks：负责初始化、自适应与销毁
 */
export function useEcharts(
  domRef: Ref<HTMLElement | null>,
  option: Ref<EChartsOption> | (() => EChartsOption),
  watchDeps: Ref<unknown>[] = []
) {
  const chart = ref<echarts.ECharts | null>(null);

  function render() {
    if (!domRef.value) return;
    if (!chart.value) {
      chart.value = echarts.init(domRef.value);
    }
    const opt = typeof option === 'function' ? option() : option.value;
    chart.value.setOption(opt, true);
  }

  function resize() {
    chart.value?.resize();
  }

  onMounted(() => {
    render();
    window.addEventListener('resize', resize);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('resize', resize);
    chart.value?.dispose();
    chart.value = null;
  });

  watch([...watchDeps, domRef], () => render(), { deep: true });

  return { chart, render, resize };
}
