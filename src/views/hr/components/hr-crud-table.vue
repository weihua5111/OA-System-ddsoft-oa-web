<script setup lang="ts">
// 20261115-chenweihua：HR 通用列表引擎。关键字过滤+分页+多选+空态固定高度（规范：空态不塌陷）。
// 依赖：naive-ui（构建期自动按需导入）。被依赖：全部 hr 列表页。
// 约束：不做服务端分页（演示态全量内存；后台态由 source 拉全量）；
// 自定义列只走 Naive 标准 render（调用方传渲染函数），不造 slotName 私有约定；
// rows 整体替换会重置勾选与页码（勾选非空时同步 emit update:checked([])，下游勿在替换后沿用旧勾选键）。
import { type Ref, computed, inject, ref, useSlots, watch } from 'vue';
import type { DataTableColumns, DataTableRowKey } from 'naive-ui';

export interface HrColumn {
  key: string;
  title: string;
  width?: number;
  render?: (row: any) => any;
}

const props = withDefaults(
  defineProps<{
    rows: any[];
    columns: HrColumn[];
    searchKeys: string[];
    rowKey?: string;
    pageSize?: number;
    presetKeyword?: string;
    /** 20261119-chenweihua：tab/抽屉等内嵌列表置 true，搜索行保留原地，不汇入页框标题行 */
    inlineToolbar?: boolean;
    /** 20261119-chenweihua：同页多列表汇入同一标题行时区分搜索框（如职级/岗位两表） */
    searchPlaceholder?: string;
  }>(),
  { rowKey: 'id', pageSize: 20, presetKeyword: '', inlineToolbar: false, searchPlaceholder: '搜索关键字' }
);

const emit = defineEmits<{
  (e: 'row-click', row: any): void;
  (e: 'update:checked', keys: DataTableRowKey[]): void;
}>();

const slots = useSlots();
// 20261119-chenweihua：搜索行汇入页框标题行（标题/筛选/搜索/按钮同行）；
// 页框外使用（无 provider，如抽屉内嵌列表）时 disabled 原地渲染，行为不变。
const headEl = props.inlineToolbar ? ref(null) : inject<Ref<HTMLElement | null>>('hrPageHead', ref(null));
const keyword = ref('');
const page = ref(1);
// 20261115-chenweihua：勾选键与 naive-ui checked-row-keys 对齐（键可能是数字），同 PvCrud 先例。
const checked = ref<DataTableRowKey[]>([]);
watch(
  () => props.rows,
  () => {
    page.value = 1;
    // 20261115-chenweihua：rows 整体替换后旧勾选键可能已不存在，清空须同步父级，
    // 否则父级持有幽灵勾选键（批量操作会命中已不存在的记录）（审查 R21）。
    if (checked.value.length) {
      checked.value = [];
      emit('update:checked', []);
    }
  }
);
// 20261115-chenweihua：过滤后总页数会变，停在旧页码会「有命中却空页」，故关键字一变即回第 1 页。
watch(keyword, () => {
  page.value = 1;
});
// 20261119-chenweihua：外部预置关键字（工作台顶栏全局搜索→花名册 query.keyword）变化时同步内部搜索框；
// immediate 保证首帧即应用预置值（避免在 root 读 props 丢失响应性）。
watch(
  () => props.presetKeyword,
  v => {
    keyword.value = v ?? '';
  },
  { immediate: true }
);

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return props.rows;
  return props.rows.filter(r =>
    props.searchKeys.some(k =>
      String(r[k] ?? '')
        .toLowerCase()
        .includes(kw)
    )
  );
});
const paged = computed(() => filtered.value.slice((page.value - 1) * props.pageSize, page.value * props.pageSize));

// 20261115-chenweihua：对外暴露关键字过滤后的全集（审查 R23）：页面计数/导出须与引擎同一口径，
// 否则导出会忽略关键字、页面与分页条两处「共 N 条」互相矛盾。只读契约，页面不得反向修改。
defineExpose({ filtered });

const tableColumns = computed<DataTableColumns<any>>(() => {
  const cols: DataTableColumns<any> = [
    { type: 'selection' },
    ...props.columns.map(c => ({ key: c.key, title: c.title, width: c.width, render: c.render }))
  ];
  // 20261115-chenweihua：操作列只在页面给了 actions 插槽时出现，只读列表不多一列空白「操作」；
  // 插槽经 render 桥接是 Naive 标准做法（render 里调 slots），不引入私有单元格分发约定。
  // 20261119-chenweihua：列宽 160→180——相邻按钮加 12px 间距后，最宽情形（职位发布页 4 个双字按钮）
  // 4×26+3×12=140px 加单元格内边距仍放得下，不折行。
  if (slots.actions) {
    cols.push({ key: '__actions', title: '操作', width: 180, render: (row: any) => slots.actions?.({ row }) });
  }
  return cols;
});

function onRowClick(row: any, e: MouseEvent) {
  // 20261115-chenweihua：勾选框/行内按钮的点击会冒泡到 tr，若一并 emit row-click，
  // 页面（如单据抽屉）会在勾选或点按钮时误开详情，故命中交互元素即跳过。
  const target = e.target as HTMLElement | null;
  if (target?.closest('.n-data-table-td--selection, button, a, input')) return;
  emit('row-click', row);
}
function onChecked(keys: DataTableRowKey[]) {
  checked.value = keys;
  emit('update:checked', keys);
}
</script>

<template>
  <div class="hr-crud">
    <Teleport :to="headEl || 'body'" :disabled="!headEl">
      <!--
 20261119-chenweihua：插槽内容（页面筛选/按钮）在前、搜索框在后，保持「筛选→搜索」阅读序；
           无插槽时不渲染空 NSpace，避免多余间隙 
-->
      <NSpace class="hr-crud__toolbar" align="center" :size="8">
        <NSpace v-if="slots.toolbar" align="center" :size="8"><slot name="toolbar" /></NSpace>
        <NInput
          :value="keyword"
          :placeholder="searchPlaceholder"
          clearable
          style="width: 240px"
          size="small"
          @update:value="(v: string) => (keyword = v)"
        />
      </NSpace>
    </Teleport>
    <!-- 20261115-chenweihua：空态与表格互斥渲染，避免 NDataTable 自带空态与下方空态容器叠出两个「暂无数据」。 -->
    <NDataTable
      v-if="filtered.length"
      :columns="tableColumns"
      :data="paged"
      :row-key="(r: any) => r[rowKey]"
      :checked-row-keys="checked"
      size="small"
      :bordered="false"
      :row-props="(r: any) => ({ style: 'cursor:pointer', onClick: (e: MouseEvent) => onRowClick(r, e) })"
      @update:checked-row-keys="onChecked"
    />
    <div v-else class="hr-crud__empty">
      <NEmpty description="暂无数据（演示开关关闭且后台未就绪时此处为空态）" />
    </div>
    <NSpace v-if="filtered.length > pageSize" justify="end" align="center" class="hr-crud__pager">
      <span class="hr-crud__total">共 {{ filtered.length }} 条</span>
      <NPagination
        :page="page"
        :page-size="pageSize"
        :item-count="filtered.length"
        size="small"
        @update:page="(v: number) => (page = v)"
      />
    </NSpace>
  </div>
</template>

<style scoped>
.hr-crud {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hr-crud__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.hr-crud__total {
  font-size: 12px;
  opacity: 0.7;
}
/* 20261119-chenweihua：操作列文字按钮横向间距——各页 #actions 插槽的按钮是 td 直接子元素
   （NPopconfirm 触发器不加包裹层），相邻按钮补 12px 左间距；v-if 注释占位不影响 + 选择器。
   只命中操作列直接子级，不影响其他列与单元格内下拉。 */
:deep(.n-data-table-td[data-col-key='__actions'] > .n-button + .n-button) {
  margin-left: 12px;
}
</style>
