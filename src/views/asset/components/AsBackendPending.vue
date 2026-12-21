<script setup lang="ts">
// 20261220-chenweihua：后台态下本页依赖的集合后端尚未提供时，显式提示而非静默空表。
// 依赖：naive-ui、composables/use-backend-pending。被依赖：资产各页面。
// 约束：只做提示，不改数据源、不回退演示种子；文案用中文模块名，不裸露集合键名。
import { NAlert } from 'naive-ui';
import { useBackendPending } from '../composables/use-backend-pending';

const props = defineProps<{
  /** 本页在后台态下仍读取的演示集合键名，用于判定是否未接入 */
  keys: readonly string[];
  /** 面向用户的中文模块名，例如「维修工单」 */
  label: string;
}>();

const { isPending } = useBackendPending(() => props.keys);
</script>

<template>
  <NAlert v-if="isPending" type="info" :bordered="false" class="as-backend-pending">
    「{{ label }}」有数据尚未接入后台服务，相应区域显示为空数据；接入后会自动加载真实数据。
  </NAlert>
</template>

<style scoped>
.as-backend-pending {
  margin-bottom: 12px;
  border-radius: 6px;
}
</style>
