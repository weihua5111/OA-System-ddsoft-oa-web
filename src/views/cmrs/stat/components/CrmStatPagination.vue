<script setup lang="ts">
/**
 * 统计页分页条
 *
 * 20261026-chenweihua：统计接口返回的是全量数组、没有服务端分页参数，
 * 分页只能在前端做 —— 五个统计页各写一遍 NPagination 的属性绑定，
 * 迟早有一个页面漏掉 page-sizes 或者忘了把页码重置回第一页。
 */
interface Props {
  /** 当前页 */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 总条数 */
  itemCount: number;
}

defineProps<Props>();

const emit = defineEmits<{
  'update:page': [page: number];
  'update:pageSize': [pageSize: number];
}>();
</script>

<template>
  <div class="crm-stat-pagination">
    <NPagination
      :page="page"
      :page-size="pageSize"
      :item-count="itemCount"
      :page-sizes="[10, 20, 50]"
      show-size-picker
      @update:page="(value: number) => emit('update:page', value)"
      @update:page-size="(value: number) => emit('update:pageSize', value)"
    />
  </div>
</template>

<style scoped>
.crm-stat-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
