<script setup lang="ts">
// 20261115-mavis：采购门户内部作业台 · 定标与结果公示（定标审批、结果公示、异议受理、归档与移交）。
// 依赖：demo/procurement（定标/公示/异议/归档/移交动作与字典）、demo/identity（角色权限）、demo/store（pushToast）。
// 被依赖：路由 /partner/procurement/awards。
// 约束：状态推进只走 awardLot / objectAward / archivePublicity / handoverToContract / handoverToOrder；
//       公示期下限取 PUBLICITY_MIN_DAYS 且前端先行拦截；移交只做提示，不复制合同与订单页面。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NInput, NInputNumber, NSelect, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from '@/views/partner/components/PvHelpTip.vue';
import PvPage from '@/views/partner/components/PvPage.vue';
import PvSearchBar from '@/views/partner/components/PvSearchBar.vue';
import PvStatCard from '@/views/partner/components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '@/views/partner/components/useFitPageSize';
import {
  PUBLICITY_MIN_DAYS,
  archivePublicity,
  awardLot,
  awardOf,
  awardStatusLabel,
  bidsOf,
  handoverToContract,
  handoverToOrder,
  objectAward,
  pdb,
  projectOf,
  projectStatusLabel
} from '@/views/partner/demo/procurement';
import type { Award, TenderLot } from '@/views/partner/demo/procurement';
import { can, currentIdentity } from '@/views/partner/demo/identity';
import { pushToast } from '@/views/partner/demo/store';
import type { PvStatItem } from '@/views/partner/demo/theme';

defineOptions({ name: 'PqAwards' });

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  return iso.replace('T', ' ').slice(0, 10);
}

interface AwardRow {
  lotId: string;
  lotNo: string;
  lotTitle: string;
  projectName: string;
  candidate: string;
  amount: number;
  status: string;
  publicity: string;
  award?: Award;
}

/** 待定标：评标报告已出具但尚未定标的标段 */
function pendingLots(): TenderLot[] {
  return pdb.lots.filter(lot => {
    if (awardOf(lot.id)) return false;
    const evaluation = pdb.evaluations.find(e => e.lotId === lot.id);
    return evaluation ? evaluation.status === 'reported' : false;
  });
}

const allRows = computed<AwardRow[]>(() => {
  const rows: AwardRow[] = [];
  pendingLots().forEach(lot => {
    const project = projectOf(lot.projectId);
    rows.push({
      lotId: lot.id,
      lotNo: lot.lotNo,
      lotTitle: lot.title,
      projectName: project ? project.name : '—',
      candidate: '—',
      amount: 0,
      status: projectStatusLabel.awarding,
      publicity: '—'
    });
  });
  pdb.awards.forEach(award => {
    const lot = pdb.lots.find(l => l.id === award.lotId);
    const project = projectOf(award.projectId);
    rows.push({
      lotId: award.lotId,
      lotNo: lot ? lot.lotNo : '—',
      lotTitle: lot ? lot.title : '—',
      projectName: project ? project.name : '—',
      candidate: award.supplierName,
      amount: award.awardAmount,
      status: awardStatusLabel[award.status],
      publicity: `${fmtTime(award.publicityStart)} ~ ${fmtTime(award.publicityEnd)}`,
      award
    });
  });
  return rows;
});

// 筛选
const keyword = ref('');
const statusFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ status: null });

const statusOptions = [
  { label: projectStatusLabel.awarding, value: 'awarding' },
  ...Object.entries(awardStatusLabel).map(([value, label]) => ({ label, value }))
];
const filterDefs = [{ key: 'status', label: '公示状态', options: statusOptions }];

function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'status') statusFilter.value = value;
}

function onReset(): void {
  keyword.value = '';
  statusFilter.value = null;
  searchValues.value = { status: null };
}

function matchStatus(row: AwardRow): boolean {
  if (!statusFilter.value) return true;
  if (statusFilter.value === 'awarding') return !row.award;
  return row.award ? row.award.status === statusFilter.value : false;
}

const filtered = computed<AwardRow[]>(() => {
  const k = keyword.value.trim().toLowerCase();
  return allRows.value.filter(row => {
    if (!matchStatus(row)) return false;
    if (!k) return true;
    return (
      row.lotNo.toLowerCase().includes(k) ||
      row.lotTitle.toLowerCase().includes(k) ||
      row.projectName.toLowerCase().includes(k) ||
      row.candidate.toLowerCase().includes(k)
    );
  });
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 指标卡
const statCards = computed<PvStatItem[]>(() => {
  const rows = allRows.value;
  const awards = pdb.awards;
  return [
    { key: 'awarding', label: '待定标', value: rows.filter(r => !r.award).length, icon: 'mdi:gavel', tone: 'warning' },
    {
      key: 'publicity',
      label: '公示中',
      value: awards.filter(a => a.status === 'publicity').length,
      icon: 'mdi:bullhorn-outline',
      tone: 'primary'
    },
    {
      key: 'objected',
      label: '异议中',
      value: awards.filter(a => a.status === 'objected').length,
      icon: 'mdi:alert-outline',
      tone: 'danger'
    },
    {
      key: 'archived',
      label: '已归档',
      value: awards.filter(a => a.status === 'archived').length,
      icon: 'mdi:archive-outline',
      tone: 'success'
    }
  ];
});

// 权限
const canAward = computed(() => can(currentIdentity.value, 'award'));
const canObject = computed(() => can(currentIdentity.value, 'object'));
const canArchive = computed(() => can(currentIdentity.value, 'award'));
const canHandover = computed(() => can(currentIdentity.value, 'handover'));

// 定标
const awardTarget = ref<AwardRow | null>(null);
const showAward = ref(false);
const awardForm = ref({ winnerId: '', amount: 0, publicityDays: PUBLICITY_MIN_DAYS });

const winnerOptions = computed(() => {
  const row = awardTarget.value;
  if (!row) return [];
  return bidsOf(row.lotId).map(bid => {
    const supplier = pdb.suppliers.find(s => s.id === bid.supplierId);
    return {
      label: `${supplier ? supplier.name : bid.supplierId}（${bid.quoteAmount.toFixed(2)} 万元）`,
      value: bid.supplierId
    };
  });
});

function openAward(row: AwardRow): void {
  awardTarget.value = row;
  const first = bidsOf(row.lotId)[0];
  awardForm.value = {
    winnerId: first ? first.supplierId : '',
    amount: first ? first.quoteAmount : 0,
    publicityDays: PUBLICITY_MIN_DAYS
  };
  showAward.value = true;
}

function doAward(): void {
  const row = awardTarget.value;
  if (!row) return;
  if (awardForm.value.publicityDays < PUBLICITY_MIN_DAYS) {
    pushToast('warning', `公示期不得少于 ${PUBLICITY_MIN_DAYS} 日，当前 ${awardForm.value.publicityDays} 日`);
    return;
  }
  if (!awardForm.value.winnerId) {
    pushToast('warning', '请选择中标候选人');
    return;
  }
  if (awardForm.value.amount <= 0) {
    pushToast('warning', '中标金额必须大于 0');
    return;
  }
  try {
    awardLot(row.lotId, { winnerId: awardForm.value.winnerId, amount: awardForm.value.amount });
    showAward.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// 异议
const objectTarget = ref<AwardRow | null>(null);
const showObject = ref(false);
const objectReason = ref('');

function openObject(row: AwardRow): void {
  objectTarget.value = row;
  objectReason.value = '';
  showObject.value = true;
}

function doObject(): void {
  const row = objectTarget.value;
  if (!row || !row.award) return;
  if (!objectReason.value.trim()) {
    pushToast('warning', '异议必须写明理由');
    return;
  }
  try {
    objectAward(row.award.id, objectReason.value.trim());
    showObject.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// 归档与移交
function doArchive(row: AwardRow): void {
  if (!row.award) return;
  try {
    archivePublicity(row.award.id);
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function doHandoverContract(row: AwardRow): void {
  try {
    const award = handoverToContract(row.lotId);
    const id = award.handover?.contractId ?? '—';
    pushToast('info', `移交单 ${id} 已生成，合同签订与履约在既有模块继续`);
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function doHandoverOrder(row: AwardRow): void {
  try {
    const award = handoverToOrder(row.lotId);
    const id = award.handover?.orderId ?? '—';
    pushToast('info', `移交单 ${id} 已生成，订单履约在既有模块继续`);
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// 表格
// NTag 的 type 联合为 default/primary/success/info/warning/error，无 danger；危险态用 error
function statusTagType(row: AwardRow): 'default' | 'warning' | 'primary' | 'error' | 'success' {
  if (!row.award) return 'warning';
  if (row.award.status === 'objected') return 'error';
  if (row.award.status === 'archived') return 'success';
  if (row.award.status === 'publicity') return 'primary';
  return 'default';
}

function renderActions(row: AwardRow) {
  const btns = [];
  if (!row.award && canAward.value) {
    btns.push(
      h(
        NButton,
        { size: 'tiny', type: 'primary', tertiary: true, onClick: () => openAward(row) },
        { default: () => '定标' }
      )
    );
  }
  if (row.award && canObject.value) {
    btns.push(
      h(NButton, { size: 'tiny', tertiary: true, onClick: () => openObject(row) }, { default: () => '提出异议' })
    );
  }
  if (row.award && canArchive.value) {
    btns.push(
      h(NButton, { size: 'tiny', tertiary: true, onClick: () => doArchive(row) }, { default: () => '归档公示' })
    );
  }
  if (row.award && canHandover.value) {
    btns.push(
      h(
        NButton,
        { size: 'tiny', tertiary: true, onClick: () => doHandoverContract(row) },
        { default: () => '移交合同' }
      )
    );
    btns.push(
      h(NButton, { size: 'tiny', tertiary: true, onClick: () => doHandoverOrder(row) }, { default: () => '移交订单' })
    );
  }
  return h('div', { class: 'row-actions' }, btns);
}

const columns: DataTableColumns<AwardRow> = [
  {
    title: '标段',
    key: 'lotNo',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => h('div', [h('div', { class: 't-sub' }, row.lotNo), h('div', row.lotTitle)])
  },
  { title: '关联项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '中标候选人', key: 'candidate', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '中标金额',
    key: 'amount',
    width: 110,
    render: row => (row.amount ? `${row.amount.toFixed(2)} 万元` : '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => h(NTag, { size: 'small', type: statusTagType(row), bordered: false }, () => row.status)
  },
  { title: '公示起止', key: 'publicity', width: 190 },
  { title: '操作', key: 'actions', width: 260, fixed: 'right', render: renderActions }
];

const modalStyle = { width: '640px' };
</script>

<template>
  <PvPage
    title="定标与结果公示"
    desc="依评标结论定标，中标候选人公示期不少于法定下限，异议在线受理，期满归档后移交合同与订单。"
  >
    <template #nav>
      <PvSearchBar
        placeholder="搜索标段号 / 标段名称 / 关联项目 / 中标候选人"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>
    <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard :label="c.label" :value="c.value" :icon="c.icon" :tone="c.tone" />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(r: AwardRow) => r.lotId"
      :pagination="pagination"
      :scroll-x="1250"
      :bordered="false"
      size="small"
      :max-height="560"
    />

    <NDrawer :show="showAward" :width="600" title="定标" @update:show="(v: boolean) => (showAward = v)">
      <NDescriptions v-if="awardTarget" :column="1" label-placement="left" bordered size="small">
        <NDescriptionsItem label="标段">{{ awardTarget.lotNo }} · {{ awardTarget.lotTitle }}</NDescriptionsItem>
        <NDescriptionsItem label="关联项目">{{ awardTarget.projectName }}</NDescriptionsItem>
        <NDescriptionsItem label="评标办法">依评标报告推荐候选人</NDescriptionsItem>
      </NDescriptions>

      <NForm label-placement="left" label-width="90" size="small" class="award-form">
        <NFormItem label="中标候选人">
          <NSelect
            :value="awardForm.winnerId"
            :options="winnerOptions"
            placeholder="选择中标候选人"
            @update:value="(v: string) => (awardForm.winnerId = v)"
          />
        </NFormItem>
        <NFormItem label="中标金额">
          <NInputNumber
            :value="awardForm.amount"
            :min="0"
            :step="0.01"
            @update:value="(v: number | null) => (awardForm.amount = v ?? 0)"
          />
        </NFormItem>
        <NFormItem>
          <template #label>
            <!-- 20261226-chenweihua：公示期口径由整块 NAlert 收成字段标签旁的问号悬停提示，不再占版面 -->
            <span class="form-label-help">
              公示期
              <PvHelpTip>
                中标候选人公示期不得少于 {{ PUBLICITY_MIN_DAYS }}
                日，公示起止由数据层统一落地；合同签订、订单履约与对账付款在既有模块继续。
              </PvHelpTip>
            </span>
          </template>
          <NInputNumber
            :value="awardForm.publicityDays"
            :min="1"
            @update:value="(v: number | null) => (awardForm.publicityDays = v ?? PUBLICITY_MIN_DAYS)"
          />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showAward = false">取消</NButton>
          <NButton type="primary" @click="doAward">确认定标</NButton>
        </NSpace>
      </template>
    </NDrawer>

    <NModal
      :show="showObject"
      preset="card"
      title="提出异议"
      :style="modalStyle"
      @update:show="(v: boolean) => (showObject = v)"
    >
      <NDescriptions v-if="objectTarget" :column="1" label-placement="left" bordered size="small">
        <NDescriptionsItem label="标段">{{ objectTarget.lotNo }} · {{ objectTarget.lotTitle }}</NDescriptionsItem>
        <NDescriptionsItem label="中标候选人">{{ objectTarget.candidate }}</NDescriptionsItem>
      </NDescriptions>
      <NForm label-placement="left" label-width="90" size="small" class="object-form">
        <NFormItem label="异议理由">
          <NInput
            :value="objectReason"
            type="textarea"
            :rows="3"
            placeholder="必填，写明异议事项与依据"
            @update:value="(v: string) => (objectReason = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showObject = false">取消</NButton>
          <NButton type="primary" @click="doObject">提交异议</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.row-actions {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
}
.award-form,
.object-form {
  margin-top: 16px;
}
/* 20261226-chenweihua：表单标签 + 问号悬停提示同行对齐 */
.form-label-help {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
