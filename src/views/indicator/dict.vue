<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标字典（FR-DICT-01~06 / FR-CRUD-01~05）
 * 依赖：data/service、components/dict/*
 * 被依赖：路由 /indicator/dict
 * 约束：删除受引用校验（预警规则/场景），失败原文透出给用户，不静默吞掉；
 *       撤销删除走 indicatorCreate 重建，因此只回传字典字段，不回传派生值。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import type { IndicatorDraft, IndicatorRow } from '@/types/api/indicator';
import DictDetailDrawer from '@/views/indicator/components/dict/DictDetailDrawer.vue';
import DictFormModal from '@/views/indicator/components/dict/DictFormModal.vue';
import ImPage from '@/views/indicator/components/ImPage.vue';
import { DOMAINS } from './constants';
import { DS } from './data/service';
import { useIndicatorStore } from './store';

defineOptions({ name: 'IndicatorDict' });

const store = useIndicatorStore();
const message = useMessage();
const dialog = useDialog();

const loading = ref(true);
const list = ref<IndicatorRow[]>([]);
const catalog = ref<IndicatorRow[]>([]);
const total = ref(0);
const cat = ref('全部');
const search = ref(store.keyword);
const status = ref('');
const page = ref(1);
const pageSize = ref(15);

const showDetail = ref(false);
const detailRow = ref<IndicatorRow | null>(null);
const showForm = ref(false);
const formRow = ref<IndicatorRow | null>(null);

const statusOptions = [
  { label: '状态：全部', value: '' },
  { label: '启用', value: '启用' },
  { label: '停用', value: '停用' }
];

const treeData = computed<TreeOption[]>(() =>
  ['全部', ...DOMAINS].map(c => ({
    key: c,
    label: c,
    suffix: () =>
      h(
        'span',
        { class: 'im-dict__count' },
        String(c === '全部' ? catalog.value.length : catalog.value.filter(i => i.domain === c).length)
      )
  }))
);

/* 20261115：表格走服务端分页，catalog 只用于分类树计数与全量下拉 */
const rows = computed(() => list.value);

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [15, 30, 50],
  onUpdatePage: (p: number) => {
    page.value = p;
    load();
  },
  onUpdatePageSize: (s: number) => {
    pageSize.value = s;
    page.value = 1;
    load();
  }
}));

function toDraft(row: IndicatorRow): IndicatorDraft {
  return {
    code: row.code,
    name: row.name,
    domain: row.domain,
    unit: row.unit,
    kind: row.kind,
    dir: row.dir,
    dept: row.dept,
    base: row.base,
    target: row.target,
    source: row.source,
    cycle: row.cycle,
    definition: row.definition,
    formula: row.formula,
    precision: row.precision,
    levels: row.levels,
    firstOut: row.firstOut
  };
}

function errText(err: unknown) {
  return err instanceof Error ? err.message : '操作失败';
}

function openDetail(row: IndicatorRow) {
  detailRow.value = row;
  showDetail.value = true;
}

function openForm(row: IndicatorRow | null) {
  formRow.value = row;
  showForm.value = true;
}

async function toggleStatus(row: IndicatorRow) {
  try {
    const r = await DS.mutate('indicatorToggle', { id: row.id });
    message.success(`指标「${row.name}」已${r.status}`);
    store.bump();
  } catch (err) {
    message.error(errText(err));
  }
}

async function undoDelete(draft: IndicatorDraft) {
  try {
    await DS.mutate('indicatorCreate', { data: draft });
    message.success('已撤销删除，指标已恢复');
    store.bump();
  } catch (err) {
    message.error(errText(err));
  }
}

async function doDelete(row: IndicatorRow) {
  const draft = toDraft(row);
  try {
    await DS.mutate('indicatorDelete', { id: row.id });
    store.bump();
    message.success(
      () =>
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, [
          h('span', '指标已删除'),
          h(
            NButton,
            { text: true, type: 'primary', size: 'small', onClick: () => undoDelete(draft) },
            { default: () => '撤销' }
          )
        ]),
      { duration: 6000 }
    );
  } catch (err) {
    message.error(errText(err), { duration: 6000 });
  }
}

function confirmDelete(row: IndicatorRow) {
  dialog.warning({
    title: '删除指标',
    content: () =>
      h('div', [
        h('p', { style: { margin: '0' } }, [
          h('span', '确定删除指标「'),
          h('b', row.name),
          h('span', `」（${row.code}）？`)
        ]),
        h(
          'p',
          { style: { margin: '6px 0 0', fontSize: '12px', opacity: '0.65' } },
          '被预警规则或场景引用的指标不允许物理删除，请改用停用。'
        )
      ]),
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => doDelete(row)
  });
}

function actionButton(label: string, onClick: (e: MouseEvent) => void, danger = false) {
  return h(
    NButton,
    { text: true, type: danger ? 'error' : 'primary', size: 'tiny', onClick },
    { default: () => label }
  );
}

const columns = computed<DataTableColumns<IndicatorRow>>(() => [
  { title: '指标名称', key: 'name', minWidth: 170, render: row => h('span', { class: 'im-dict__name' }, row.name) },
  { title: '编码', key: 'code', width: 110 },
  {
    title: '指标域',
    key: 'domain',
    width: 110,
    render: row => h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => row.domain })
  },
  {
    title: '类型',
    key: 'kind',
    width: 90,
    align: 'center',
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.kind === 'rate' ? 'info' : 'default', bordered: false },
        { default: () => (row.kind === 'rate' ? '率指标' : '量指标') }
      )
  },
  {
    title: '方向',
    key: 'dir',
    width: 80,
    align: 'center',
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.dir > 0 ? 'success' : 'warning', bordered: false },
        { default: () => (row.dir > 0 ? '正向' : '负向') }
      )
  },
  { title: '单位', key: 'unit', width: 70 },
  { title: '周期', key: 'cycle', width: 70 },
  { title: '数据来源', key: 'source', width: 100 },
  { title: '管理部门', key: 'dept', width: 120 },
  {
    title: '监测状态',
    key: 'monitorStatus',
    width: 100,
    align: 'center',
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.monitorStatus === '监测中' ? 'info' : 'default', bordered: false },
        { default: () => (row.monitorStatus === '监测中' ? '监测中' : '未纳入') }
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    align: 'center',
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.status === '启用' ? 'success' : 'default', bordered: false },
        { default: () => row.status }
      )
  },
  {
    title: '操作',
    key: 'op',
    width: 190,
    fixed: 'right',
    render: row =>
      h('div', { class: 'im-dict__ops' }, [
        actionButton('详情', e => {
          e.stopPropagation();
          openDetail(row);
        }),
        actionButton('编辑', e => {
          e.stopPropagation();
          openForm(row);
        }),
        actionButton(row.status === '启用' ? '停用' : '启用', e => {
          e.stopPropagation();
          toggleStatus(row);
        }),
        actionButton(
          '删除',
          e => {
            e.stopPropagation();
            confirmDelete(row);
          },
          true
        )
      ])
  }
]);

function rowProps(row: IndicatorRow) {
  return {
    style: 'cursor: pointer',
    onClick: () => openDetail(row)
  };
}

function onSelectCat(keys: (string | number)[]) {
  cat.value = keys.length ? String(keys[0]) : '全部';
}

function setSearch(value: string) {
  search.value = value;
}

function setStatus(value: string) {
  status.value = value;
}

function setDetailShow(value: boolean) {
  showDetail.value = value;
}

function setFormShow(value: boolean) {
  showForm.value = value;
}

async function load() {
  loading.value = true;
  try {
    const [res, all] = await Promise.all([
      DS.get('indicators', {
        domain: cat.value === '全部' ? '' : cat.value,
        status: status.value,
        q: search.value.trim(),
        page: page.value,
        pageSize: pageSize.value
      }),
      DS.get('indicators', { page: 1, pageSize: 200 })
    ]);
    list.value = res.list;
    total.value = res.total;
    catalog.value = all.list;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
watch([cat, status, search], () => {
  page.value = 1;
  load();
});
</script>

<template>
  <ImPage title="指标字典" :subtitle="`指标管理 · 共 ${total} 个指标 · 点击行查看详情`">
    <div class="im-dict">
      <NCard size="small" :bordered="false" class="im-dict__tree">
        <p class="im-dict__tree-title">指标分类（按指标域）</p>
        <NTree
          :data="treeData"
          :selected-keys="[cat]"
          block-line
          :cancelable="false"
          @update:selected-keys="onSelectCat"
        />
      </NCard>

      <div class="im-dict__main">
        <NCard size="small" :bordered="false">
          <div class="im-dict__toolbar">
            <NInput
              :value="search"
              placeholder="搜索名称 / 编码 / 部门"
              clearable
              class="im-dict__search"
              @update:value="setSearch"
            />
            <NSelect :value="status" :options="statusOptions" class="im-dict__status" @update:value="setStatus" />
            <span class="im-dict__spacer" />
            <NButton type="primary" size="small" @click="openForm(null)">＋ 新增指标</NButton>
          </div>
        </NCard>

        <NCard size="small" :bordered="false" class="im-dict__table-card">
          <NSpin :show="loading">
            <NDataTable
              :columns="columns"
              :data="rows"
              :pagination="pagination"
              :row-props="rowProps"
              :bordered="false"
              size="small"
              remote
              :scroll-x="1420"
            >
              <template #empty>
                <div class="im-dict__empty">
                  <NEmpty description="未找到匹配的指标" />
                  <NButton type="primary" size="small" @click="openForm(null)">＋ 新增指标</NButton>
                </div>
              </template>
            </NDataTable>
          </NSpin>
        </NCard>
      </div>
    </div>

    <DictDetailDrawer :show="showDetail" :row="detailRow" @update:show="setDetailShow" />
    <DictFormModal :show="showForm" :row="formRow" @update:show="setFormShow" @saved="store.bump()" />
  </ImPage>
</template>

<style scoped>
.im-dict {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 12px;
  /* 20261115-chenweihua：左侧「指标分类」卡片与右侧主区等高，按行高拉平 */
  align-items: stretch;
}

.im-dict__tree-title {
  margin: 0 0 8px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-dict__main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.im-dict__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.im-dict__search {
  width: 240px;
}

.im-dict__status {
  width: 150px;
}

.im-dict__spacer {
  flex: 1 1 auto;
}

.im-dict__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 32px 0;
}

:deep(.im-dict__count) {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color) / 0.45);
}

:deep(.im-dict__name) {
  font-weight: 600;
}

:deep(.im-dict__ops) {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}

@media (width <= 1100px) {
  .im-dict {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
