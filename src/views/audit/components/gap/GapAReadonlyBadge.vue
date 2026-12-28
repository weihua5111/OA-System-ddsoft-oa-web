<script setup lang="ts">
// 20261227-AUDIT-TOP-TIER-3.0 L2-A：只读报表/看板/画像页统一徽标与原因说明（不提供假表单）。
import { NIcon, NTag, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';

withDefaults(
  defineProps<{
    label?: string;
    reason?: string;
    /** block=true 时渲染页头下方整行显著提示条；默认渲染紧凑徽标 */
    block?: boolean;
  }>(),
  {
    label: '只读报表',
    reason: '',
    block: false
  }
);
</script>

<template>
  <div v-if="block" class="gapa-ro-bar" role="note">
    <NIcon :size="15" :component="InformationCircleOutline" class="gapa-ro-icon" />
    <NTag size="small" type="info" :bordered="false" class="gapa-ro-tag">{{ label }}</NTag>
    <span class="gapa-ro-reason">
      {{
        reason ||
        '本页为只读报表 / 看板 / 分析视图，数据来源于既有业务台账与演示数据集，仅供查询分析，不提供新增、编辑、删除等写操作。'
      }}
    </span>
  </div>
  <NTooltip v-else-if="reason" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
    <template #trigger>
      <NTag size="small" type="info" :bordered="false" class="gapa-ro-badge">
        <NIcon :size="13" :component="InformationCircleOutline" />
        {{ label }}
      </NTag>
    </template>
    {{ reason }}
  </NTooltip>
  <NTag v-else size="small" type="info" :bordered="false" class="gapa-ro-badge">
    <NIcon :size="13" :component="InformationCircleOutline" />
    {{ label }}
  </NTag>
</template>

<style scoped>
.gapa-ro-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: help;
  font-weight: 600;
}
.gapa-ro-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  font-size: 12px;
  color: var(--pv-text-2);
}
.gapa-ro-icon {
  color: var(--pv-primary);
  flex: 0 0 auto;
}
.gapa-ro-tag {
  flex: 0 0 auto;
  font-weight: 600;
}
.gapa-ro-reason {
  min-width: 0;
  line-height: 1.6;
}
</style>
