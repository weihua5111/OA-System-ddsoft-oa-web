<script setup lang="ts">
// 20261115-mavis：报名与资格审查作业台（统计 / 筛选 / 资格预审 / 报名材料查看）。
// 依赖：demo/procurement（数据与动作）、demo/identity（权限）、demo/store（提示）。被依赖：/partner/procurement/registrations。
// 约束：状态推进只走 qualifyRegistration；否决必须写明理由；状态必须映射中文；颜色只用 --pv-*。
import { type ComponentPublicInstance, type VNode, computed, h, reactive, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  lotOf,
  pdb,
  projectCategoryLabel,
  projectOf,
  qualifyRegistration,
  registrationStatusLabel,
  supplierName
} from '../../demo/procurement';
import type { Registration, RegistrationStatus } from '../../demo/procurement';
import { can, currentIdentity } from '../../demo/identity';
import { pushToast } from '../../demo/store';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
import PvStatCard from '../../components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

defineOptions({ name: 'PqRegistrations' });

interface FilterOption {
  label: string;
  value: string;
}

interface FilterDef {
  key: string;
  label: string;
  options: FilterOption[];
}

const keyword = ref('');
const filterValues = ref<Record<string, string | null>>({ status: null, category: null });

const filters: FilterDef[] = [
  {
    key: 'status',
    label: '报名状态',
    options: Object.entries(registrationStatusLabel).map(([value, label]) => ({ label, value }))
  },
  {
    key: 'category',
    label: '品类',
    options: Object.entries(projectCategoryLabel).map(([value, label]) => ({ label, value }))
  }
];

const canReview = computed(() => can(currentIdentity.value, 'viewRegistration'));

const pendingCount = computed(
  () => pdb.registrations.filter(r => r.status === 'applied' || r.status === 'qualifying').length
);
const qualifiedCount = computed(() => pdb.registrations.filter(r => r.status === 'qualified').length);
const rejectedCount = computed(() => pdb.registrations.filter(r => r.status === 'rejected').length);

function statusTagType(status: RegistrationStatus): 'default' | 'success' | 'warning' | 'error' {
  if (status === 'qualified') return 'success';
  if (status === 'rejected') return 'error';
  if (status === 'qualifying') return 'warning';
  return 'default';
}

function fmtTime(value?: string): string {
  if (!value) return '—';
  return value.slice(0, 16).replace('T', ' ');
}

function lotTitle(reg: Registration): string {
  const lot = lotOf(reg.lotId);
  return lot ? `${lot.lotNo} ${lot.title}` : reg.lotId;
}

function categoryLabel(reg: Registration): string {
  const project = projectOf(reg.projectId);
  return project ? projectCategoryLabel[project.category] : '—';
}

function channelLabel(reg: Registration): string {
  return reg.channel === 'invited' ? '邀请报名' : '公开报名';
}

const rows = computed<Registration[]>(() => {
  const kw = keyword.value.trim();
  const status = filterValues.value.status;
  const category = filterValues.value.category;
  return pdb.registrations.filter(r => {
    if (status && r.status !== status) return false;
    if (category && categoryLabel(r) !== category) return false;
    if (!kw) return true;
    const haystack = `${r.id}${supplierName(r.supplierId)}${lotTitle(r)}`;
    return haystack.includes(kw);
  });
});

/** 20261226-chenweihua：表格分页（每页 10 条）；筛选条件变化回到第 1 页，避免停在空页 */
const pagination = reactive({ page: 1, pageSize: 10 });
watch(
  [keyword, filterValues],
  () => {
    pagination.page = 1;
  },
  { deep: true }
);
// 20261226-chenweihua：每页条数按表格可用高度现算（兜底 10 条），写回 pagination.pageSize
const { setTable: setTableRaw } = useFitPageSize({ fallback: 10, count: () => rows.value.length, pagination });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/** 详情抽屉 */
const detailOpen = ref(false);
const detailTarget = ref<Registration | null>(null);

function openDetail(reg: Registration): void {
  detailTarget.value = reg;
  detailOpen.value = true;
}

function onDetailShow(show: boolean): void {
  detailOpen.value = show;
}

/** 否决弹窗 */
const rejectOpen = ref(false);
const rejectTarget = ref<Registration | null>(null);
const rejectReason = ref('');
const rejectModalStyle = { width: '560px' };

function openReject(reg: Registration): void {
  rejectTarget.value = reg;
  rejectReason.value = '';
  rejectOpen.value = true;
}

function onRejectShow(show: boolean): void {
  rejectOpen.value = show;
}

function approveRegistration(reg: Registration): void {
  try {
    qualifyRegistration(reg.id, true, { actor: '采购员', reason: '资质齐全，符合品类准入要求' });
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function confirmReject(): void {
  const reg = rejectTarget.value;
  if (!reg) return;
  const reason = rejectReason.value.trim();
  if (!reason) {
    pushToast('error', '资格否决必须写明理由');
    return;
  }
  try {
    qualifyRegistration(reg.id, false, { actor: '采购员', reason });
    rejectOpen.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function rowKey(reg: Registration): string {
  return reg.id;
}

function onFilter(key: string, value: string | null): void {
  filterValues.value[key] = value;
}

function onReset(): void {
  keyword.value = '';
  filterValues.value = { status: null, category: null };
}

const columns = computed<DataTableColumns<Registration>>(() => [
  { title: '报名编号', key: 'id', minWidth: 132, ellipsis: { tooltip: true } },
  {
    title: '供应商',
    key: 'supplier',
    minWidth: 132,
    ellipsis: { tooltip: true },
    render: row => supplierName(row.supplierId)
  },
  { title: '关联标段', key: 'lot', minWidth: 132, ellipsis: { tooltip: true }, render: row => lotTitle(row) },
  { title: '品类', key: 'category', minWidth: 132, render: row => categoryLabel(row) },
  { title: '报名时间', key: 'appliedAt', minWidth: 132, render: row => fmtTime(row.appliedAt) },
  {
    title: '状态',
    key: 'status',
    minWidth: 132,
    render: row =>
      h(
        NTag,
        { size: 'small', type: statusTagType(row.status), bordered: false },
        () => registrationStatusLabel[row.status]
      )
  },
  {
    title: '操作',
    key: 'actions',
    minWidth: 132,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];
      if (canReview.value) {
        buttons.push(h(NButton, { size: 'small', tertiary: true, onClick: () => openDetail(row) }, () => '详情'));
        if (row.status === 'applied' || row.status === 'qualifying') {
          buttons.push(
            h(
              NButton,
              { size: 'small', type: 'primary', tertiary: true, onClick: () => approveRegistration(row) },
              () => '预审通过'
            ),
            h(
              NButton,
              { size: 'small', type: 'error', tertiary: true, onClick: () => openReject(row) },
              () => '预审否决'
            )
          );
        }
      }
      return h('div', { class: 'pq-row-actions' }, buttons);
    }
  }
]);
</script>

<template>
  <PvPage title="报名与资格审查" desc="供应商报名登记、资格预审结论与报名材料查阅">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        :filters="filters"
        :values="filterValues"
        placeholder="搜索报名编号 / 供应商 / 标段"
        @update:keyword="keyword = $event"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>
    <NGrid cols="1 s:3" :x-gap="12" responsive="screen">
      <NGi>
        <PvStatCard label="待资格预审" :value="pendingCount" icon="mdi:account-clock-outline" tone="warning" />
      </NGi>
      <NGi>
        <PvStatCard label="资格合格" :value="qualifiedCount" icon="mdi:check-circle-outline" tone="success" />
      </NGi>
      <NGi>
        <PvStatCard label="资格不合格" :value="rejectedCount" icon="mdi:close-circle-outline" tone="danger" />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="rows"
      :row-key="rowKey"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
    >
      <template #empty>
        <NEmpty description="没有符合条件的报名记录" />
      </template>
    </NDataTable>

    <NDrawer :show="detailOpen" :width="580" placement="right" @update:show="onDetailShow">
      <NDrawerContent title="报名详情" closable>
        <div v-if="detailTarget" class="pq-detail">
          <NDescriptions :column="1" size="small" label-placement="left">
            <NDescriptionsItem label="报名编号">{{ detailTarget.id }}</NDescriptionsItem>
            <NDescriptionsItem label="供应商">{{ supplierName(detailTarget.supplierId) }}</NDescriptionsItem>
            <NDescriptionsItem label="关联标段">{{ lotTitle(detailTarget) }}</NDescriptionsItem>
            <NDescriptionsItem label="品类">{{ categoryLabel(detailTarget) }}</NDescriptionsItem>
            <NDescriptionsItem label="报名时间">{{ fmtTime(detailTarget.appliedAt) }}</NDescriptionsItem>
            <NDescriptionsItem label="报名渠道">{{ channelLabel(detailTarget) }}</NDescriptionsItem>
            <NDescriptionsItem label="当前状态">{{ registrationStatusLabel[detailTarget.status] }}</NDescriptionsItem>
            <NDescriptionsItem label="审核结论">
              {{ detailTarget.qualifyResult || detailTarget.rejectReason || '未出具结论' }}
            </NDescriptionsItem>
          </NDescriptions>

          <div class="pq-section-title">报名材料</div>
          <div v-if="detailTarget.documents.length" class="pq-att-list">
            <div v-for="doc in detailTarget.documents" :key="doc" class="pq-att">
              <SvgIcon icon="mdi:file-document-outline" />
              <span class="pq-att-name">{{ doc }}</span>
            </div>
          </div>
          <NEmpty v-else description="该报名未上传材料" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal
      :show="rejectOpen"
      preset="card"
      title="资格预审否决"
      :style="rejectModalStyle"
      :mask-closable="false"
      @update:show="onRejectShow"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="报名编号">
          <span class="pq-form-text">{{ rejectTarget ? rejectTarget.id : '—' }}</span>
        </NFormItem>
        <NFormItem label="供应商">
          <span class="pq-form-text">{{ rejectTarget ? supplierName(rejectTarget.supplierId) : '—' }}</span>
        </NFormItem>
        <NFormItem label="否决理由" required>
          <NInput
            :value="rejectReason"
            type="textarea"
            :rows="3"
            placeholder="写明资格不符合的具体依据"
            @update:value="rejectReason = $event"
          />
        </NFormItem>
      </NForm>
      <div class="pq-modal-footer">
        <NButton @click="rejectOpen = false">取消</NButton>
        <NButton type="primary" @click="confirmReject">确认否决</NButton>
      </div>
    </NModal>
  </PvPage>
</template>

<style scoped>
.pq-row-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.pq-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pq-section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}

.pq-form-text {
  font-size: 13px;
  color: var(--pv-text-2);
}

.pq-modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 16px;
}

.pq-att-list {
  display: flex;
  flex-direction: column;
}

.pq-att {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 4px;
  font-size: 13px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
}

.pq-att-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
