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
 *
 * 20261103-chenweihua-重做视觉：
 *   ① 与上方表格之间加一条发丝分隔线 —— 底栏原来直接贴着表格底边，
 *      和表格内容混成一块，看不出这一行是独立的操作区。
 *   ② 「已选 N 条」改成统计药丸，与工具栏里的读数同一套语言。
 *   ③ 全选 / 反选改成 tertiary（无边框），它们是辅助操作，不该抢主操作的重量。
 *   ④ **item-count 做数值归一**：后端历史口径会把 Long 序列化成字符串
 *      （"12" 而不是 12），NPagination 的 item-count 是 Number 类型，
 *      拿到字符串会报 Vue prop 类型警告，而且页数是按字符串比大小算的，条数过 10 就会算错。
 *      这里统一转成 number。
 */
import { computed } from 'vue';
import { NButton, NPagination, NSpace, NText } from 'naive-ui';

interface Props {
  /** 当前页码 */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /**
   * 总条数。
   *
   * 20261103-chenweihua：显式接受 number 与 string 两种 ——
   * 后端历史口径把 Long 序列化成字符串（"12" 而不是 12），
   * prop 声明成 number 时 Vue 会报「Expected Number with value 1, got String "1"」，
   * 哪怕组件内部已经归一化了也一样报警。
   * 归一在 {@link normalizedItemCount} 里做，这里只负责把两种输入都接住。
   */
  itemCount: number | string;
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

/**
 * 总条数归一成 number。
 *
 * 后端历史口径会把 Long 序列化成字符串（全局 Jackson 配置把所有 Number 转字符串），
 * 20261103 已在 PageResultVO.total 上挂 CrmNumberSerializer 修掉根因；
 * 这里仍做一次归一，是为了在旧实例/其他域还没跟上前端时，
 * 分页页数不会按字符串比大小算错（条数过 10 就会算错页数）。
 */
const normalizedItemCount = computed(() => {
  const value = Number(props.itemCount);
  return Number.isFinite(value) && value > 0 ? value : 0;
});
</script>

<template>
  <div class="crm-list-footer">
    <NSpace :size="8" align="center">
      <NButton v-if="props.showSelect" size="small" tertiary @click="emit('selectAll')">全选</NButton>
      <NButton v-if="props.showSelect" size="small" tertiary @click="emit('invert')">反选</NButton>
      <!-- 领域动作（更多操作⌄ / 批量动作）由各页自己给 -->
      <slot name="actions" />
      <NText v-if="props.selectedCount" depth="3" class="crm-list-footer__tip">已选 {{ props.selectedCount }} 条</NText>
    </NSpace>

    <div class="crm-list-footer__pager">
      <NPagination
        :page="props.page"
        :page-size="props.pageSize"
        :item-count="normalizedItemCount"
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
  gap: var(--crm-space-section);
  padding-top: var(--crm-space-gap);
  border-top: 1px solid var(--crm-hairline);
  flex-wrap: wrap;
}

.crm-list-footer__pager {
  margin-left: auto;
}

.crm-list-footer__tip {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: var(--crm-radius-tag);
  background: var(--crm-surface-sunken);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
  white-space: nowrap;
}
</style>
