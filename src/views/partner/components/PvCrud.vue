<script setup lang="ts">
// 20261113-chenweihua：富 CRUD 工作区（演示层 reusable）。提供搜索/筛选/排序/分页/批量/撤销/保存视图/行操作。
// 依赖：naive-ui、demo/store(pushToast)。被依赖：srm/drm/prm 各实体页签。
// 约束：继承主项目主题；删除带撤销；create/edit/view 交由父级抽屉/弹窗处理。
import { type ComponentPublicInstance, type Ref, computed, h, inject, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NSpace } from 'naive-ui';
import { partnerRemove } from '@/service/api/partner';
import { pushToast } from '../demo/store';
import { demoMode } from '../demo/mode';
import { reloadDataset, resourceOf } from '../demo/source';
import PvSearchBar from './PvSearchBar.vue';
import { useFitPageSize } from './useFitPageSize';

interface FilterDef {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}
const props = withDefaults(
  defineProps<{
    rows: any[];
    columns: DataTableColumns<any>;
    rowKey?: string;
    searchKeys?: string[];
    searchPlaceholder?: string;
    filters?: FilterDef[];
    createLabel?: string;
    pageSize?: number;
    deletable?: boolean;
    /** 20261226-chenweihua：检索条是否上提到 PvPage 页头行（与标题同排）；页签内多条 PvCrud 并存时不建议开 */
    searchInNav?: boolean;
  }>(),
  {
    rowKey: 'id',
    searchKeys: () => [],
    searchPlaceholder: '搜索…',
    filters: () => [],
    createLabel: '',
    pageSize: 8,
    deletable: true,
    searchInNav: false
  }
);

const emit = defineEmits<{ (e: 'create'): void; (e: 'view', row: any): void; (e: 'edit', row: any): void }>();
/*
  20261226-chenweihua：PvPage 把页头 .pv-nav 元素 provide 出来，这里按需把检索条 Teleport 过去。
  拿不到挂载点或未开启 searchInNav 时 disabled 生效，原地渲染，行为与原先一致。
*/
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);
const keyword = ref('');
const filterState = reactive<Record<string, string | null>>({});
// 20261114-chenweihua：表格勾选键的类型与 naive-ui 的 checked-row-keys 对齐（键可能是数字），
// 之前靠 v-model 隐式透传，现改为显式绑定，故这里放宽成 string | number。
const checked = ref<Array<string | number>>([]);
const savedViews = ref<{ name: string; keyword: string; filters: Record<string, string | null> }[]>([]);
const viewName = ref('');

const filtered = computed(() =>
  props.rows.filter(r => {
    if (keyword.value) {
      const hay = props.searchKeys
        .map(k => String(r[k] ?? ''))
        .join(' ')
        .toLowerCase();
      if (!hay.includes(keyword.value.toLowerCase())) return false;
    }
    for (const f of props.filters) {
      const v = filterState[f.key];
      if (v && String(r[f.key]) !== v) return false;
    }
    return true;
  })
);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底沿用各页传入的 pageSize），保留手选每页条数
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- pageSize 为静态配置，仅初始化时读取一次
const fitFallback = props.pageSize;
const pagination = reactive({ page: 1, pageSize: fitFallback, showSizePicker: true, pageSizes: [8, 15, 30] });
const { setTable: setTableRaw } = useFitPageSize({
  fallback: fitFallback,
  count: () => filtered.value.length,
  pagination
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

async function removeRows(ids: Array<string | number>): Promise<void> {
  if (!demoMode.value) {
    const res = resourceOf(props.rows);
    if (res) {
      try {
        await partnerRemove(res, ids.map(String));
        // 20261115-mavis：单资源刷新即可（审计 F6），不再全量重拉 56+ 个数据集
        await reloadDataset(res);
        pushToast('success', `已删除 ${ids.length} 条记录`);
      } catch {
        // 20261115-mavis：失败提示由全局请求层原样弹出后端 msg（审计 F7），此处不再叠加通用文案
      }
      checked.value = [];
      return;
    }
  }
  const snapshot = [...props.rows];
  const idxs = ids
    .map(id => props.rows.findIndex(r => r[props.rowKey] === id))
    .filter(i => i >= 0)
    .sort((a, b) => b - a);
  // 20261114-chenweihua：rows 是父级共享的响应式集合，
  // 删除（含撤销恢复）必须就地反映到该集合，父级表格才能立即重绘；改为 emit 需父级
  // （各实体页签，均不在本批次文件范围内）逐个接管删除，超出本次改动边界。
  // eslint-disable-next-line vue/no-mutating-props -- 上一段说明：删除必须就地落到父级集合
  idxs.forEach(i => props.rows.splice(i, 1));
  checked.value = [];
  pushToast('warning', `已删除 ${ids.length} 条记录`, () => {
    // eslint-disable-next-line vue/no-mutating-props -- 同上：撤销即把快照写回同一集合
    props.rows.splice(0, props.rows.length, ...snapshot);
    pushToast('info', '已恢复删除的记录');
  });
}
function saveView(): void {
  if (viewName.value.trim()) {
    savedViews.value.push({ name: viewName.value.trim(), keyword: keyword.value, filters: { ...filterState } });
    viewName.value = '';
    pushToast('success', '视图已保存');
  }
}
function applyView(v: { keyword: string; filters: Record<string, string | null> }): void {
  keyword.value = v.keyword;
  Object.assign(filterState, v.filters);
}
/** 检索条「重置」：清空关键词与全部下拉条件 */
function resetAll(): void {
  keyword.value = '';
  props.filters.forEach(f => {
    filterState[f.key] = null;
  });
}

const tableCols = computed<DataTableColumns<any>>(() => {
  const cols: DataTableColumns<any> = [{ type: 'selection' }, ...props.columns];
  cols.push({
    title: '操作',
    key: '__act',
    width: 150,
    fixed: 'right',
    render: (r: any) =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => emit('view', r) }, () => '查看'),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => emit('edit', r) }, () => '编辑'),
        props.deletable
          ? h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => removeRows([r[props.rowKey]]) },
              () => '删除'
            )
          : null
      ])
  });
  return cols;
});
</script>

<template>
  <div class="crud">
    <Teleport :to="navEl || 'body'" :disabled="!searchInNav || !navEl">
      <PvSearchBar
        :keyword="keyword"
        :placeholder="searchPlaceholder"
        :filters="filters"
        :values="filterState"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="(k: string, v: string | null) => (filterState[k] = v)"
        @reset="resetAll"
      >
        <!--
        20261113-chenweihua：检索条这一排控件统一用默认 medium 尺寸（不写 size），
        按钮与关键词输入框同为主题的高度令牌，天然对齐；整域控件高度已在 partner-shell
        叠了 NConfigProvider 压到 30px（small 与 medium 同高），这里不写死尺寸，
        后续调主题时整排一起跟着变。
      -->
        <template #actions>
          <NDropdown
            v-if="savedViews.length"
            trigger="click"
            :options="savedViews.map((v, i) => ({ label: v.name, key: i }))"
            @select="(i: number) => applyView(savedViews[i])"
          >
            <NButton>视图</NButton>
          </NDropdown>
          <NInput
            :value="viewName"
            placeholder="命名视图"
            class="view-name-input"
            @update:value="(v: string) => (viewName = v)"
          />
          <NButton @click="saveView">保存</NButton>
          <!--
          20261113-chenweihua：页面自定义动作（如 PRM 的「商机报备」）的统一插口，
          位置排在「新建」之前，保证每页的主按钮恒在最右端，符合检索条规范第六节。
        -->
          <slot name="extra-actions" />
          <NButton v-if="createLabel" type="primary" @click="emit('create')">{{ createLabel }}</NButton>
        </template>
      </PvSearchBar>
    </Teleport>
    <Transition name="bulk">
      <div v-if="checked.length" class="bulk-bar">
        <span>
          已选
          <strong>{{ checked.length }}</strong>
        </span>
        <NButton size="tiny" type="error" @click="removeRows([...checked])">批量删除</NButton>
        <slot name="bulk" :ids="[...checked]" />
        <NButton size="tiny" quaternary @click="checked = []">取消</NButton>
      </div>
    </Transition>
    <NDataTable
      :ref="setTable"
      :checked-row-keys="checked"
      size="small"
      :bordered="false"
      striped
      :columns="tableCols"
      :data="filtered"
      :row-key="(r: any) => r[rowKey]"
      :pagination="pagination"
      :max-height="480"
      @update:checked-row-keys="(v: (string | number)[]) => (checked = v)"
    />
  </div>
</template>

<style scoped>
.crud {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.view-name-input {
  width: 110px;
}
.bulk-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgb(var(--warning-color) / 0.12);
  border: 1px solid rgb(var(--warning-color) / 0.3);
  border-radius: var(--pv-radius);
  padding: 8px 12px;
  font-size: 13px;
  color: var(--pv-warning);
}
.bulk-enter-active,
.bulk-leave-active {
  transition:
    border-color 0.2s,
    background-color 0.2s;
}
.bulk-enter-from,
.bulk-leave-to {
  opacity: 0;
}
</style>
