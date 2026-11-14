<script setup lang="ts">
// 20261114-chenweihua：联合营销 TCMA / MDF 联合基金活动台账（新建 + 核销结算 + 预算使用率）。
// 依赖：demo/incentive(idb.campaigns、addCampaign、settleCampaign)、demo/store(db.partners)。被依赖：marketing.vue。
// 约束：使用率 = 已用 ÷ 预算，超预算标红（钱已经花出去、活动却没回收）；核销结算必须二次确认。
//       模板里不用 v-model:xxx —— 本项目 ESLint 的 vue/no-v-model-argument 不允许组件带参双向绑定，统一写成 :value + @update:value。
import { computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm, NTag } from 'naive-ui';
import type { MarketingCampaign } from '../demo/incentive';
import { addCampaign, idb, settleCampaign } from '../demo/incentive';
import { db, pushToast } from '../demo/store';

const typeLabel: Record<MarketingCampaign['type'], string> = {
  tcma: 'TCMA 联合营销',
  mdf_coop: 'MDF 联合基金'
};
const statusLabel: Record<MarketingCampaign['status'], string> = {
  draft: '草稿',
  running: '进行中',
  settled: '已核销',
  closed: '已关闭'
};
const statusTagType: Record<MarketingCampaign['status'], 'primary' | 'success' | 'default' | 'warning'> = {
  draft: 'warning',
  running: 'primary',
  settled: 'success',
  closed: 'default'
};

const statusFilter = ref<string | null>(null);
const typeFilter = ref<string | null>(null);

function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? '—';
}

const rows = computed(() =>
  idb.campaigns.filter(
    c => (!statusFilter.value || c.status === statusFilter.value) && (!typeFilter.value || c.type === typeFilter.value)
  )
);

function statusTag(status: MarketingCampaign['status']) {
  return h(NTag, { size: 'small', type: statusTagType[status], bordered: false }, () => statusLabel[status]);
}

/** 使用率超预算要一眼可见：接近预算标黄，超支标红 */
function usageClass(c: MarketingCampaign): string {
  if (c.budget <= 0) return 'num';
  const rate = c.usedAmount / c.budget;
  if (rate > 1) return 'num is-over';
  return rate >= 0.8 ? 'num is-near' : 'num';
}

function usageText(c: MarketingCampaign): string {
  if (c.budget <= 0) return '—';
  return `${((c.usedAmount / c.budget) * 100).toFixed(0)}%`;
}

// ---------------------------------------------------------------- 新建活动
const modalShow = ref(false);
const form = reactive({
  name: '',
  partnerId: '',
  type: 'tcma' as MarketingCampaign['type'],
  budget: 0,
  status: 'running' as MarketingCampaign['status'],
  startDate: '',
  endDate: '',
  owner: ''
});
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.name, value: p.id })));
const typeOptions = [
  { label: typeLabel.tcma, value: 'tcma' },
  { label: typeLabel.mdf_coop, value: 'mdf_coop' }
];
/** 筛选用状态表比新建用表全：已核销/已关闭也要能筛出来复盘 */
const filterStatusOptions = [
  { label: statusLabel.draft, value: 'draft' },
  { label: statusLabel.running, value: 'running' },
  { label: statusLabel.settled, value: 'settled' },
  { label: statusLabel.closed, value: 'closed' }
];

function openAdd(): void {
  Object.assign(form, {
    name: '',
    partnerId: db.partners[0]?.id ?? '',
    type: 'tcma',
    budget: 0,
    status: 'running',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    owner: ''
  });
  modalShow.value = true;
}

function setModalShow(v: boolean): void {
  modalShow.value = v;
}
function setName(v: string): void {
  form.name = v;
}
function setPartner(v: unknown): void {
  form.partnerId = String(v);
}
function setType(v: unknown): void {
  form.type = String(v) as MarketingCampaign['type'];
}
function setBudget(v: number | null): void {
  form.budget = v ?? 0;
}
function setStartDate(v: string): void {
  form.startDate = v;
}
function setEndDate(v: string): void {
  form.endDate = v;
}
function setOwner(v: string): void {
  form.owner = v;
}
function onTypeFilter(v: unknown): void {
  typeFilter.value = v === null ? null : String(v);
}
function onStatusFilter(v: unknown): void {
  statusFilter.value = v === null ? null : String(v);
}

async function submit(): Promise<void> {
  const missing: string[] = [];
  if (!form.name.trim()) missing.push('活动名称');
  if (!form.partnerId) missing.push('合作伙伴');
  if (!form.startDate) missing.push('开始日期');
  if (!form.endDate) missing.push('结束日期');
  if (missing.length) {
    pushToast('warning', `请先填写：${missing.join('、')}`);
    return;
  }
  if (form.endDate < form.startDate) {
    pushToast('warning', '结束日期不得早于开始日期');
    return;
  }
  await addCampaign({
    name: form.name.trim(),
    partnerId: form.partnerId,
    type: form.type,
    budget: form.budget,
    status: form.status,
    startDate: form.startDate,
    endDate: form.endDate,
    owner: form.owner.trim() || '渠道部·未指派'
  });
  modalShow.value = false;
}

const columns: DataTableColumns<MarketingCampaign> = [
  { title: '活动名称', key: 'name', minWidth: 190, render: c => h('span', { class: 'c-name' }, c.name) },
  {
    title: '类型',
    key: 'type',
    width: 130,
    render: c =>
      h(NTag, { size: 'small', bordered: false, type: c.type === 'tcma' ? 'primary' : 'info' }, () => typeLabel[c.type])
  },
  { title: '伙伴', key: 'partnerId', minWidth: 170, render: c => h('span', { class: 'p-name' }, pName(c.partnerId)) },
  {
    title: '预算(万)',
    key: 'budget',
    width: 100,
    sorter: (a, b) => a.budget - b.budget,
    render: c => h('span', { class: 'num' }, c.budget.toFixed(1))
  },
  {
    title: '已用(万)',
    key: 'usedAmount',
    width: 100,
    sorter: (a, b) => a.usedAmount - b.usedAmount,
    render: c => h('span', { class: 'num' }, c.usedAmount.toFixed(1))
  },
  {
    title: '使用率',
    key: 'usage',
    width: 110,
    sorter: (a, b) => (a.budget > 0 ? a.usedAmount / a.budget : 0) - (b.budget > 0 ? b.usedAmount / b.budget : 0),
    render: c => h('span', { class: usageClass(c) }, usageText(c))
  },
  {
    title: '周期',
    key: 'period',
    width: 180,
    render: c => h('span', { class: 'num' }, `${c.startDate} ~ ${c.endDate}`)
  },
  { title: '状态', key: 'status', width: 100, render: c => statusTag(c.status) },
  {
    title: '线索数',
    key: 'leads',
    width: 90,
    sorter: (a, b) => a.leads - b.leads,
    render: c => h('span', { class: 'num' }, String(c.leads))
  },
  {
    title: '转化率',
    key: 'conversion',
    width: 90,
    render: c => h('span', { class: 'num' }, `${(c.conversion * 100).toFixed(1)}%`)
  },
  { title: '负责人', key: 'owner', width: 130 },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    fixed: 'right',
    render: c => {
      if (c.status === 'settled') return h('span', { class: 'num muted' }, '已核销');
      return h(
        NPopconfirm,
        { onPositiveClick: () => settleCampaign(c.id) },
        {
          trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'primary' }, () => '核销结算'),
          default: () => '确认核销该活动？核销后不可再追加费用与线索。'
        }
      );
    }
  }
];
</script>

<template>
  <div class="campaign-panel">
    <div class="p-head">
      联合营销活动（TCMA / MDF 联合基金）
      <NSpace :size="8">
        <NSelect
          :value="typeFilter"
          size="small"
          clearable
          :options="typeOptions"
          placeholder="类型"
          class="filter-type"
          @update:value="onTypeFilter"
        />
        <NSelect
          :value="statusFilter"
          size="small"
          clearable
          :options="filterStatusOptions"
          placeholder="状态"
          class="filter-status"
          @update:value="onStatusFilter"
        />
        <NButton size="small" type="primary" @click="openAdd">＋ 新建活动</NButton>
      </NSpace>
    </div>
    <NDataTable
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="rows"
      :row-key="(c: MarketingCampaign) => c.id"
      :pagination="false"
      :max-height="420"
    />

    <NModal :show="modalShow" preset="card" title="新建联合营销活动" @update:show="setModalShow">
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="活动名称">
          <NInput :value="form.name" placeholder="例：2026 秋季新品联合上市" @update:value="setName" />
        </NFormItem>
        <NFormItem label="活动类型">
          <NSelect :value="form.type" :options="typeOptions" @update:value="setType" />
        </NFormItem>
        <NFormItem label="合作伙伴">
          <NSelect :value="form.partnerId" :options="partnerOptions" filterable @update:value="setPartner" />
        </NFormItem>
        <NFormItem label="预算(万)">
          <NInputNumber
            :value="form.budget"
            :min="0"
            :show-button="false"
            class="num-input"
            @update:value="setBudget"
          />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="开始日期">
              <NInput :value="form.startDate" placeholder="YYYY-MM-DD" @update:value="setStartDate" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="结束日期">
              <NInput :value="form.endDate" placeholder="YYYY-MM-DD" @update:value="setEndDate" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="负责人">
          <NInput :value="form.owner" placeholder="例：渠道部·孙涛" @update:value="setOwner" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="setModalShow(false)">取消</NButton>
          <NButton type="primary" @click="submit">创建</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.campaign-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.p-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.filter-type {
  width: 150px;
}
.filter-status {
  width: 110px;
}
.num-input {
  width: 160px;
}
:deep(.c-name) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.p-name) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.num.is-near) {
  font-weight: 600;
  color: var(--pv-warning);
}
:deep(.num.is-over) {
  font-weight: 700;
  color: var(--pv-error);
}
:deep(.num.muted) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
