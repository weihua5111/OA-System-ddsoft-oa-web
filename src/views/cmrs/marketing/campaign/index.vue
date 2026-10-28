<script setup lang="ts">
/**
 * 营销活动（结构级 1:1 对齐原型《营销活动》）
 *
 * 20261027-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>筛选行</b>：搜索关键词 / 活动类型 / 活动状态 / 发布时间 / 负责人员 / 查询 / 重置，
 * 右端是「高级搜索」（开始时间 / 结束时间）。
 *
 * <p><b>工具栏</b>：发布活动。原型这一页没有「导入 / 排序 / 列表」。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄ + 分页器。
 *
 * <p><b>列</b>：活动标题 / 活动类型 / 开始时间 / 结束时间 / 活动状态 / 预计成本 / 预计收入 /
 * 负责人员 / 操作（详情 · 删除）。
 *
 * <p><b>状态流转</b>：状态不在表单里改 —— 改状态要重新提交整行活动，
 * 期间活动其它字段被别人改过就会把人家的修改覆盖掉；
 * 编辑表单里也没有状态字段（表单改状态等于绕过流转规则）。
 * 状态流转与编辑是原型行内没有的额外动作，按规矩挪到底栏「更多操作⌄」，对勾选行生效。
 *
 * <p><b>已知差距</b>：
 * - 「预计收入」后端营销活动表没有这个字段（只有预算与实际花费），列位保留、显示「—」；
 * - 「发布时间」后端的日期区间落在**开始时间**上，与原型不是同一列，页面上写明；
 * - 原型高级搜索里的「发布人员 / 参与人员」后端查询对象没有对应入参，不给假筛选。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { changeCrmCampaignStatus, crmCampaignApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import type { CrmCampaign, CrmCampaignCmd, CrmCampaignStatus } from '@/types/api/cmrs';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import CrmDetailModal from '@/views/cmrs/components/CrmDetailModal.vue';
import type { CrmDetailField } from '@/views/cmrs/components/CrmDetailModal.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import { MARKETING_PERMS } from '@/views/cmrs/marketing/perms';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import { formatCrmAmount, formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { CRM_CAMPAIGN_STATUS_LABEL } from '@/types/api/cmrs';
import CampaignFilterBar from './components/CampaignFilterBar.vue';
import CampaignFormModal from './components/CampaignFormModal.vue';
import CampaignStatusModal from './components/CampaignStatusModal.vue';
import { CRM_CAMPAIGN_SCROLL_X, buildCampaignColumns } from './campaignColumns';
import { buildCampaignQuery, createCampaignFilters } from './campaignFilters';
import type { CampaignFilterValue } from './campaignFilters';

defineOptions({ name: 'CrmCampaignList' });

/**
 * 活动类型选项。
 *
 * 20261027-chenweihua：取值照 Axure 注释原文（全部 / 促销活动 / 品牌活动 / 会议营销），
 * 不自己编一套。后端营销活动表的 campaign_type 存的就是这几个中文名。
 */
const CAMPAIGN_TYPE_OPTIONS = [
  { label: '促销活动', value: '促销活动' },
  { label: '品牌活动', value: '品牌活动' },
  { label: '会议营销', value: '会议营销' }
];

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const store = useCrmStore();

const rows = ref<CrmCampaign[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<CampaignFilterValue>(createCampaignFilters());
const userOptions = ref<CrmPickerOption[]>([]);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCampaignApi.page(buildCampaignQuery(filters.value, page.value, pageSize.value));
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

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createCampaignFilters();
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
const editingCampaign = ref<CrmCampaign | null>(null);
const statusShow = ref(false);
const statusCampaign = ref<CrmCampaign | null>(null);
const detailShow = ref(false);
const detailCampaign = ref<CrmCampaign | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingCampaign.value = null;
  formShow.value = true;
}

function openEdit(row: CrmCampaign): void {
  editingCampaign.value = row;
  formShow.value = true;
}

function openStatus(row: CrmCampaign): void {
  statusCampaign.value = row;
  statusShow.value = true;
}

function openDetail(row: CrmCampaign): void {
  detailCampaign.value = row;
  detailShow.value = true;
}

async function submitForm(payload: CrmCampaignCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmCampaignApi.update(payload);
      message.success('营销活动已更新');
    } else {
      // 状态不传：后端新建时固定置为「未开始」，采信前端传值会绕过状态机
      await crmCampaignApi.create(payload);
      message.success('营销活动已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

async function submitStatus(status: CrmCampaignStatus): Promise<void> {
  const target = statusCampaign.value;
  if (!target) return;
  submitting.value = true;
  try {
    await changeCrmCampaignStatus(target.id, status);
    message.success('活动状态已流转');
    statusShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmCampaign): void {
  dialog.warning({
    title: '删除营销活动',
    content: `确认删除营销活动「${row.campaignName}」？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCampaignApi.remove(row.id);
        message.success('营销活动已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 详情弹窗的字段 */
const detailFields = computed<CrmDetailField[]>(() => {
  const row = detailCampaign.value;
  if (!row) return [];
  return [
    { label: '活动编号', value: formatCrmText(row.campaignNo) },
    { label: '活动标题', value: formatCrmText(row.campaignName) },
    { label: '活动类型', value: formatCrmText(row.campaignType) },
    { label: '活动状态', value: crmLabel(CRM_CAMPAIGN_STATUS_LABEL, row.status) },
    { label: '开始时间', value: formatCrmDateTime(row.startTime) },
    { label: '结束时间', value: formatCrmDateTime(row.endTime) },
    { label: '预计成本', value: formatCrmAmount(row.budget) },
    { label: '实际花费', value: formatCrmAmount(row.actualCost) },
    { label: '目标人数', value: row.targetCount ?? '—' },
    { label: '实际人数', value: row.actualCount ?? '—' },
    { label: '负责人员', value: formatCrmText(row.ownerName) },
    { label: '创建时间', value: formatCrmDateTime(row.createTime) },
    { label: '活动内容', value: formatCrmText(row.content), span: true },
    { label: '备注', value: formatCrmText(row.remark), span: true }
  ];
});

/* ---------------- 更多操作⌄（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(MARKETING_PERMS.campaign.edit.code)) {
    options.push({ label: '状态流转', key: 'status' });
    options.push({ label: '编辑', key: 'edit' });
  }
  if (hasAuth(MARKETING_PERMS.campaign.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function selectedRows(): CrmCampaign[] {
  return rows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

function handleMoreSelect(key: string): void {
  const targets = selectedRows();
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  if (key === 'status') {
    openStatus(targets[0]);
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

async function handleRemoveSelected(targets: CrmCampaign[]): Promise<void> {
  dialog.warning({
    title: '删除营销活动',
    content: `确认删除勾选的 ${targets.length} 个营销活动？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(targets.map(row => crmCampaignApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 个，${failed} 个失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 个营销活动`);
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
  checkedRowKeys.value = rows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 列 ---------------- */

const baseColumns = computed(() =>
  buildCampaignColumns({
    onDetail: row => openDetail(row),
    onRemove: hasAuth(MARKETING_PERMS.campaign.remove.code) ? row => handleRemove(row) : undefined
  })
);

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'campaign',
  list: 'list',
  fixedKeys: ['action'],
  selection: true
});

const rowKey = (row: CrmCampaign): string => row.id;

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
  <CrmPageShell title="营销活动" description="活动的预算、人数与状态流转都在这里维护">
    <CampaignFilterBar
      :filters="filters"
      :user-options="userOptions"
      :campaign-type-options="CAMPAIGN_TYPE_OPTIONS"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NAlert type="info" :bordered="false" size="small" class="crm-campaign__tip">
      后端营销活动的日期区间落在「开始时间」上，与原型的「发布时间」不是同一列； 原型高级搜索里的「发布人员 /
      参与人员」后端暂未开放入参。
    </NAlert>

    <CrmListToolbar
      module="campaign"
      list="list"
      :column-state="columnState"
      :query="filters"
      :export-columns="exportColumns"
      export-file-name="营销活动"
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
        <NButton v-if="hasAuth(MARKETING_PERMS.campaign.add.code)" type="primary" @click="openCreate">发布活动</NButton>
      </template>
    </CrmListToolbar>

    <NDataTable
      class="crm-campaign__table"
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_CAMPAIGN_SCROLL_X"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无营销活动" size="small" />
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

    <CampaignFormModal
      :show="formShow"
      :campaign="editingCampaign"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
    <CampaignStatusModal
      :show="statusShow"
      :current-status="statusCampaign?.status ?? null"
      :campaign-name="statusCampaign?.campaignName ?? ''"
      :submitting="submitting"
      @update:show="v => (statusShow = v)"
      @submit="submitStatus"
    />
    <CrmDetailModal
      :show="detailShow"
      title="营销活动详情"
      :fields="detailFields"
      @update:show="v => (detailShow = v)"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-campaign__tip {
  margin-bottom: 12px;
}
</style>
