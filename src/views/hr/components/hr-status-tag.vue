<script setup lang="ts">
// 20261115-chenweihua：状态标签。语义色走 Naive type，不硬编码颜色（主题联动）。
import { computed } from 'vue';

const props = defineProps<{ status: string }>();
const MAP: Record<string, { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
  draft: { label: '草稿', type: 'default' },
  pending: { label: '待审批', type: 'warning' },
  approved: { label: '已通过', type: 'info' },
  rejected: { label: '已驳回', type: 'error' },
  cancelled: { label: '已撤销', type: 'default' },
  effected: { label: '已生效', type: 'success' },
  probation: { label: '试用', type: 'warning' },
  regular: { label: '正式', type: 'success' },
  left: { label: '离职', type: 'default' },
  retired: { label: '退休', type: 'default' },
  active: { label: '生效中', type: 'success' },
  expiring: { label: '即将到期', type: 'warning' },
  expired: { label: '已到期', type: 'error' },
  terminated: { label: '已终止', type: 'default' },
  renewed: { label: '已续订', type: 'info' }
};
const meta = computed(() => MAP[props.status] ?? { label: props.status, type: 'default' as const });
</script>

<template>
  <NTag :type="meta.type" size="small" :bordered="false">{{ meta.label }}</NTag>
</template>
