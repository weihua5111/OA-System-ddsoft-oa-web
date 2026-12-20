<script lang="ts">
export type McIconName =
  | 'clock'
  | 'pin'
  | 'user'
  | 'note'
  | 'paperclip'
  | 'upload'
  | 'check'
  | 'calendar'
  | 'room'
  | 'users'
  | 'play'
  | 'chart'
  | 'signin'
  | 'alert'
  | 'door'
  | 'lock'
  | 'archive'
  | 'bird'
  | 'monitor';
</script>

<script setup lang="ts">
withDefaults(defineProps<{ name: McIconName; size?: number | string; strokeWidth?: number | string }>(), {
  size: 14,
  strokeWidth: 1.7
});

// 20261218-chenweihua：会议中心统一线性图标（与左侧导航同风格：24 网格、1.7 描边、圆角端点、currentColor）。
// 依赖：无。被依赖：detail.vue、McMinutesFiles.vue、McMaterialUploader.vue、McStatCard.vue。
// 约束：不引第三方图标库；尺寸由 size 控制，颜色跟随父级 color；不传 fill，全部为描边风格。
defineOptions({ name: 'McIcon' });

const icons: Record<McIconName, string[]> = {
  // 与品牌区时钟同款
  clock: ['M12 7v5l3.5 2', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z'],
  pin: ['M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z', 'M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  note: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z'],
  paperclip: [
    'M21.4 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.2-9.19a4 4 0 0 1 5.65 5.66l-9.2 9.19a2 2 0 0 1-2.82-2.83l8.49-8.48'
  ],
  upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 20h16'],
  check: ['M9 11l3 3L22 4', 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'],
  // 以下与左侧导航同款路径（calendar/room/users/play/chart）
  calendar: ['M4 5h16v16H4z', 'M4 9h16', 'M9 3v4', 'M15 3v4'],
  room: ['M3 21h18', 'M5 21V7l7-4 7 4v14', 'M9 21v-5h6v5', 'M9 10h1', 'M14 10h1'],
  users: [
    'M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
    'M22 21v-2a4 4 0 0 0-3-3.87',
    'M16 3.13a4 4 0 0 1 0 7.75'
  ],
  play: ['M6 3l15 9-15 9z'],
  chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
  signin: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8', 'M16 11l2 2 4-4'],
  alert: ['M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', 'M12 9v4', 'M12 17h.01'],
  door: ['M3 21h18', 'M6 21V4h12v17', 'M10 12h.01'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
  archive: ['M4 4h16v4H4z', 'M5 8v12h14V8', 'M10 12h4'],
  bird: ['M3 12h18', 'M6 12 9 8h6l3 4', 'M9 12v4h6v-4', 'M3 20h18'],
  monitor: ['M3 4h18v12H3z', 'M8 20h8', 'M12 16v4']
};
</script>

<template>
  <svg
    class="mc-icon"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="(d, i) in icons[name]" :key="i" :d="d" />
  </svg>
</template>

<style scoped>
.mc-icon {
  flex: 0 0 auto;
  vertical-align: -0.15em;
}
</style>
