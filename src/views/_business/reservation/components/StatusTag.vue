<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 预约状态标签：统一映射 NaiveUI NTag，文案与颜色均取自门户 statusLabels（P4-38）。
 *
 * 20261007-chenweihua（P4 审计修复）——原实现三处缺陷，本组件此前完全不可用：
 *   1. `import { usePortalText } from '../composables/portal'` 指向不存在的目录
 *      （reservation 下没有 composables/），Vite 解析失败 → 引用本组件的
 *      6 个页面（订单详情 / 我的 / 电子票 / 免登页 / 执行页 / 受约人工作台）全部白屏；
 *   2. 调用 `portal.statusLabel()`，而 usePortalText 只暴露 t/tStatus/statusColor，
 *      该方法不存在 → 即使导入修好也会 TypeError；
 *   3. 把 `statusLabels[key].color` 的 **hex 色值**传给 NTag 的 `type`，
 *      而 type 只接受 6 个语义枚举 → 颜色被静默丢弃，18 个状态全渲染成默认灰。
 *      改用 NTag 的 `color` 属性承载 hex（浅色底 + 同色文字 + 同色描边）。
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';

const props = defineProps<{
  status: string;
  /** 小尺寸场景（表格内） */
  small?: boolean;
}>();

const { tStatus, statusColor } = usePortalText();

const label = computed(() => tStatus(props.status));
const color = computed(() => statusColor(props.status));

/** hex → rgba，用于生成浅色底与描边（按两位一组解析，避免位运算） */
function alpha(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const r = Number.parseInt(m[1].slice(0, 2), 16);
  const g = Number.parseInt(m[1].slice(2, 4), 16);
  const b = Number.parseInt(m[1].slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/** 浅色底 + 同色文字：深浅主题下都可读，且始终跟随门户配置的状态色 */
const tagColor = computed(() => ({
  color: alpha(color.value, 0.12),
  textColor: color.value,
  borderColor: alpha(color.value, 0.35)
}));
</script>

<template>
  <NTag :color="tagColor" :size="small ? 'small' : 'medium'" round :bordered="false">
    {{ label }}
  </NTag>
</template>
