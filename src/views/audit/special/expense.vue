<script setup lang="ts">
// 20261225-chenweihua：FE-W13-04 费用资金审计。
// 规则检查结果（严重度 / 关键词筛选 + 命中明细抽屉）+ 银行账户台账 + 流水对账批次（重新对账操作）。
// 数据出口：specialCoreApi.expense。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  BANK_STATUS_MAP,
  type BankAccount,
  type ExpenseRule,
  RECON_STATUS_MAP,
  type ReconcileBatch,
  SEVERITY_MAP,
  SEVERITY_OPTIONS,
  type Severity
} from '../demo/ext/special-core';

defineOptions({ name: 'AuditSpecialExpense' });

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

type ExpenseHit = ExpenseRule['hits'][number];

const ruleColumns = [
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
    width: 110,
    render: (r: ExpenseRule) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '命中明细')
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
    width: 120,
    render: (b: ReconcileBatch) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: b.status === 'RUNNING', onClick: () => retryRecon(b) },
          () => '重新对账'
        )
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
  { title: '事由 / 部门', key: 'summary', minWidth: 200, render: (hit: ExpenseHit) => `${hit.summary} · ${hit.dept}` }
];
</script>

<template>
  <AuditPage title="费用资金审计" desc="费用报销规则命中、银行账户合规与流水对账差异核查">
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
        >
          <template #empty>
            <NEmpty description="暂无规则命中记录" size="small" />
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
          <span class="card-extra">共 {{ banks.length }} 户</span>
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
          <span class="card-extra">共 {{ batches.length }} 批</span>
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
          <label>命中明细（抽样）</label>
          <NDataTable
            class="dt"
            :columns="hitColumns"
            :data="detail.item.hits"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ExpenseHit) => r.voucherNo"
          >
            <template #empty>
              <NEmpty description="暂无命中明细" size="small" />
            </template>
          </NDataTable>
        </div>
      </NDrawerContent>
    </NDrawer>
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
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
</style>
