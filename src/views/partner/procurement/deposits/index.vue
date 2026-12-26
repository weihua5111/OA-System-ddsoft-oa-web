<script setup lang="ts">
// 20261115-mavis：投标保证金管理作业台（台账统计 / 缴款登记 / 退还办理）。
// 依赖：demo/procurement（数据与动作）、demo/identity（权限）、demo/store（提示）。被依赖：/partner/procurement/deposits。
// 约束：金额上限按 DEPOSIT_CAP_RATIO 校验且失败要显示原因；状态推进只走 registerDeposit / refundDeposit；状态映射中文。
import { type ComponentPublicInstance, type VNode, computed, h, reactive, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  DEPOSIT_CAP_RATIO,
  depositMethodLabel,
  depositStatusLabel,
  pdb,
  projectOf,
  refundDeposit,
  registerDeposit,
  supplierName
} from '../../demo/procurement';
import type { Deposit, DepositMethod, DepositStatus, Registration } from '../../demo/procurement';
import { can, currentIdentity } from '../../demo/identity';
import { pushToast } from '../../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from '../../components/PvHelpTip.vue';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
import PvStatCard from '../../components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

defineOptions({ name: 'PqDeposits' });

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
const filterValues = ref<Record<string, string | null>>({ status: null, method: null });

const filters: FilterDef[] = [
  {
    key: 'status',
    label: '保证金状态',
    options: Object.entries(depositStatusLabel).map(([value, label]) => ({ label, value }))
  },
  {
    key: 'method',
    label: '缴款方式',
    options: Object.entries(depositMethodLabel).map(([value, label]) => ({ label, value }))
  }
];

const canOperate = computed(() => can(currentIdentity.value, 'viewRegistration'));

function registrationOf(id: string): Registration | undefined {
  return pdb.registrations.find(r => r.id === id);
}

function fmtTime(value?: string): string {
  if (!value) return '—';
  return value.slice(0, 16).replace('T', ' ');
}

function money(value: number): string {
  return `${value.toFixed(2)} 万元`;
}

function statusTagType(status: DepositStatus): 'default' | 'success' | 'warning' | 'error' {
  if (status === 'verified') return 'success';
  if (status === 'refunded') return 'default';
  if (status === 'forfeited') return 'error';
  if (status === 'paid') return 'warning';
  return 'default';
}

function sumOf(list: Deposit[]): number {
  return list.reduce((sum, d) => sum + d.amount, 0);
}

/**
 * 统计口径：应缴合计＝未退还、未没收；已到账＝已缴纳 + 已核验；待退还＝已核验待退；已退还＝已退还。
 */
const expectedTotal = computed(() =>
  sumOf(pdb.deposits.filter(d => d.status !== 'refunded' && d.status !== 'forfeited'))
);
const receivedTotal = computed(() => sumOf(pdb.deposits.filter(d => d.status === 'paid' || d.status === 'verified')));
const refundedTotal = computed(() => sumOf(pdb.deposits.filter(d => d.status === 'refunded')));
const pendingRefundTotal = computed(() => sumOf(pdb.deposits.filter(d => d.status === 'verified')));

const rows = computed<Deposit[]>(() => {
  const kw = keyword.value.trim();
  const status = filterValues.value.status;
  const method = filterValues.value.method;
  return pdb.deposits.filter(d => {
    if (status && d.status !== status) return false;
    if (method && d.method !== method) return false;
    if (!kw) return true;
    const reg = registrationOf(d.registrationId);
    const haystack = `${d.id}${d.registrationId}${reg ? supplierName(reg.supplierId) : ''}`;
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

/** 缴款登记弹窗 */
const formOpen = ref(false);
const formTarget = ref<Deposit | null>(null);
const formMethod = ref<DepositMethod>('transfer');
const formAmount = ref<number | null>(null);
const formPaidAt = ref<number>(Date.now());
const formModalStyle = { width: '600px' };

/** 当前登记报名对应的项目估算价与保证金上限 */
const formCap = computed(() => {
  const dep = formTarget.value;
  if (!dep) return 0;
  const reg = registrationOf(dep.registrationId);
  if (!reg) return 0;
  const project = projectOf(reg.projectId);
  if (!project) return 0;
  return project.estimate * DEPOSIT_CAP_RATIO;
});

function openForm(dep: Deposit): void {
  formTarget.value = dep;
  formMethod.value = dep.method;
  formAmount.value = dep.amount;
  formPaidAt.value = Date.now();
  formOpen.value = true;
}

function onFormShow(show: boolean): void {
  formOpen.value = show;
}

function submitForm(): void {
  const dep = formTarget.value;
  if (!dep) return;
  const amount = formAmount.value ?? 0;
  if (amount <= 0) {
    pushToast('error', '保证金金额必须大于 0');
    return;
  }
  if (amount > formCap.value + 0.0001) {
    pushToast(
      'error',
      `保证金不得超过项目估算价的 ${DEPOSIT_CAP_RATIO * 100}%（上限 ${formCap.value.toFixed(2)} 万元）`
    );
    return;
  }
  const paidAt = new Date(formPaidAt.value).toISOString();
  try {
    registerDeposit(dep.registrationId, { method: formMethod.value, amount, paidAt }, { actor: '采购员' });
    formOpen.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function doRefund(dep: Deposit): void {
  try {
    refundDeposit(dep.id, { actor: '采购员' });
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function rowKey(dep: Deposit): string {
  return dep.id;
}

function onFilter(key: string, value: string | null): void {
  filterValues.value[key] = value;
}

function onReset(): void {
  keyword.value = '';
  filterValues.value = { status: null, method: null };
}

function supplierNameOf(dep: Deposit): string {
  const reg = registrationOf(dep.registrationId);
  return reg ? supplierName(reg.supplierId) : '—';
}

const columns = computed<DataTableColumns<Deposit>>(() => [
  { title: '保证金编号', key: 'id', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '报名记录', key: 'registrationId', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '供应商', key: 'supplier', minWidth: 132, ellipsis: { tooltip: true }, render: row => supplierNameOf(row) },
  { title: '金额', key: 'amount', minWidth: 132, render: row => money(row.amount) },
  { title: '缴款方式', key: 'method', minWidth: 132, render: row => depositMethodLabel[row.method] },
  {
    title: '状态',
    key: 'status',
    minWidth: 132,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), bordered: false }, () => depositStatusLabel[row.status])
  },
  { title: '缴款时间', key: 'paidAt', minWidth: 132, render: row => fmtTime(row.paidAt) },
  {
    title: '操作',
    key: 'actions',
    minWidth: 132,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];
      if (canOperate.value && (row.status === 'unpaid' || row.status === 'paid')) {
        buttons.push(h(NButton, { size: 'small', tertiary: true, onClick: () => openForm(row) }, () => '登记缴款'));
      }
      if (canOperate.value && row.status === 'verified') {
        buttons.push(
          h(NButton, { size: 'small', type: 'primary', tertiary: true, onClick: () => doRefund(row) }, () => '退还')
        );
      }
      return h('div', { class: 'pq-row-actions' }, buttons);
    }
  }
]);
</script>

<template>
  <PvPage title="保证金管理" desc="投标保证金台账、缴款登记与退还办理">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        :filters="filters"
        :values="filterValues"
        placeholder="搜索保证金编号 / 报名记录 / 供应商"
        @update:keyword="keyword = $event"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>
    <NGrid cols="1 s:2 m:4" :x-gap="12" responsive="screen">
      <NGi>
        <PvStatCard label="应缴保证金合计" :value="money(expectedTotal)" icon="mdi:shield-outline" tone="primary" />
      </NGi>
      <NGi>
        <PvStatCard label="已到账" :value="money(receivedTotal)" icon="mdi:bank-check-outline" tone="success" />
      </NGi>
      <NGi>
        <PvStatCard label="待退还" :value="money(pendingRefundTotal)" icon="mdi:clock-outline" tone="warning" />
      </NGi>
      <NGi>
        <PvStatCard label="已退还" :value="money(refundedTotal)" icon="mdi:check-all" tone="info" />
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
        <NEmpty description="没有符合条件的保证金记录" />
      </template>
    </NDataTable>

    <NModal
      :show="formOpen"
      preset="card"
      title="登记保证金缴款"
      :style="formModalStyle"
      :mask-closable="false"
      @update:show="onFormShow"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="保证金编号">
          <span class="pq-form-text">{{ formTarget ? formTarget.id : '—' }}</span>
        </NFormItem>
        <NFormItem label="供应商">
          <span class="pq-form-text">{{ formTarget ? supplierNameOf(formTarget) : '—' }}</span>
        </NFormItem>
        <NFormItem label="缴款方式" required>
          <NSelect
            :value="formMethod"
            :options="Object.entries(depositMethodLabel).map(([value, label]) => ({ label, value }))"
            @update:value="(v: DepositMethod) => (formMethod = v)"
          />
        </NFormItem>
        <NFormItem required>
          <template #label>
            <!-- 20261226-chenweihua：上限口径由整块 NAlert 收成字段标签旁的问号悬停提示，不再占版面 -->
            <span class="form-label-help">
              缴款金额
              <PvHelpTip>
                保证金不得超过项目估算价的 {{ (DEPOSIT_CAP_RATIO * 100).toFixed(0) }}%，本笔上限
                {{ formCap.toFixed(2) }} 万元。
              </PvHelpTip>
            </span>
          </template>
          <NInputNumber
            :value="formAmount"
            :min="0"
            :precision="2"
            placeholder="单位：万元"
            @update:value="(v: number | null) => (formAmount = v)"
          />
        </NFormItem>
        <NFormItem label="缴款时间" required>
          <NDatePicker
            :value="formPaidAt"
            type="datetime"
            @update:value="(v: number | null) => (formPaidAt = v ?? Date.now())"
          />
        </NFormItem>
      </NForm>
      <div class="pq-modal-footer">
        <NButton @click="formOpen = false">取消</NButton>
        <NButton type="primary" @click="submitForm">确认登记</NButton>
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

.pq-form-text {
  font-size: 13px;
  color: var(--pv-text-2);
}

/* 20261226-chenweihua：表单标签 + 问号悬停提示同行对齐 */
.form-label-help {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pq-modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
