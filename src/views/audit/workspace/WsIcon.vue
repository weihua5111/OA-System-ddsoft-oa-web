<script setup lang="ts">
/**
 * 20261227-W5：工作台内联图标。
 * 优先复用 nav.ts 的 AUDIT_ICONS 路径表；工作台新增的通用图标在 WS_EXTRA_ICONS
 * 补齐（纯增量，不修改旧导出数据），缺失键统一回退 dashboard，保证不出现空白。
 */
import { computed } from 'vue';
import { AUDIT_ICONS } from '../nav';

const props = withDefaults(defineProps<{ name?: string; size?: number }>(), {
  name: 'dashboard',
  size: 16
});

const WS_EXTRA_ICONS: Record<string, string> = {
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  plus: 'M12 5v14M5 12h14',
  close: 'M18 6L6 18M6 6l12 12',
  refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v5M12 8h.01',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  stop: 'M6 6h12v12H6z',
  'chevron-right': 'M9 6l6 6-6 6',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-left': 'M15 6l-6 6 6 6',
  warning: 'M12 3l9 16H3zM12 9v5M12 17h.01',
  regulation: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  control: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  special: 'M3 17l5-6 4 4 6-8M18 7h4v4M3 21h18',
  task: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  approval: 'M9 12l2 2 4-4M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  org: 'M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 11h.01M15 11h.01',
  sparkles: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  'panel-left': 'M3 5h18v14H3zM9 5v14',
  'panel-right': 'M3 5h18v14H3zM15 5v14',
  // 20261228-chenweihua：右侧上下文面板收起/展开图标（面板 + 方向箭头，语义更直观）
  'panel-collapse': 'M3 5h18v14H3zM15 5v14M8 9l3 3-3 3',
  'panel-expand': 'M3 5h18v14H3zM15 5v14M11 9l-3 3 3 3',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3',
  command: 'M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z',
  filter: 'M22 3H2l8 9.5V19l4 2v-8.5z',
  'arrow-right': 'M5 12h14M13 6l6 6-6 6',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4'
};

const iconMap = { ...WS_EXTRA_ICONS, ...AUDIT_ICONS };
const d = computed(() => iconMap[props.name] ?? AUDIT_ICONS.dashboard);
</script>

<template>
  <svg
    class="ws-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="d" />
  </svg>
</template>

<style scoped>
.ws-icon {
  flex: 0 0 auto;
  display: inline-block;
  vertical-align: -0.125em;
}
</style>
