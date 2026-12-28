<script setup lang="ts">
// AUDIT-TOP-TIER 3.0 L2-B：只读报表/看板/查询页统一徽标，明确不提供假表单写入。
import { NIcon, NTag, NTooltip } from 'naive-ui';
import { LockClosedOutline } from '@vicons/ionicons5';

withDefaults(
  defineProps<{
    text?: string;
    reason?: string;
  }>(),
  {
    text: '只读报表',
    reason:
      '本页为只读报表 / 看板 / 查询视图，数据来自既有演示口径，不提供新增、编辑、删除等写入操作；如需维护请在对应业务台账页办理。'
  }
);
</script>

<template>
  <NTooltip trigger="hover" placement="bottom" :content-style="{ maxWidth: '380px' }">
    <template #trigger>
      <NTag size="small" type="warning" :bordered="false" class="gapb-ro-badge">
        <NIcon :size="13" class="gapb-ro-icon">
          <LockClosedOutline />
        </NIcon>
        {{ text }}
      </NTag>
    </template>
    {{ reason }}
  </NTooltip>
</template>

<style scoped>
.gapb-ro-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  cursor: help;
  white-space: nowrap;
}
.gapb-ro-icon {
  display: inline-flex;
}
</style>
