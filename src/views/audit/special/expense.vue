<script setup lang="ts">
// 20261225-chenweihua：FE-W13-04 费用资金审计。
// 规则检查结果（严重度 / 关键词筛选 + 命中明细抽屉）+ 银行账户台账 + 流水对账批次（重新对账操作）。
// 数据出口：specialCoreApi.expense。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialCoreApi, specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields, useBatchSelection } from '../demo/ext/depth-C10';
import {
  BANK_STATUS_MAP,
  type BankAccount,
  type ExpenseHit,
  type ExpenseRule,
  RECON_STATUS_MAP,
  type ReconcileBatch,
  SEVERITY_MAP,
  SEVERITY_OPTIONS,
  type Severity
} from '../demo/ext/special-core';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialExpense' });

const trails = createTraceMap();

const loading = ref(false);
const err = ref('');
const rules = ref<ExpenseRule[]>([]);
const banks = ref<BankAccount[]>([]);
const batches = ref<ReconcileBatch[]>([]);

const query = reactive({
  severity: null as Severity | null,
  keyword: '',
  pageNum: 1,
  pageSize: 6
});

const filteredRules = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rules.value.filter(i => {
    if (query.severity && i.severity !== query.severity) return false;
    if (text && ![i.name, i.code, i.ruleText].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filteredRules.value.length / query.pageSize)));
const pageRules = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filteredRules.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  hitCount: rules.value.reduce((s, r) => s + r.hitCount, 0),
  hitAmount: rules.value.reduce((s, r) => s + r.amountWan, 0),
  bankCount: banks.value.length,
  diffBatch: batches.value.filter(b => b.status === 'DIFF').length
}));

function severityTagType(level: Severity): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function reconTagType(status: ReconcileBatch['status']): 'default' | 'warning' | 'info' | 'success' {
  if (status === 'DIFF') return 'warning';
  if (status === 'RUNNING') return 'info';
  return 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [rulePage, bankList, reconPage] = await Promise.all([
      specialCoreApi.expense.rulePage({ pageNum: 1, pageSize: 500 }),
      specialCoreApi.expense.bankAccounts(),
      specialCoreApi.expense.reconcilePage({ pageNum: 1, pageSize: 500 })
    ]);
    rules.value = rulePage.rows || [];
    banks.value = bankList || [];
    batches.value = reconPage.rows || [];
  } catch (e) {
    err.value = errText(e);
    rules.value = [];
    banks.value = [];
    batches.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.severity = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as ExpenseRule | null });

async function openDetail(item: ExpenseRule): Promise<void> {
  try {
    detail.item = await specialCoreApi.expense.ruleDetail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function retryRecon(item: ReconcileBatch): Promise<void> {
  try {
    await specialCoreApi.expense.reconcileRetry(item.id);
    toastOk('已发起重新对账');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(id: string): Promise<void> {
  if (detail.show && detail.item?.id === id) detail.item = await specialCoreApi.expense.ruleDetail(id);
}

// ---------------- 规则新增 / 编辑 / 删除 / 导出 ----------------

const ruleModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { code: '', name: '', severity: 'MID' as Severity, ruleText: '', owner: '' }
});

function openRuleCreate(): void {
  ruleModal.editingId = '';
  ruleModal.form = { code: '', name: '', severity: 'MID', ruleText: '', owner: '' };
  ruleModal.show = true;
}

function openRuleEdit(r: ExpenseRule): void {
  ruleModal.editingId = r.id;
  ruleModal.form = { code: r.code, name: r.name, severity: r.severity, ruleText: r.ruleText, owner: r.owner };
  ruleModal.show = true;
}

async function submitRule(): Promise<void> {
  const f = ruleModal.form;
  const msg = requireFields([
    { label: '规则名称', value: f.name },
    { label: '规则口径', value: f.ruleText }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  ruleModal.saving = true;
  try {
    if (ruleModal.editingId) {
      await c10SpecialCoreApi.expense.ruleUpdate(ruleModal.editingId, { ...f });
      trails.push(ruleModal.editingId, '编辑费用规则', { note: f.name });
      toastOk('规则已更新');
      await refreshDetail(ruleModal.editingId);
    } else {
      const id = await c10SpecialCoreApi.expense.ruleCreate({ ...f });
      trails.ensure(id, [{ time: '', operator: '当前用户', action: '新增费用规则', note: f.name }]);
      toastOk('规则已创建（演示内存态，刷新复位）');
    }
    ruleModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    ruleModal.saving = false;
  }
}

async function removeRule(r: ExpenseRule): Promise<void> {
  try {
    await c10SpecialCoreApi.expense.ruleRemove(r.id);
    toastOk(`规则 ${r.code} 已删除（演示内存态）`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const { checkedRowKeys, batchDeleting, checkedCount, onCheckedChange, batchRemove } = useBatchSelection<ExpenseRule>();

async function batchRemoveRules(): Promise<void> {
  const { success, failed } = await batchRemove(rules.value, r => c10SpecialCoreApi.expense.ruleRemove(r.id));
  await load();
  if (failed) toastError(`批量删除完成：成功 ${success} 条，失败 ${failed} 条`);
  else if (success) toastOk(`已批量删除 ${success} 条审计规则（演示内存态）`);
}

function exportRules(): void {
  if (!filteredRules.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `费用审计规则-${fileStamp()}.csv`,
    [
      { title: '规则编号', key: 'code' },
      { title: '规则名称', key: 'name' },
      { title: '严重度', render: (r: ExpenseRule) => SEVERITY_MAP[r.severity] },
      { title: '命中笔数', key: 'hitCount' },
      { title: '命中金额(万元)', key: 'amountWan' },
      { title: '规则口径', key: 'ruleText' },
      { title: '负责人', key: 'owner' },
      { title: '更新时间', key: 'updatedAt' }
    ],
    filteredRules.value
  );
  toastOk(`已按当前筛选导出 ${filteredRules.value.length} 条规则（CSV）`);
}

// ---------------- 命中明细子表 ----------------

const hitModal = reactive({
  show: false,
  saving: false,
  ruleId: '',
  form: { date: '', voucherNo: '', amountWan: 0, summary: '', dept: '' }
});

function openHitCreate(r: ExpenseRule): void {
  hitModal.ruleId = r.id;
  hitModal.form = { date: new Date().toISOString().slice(0, 10), voucherNo: '', amountWan: 0, summary: '', dept: '' };
  hitModal.show = true;
}

async function submitHit(): Promise<void> {
  const f = hitModal.form;
  if (!f.voucherNo.trim() || !f.summary.trim()) {
    toastError('凭证号与事由摘要不能为空');
    return;
  }
  hitModal.saving = true;
  try {
    await c10SpecialCoreApi.expense.hitAdd(hitModal.ruleId, { ...f });
    trails.push(hitModal.ruleId, '新增命中明细', { note: f.voucherNo });
    toastOk('命中记录已追加');
    hitModal.show = false;
    await load();
    await refreshDetail(hitModal.ruleId);
  } catch (e) {
    toastError(e);
  } finally {
    hitModal.saving = false;
  }
}

async function removeHit(r: ExpenseRule, index: number): Promise<void> {
  try {
    await c10SpecialCoreApi.expense.hitRemove(r.id, index);
    trails.push(r.id, '删除命中明细');
    toastOk('命中记录已删除');
    await load();
    await refreshDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 银行账户 / 对账批次 ----------------

async function changeBankStatus(b: BankAccount, status: BankAccount['status']): Promise<void> {
  try {
    await c10SpecialCoreApi.expense.bankStatus(b.id, status);
    toastOk(`账户 ${b.accountTail} 已更新为${BANK_STATUS_MAP[status]}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportBanks(): void {
  if (!banks.value.length) {
    toastError('暂无银行账户可导出');
    return;
  }
  exportTableCsv(
    `银行账户台账-${fileStamp()}.csv`,
    [
      { title: '开户行', key: 'bank' },
      { title: '账号尾号', key: 'accountTail' },
      { title: '所属部门', key: 'ownerDept' },
      { title: '币种', key: 'currency' },
      { title: '状态', render: (b: BankAccount) => BANK_STATUS_MAP[b.status] },
      { title: '开户日期', key: 'openedAt' }
    ],
    banks.value
  );
  toastOk(`已导出 ${banks.value.length} 个账户（CSV）`);
}

const batchModal = reactive({ show: false, saving: false, form: { period: '', owner: '', note: '' } });

function openBatchCreate(): void {
  batchModal.form = { period: '', owner: '', note: '' };
  batchModal.show = true;
}

async function submitBatch(): Promise<void> {
  if (!batchModal.form.period.trim()) {
    toastError('请填写对账期间（如 2026-11）');
    return;
  }
  batchModal.saving = true;
  try {
    await c10SpecialCoreApi.expense.reconcileCreate({ ...batchModal.form });
    toastOk('对账批次已发起（演示内存态，刷新复位）');
    batchModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    batchModal.saving = false;
  }
}

async function removeBatch(b: ReconcileBatch): Promise<void> {
  try {
    await c10SpecialCoreApi.expense.reconcileRemove(b.id);
    toastOk(`批次 ${b.code} 已删除`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportBatches(): void {
  if (!batches.value.length) {
    toastError('暂无对账批次可导出');
    return;
  }
  exportTableCsv(
    `流水对账批次-${fileStamp()}.csv`,
    [
      { title: '批次号', key: 'code' },
      { title: '期间', key: 'period' },
      { title: '差异笔数', key: 'diffCount' },
      { title: '差异金额(万元)', key: 'diffAmountWan' },
      { title: '状态', render: (b: ReconcileBatch) => RECON_STATUS_MAP[b.status] },
      { title: '负责人', key: 'owner' },
      { title: '检查时间', key: 'checkedAt' },
      { title: '备注', key: 'note' }
    ],
    batches.value
  );
  toastOk(`已导出 ${batches.value.length} 个批次（CSV）`);
}

const ruleColumns = [
  { type: 'selection' as const, width: 42 },
  { title: '规则编号', key: 'code', width: 120, render: (r: ExpenseRule) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则名称',
    key: 'name',
    minWidth: 180,
    render: (r: ExpenseRule) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  {
    title: '命中笔数',
    key: 'hitCount',
    width: 90,
    render: (r: ExpenseRule) => h('span', { class: 'nowrap num' }, String(r.hitCount))
  },
  {
    title: '金额（万元）',
    key: 'amountWan',
    width: 120,
    render: (r: ExpenseRule) => h('span', { class: 'nowrap num' }, r.amountWan.toFixed(1))
  },
  {
    title: '严重度',
    key: 'severity',
    width: 90,
    render: (r: ExpenseRule) =>
      h(NTag, { size: 'small', bordered: false, type: severityTagType(r.severity) }, () => SEVERITY_MAP[r.severity])
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    fixed: 'right' as const,
    render: (r: ExpenseRule) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '命中明细'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openRuleEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRule(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除规则 ${r.code} 及其命中记录？仅作用于演示内存态。`
          }
        )
      ])
  }
];

const bankColumns = [
  { title: '开户行', key: 'bank', minWidth: 140 },
  {
    title: '尾号',
    key: 'accountTail',
    width: 100,
    render: (b: BankAccount) => h('span', { class: 'mono' }, b.accountTail)
  },
  { title: '所属部门', key: 'ownerDept', minWidth: 140 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (b: BankAccount) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: b.status === 'ACTIVE' ? 'success' : 'warning' },
        () => BANK_STATUS_MAP[b.status]
      )
  },
  {
    title: '账户操作',
    key: 'ops',
    width: 150,
    render: (b: BankAccount) =>
      h('div', { class: 'ops' }, [
        b.status === 'ACTIVE'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeBankStatus(b, 'FROZEN') },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '冻结'),
                default: () => `确认冻结账户尾号 ${b.accountTail}？`
              }
            )
          : null,
        b.status === 'FROZEN'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeBankStatus(b, 'ACTIVE') },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '解冻'),
                default: () => `确认恢复账户尾号 ${b.accountTail} 为正常？`
              }
            )
          : null,
        b.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeBankStatus(b, 'CLOSED') },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '销户'),
                default: () => `确认对账户尾号 ${b.accountTail} 办理销户？销户后不可恢复。`
              }
            )
          : null
      ])
  }
];

const batchColumns = [
  { title: '批次号', key: 'code', width: 140, render: (b: ReconcileBatch) => h('span', { class: 'mono' }, b.code) },
  { title: '期间', key: 'period', width: 110, render: (b: ReconcileBatch) => h('span', { class: 'nowrap' }, b.period) },
  {
    title: '差异笔数',
    key: 'diffCount',
    width: 90,
    render: (b: ReconcileBatch) => h('span', { class: 'nowrap num' }, String(b.diffCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (b: ReconcileBatch) =>
      h(NTag, { size: 'small', bordered: false, type: reconTagType(b.status) }, () => RECON_STATUS_MAP[b.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (b: ReconcileBatch) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: b.status === 'RUNNING', onClick: () => retryRecon(b) },
          () => '重新对账'
        ),
        b.status !== 'RUNNING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeBatch(b) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除对账批次 ${b.code}？`
              }
            )
          : null
      ])
  }
];

const hitColumns = [
  { title: '日期', key: 'date', width: 110, render: (hit: ExpenseHit) => h('span', { class: 'nowrap' }, hit.date) },
  {
    title: '凭证号',
    key: 'voucherNo',
    width: 130,
    render: (hit: ExpenseHit) => h('span', { class: 'mono' }, hit.voucherNo)
  },
  {
    title: '金额（万元）',
    key: 'amountWan',
    width: 120,
    render: (hit: ExpenseHit) => h('span', { class: 'nowrap num' }, hit.amountWan.toFixed(2))
  },
  { title: '事由 / 部门', key: 'summary', minWidth: 200, render: (hit: ExpenseHit) => `${hit.summary} · ${hit.dept}` },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (_hit: ExpenseHit, index: number) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => detail.item && removeHit(detail.item, index) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
          default: () => '确认删除该条命中记录？'
        }
      )
  }
];
</script>

<template>
  <AuditPage title="费用资金审计" desc="费用报销规则命中、银行账户合规与流水对账差异核查">
    <PageAiAdvice page-key="special/expense" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重度"
          clearable
          :options="SEVERITY_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="规则名 / 编号"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportRules">导出规则 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveRules">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedCount" :loading="batchDeleting">
            批量删除{{ checkedCount ? `（${checkedCount}）` : '' }}
          </NButton>
        </template>
        确认删除选中的 {{ checkedCount }} 条审计规则？此操作仅作用于演示内存态。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openRuleCreate">新增规则</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.hitCount }}</span>
        <span class="kpi-label">规则命中笔数</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.hitAmount.toFixed(1) }}</span>
        <span class="kpi-label">命中金额（万元）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.bankCount }}</span>
        <span class="kpi-label">银行账户</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.diffBatch }}</span>
        <span class="kpi-label">存在差异批次</span>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="card-title">规则检查结果</span>
        <NButton size="tiny" quaternary type="primary" @click="exportRules">按筛选导出</NButton>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="ruleColumns"
          :data="pageRules"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ExpenseRule) => r.id"
          :checked-row-keys="checkedRowKeys"
          @update:checked-row-keys="onCheckedChange"
        >
          <template #empty>
            <NEmpty description="暂无规则命中记录，可新增费用审计规则" size="small">
              <NButton size="small" type="primary" @click="openRuleCreate">新增规则</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">共 {{ filteredRules.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <div class="cols">
      <div class="card">
        <div class="card-head">
          <span class="card-title">银行账户台账</span>
          <span class="card-extra">
            共 {{ banks.length }} 户
            <NButton size="tiny" quaternary type="primary" @click="exportBanks">导出</NButton>
          </span>
        </div>
        <NDataTable
          class="dt"
          :columns="bankColumns"
          :data="banks"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: BankAccount) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无银行账户" size="small" />
          </template>
        </NDataTable>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">流水对账批次</span>
          <span class="card-extra">
            共 {{ batches.length }} 批
            <NButton size="tiny" quaternary type="primary" @click="openBatchCreate">发起对账</NButton>
            <NButton size="tiny" quaternary type="primary" @click="exportBatches">导出</NButton>
          </span>
        </div>
        <NDataTable
          class="dt"
          :columns="batchColumns"
          :data="batches"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ReconcileBatch) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无对账批次" size="small" />
          </template>
        </NDataTable>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="severityTagType(detail.item.severity)">
              {{ SEVERITY_MAP[detail.item.severity] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>命中 {{ detail.item.hitCount }} 笔 / {{ detail.item.amountWan.toFixed(1) }} 万元</span>
          </div>
        </div>
        <div class="d-block">
          <label>规则口径</label>
          <p>{{ detail.item.ruleText }}</p>
        </div>
        <div class="d-block">
          <label>
            命中明细（{{ detail.item.hits.length }}）
            <NButton size="tiny" quaternary type="primary" @click="openHitCreate(detail.item)">追加命中</NButton>
          </label>
          <NDataTable
            class="dt"
            :columns="hitColumns"
            :data="detail.item.hits"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ExpenseHit) => `${r.voucherNo}-${r.date}`"
          >
            <template #empty>
              <NEmpty description="暂无命中明细，可手动追加" size="small">
                <NButton size="tiny" type="primary" @click="openHitCreate(detail.item)">追加命中</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>
        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openRuleEdit(detail.item!)">编辑规则</NButton>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeRule(detail.item!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除规则</NButton>
              </template>
              确认删除该规则及其命中记录？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="ruleModal.show"
      preset="card"
      :title="ruleModal.editingId ? '编辑费用规则' : '新增费用规则'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>规则编号</label>
          <NInput v-model:value="ruleModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>严重度</label>
          <NSelect v-model:value="ruleModal.form.severity" size="small" :options="SEVERITY_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            规则名称
            <i>*</i>
          </label>
          <NInput v-model:value="ruleModal.form.name" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            规则口径
            <i>*</i>
          </label>
          <NInput v-model:value="ruleModal.form.ruleText" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>负责人</label>
          <NInput v-model:value="ruleModal.form.owner" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="ruleModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="ruleModal.saving" @click="submitRule">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="hitModal.show" preset="card" title="追加命中明细" style="width: 560px">
      <div class="form-grid">
        <div class="f-row">
          <label>日期</label>
          <NDatePicker
            v-model:formatted-value="hitModal.form.date"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>
            凭证号
            <i>*</i>
          </label>
          <NInput v-model:value="hitModal.form.voucherNo" size="small" />
        </div>
        <div class="f-row">
          <label>金额(万元)</label>
          <NInputNumber v-model:value="hitModal.form.amountWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>所属部门</label>
          <NInput v-model:value="hitModal.form.dept" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            事由摘要
            <i>*</i>
          </label>
          <NInput v-model:value="hitModal.form.summary" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="hitModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="hitModal.saving" @click="submitHit">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="batchModal.show" preset="card" title="发起流水对账" style="width: 480px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            对账期间
            <i>*</i>
          </label>
          <NInput v-model:value="batchModal.form.period" size="small" placeholder="如 2026-11" />
        </div>
        <div class="f-row span2">
          <label>负责人</label>
          <NInput v-model:value="batchModal.form.owner" size="small" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="batchModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="batchModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="batchModal.saving" @click="submitBatch">发起</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/expense" />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 16px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
</style>
