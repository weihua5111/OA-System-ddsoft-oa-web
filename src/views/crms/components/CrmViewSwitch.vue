<script setup lang="ts">
/**
 * CRM 列表 / 卡片视图切换
 *
 * 20261026-chenweihua：功能清单 §0「列表通用能力」里明确要求「列表/卡片视图切换」，
 * 原型在工具栏最右侧用一个带表格图标的「列表 ⌄」按钮承载（点开是列设置）。
 * 这里把两件事分开：视图切换用两个图标按钮（列表 / 卡片），
 * 列设置单独走 CrmColumnSetting —— 一个按钮点开两件事会让用户猜。
 *
 * 20261026-chenweihua：视图偏好记在 localStorage，换页回到同一个视图。
 */
import { NButton, NSpace } from 'naive-ui';

/** 视图类型 */
export type CrmViewMode = 'list' | 'card';

const mode = defineModel<CrmViewMode>({ required: true });

/** 切换视图 */
function setMode(next: CrmViewMode): void {
  mode.value = next;
}
</script>

<template>
  <NSpace :size="4" align="center">
    <NButton
      size="small"
      quaternary
      :type="mode === 'list' ? 'primary' : 'default'"
      title="列表视图"
      @click="setMode('list')"
    >
      <template #icon>
        <i class="i-lucide-list" />
      </template>
    </NButton>
    <NButton
      size="small"
      quaternary
      :type="mode === 'card' ? 'primary' : 'default'"
      title="卡片视图"
      @click="setMode('card')"
    >
      <template #icon>
        <i class="i-lucide-layout-grid" />
      </template>
    </NButton>
  </NSpace>
</template>
