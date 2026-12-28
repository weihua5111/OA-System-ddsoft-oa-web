<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 后台配置页通用 CRUD：页头 + 概览统计 + 搜索筛选工具条 + 列表 + 新增/编辑抽屉 + 删除确认。
 * 依赖：NaiveUI、RsvPageHead/RsvStat/RsvEmpty/RsvIcon、usePortalText；约束：列与字段由父页面声明，分页走 PageListResult 外壳。
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NButton, NPopconfirm, useDialog } from 'naive-ui';
import type { DataTableColumns, FormInst } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';
import { displayValue, rowSearchText, statusMeta, tableScrollX, zh } from './admin-crud-display';
import RsvEmpty from './RsvEmpty.vue';
import RsvIcon from './RsvIcon.vue';
import RsvPageHead from './RsvPageHead.vue';
import RsvStat from './RsvStat.vue';

const props = withDefaults(
  defineProps<{
    /** 列表请求：返回 PageListResult */
    // 20261007-chenweihua: 回调用宽类型，避免每个调用页重复范型声明
    fetchPage: (params: Record<string, unknown>) => Promise<any>;
    onSave: (data: Record<string, unknown>) => Promise<any>;
    onRemove: (id: string) => Promise<any>;
    /** 表格列（NaiveUI 列声明，渲染保持轻） */
    columns: DataTableColumns<Record<string, unknown>>;
    /** 抽屉表单字段 */
    fields: Api.Reservation.CrudField[];
    /** 行主键字段，缺省 id */
    rowKey?: string;
    /** 页头标题 / 图标 / 一句话说明，均可选，旧调用不传也能直接用 */
    title?: string;
    icon?: string;
    description?: string;
  }>(),
  { rowKey: 'id', title: '配置管理', icon: 'settings', description: '' }
);

const { t } = usePortalText();
const dialog = useDialog();
const pageSize = 10;
const rows = ref<Record<string, unknown>[]>([]);
const total = ref(0);
const pageNum = ref(1);
const loading = ref(false);
const loadFailed = ref(false);
const deletingId = ref('');
const keyword = ref('');
const statusFilter = ref('');
const showDrawer = ref(false);
const submitting = ref(false);
const formRef = ref<FormInst | null>(null);
const model = reactive<Record<string, any>>({});
const editingId = ref('');

/** 记录每个字段 select 选项的「值 → 中文标签」，供表格单元格与筛选中文化反查 */
const optionLabels = computed(() => {
  const out = new Map<string, Map<string, string>>();
  props.fields.forEach(f => {
    if (!f.options?.length) return;
    const map = new Map<string, string>();
    f.options.forEach(o => map.set(String(o.value), String(o.label)));
    out.set(f.key, map);
  });
  return out;
});

/** status 列渲染为彩色 chip：启用/停用中文，不裸露 enabled/disabled */
function statusChip(value: unknown) {
  const { label, tone } = statusMeta(value, optionLabels.value);
  return h('span', { class: ['rsv-chip', 'crud__status', tone] }, label);
}

/** 20261228-chenweihua：各字段配置的 status 是筛选与概览统计的唯一判断依据 */
const hasStatus = computed(() => props.fields.some(f => f.key === 'status'));
const enabledCount = computed(
  () => rows.value.filter(r => ['enabled', 'active', 'true', '1'].includes(String(r.status ?? ''))).length
);
const disabledCount = computed(
  () => rows.value.filter(r => ['disabled', 'inactive', 'false', '0'].includes(String(r.status ?? ''))).length
);

/** 关键字搜索覆盖字段与列的主要键（排除状态，状态有独立筛选） */
const searchKeys = computed(() => {
  const keys = new Set<string>(['name', 'title', 'code', 'assetNo', 'planName', 'remark', 'summary', 'description']);
  props.fields.forEach(f => keys.add(f.key));
  props.columns.forEach((c: any) => {
    if (typeof c.key === 'string' && c.key !== '__ops') keys.add(c.key);
  });
  keys.delete('status');
  return [...keys];
});

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return rows.value.filter(row => {
    if (hasStatus.value && statusFilter.value && String(row.status ?? '') !== statusFilter.value) return false;
    if (!kw) return true;
    return rowSearchText(row, searchKeys.value, optionLabels.value).includes(kw);
  });
});
const hasFilter = computed(() => Boolean(keyword.value.trim() || statusFilter.value));
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const drawerTitle = computed(() => (editingId.value ? '编辑记录' : '新增记录'));

function rowId(row: Record<string, unknown>) {
  return String(row[props.rowKey] ?? row.id ?? '');
}

/**
 * 列尾追加操作列（编辑/删除）；列 title 统一过 zh()，避免表头英文、抽屉中文两种语言。
 * 20261228-chenweihua：status 列改渲染彩色 chip，其余裸枚举/布尔值走 displayValue。
 */
const tableColumns = computed<DataTableColumns<Record<string, unknown>>>(() => [
  ...props.columns.map((col: any) => {
    if (!col.title) return col;
    const mapped = { ...col, title: zh(String(col.title)) };
    if (mapped.key === 'status') {
      mapped.render = (row: Record<string, unknown>) => statusChip(row.status);
    } else if (!mapped.render && typeof mapped.key === 'string') {
      mapped.render = (row: Record<string, unknown>) => displayValue(mapped.key, row[mapped.key], optionLabels.value);
    }
    return mapped;
  }),
  {
    title: '',
    key: '__ops',
    width: 132,
    render(row) {
      const busy = deletingId.value !== '' && deletingId.value === rowId(row);
      return [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) },
          { default: () => t('action', 'edit') }
        ),
        h(
          NPopconfirm,
          { positiveText: t('action', 'delete'), negativeText: '取消', onPositiveClick: () => remove(row) },
          {
            trigger: () =>
              h(
                NButton,
                { size: 'tiny', quaternary: true, type: 'error', loading: busy },
                { default: () => t('action', 'delete') }
              ),
            default: () => t('action', 'confirm_delete')
          }
        )
      ];
    }
  }
]);

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await props.fetchPage({ pageNum: pageNum.value, pageSize });
    rows.value = res?.data?.rows ?? [];
    total.value = res?.data?.total ?? 0;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[AdminCrud] load failed:', e);
    rows.value = [];
    total.value = 0;
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function onPageChange(p: number) {
  pageNum.value = p;
  load();
}

function clearFilter() {
  keyword.value = '';
  statusFilter.value = '';
}

function setStatus(v: string) {
  statusFilter.value = v;
}

function defaultFor(f: Api.Reservation.CrudField) {
  if (f.type === 'switch') return false;
  if (f.type === 'number') return 0;
  return '';
}

function openCreate() {
  editingId.value = '';
  props.fields.forEach(f => {
    model[f.key] = defaultFor(f);
  });
  showDrawer.value = true;
}

function openEdit(row: Record<string, unknown>) {
  editingId.value = String(row.id ?? '');
  props.fields.forEach(f => {
    model[f.key] = row[f.key] ?? (f.type === 'switch' ? false : '');
  });
  showDrawer.value = true;
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  try {
    await formRef.value?.validate();
    const payload = { ...model };
    if (editingId.value) payload.id = editingId.value;
    const res = await props.onSave(payload);
    if (!res?.error) {
      showDrawer.value = false;
      load();
    } else {
      // 20261228-chenweihua：业务错误此前无任何提示，用户以为「点了没反应」
      window.$message?.error((res.error as Error).message || '保存失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[AdminCrud] save failed:', e);
    // 20261228-chenweihua：真实后端业务错误会 reject（@sa/axios 对 BACKEND_ERROR_CODE 直接 throw），
    // 只在 res.error 分支提示会导致真实环境下保存失败静默无反馈
    window.$message?.error((e as Error)?.message || '保存失败');
  } finally {
    submitting.value = false;
  }
}

async function remove(row: Record<string, unknown>) {
  // 删除互斥：同一时间只允许一条删除请求，行按钮用 loading 表示进行中
  if (deletingId.value !== '') return;
  deletingId.value = rowId(row) || '__deleting__';
  try {
    const res = await props.onRemove(String(row.id));
    if (!res?.error) {
      dialog.success({
        title: t('action', 'delete_success'),
        content: t('action', 'record_deleted'),
        positiveText: t('action', 'got_it')
      });
      load();
    } else {
      window.$message?.error((res.error as Error).message || '删除失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[AdminCrud] remove failed:', e);
    window.$message?.error((e as Error)?.message || '删除失败');
  } finally {
    deletingId.value = '';
  }
}

defineExpose({ reload: load });

onMounted(load);
</script>

<template>
  <div class="rsv-page crud">
    <!-- 20261228-chenweihua：搜索筛选工具条并入页头 actions 行，与标题、新增按钮同一行 -->
    <RsvPageHead class="crud__head" :title="title" :subtitle="description" :icon="icon">
      <template #actions>
        <div class="crud__head-row">
          <div class="crud__toolbar rsv-toolbar">
            <div class="crud__search">
              <NInput
                :value="keyword"
                size="small"
                clearable
                placeholder="搜索名称、编码或备注"
                @update:value="(v: string) => (keyword = v)"
              >
                <template #prefix>
                  <RsvIcon name="search" :size="14" />
                </template>
              </NInput>
            </div>
            <div v-if="hasStatus" class="crud__filters">
              <button type="button" class="crud__chip" :class="{ 'is-active': statusFilter === '' }" @click="setStatus('')">
                全部
              </button>
              <button
                type="button"
                class="crud__chip"
                :class="{ 'is-active': statusFilter === 'enabled' }"
                @click="setStatus('enabled')"
              >
                启用
              </button>
              <button
                type="button"
                class="crud__chip"
                :class="{ 'is-active': statusFilter === 'disabled' }"
                @click="setStatus('disabled')"
              >
                停用
              </button>
            </div>
            <span class="crud__count">
              共 {{ total }} 条
              <template v-if="hasFilter">· 筛选出 {{ filteredRows.length }} 条</template>
            </span>
            <div class="crud__actions">
              <NButton secondary size="small" :loading="loading" @click="load">
                <template #icon>
                  <RsvIcon name="refresh" :size="15" />
                </template>
                {{ t('action', 'refresh') }}
              </NButton>
            </div>
          </div>
          <NButton class="crud__add" type="primary" @click="openCreate">
            <template #icon>
              <RsvIcon name="plus" :size="15" />
            </template>
            {{ t('action', 'add') }}
          </NButton>
        </div>
      </template>
    </RsvPageHead>

    <section class="rsv-grid--stats crud__stats">
      <RsvStat label="总记录" :value="total" hint="配置记录总数" icon="list" />
      <template v-if="hasStatus">
        <RsvStat label="启用中" :value="enabledCount" hint="当前页状态为启用" icon="check" tone="success" />
        <RsvStat label="已停用" :value="disabledCount" hint="当前页状态为停用" icon="close" tone="warning" />
      </template>
    </section>

    <section class="rsv-panel crud__panel">
      <div v-if="filteredRows.length" class="crud__table">
        <NDataTable
          :columns="tableColumns"
          :data="filteredRows"
          :loading="loading"
          :scroll-x="tableScrollX(columns)"
          :pagination="false"
          :row-key="(r: Record<string, unknown>) => String(r[rowKey ?? 'id'])"
          size="small"
          :bordered="false"
        />
      </div>
      <div v-else class="crud__empty">
        <RsvEmpty
          v-if="loadFailed"
          icon="warn"
          title="数据加载失败"
          description="请检查网络或稍后重试，已加载的数据不会受影响"
        >
          <NButton type="primary" size="small" @click="load">重新加载</NButton>
        </RsvEmpty>
        <RsvEmpty
          v-else-if="hasFilter"
          icon="search"
          title="没有找到匹配的记录"
          description="换个关键词或状态筛选试试，也可以清空筛选查看全部记录。"
        >
          <NButton type="primary" secondary size="small" @click="clearFilter">清空筛选</NButton>
        </RsvEmpty>
        <RsvEmpty
          v-else
          icon="info"
          :title="loading ? '正在加载…' : '暂无配置数据'"
          description="点击右上角「新增」创建第一条记录。"
        />
      </div>

      <div v-if="total > pageSize" class="crud__pager">
        <span class="crud__pager-info">第 {{ pageNum }} / {{ pageCount }} 页</span>
        <NPagination :page="pageNum" :page-size="pageSize" :item-count="total" @update:page="onPageChange" />
      </div>
    </section>

    <NDrawer :show="showDrawer" :width="'min(760px, 94vw)'" @update:show="(v: boolean) => (showDrawer = v)">
      <NDrawerContent :title="drawerTitle" closable>
        <!-- 20261228-chenweihua：表单抽屉三列网格布局，键值左右排布，textarea 独占一行 -->
        <NForm ref="formRef" class="crud__form" :model="model" label-placement="left" label-width="auto" size="small">
          <template v-for="f in fields" :key="f.key">
            <NFormItem :class="{ 'crud__field--full': f.type === 'textarea' }" :label="zh(f.label)" :path="f.key">
              <NSwitch
                v-if="f.type === 'switch'"
                :value="model[f.key]"
                @update:value="(v: boolean) => (model[f.key] = v)"
              />
              <NInputNumber
                v-else-if="f.type === 'number'"
                :value="model[f.key]"
                class="crud__number"
                @update:value="(v: number | null) => (model[f.key] = v)"
              />
              <NSelect
                v-else-if="f.type === 'select'"
                :value="model[f.key]"
                :options="f.options ?? []"
                @update:value="(v: string | null) => (model[f.key] = v)"
              />
              <NInput
                v-else-if="f.type === 'textarea'"
                :value="model[f.key]"
                type="textarea"
                :rows="4"
                @update:value="(v: string) => (model[f.key] = v)"
              />
              <NInput v-else :value="model[f.key]" @update:value="(v: string) => (model[f.key] = v)" />
            </NFormItem>
          </template>
        </NForm>
        <template #footer>
          <div class="crud__drawer-foot">
            <NButton @click="showDrawer = false">取消</NButton>
            <NButton type="primary" :loading="submitting" @click="submit">{{ t('action', 'save') }}</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.crud {
  gap: 14px;
}
.crud__stats {
  margin: 0;
}
.crud__panel {
  overflow: hidden;
}
/* 20261228-chenweihua：标题区不参与平分，右侧操作区承载搜索筛选条 + 新增按钮 */
.crud__head :deep(.rsv-head__main) {
  flex: 0 0 auto;
}
.crud__head :deep(.rsv-head__actions) {
  flex: 1 1 620px;
  min-width: 0;
}
.crud__head-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  width: 100%;
  justify-content: flex-end;
}
.crud__toolbar {
  flex: 1 1 auto;
  flex-wrap: nowrap;
  min-width: 0;
  padding: 8px;
  border-bottom: none;
  overflow-x: auto;
  scrollbar-width: none;
}
.crud__toolbar::-webkit-scrollbar {
  display: none;
}
.crud__search {
  flex: 1 1 220px;
  min-width: 0;
  max-width: 360px;
}
.crud__add {
  flex: 0 0 auto;
}
.crud__filters {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  padding: 2px;
  border-radius: 999px;
  background: var(--pv-fill);
}
.crud__chip {
  padding: 4px 12px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.crud__chip:hover {
  color: var(--pv-primary);
}
.crud__chip.is-active {
  color: var(--pv-primary);
  background: var(--pv-surface);
  box-shadow: var(--pv-shadow-sm);
  font-weight: 600;
}
.crud__count {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.crud__actions {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
}
.crud__table {
  padding: 0;
}
.crud__empty {
  padding: 8px 16px 20px;
}
.crud__number {
  width: 100%;
}
.crud__pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 10px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
.crud__pager-info {
  font-size: 12px;
  color: var(--pv-muted);
}
.crud__drawer-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
/* 20261228-chenweihua：表单字段一行三列，间距紧凑；textarea 跨整行 */
.crud__form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 10px;
  align-items: start;
}
.crud__form :deep(.n-form-item) {
  margin: 0;
  min-width: 0;
  align-items: center;
}
.crud__form :deep(.n-form-item-label) {
  padding-right: 8px;
  white-space: nowrap;
}
.crud__form :deep(.crud__field--full) {
  grid-column: 1 / -1;
}
.crud__form :deep(.n-form-item-blank) {
  min-width: 0;
}
</style>
