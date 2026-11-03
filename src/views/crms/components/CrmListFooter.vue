<script setup lang="ts">
/**
 * CRM 列表底栏（表格下方那一行）
 *
 * 20261027-chenweihua：原型每个列表页的表格下方都有一行 ——
 * 左边是「全选 / 反选 / 更多操作⌄」，右边是分页器。
 *
 * <p>早先的版本把「全选 / 反选」放进了顶部工具栏、把分页交给
 * {@link https://www.naiveui.com/ NDataTable} 自带的 pagination，
 * 结果是：① 顶部工具栏挤了一堆本该在底部的按钮；
 * ② 底栏左边空着，右边只有分页器 —— 与原型不一致。
 *
 * <p>这里把底栏单独做成组件：左半边由页面给（全选 / 反选 / 更多操作），
 * 右半边固定是分页器。表格本身的 pagination 传 false，避免 Naive UI 再画一份分页器。
 */
import { NButton, NPagination, NSpace, NText } from 'naive-ui';

interface Props {
  /** 当前页码 */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 总条数 */
  itemCount: number;
  /** 已勾选条数（显示在「已选 N 条」里；0 时不显示） */
  selectedCount?: number;
  /** 每页条数候选项 */
  pageSizes?: number[];
  /**
   * 是否显示「全选 / 反选」。
   *
   * 20261027-chenweihua：原型《导入记录》的底栏只有分页器，没有全选 / 反选
   * （那一页连勾选列都没有），所以这里做成可关的开关。
   */
  showSelect?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  selectedCount: 0,
  pageSizes: () => [10, 20, 50, 100],
  showSelect: true
});

const emit = defineEmits<{
  'update:page': [value: number];
  'update:pageSize': [value: number];
  selectAll: [];
  invert: [];
}>();
</script>

<template>
  <div class="crm-list-footer">
    <NSpace :size="8" align="center">
      <NButton v-if="props.showSelect" size="small" @click="emit('selectAll')">全选</NButton>
      <NButton v-if="props.showSelect" size="small" @click="emit('invert')">反选</NButton>
      <!-- 领域动作（更多操作⌄ / 批量动作）由各页自己给 -->
      <slot name="actions" />
      <NText v-if="props.selectedCount" depth="3" class="crm-list-footer__tip">已选 {{ props.selectedCount }} 条</NText>
    </NSpace>

    <div class="crm-list-footer__pager">
      <NPagination
        :page="props.page"
        :page-size="props.pageSize"
        :item-count="props.itemCount"
        :page-sizes="props.pageSizes"
        show-size-picker
        @update:page="v => emit('update:page', v)"
        @update:page-size="v => emit('update:pageSize', v)"
      />
    </div>
  </div>
</template>

<style scoped>
.crm-list-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 12px;
  flex-wrap: wrap;
}

.crm-list-footer__pager {
  margin-left: auto;
}

.crm-list-footer__tip {
  font-size: 12px;
}
</style>
