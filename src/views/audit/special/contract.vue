<script setup lang="ts">
// 20261225-chenweihua：FE-W13-03 合同采购审计。
// 合同台账筛选（类型 / 风险等级 / 状态 / 关键词）+ 事前预审（通过 / 附条件 / 不通过）+ 倒签识别（签订晚于履约开始则标红）；详情抽屉。
// 数据出口：specialCoreApi.contract。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  CONTRACT_STATUS_MAP,
  CONTRACT_STATUS_OPTIONS,
  CONTRACT_TYPE_MAP,
  CONTRACT_TYPE_OPTIONS,
  type ContractAudit,
  type ContractStatus,
  type ContractType,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS,
  type RiskLevel
} from '../demo/ext/special-core';

defineOptions({ name: 'AuditSpecialContract' });

const loading = ref(false);
const err = ref('');
const rows = ref<ContractAudit[]>([]);

const query = reactive({
  type: null as ContractType | null,
  riskLevel: null as RiskLevel | null,
  status: null as ContractStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.type && i.type !== query.type) return false;
    if (query.riskLevel && i.riskLevel !== query.riskLevel) return false;
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.name, i.code, i.counterparty, i.reviewer].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  high: rows.value.filter(i => i.riskLevel === 'HIGH').length,
  backSign: rows.value.filter(i => i.backSignDays > 0).length,
  precheck: rows.value.filter(i => i.status === 'PRECHECK').length
}));

function riskTagType(level: RiskLevel): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function statusTagType(status: ContractStatus): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (status === 'PASSED') return 'success';
  if (status === 'CONDITIONAL') return 'warning';
  if (status === 'REJECTED') return 'error';
  if (status === 'PRECHECK') return 'info';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialCoreApi.contract.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.type = null;
  query.riskLevel = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as ContractAudit | null });

async function openDetail(item: ContractAudit): Promise<void> {
  try {
    detail.item = await specialCoreApi.contract.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 预审意见 ----------------

const opinionModal = reactive({
  show: false,
  saving: false,
  item: null as ContractAudit | null,
  form: { status: 'CONDITIONAL' as ContractStatus, opinion: '' }
});

function openOpinion(item: ContractAudit): void {
  opinionModal.item = item;
  opinionModal.form = { status: item.status === 'PRECHECK' ? 'CONDITIONAL' : item.status, opinion: item.opinion };
  opinionModal.show = true;
}

async function submitOpinion(): Promise<void> {
  if (!opinionModal.item) return;
  if (
    (opinionModal.form.status === 'REJECTED' || opinionModal.form.status === 'CONDITIONAL') &&
    !opinionModal.form.opinion.trim()
  ) {
    toastError('退回或附条件通过时必须填写预审意见');
    return;
  }
  opinionModal.saving = true;
  try {
    await specialCoreApi.contract.opinion(opinionModal.item.id, opinionModal.form.status, opinionModal.form.opinion);
    toastOk('预审意见已保存');
    opinionModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    opinionModal.saving = false;
  }
}

const contractColumns = [
  { title: '编号', key: 'code', width: 120, render: (r: ContractAudit) => h('span', { class: 'mono' }, r.code) },
  {
    title: '合同名称 / 对方',
    key: 'name',
    minWidth: 200,
    render: (r: ContractAudit) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.counterparty)
      ])
  },
  { title: '类型', key: 'type', width: 100, render: (r: ContractAudit) => CONTRACT_TYPE_MAP[r.type] },
  {
    title: '风险',
    key: 'riskLevel',
    width: 90,
    render: (r: ContractAudit) =>
      h(NTag, { size: 'small', bordered: false, type: riskTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '签订 / 履约开始',
    key: 'signDate',
    width: 180,
    render: (r: ContractAudit) => h('span', { class: 'nowrap' }, `${r.signDate} / ${r.performStartDate}`)
  },
  {
    title: '倒签',
    key: 'backSignDays',
    width: 120,
    render: (r: ContractAudit) =>
      r.backSignDays > 0
        ? h(NTag, { size: 'small', bordered: false, type: 'error' }, () => `倒签 ${r.backSignDays} 天`)
        : h('span', { class: 'muted' }, '—')
  },
  {
    title: '金额（万元）',
    key: 'amountWan',
    width: 120,
    render: (r: ContractAudit) => h('span', { class: 'nowrap num' }, r.amountWan.toLocaleString())
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ContractAudit) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => CONTRACT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    render: (r: ContractAudit) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openOpinion(r) }, () => '预审')
      ])
  }
];
</script>

<template>
  <AuditPage title="合同采购审计" desc="合同事前预审、风险分级与倒签事项识别核查">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="合同类型"
          clearable
          :options="CONTRACT_TYPE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_LEVEL_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="预审状态"
          clearable
          :options="CONTRACT_STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="合同名 / 编号 / 对方单位"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">合同台账</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.high }}</span>
        <span class="kpi-label">高风险合同</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.backSign }}</span>
        <span class="kpi-label">倒签合同</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.precheck }}</span>
        <span class="kpi-label">预审中</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="contractColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ContractAudit) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无合同台账" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="riskTagType(detail.item.riskLevel)">
              {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ CONTRACT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div v-if="detail.item.backSignDays > 0" class="warn-banner">
          倒签识别：签订日期晚于履约开始日期 {{ detail.item.backSignDays }} 天，需补充履约前置审批依据。
        </div>

        <div class="d-grid">
          <div>
            <label>合同类型</label>
            {{ CONTRACT_TYPE_MAP[detail.item.type] }}
          </div>
          <div>
            <label>金额（万元）</label>
            {{ detail.item.amountWan.toLocaleString() }}
          </div>
          <div>
            <label>对方单位</label>
            {{ detail.item.counterparty }}
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>签订日期</label>
            {{ detail.item.signDate }}
          </div>
          <div>
            <label>履约开始</label>
            {{ detail.item.performStartDate }}
          </div>
          <div>
            <label>经办人</label>
            {{ detail.item.reviewer }}
          </div>
        </div>
        <div class="d-block">
          <label>合同摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>
        <div class="d-block">
          <label>预审意见</label>
          <p>{{ detail.item.opinion || '暂未出具预审意见' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="opinionModal.show" preset="card" :style="{ width: '520px' }" title="合同预审意见">
      <div class="form-grid">
        <div class="f-row span2">
          <label>预审结论</label>
          <NSelect
            v-model:value="opinionModal.form.status"
            size="small"
            :options="CONTRACT_STATUS_OPTIONS.filter(o => o.value !== 'PRECHECK')"
          />
        </div>
        <div class="f-row span2">
          <label>审查意见</label>
          <NInput
            v-model:value="opinionModal.form.opinion"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="条款风险、补充材料或整改要求"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="opinionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="opinionModal.saving" @click="submitOpinion">保存</NButton>
        </div>
      </template>
    </NModal>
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.muted) {
  color: var(--pv-muted);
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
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
.warn-banner {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
