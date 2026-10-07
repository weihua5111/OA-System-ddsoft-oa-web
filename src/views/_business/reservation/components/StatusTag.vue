<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 预约状态标签：统一映射 NaiveUI NTag，颜色取自 usePortalText 的 statusColor。
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { usePortalText } from '../composables/portal';

const props = defineProps<{
  status: string;
  /** 小尺寸场景（表格内） */
  small?: boolean;
}>();

const portal = usePortalText();
const label = computed(() => portal.statusLabel(props.status));
const color = computed(() => portal.statusColor(props.status) ?? 'default');
</script>

<template>
  <NTag :type="color as any" :size="small ? 'small' : 'medium'" round :bordered="false">
    {{ label }}
  </NTag>
</template>
