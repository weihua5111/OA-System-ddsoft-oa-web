<script setup lang="ts">
// 20261226：FE-AUDIT-102 合同风险感知页（合同智能解析台账 + 标准条款比对 + 风险条款清单）。
// 演示数据来自 demo/ext/fe-audit-101-114.ts；支持关键词/类别/风险等级/解析状态筛选、
// 合同条款抽屉、风险条款清单联动定位；不接后端，解析与比对结果为演示口径。
import { computed, defineOptions, h, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  CLAUSE_DEVIATION_MAP,
  CONTRACT_PARSE_STATUS_MAP,
  CONTRACT_STATUS_MAP,
  type ClauseDeviation,
  type ContractClause,
  type ContractParseStatus,
  type ContractRecord,
  type ContractRiskLevel,
  contractClauses,
  contractRecords
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditQuantContract' });

const rows = ref<ContractRecord[]>(contractRecords.map(r => ({ ...r })));
const clauses = ref<ContractClause[]>(contractClauses.map(c => ({ ...c })));

const query = reactive({
  keyword: '',
  category: null as string | null,
  riskLevel: null as ContractRiskLevel | null,
  parseStatus: null as ContractParseStatus | null,
  pageNum: 1,
  pageSize: 8
});

const categoryOptions = computed(() =>
  [...new Set(rows.value.map(r => r.category))].map(c => ({ label: c, value: c }))
);
const riskOptions = [
  { label: '高风险', value: 'HIGH' },
  { label: '中风险', value: 'MEDIUM' },
  { label: '低风险', value: 'LOW' }
];
const parseOptions = (Object.entries(CONTRACT_PARSE_STATUS_MAP) as [ContractParseStatus, string][]).map(
  ([value, label]) => ({ label, value })
);

const filtered = computed(() =>
  rows.value.filter(r => {
    if (query.category && r.category !== query.category) return false;
    if (query.riskLevel && r.riskLevel !== query.riskLevel) return false;
    if (query.parseStatus && r.parseStatus !== query.parseStatus) return false;
    const kw = query.keyword.trim().toLowerCase();
    if (kw && ![r.code, r.name, r.party, r.dept, r.ownerName].some(v => v.toLowerCase().includes(kw))) return false;
    return true;
  })
);

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const paged = computed(() => {
  const s = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(s, s + query.pageSize);
});
const rangeText = computed(() => {
  if (!filtered.value.length) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(filtered.value.length, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${filtered.value.length} 条`;
});

const stats = computed(() => ({
  total: rows.value.length,
  high: rows.value.filter(r => r.riskLevel === 'HIGH').length,
  clauseRisk: clauses.value.length,
  parsing: rows.value.filter(r => r.parseStatus !== 'PARSED').length,
  amountYi: (rows.value.reduce((s, r) => s + r.amountWan, 0) / 10000).toFixed(1)
}));

// 风险条款清单筛选
const clauseQuery = reactive({
  keyword: '',
  deviation: null as ClauseDeviation | null,
  riskLevel: null as ContractRiskLevel | null
});
const filteredClauses = computed(() =>
  clauses.value.filter(c => {
    if (clauseQuery.deviation && c.deviation !== clauseQuery.deviation) return false;
    if (clauseQuery.riskLevel && c.riskLevel !== clauseQuery.riskLevel) return false;
    const kw = clauseQuery.keyword.trim().toLowerCase();
    if (
      kw &&
      ![c.contractCode, c.clauseType, c.title, c.original, c.suggestion].some(v => v.toLowerCase().includes(kw))
    )
      return false;
    return true;
  })
);
const deviationOptions = (Object.entries(CLAUSE_DEVIATION_MAP) as [ClauseDeviation, string][]).map(
  ([value, label]) => ({ label, value })
);

function riskTagType(level: ContractRiskLevel): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'success';
}
function parseTagType(s: ContractParseStatus): 'success' | 'info' | 'error' {
  if (s === 'PARSED') return 'success';
  if (s === 'PARSING') return 'info';
  return 'error';
}
function deviationTagType(d: ClauseDeviation): 'error' | 'warning' | 'success' | 'default' {
  if (d === 'MISSING' || d === 'HIGH') return 'error';
  if (d === 'LOW') return 'warning';
  return 'success';
}
function scoreColor(score: number): string {
  if (score >= 70) return 'var(--pv-error)';
  if (score >= 50) return 'var(--pv-warning)';
  return 'var(--pv-success)';
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename: string, header: string[], dataRows: Array<Array<string | number>>): void {
  if (!dataRows.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  const lines = [header.map(csvCell).join(','), ...dataRows.map(r => r.map(csvCell).join(','))];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${rows.value.length} 条记录`);
}

/** 导出当前筛选的合同台账 */
function exportContracts(): void {
  downloadCsv(
    `合同风险台账-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      '合同编号',
      '合同名称',
      '对方单位',
      '类别',
      '金额(万元)',
      '风险评分',
      '风险等级',
      '风险条款数',
      '解析状态',
      '履行状态',
      '经办部门',
      '负责人'
    ],
    filtered.value.map(r => [
      r.code,
      r.name,
      r.party,
      r.category,
      r.amountWan,
      r.score,
      r.riskLevel,
      r.riskClauseCount,
      CONTRACT_PARSE_STATUS_MAP[r.parseStatus],
      CONTRACT_STATUS_MAP[r.status],
      r.dept,
      r.ownerName
    ])
  );
}

/** 导出当前筛选的风险条款清单 */
function exportClauses(): void {
  downloadCsv(
    `合同风险条款清单-${new Date().toISOString().slice(0, 10)}.csv`,
    ['合同编号', '条款类型', '条款标题', '合同原文', '标准口径', '偏离判定', '风险等级', '修订建议'],
    filteredClauses.value.map(c => [
      c.contractCode,
      c.clauseType,
      c.title,
      c.original,
      c.standard,
      CLAUSE_DEVIATION_MAP[c.deviation],
      c.riskLevel,
      c.suggestion
    ])
  );
}

function search(): void {
  query.pageNum = 1;
}
function reset(): void {
  query.keyword = '';
  query.category = null;
  query.riskLevel = null;
  query.parseStatus = null;
  query.pageNum = 1;
}

// ---------------- 合同详情抽屉 ----------------

const detail = reactive({ show: false, contract: null as ContractRecord | null });
const detailClauses = computed<ContractClause[]>(() =>
  detail.contract ? clauses.value.filter(c => c.contractCode === detail.contract!.code) : []
);

function openDetail(r: ContractRecord): void {
  detail.contract = r;
  detail.show = true;
}

function openClauseContract(code: string): void {
  const c = rows.value.find(r => r.code === code);
  if (c) openDetail(c);
}

const contractColumns = [
  { title: '合同编号', key: 'code', width: 120, render: (r: ContractRecord) => h('span', { class: 'mono' }, r.code) },
  {
    title: '合同名称 / 对方',
    key: 'name',
    minWidth: 260,
    render: (r: ContractRecord) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, `${r.party} · ${r.dept} · ${r.ownerName}`)
      ])
  },
  { title: '类别', key: 'category', width: 96 },
  {
    title: '金额（万元）',
    key: 'amountWan',
    width: 120,
    render: (r: ContractRecord) => h('span', { class: 'num' }, r.amountWan.toLocaleString('zh-CN'))
  },
  {
    title: '风险评分',
    key: 'score',
    width: 130,
    render: (r: ContractRecord) =>
      r.score === 0
        ? h('span', { class: 'sub-text' }, '待解析')
        : h('div', { class: 'score-cell' }, [
            h('div', { class: 'prog' }, [
              h(
                'div',
                { class: 'prog-track' },
                h('div', { class: 'prog-bar', style: { width: `${r.score}%`, background: scoreColor(r.score) } })
              )
            ]),
            h('span', { class: 'score-num', style: { color: scoreColor(r.score) } }, String(r.score))
          ])
  },
  {
    title: '风险条款',
    key: 'riskClauseCount',
    width: 84,
    render: (r: ContractRecord) =>
      h('span', { class: r.riskClauseCount ? 'num risk-num' : 'num' }, String(r.riskClauseCount))
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 90,
    render: (r: ContractRecord) =>
      r.score === 0
        ? h(NTag, { size: 'small', bordered: false, type: 'default' }, () => '待评定')
        : h(
            NTag,
            { size: 'small', bordered: false, type: riskTagType(r.riskLevel) },
            () => ({ HIGH: '高', MEDIUM: '中', LOW: '低' })[r.riskLevel]
          )
  },
  {
    title: '解析状态',
    key: 'parseStatus',
    width: 92,
    render: (r: ContractRecord) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: parseTagType(r.parseStatus) },
        () => CONTRACT_PARSE_STATUS_MAP[r.parseStatus]
      )
  },
  {
    title: '履行状态',
    key: 'status',
    width: 84,
    render: (r: ContractRecord) =>
      h(NTag, { size: 'small', bordered: false, type: 'default' }, () => CONTRACT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 76,
    fixed: 'right' as const,
    render: (r: ContractRecord) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '条款')
  }
];

const clauseColumns = [
  {
    title: '合同编号',
    key: 'contractCode',
    width: 120,
    render: (r: ContractClause) =>
      h(
        'button',
        { class: 'link mono', type: 'button', onClick: () => openClauseContract(r.contractCode) },
        () => r.contractCode
      )
  },
  { title: '条款类型', key: 'clauseType', width: 96 },
  {
    title: '风险条款',
    key: 'title',
    minWidth: 180,
    render: (r: ContractClause) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.title), h('div', { class: 'sub-text clamp-2' }, r.original)])
  },
  {
    title: '标准模板口径',
    key: 'standard',
    minWidth: 220,
    render: (r: ContractClause) => h('span', { class: 'clamp-2 cell-text' }, r.standard)
  },
  {
    title: '偏离判定',
    key: 'deviation',
    width: 130,
    render: (r: ContractClause) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: deviationTagType(r.deviation) },
        () => CLAUSE_DEVIATION_MAP[r.deviation]
      )
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 84,
    render: (r: ContractClause) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: riskTagType(r.riskLevel) },
        () => ({ HIGH: '高', MEDIUM: '中', LOW: '低' })[r.riskLevel]
      )
  },
  {
    title: '修订建议',
    key: 'suggestion',
    minWidth: 240,
    render: (r: ContractClause) => h('span', { class: 'clamp-2 cell-text' }, r.suggestion)
  }
];

const detailClauseColumns = [
  { title: '条款类型', key: 'clauseType', width: 96 },
  { title: '条款标题', key: 'title', minWidth: 160 },
  {
    title: '合同原文（摘录）',
    key: 'original',
    minWidth: 220,
    render: (r: ContractClause) => h('span', { class: 'clamp-3 cell-text' }, r.original)
  },
  {
    title: '比对结论',
    key: 'deviation',
    width: 140,
    render: (r: ContractClause) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: deviationTagType(r.deviation) },
        () => CLAUSE_DEVIATION_MAP[r.deviation]
      )
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 72,
    render: (r: ContractClause) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: riskTagType(r.riskLevel) },
        () => ({ HIGH: '高', MEDIUM: '中', LOW: '低' })[r.riskLevel]
      )
  },
  {
    title: '修订建议',
    key: 'suggestion',
    minWidth: 220,
    render: (r: ContractClause) => h('span', { class: 'clamp-3 cell-text' }, r.suggestion)
  }
];
</script>

<template>
  <AuditPage
    title="合同风险感知"
    desc="合同智能解析、标准模板条款比对与风险条款清单；高风险条款可联动 ERM 应对方案（FE-AUDIT-101）与整改台账"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="合同类别"
          clearable
          :options="categoryOptions"
          class="w-130"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="riskOptions"
          class="w-110"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.parseStatus"
          size="small"
          placeholder="解析状态"
          clearable
          :options="parseOptions"
          class="w-120"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 对方单位 / 经办部门"
          clearable
          class="w-280"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="reset">重置筛选</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">在册解析合同（份）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-err">{{ stats.high }}</span>
        <span class="stat-label">高风险合同（份）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-warn">{{ stats.clauseRisk }}</span>
        <span class="stat-label">风险条款（条）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.parsing }}</span>
        <span class="stat-label">待解析 / 失败</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.amountYi }}</span>
        <span class="stat-label">合同总额（亿元）</span>
      </div>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">合同解析台账（{{ filtered.length }}）</span>
        <span class="panel-extra">
          <span class="hint">解析能力：OCR + 条款要素抽取 + 标准模板比对（演示数据）</span>
          <NButton size="tiny" ghost type="primary" @click="exportContracts">导出台账 CSV</NButton>
        </span>
      </div>
      <NDataTable
        class="dt"
        :columns="contractColumns"
        :data="paged"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1480"
        :row-key="(r: ContractRecord) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无符合条件的合同" size="small" />
        </template>
      </NDataTable>
      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">风险条款清单（{{ filteredClauses.length }} / {{ clauses.length }}）</span>
        <span class="panel-extra">
          <NSelect
            v-model:value="clauseQuery.deviation"
            size="tiny"
            placeholder="偏离判定"
            clearable
            :options="deviationOptions"
            class="w-150"
          />
          <NSelect
            v-model:value="clauseQuery.riskLevel"
            size="tiny"
            placeholder="风险等级"
            clearable
            :options="riskOptions"
            class="w-100"
          />
          <NInput
            v-model:value="clauseQuery.keyword"
            size="tiny"
            placeholder="条款 / 原文 / 建议关键词"
            clearable
            class="w-220"
          />
          <NButton size="tiny" ghost type="primary" @click="exportClauses">导出条款 CSV</NButton>
        </span>
      </div>
      <NDataTable
        class="dt"
        :columns="clauseColumns"
        :data="filteredClauses"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1560"
        :row-key="(r: ContractClause) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无符合条件的风险条款" size="small" />
        </template>
      </NDataTable>
    </div>

    <NDrawer v-model:show="detail.show" :width="900" placement="right">
      <NDrawerContent v-if="detail.contract" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.contract.name }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.contract.code }}</span>
            <NTag size="small" :bordered="false" :type="riskTagType(detail.contract.riskLevel)">
              {{ detail.contract.score ? `风险评分 ${detail.contract.score}` : '待评定' }}
            </NTag>
            <NTag size="small" :bordered="false" :type="parseTagType(detail.contract.parseStatus)">
              {{ CONTRACT_PARSE_STATUS_MAP[detail.contract.parseStatus] }}
            </NTag>
            <NTag size="small" :bordered="false" type="default">{{ CONTRACT_STATUS_MAP[detail.contract.status] }}</NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>对方单位</label>
            {{ detail.contract.party }}
          </div>
          <div>
            <label>合同类别</label>
            {{ detail.contract.category }}
          </div>
          <div>
            <label>合同金额（万元）</label>
            <span class="num">{{ detail.contract.amountWan.toLocaleString('zh-CN') }}</span>
          </div>
          <div>
            <label>签署日期</label>
            {{ detail.contract.signDate }}
          </div>
          <div>
            <label>到期日期</label>
            {{ detail.contract.expireDate }}
          </div>
          <div>
            <label>经办部门 / 人</label>
            {{ detail.contract.dept }} · {{ detail.contract.ownerName }}
          </div>
          <div>
            <label>抽取条款数</label>
            {{ detail.contract.clauseCount || '解析中' }}
          </div>
          <div>
            <label>风险条款数</label>
            <span class="num risk-num">{{ detail.contract.riskClauseCount }}</span>
          </div>
          <div>
            <label>解析状态</label>
            {{ CONTRACT_PARSE_STATUS_MAP[detail.contract.parseStatus] }}
          </div>
        </div>

        <div class="block">
          <label>条款比对明细（{{ detailClauses.length }} 条风险/偏离条款）</label>
          <NDataTable
            class="dt"
            :columns="detailClauseColumns"
            :data="detailClauses"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ContractClause) => r.id"
          >
            <template #empty>
              <NEmpty
                :description="
                  detail.contract.parseStatus === 'PARSING' ? '合同解析中，暂未生成条款比对结果' : '该合同暂无风险条款'
                "
                size="small"
              />
            </template>
          </NDataTable>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-err {
  color: var(--pv-error);
}
.stat-warn {
  color: var(--pv-warning);
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.w-100 {
  width: 100px;
}
.w-110 {
  width: 110px;
}
.w-120 {
  width: 120px;
}
.w-130 {
  width: 130px;
}
.w-150 {
  width: 150px;
}
.w-220 {
  width: 220px;
}
.w-280 {
  width: 280px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.hint {
  font-size: 11px;
  color: var(--pv-muted);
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
  color: var(--pv-text-2);
  vertical-align: top;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.risk-num {
  color: var(--pv-error);
  font-weight: 600;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
}
.dt :deep(.cell-text) {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.55;
}
.clamp-3 {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.55;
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
.score-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 110px;
}
.score-num {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.prog {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  min-width: 60px;
}
.prog-track {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: var(--pv-fill);
  overflow: hidden;
}
.prog-bar {
  height: 100%;
  border-radius: 3px;
  background: var(--pv-primary);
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
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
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
.block {
  margin-bottom: 16px;
}
.block > label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
