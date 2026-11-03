<script setup lang="ts">
/**
 * 竞争对手（结构级 1:1 对齐原型《竞争对手》）
 *
 * 20261027-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>筛选行</b>：搜索关键词 / 竞争能力 / 创建时间 / 负责人员 / 发布人员 / 查询 / 重置，
 * 右端「高级搜索」放行业与城市（后端支持，原型主行放不下）。
 *
 * <p><b>工具栏</b>：添加。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄ + 分页器。
 *
 * <p><b>列</b>：公司名称 / 负责人员 / 竞争能力 / 所在地区 / 人员规模 / 创建人员 / 最后更新 /
 * 操作（详情 · 删除）。编辑是原型没有的额外动作，按规矩挪到底栏「更多操作⌄」。
 *
 * <p><b>已知差距</b>：
 * - 「竞争能力」后端竞争对手表没有这个字段，列位保留、显示「—」，筛选位保留但禁用；
 * - 「发布人员」后端查询对象没有 creatorId 入参，当前只对已加载的这一页过滤。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmCompetitorApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmCompetitor, CrmCompetitorCmd } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmDetailModal from '@/views/crms/components/CrmDetailModal.vue';
import type { CrmDetailField } from '@/views/crms/components/CrmDetailModal.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { MARKETING_PERMS } from '@/views/crms/marketing/perms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmScrollX } from '@/views/crms/utils/column';
import CompetitorFilterBar from './components/CompetitorFilterBar.vue';
import CompetitorFormModal from './components/CompetitorFormModal.vue';
import { buildCompetitorColumns } from './competitorColumns';
import { buildCompetitorQuery, createCompetitorFilters } from './competitorFilters';
import type { CompetitorFilterValue } from './competitorFilters';

defineOptions({ name: 'CrmCompetitorList' });

/** 竞争能力选项（原型取值；后端暂无该字段，筛选位禁用） */
const ABILITY_OPTIONS = [
  { label: '强', value: '强' },
  { label: '中', value: '中' },
  { label: '弱', value: '弱' }
];

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const store = useCrmStore();

const rows = ref<CrmCompetitor[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<CompetitorFilterValue>(createCompetitorFilters());
const userOptions = ref<CrmPickerOption[]>([]);

/** 创建人 id → 姓名（用于「创建人员」列） */
const createByNames = computed(() => {
  const map: Record<string, string> = {};
  userOptions.value.forEach(item => {
    map[item.value] = item.name ?? item.label;
  });
  return map;
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCompetitorApi.page(buildCompetitorQuery(filters.value, page.value, pageSize.value));
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    // 20261026-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
  }
}

/**
 * 表格真正展示的行。
 *
 * 20261027-chenweihua：「发布人员」后端没有入参，只在前端对已加载的这一页过滤。
 */
const displayRows = computed<CrmCompetitor[]>(() => {
  const publisherId = filters.value.publisherId;
  if (!publisherId) return rows.value;
  return rows.value.filter(row => String(row.createBy ?? '') === publisherId);
});

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createCompetitorFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

/* ---------------- 弹窗状态 ---------------- */

const formShow = ref(false);
const editingCompetitor = ref<CrmCompetitor | null>(null);
const detailShow = ref(false);
const detailCompetitor = ref<CrmCompetitor | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingCompetitor.value = null;
  formShow.value = true;
}

function openEdit(row: CrmCompetitor): void {
  editingCompetitor.value = row;
  formShow.value = true;
}

function openDetail(row: CrmCompetitor): void {
  detailCompetitor.value = row;
  detailShow.value = true;
}

async function submitForm(payload: CrmCompetitorCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmCompetitorApi.update(payload);
      message.success('竞争对手已更新');
    } else {
      await crmCompetitorApi.create(payload);
      message.success('竞争对手已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmCompetitor): void {
  dialog.warning({
    title: '删除竞争对手',
    content: `确认删除竞争对手「${row.competitorName}」？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCompetitorApi.remove(row.id);
        message.success('竞争对手已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 详情弹窗的字段 */
const detailFields = computed<CrmDetailField[]>(() => {
  const row = detailCompetitor.value;
  if (!row) return [];
  return [
    { label: '编号', value: formatCrmText(row.competitorNo) },
    { label: '公司名称', value: formatCrmText(row.competitorName) },
    { label: '官网', value: formatCrmText(row.website) },
    { label: '行业', value: formatCrmText(row.industry) },
    { label: '人员规模', value: formatCrmText(row.scale) },
    { label: '所在地区', value: [row.province, row.city].filter(Boolean).join('') || '—' },
    { label: '负责人员', value: formatCrmText(row.ownerName) },
    { label: '最后更新', value: formatCrmDateTime(row.updateTime) },
    { label: '公司介绍', value: formatCrmText(row.companyIntro), span: true },
    { label: '核心优势', value: formatCrmText(row.advantage), span: true },
    { label: '核心劣势', value: formatCrmText(row.disadvantage), span: true },
    { label: '应对策略', value: formatCrmText(row.strategy), span: true },
    { label: '备注', value: formatCrmText(row.remark), span: true }
  ];
});

/* ---------------- 更多操作⌄（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(MARKETING_PERMS.competitor.edit.code)) options.push({ label: '编辑', key: 'edit' });
  if (hasAuth(MARKETING_PERMS.competitor.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function selectedRows(): CrmCompetitor[] {
  return displayRows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

function handleMoreSelect(key: string): void {
  const targets = selectedRows();
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  if (key === 'edit') {
    openEdit(targets[0]);
    return;
  }
  if (key === 'remove') {
    handleRemoveSelected(targets).catch(() => undefined);
  }
}

async function handleRemoveSelected(targets: CrmCompetitor[]): Promise<void> {
  dialog.warning({
    title: '删除竞争对手',
    content: `确认删除勾选的 ${targets.length} 个竞争对手？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(targets.map(row => crmCompetitorApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 个，${failed} 个失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 个竞争对手`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = displayRows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = displayRows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 列 ---------------- */

const baseColumns = computed(() =>
  buildCompetitorColumns(
    {
      onDetail: row => openDetail(row),
      onRemove: hasAuth(MARKETING_PERMS.competitor.remove.code) ? row => handleRemove(row) : undefined
    },
    createByNames.value
  )
);

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'competitor',
  list: 'list',
  fixedKeys: ['action'],
  selection: true
});

const rowKey = (row: CrmCompetitor): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="竞争对手" description="记录对手的优势、劣势与我方应对策略">
    <CompetitorFilterBar
      :filters="filters"
      :user-options="userOptions"
      :ability-options="ABILITY_OPTIONS"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NAlert v-if="filters.publisherId" type="warning" :bordered="false" size="small" class="crm-competitor__tip">
      后端竞争对手查询没有「发布人员」入参，当前只对已加载的这一页生效。
    </NAlert>

    <CrmListToolbar
      module="competitor"
      list="list"
      :column-state="columnState"
      :query="filters"
      :export-columns="exportColumns"
      export-file-name="竞争对手"
      :column-defs="columnDefs"
      :show-add="false"
      :show-import="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:column-state="v => (columnState = v)"
    >
      <template #actions>
        <NButton v-if="hasAuth(MARKETING_PERMS.competitor.add.code)" type="primary" @click="openCreate">添加</NButton>
      </template>
    </CrmListToolbar>

    <NDataTable
      class="crm-competitor__table"
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="displayRows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无竞争对手记录" size="small" />
      </template>
    </NDataTable>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :selected-count="checkedRowKeys.length"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    >
      <template #actions>
        <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
          <NButton size="small">
            更多操作
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <CompetitorFormModal
      :show="formShow"
      :competitor="editingCompetitor"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
    <CrmDetailModal
      :show="detailShow"
      title="竞争对手详情"
      :fields="detailFields"
      @update:show="v => (detailShow = v)"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-competitor__tip {
  margin-bottom: 12px;
}
</style>
