<script setup lang="ts">
// 20261226：FE-AUDIT-102 合同风险感知页（合同智能解析台账 + 标准条款比对 + 风险条款清单）。
// 演示数据来自 demo/ext/fe-audit-101-114.ts；支持关键词/类别/风险等级/解析状态筛选、
// 合同条款抽屉、风险条款清单联动定位；不接后端，解析与比对结果为演示口径。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { toastError, toastOk } from '../feedback';
import { useC08Selection, useC08Traces } from '../demo/ext/depth-C08';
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
  type ContractStatus,
  contractClauses,
  contractRecords
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditQuantContract' });

const loading = ref(true);
const rows = ref<ContractRecord[]>([]);
const clauses = ref<ContractClause[]>([]);
const { checkedKeys, onChecked, clear: clearChecked } = useC08Selection<ContractRecord>();

// 演示种子异步水合：保留 loading 边界，后续替换为后端接口时仅需改本函数
onMounted(async () => {
  loading.value = true;
  try {
    await Promise.resolve();
    rows.value = contractRecords.map(r => ({ ...r }));
    clauses.value = contractClauses.map(c => ({ ...c }));
  } finally {
    loading.value = false;
  }
});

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

// ---------------- 合同 / 条款维护（前端演示内存态，刷新复位；不改只读种子文件） ----------------

const { traces: detailTraces, refresh: refreshTraces } = useC08Traces('quant.contract');

const contractStatusOptions = (Object.entries(CONTRACT_STATUS_MAP) as [ContractStatus, string][]).map(
  ([value, label]) => ({
    label,
    value
  })
);
const parseStatusOptions = parseOptions;
const deviationOptionsAll = deviationOptions;

function fmtDate(ts: number | null): string {
  if (!ts) return '';
  const d = new Date(ts);
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

const contractModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  saving: false,
  id: '',
  form: {
    code: '',
    name: '',
    party: '',
    category: '',
    amountWan: 0,
    signDate: null as number | null,
    expireDate: null as number | null,
    dept: '',
    ownerName: '',
    riskLevel: 'LOW' as ContractRiskLevel,
    parseStatus: 'PARSED' as ContractParseStatus,
    status: 'REVIEW' as ContractStatus
  }
});

function openContractCreate(): void {
  contractModal.mode = 'create';
  contractModal.id = '';
  Object.assign(contractModal.form, {
    code: `HT-2026-${String(rows.value.length + 1).padStart(3, '0')}`,
    name: '',
    party: '',
    category: '采购合同',
    amountWan: 0,
    signDate: Date.now(),
    expireDate: null,
    dept: '',
    ownerName: '',
    riskLevel: 'LOW',
    parseStatus: 'PARSED',
    status: 'REVIEW'
  });
  contractModal.show = true;
}

function openContractEdit(r: ContractRecord): void {
  contractModal.mode = 'edit';
  contractModal.id = r.id;
  Object.assign(contractModal.form, {
    code: r.code,
    name: r.name,
    party: r.party,
    category: r.category,
    amountWan: r.amountWan,
    signDate: r.signDate ? new Date(r.signDate).getTime() : null,
    expireDate: r.expireDate ? new Date(r.expireDate).getTime() : null,
    dept: r.dept,
    ownerName: r.ownerName,
    riskLevel: r.riskLevel,
    parseStatus: r.parseStatus,
    status: r.status
  });
  contractModal.show = true;
}

function validateContractForm(f: typeof contractModal.form): string {
  if (!f.code.trim() || !f.name.trim() || !f.party.trim() || !f.category.trim()) {
    return '请完整填写合同编号、名称、对方单位与类别';
  }
  if (!Number.isFinite(f.amountWan) || f.amountWan < 0) {
    return '合同金额需为不小于 0 的数字（万元）';
  }
  if (!f.signDate) return '请选择签署日期';
  if (f.expireDate && f.expireDate < f.signDate) return '到期日期不能早于签署日期';
  return '';
}

function riskScoreOf(level: ContractRiskLevel): number {
  if (level === 'HIGH') return 82;
  if (level === 'MEDIUM') return 62;
  return 32;
}

function submitContract(): void {
  const f = contractModal.form;
  const validationError = validateContractForm(f);
  if (validationError) {
    toastError(validationError);
    return;
  }
  if (contractModal.mode === 'create') {
    if (rows.value.some(r => r.code === f.code.trim())) {
      toastError('合同编号已存在，请更换');
      return;
    }
    const record: ContractRecord = {
      id: `C-${Date.now()}`,
      code: f.code.trim(),
      name: f.name.trim(),
      party: f.party.trim(),
      category: f.category.trim(),
      amountWan: f.amountWan,
      signDate: fmtDate(f.signDate),
      expireDate: fmtDate(f.expireDate),
      dept: f.dept.trim() || '未分配',
      ownerName: f.ownerName.trim() || '未分配',
      parseStatus: f.parseStatus,
      riskLevel: f.riskLevel,
      score: riskScoreOf(f.riskLevel),
      clauseCount: 0,
      riskClauseCount: 0,
      status: f.status
    };
    rows.value.unshift(record);
    refreshTraces(record.id);
    toastOk('合同已新增（演示内存态，刷新复位）');
  } else {
    const target = rows.value.find(r => r.id === contractModal.id);
    if (target) {
      Object.assign(target, {
        code: f.code.trim(),
        name: f.name.trim(),
        party: f.party.trim(),
        category: f.category.trim(),
        amountWan: f.amountWan,
        signDate: fmtDate(f.signDate),
        expireDate: fmtDate(f.expireDate),
        dept: f.dept.trim() || target.dept,
        ownerName: f.ownerName.trim() || target.ownerName,
        riskLevel: f.riskLevel,
        parseStatus: f.parseStatus,
        status: f.status
      });
      if (detail.contract?.id === target.id) detail.contract = target;
      toastOk('合同已更新（演示内存态）');
    }
  }
  contractModal.show = false;
}

function deleteContract(r: ContractRecord): void {
  rows.value = rows.value.filter(x => x.id !== r.id);
  clauses.value = clauses.value.filter(c => c.contractCode !== r.code);
  if (detail.contract?.id === r.id) detail.show = false;
}

function removeContract(r: ContractRecord): void {
  deleteContract(r);
  toastOk(`合同「${r.code}」及其条款已删除（演示内存态，刷新复位）`);
}

function batchRemoveContracts(): void {
  const ids = new Set(checkedKeys.value);
  if (!ids.size) {
    toastError('请先勾选要删除的合同');
    return;
  }
  const targets = filtered.value.filter(r => ids.has(r.id));
  targets.forEach(deleteContract);
  clearChecked();
  toastOk(`已批量删除 ${targets.length} 份合同及其风险条款（演示内存态，刷新复位）`);
}

function syncContractClauseCount(code: string): void {
  const target = rows.value.find(r => r.code === code);
  if (target) target.riskClauseCount = clauses.value.filter(c => c.contractCode === code).length;
}

const clauseModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  saving: false,
  id: '',
  form: {
    contractCode: '',
    clauseType: '付款条款',
    title: '',
    original: '',
    standard: '',
    deviation: 'HIGH' as ClauseDeviation,
    riskLevel: 'MEDIUM' as ContractRiskLevel,
    suggestion: ''
  }
});

const clauseTypeOptions = [
  '付款条款',
  '交付验收',
  '违约责任',
  '知识产权',
  '保密条款',
  '争议解决',
  '不可抗力',
  '其他'
].map(v => ({ label: v, value: v }));

function openClauseCreate(code?: string): void {
  clauseModal.mode = 'create';
  clauseModal.id = '';
  Object.assign(clauseModal.form, {
    contractCode: code || rows.value[0]?.code || '',
    clauseType: '付款条款',
    title: '',
    original: '',
    standard: '',
    deviation: 'HIGH',
    riskLevel: 'MEDIUM',
    suggestion: ''
  });
  clauseModal.show = true;
}

function openClauseEdit(c: ContractClause): void {
  clauseModal.mode = 'edit';
  clauseModal.id = c.id;
  Object.assign(clauseModal.form, { ...c });
  clauseModal.show = true;
}

function submitClause(): void {
  const f = clauseModal.form;
  if (!f.contractCode) {
    toastError('请选择所属合同');
    return;
  }
  if (!f.title.trim() || !f.original.trim() || !f.suggestion.trim()) {
    toastError('请填写条款标题、合同原文与修订建议');
    return;
  }
  if (clauseModal.mode === 'create') {
    const record: ContractClause = {
      id: `CL-${Date.now()}`,
      contractCode: f.contractCode,
      clauseType: f.clauseType,
      title: f.title.trim(),
      original: f.original.trim(),
      standard: f.standard.trim() || '按集团标准合同模板执行',
      deviation: f.deviation,
      riskLevel: f.riskLevel,
      suggestion: f.suggestion.trim()
    };
    clauses.value.unshift(record);
    syncContractClauseCount(f.contractCode);
    toastOk('风险条款已新增（演示内存态）');
  } else {
    const target = clauses.value.find(c => c.id === clauseModal.id);
    if (target) {
      const oldCode = target.contractCode;
      Object.assign(target, {
        ...f,
        title: f.title.trim(),
        original: f.original.trim(),
        suggestion: f.suggestion.trim()
      });
      syncContractClauseCount(oldCode);
      syncContractClauseCount(f.contractCode);
      toastOk('风险条款已更新（演示内存态）');
    }
  }
  clauseModal.show = false;
}

function removeClause(c: ContractClause): void {
  clauses.value = clauses.value.filter(x => x.id !== c.id);
  syncContractClauseCount(c.contractCode);
  toastOk('风险条款已删除（演示内存态）');
}

function openDetailWithTrace(r: ContractRecord): void {
  openDetail(r);
  refreshTraces(r.id);
}

const contractColumns = [
  { type: 'selection' as const, width: 44 },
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
    width: 158,
    fixed: 'right' as const,
    render: (r: ContractRecord) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetailWithTrace(r) }, () => '条款'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openContractEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeContract(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除合同「${r.code}」及其全部风险条款？演示内存态，刷新复位。`
          }
        )
      ])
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
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    fixed: 'right' as const,
    render: (r: ContractClause) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openClauseEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeClause(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该风险条款？演示内存态，刷新复位。'
          }
        )
      ])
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
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (r: ContractClause) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeClause(r) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
          default: () => '确认删除该条款？演示内存态，刷新复位。'
        }
      )
  }
];
</script>

<template>
  <AuditPage
    title="合同风险感知"
    desc="合同智能解析、标准模板条款比对与风险条款清单；高风险条款可联动 ERM 应对方案（FE-AUDIT-101）与整改台账"
  >
    <PageAiAdvice page-key="quant/contract" />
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
      <NButton size="small" type="primary" @click="openContractCreate">新增合同</NButton>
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
      <div v-if="checkedKeys.length" class="batch-bar">
        <span>已勾选 {{ checkedKeys.length }} 份合同（跨页勾选，批量删除仅作用于勾选项）</span>
        <NPopconfirm @positive-click="batchRemoveContracts">
          <template #trigger>
            <NButton size="tiny" type="error" ghost>批量删除</NButton>
          </template>
          确认删除勾选合同及其全部风险条款？演示内存态，刷新复位。
        </NPopconfirm>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="contractColumns"
          :data="paged"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1480"
          :row-key="(r: ContractRecord) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onChecked"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的合同，可登记合同台账" size="small">
              <NButton size="small" type="primary" @click="openContractCreate">新增合同</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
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
          <NButton size="tiny" type="primary" @click="openClauseCreate()">新增条款</NButton>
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
          <NEmpty description="暂无符合条件的风险条款，可手工登记比对条款" size="small">
            <NButton size="small" type="primary" @click="openClauseCreate()">新增条款</NButton>
          </NEmpty>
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
          <div class="sub-head">
            <label>条款比对明细（{{ detailClauses.length }} 条风险/偏离条款）</label>
            <NButton size="tiny" type="primary" ghost @click="openClauseCreate(detail.contract.code)">新增条款</NButton>
          </div>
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
                  detail.contract.parseStatus === 'PARSING'
                    ? '合同解析中，可先手工登记风险条款'
                    : '该合同暂无风险条款，可新增'
                "
                size="small"
              >
                <NButton size="small" type="primary" @click="openClauseCreate(detail.contract.code)">新增条款</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>

        <div class="block">
          <div class="sub-head"><span>操作留痕</span></div>
          <div v-if="!detailTraces.length" class="trace-empty">暂无本会话操作留痕（新增 / 编辑 / 删除后在此显示）</div>
          <div v-for="t in detailTraces" :key="t.at + t.action" class="trace-row">
            <span class="trace-time">{{ t.at }}</span>
            <span class="trace-action">{{ t.action }}</span>
            <span class="trace-note">{{ t.note }}</span>
            <span class="trace-operator">{{ t.operator }}</span>
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <template v-if="detail.contract">
              <NButton size="small" type="primary" @click="detail.contract && openContractEdit(detail.contract)">
                编辑合同
              </NButton>
              <NButton size="small" @click="detail.contract && openClauseCreate(detail.contract.code)">
                新增条款
              </NButton>
              <NPopconfirm @positive-click="detail.contract && removeContract(detail.contract)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除合同</NButton>
                </template>
                确认删除该合同及其全部条款？演示内存态，刷新复位。
              </NPopconfirm>
            </template>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑合同 -->
    <NModal
      v-model:show="contractModal.show"
      preset="card"
      :title="contractModal.mode === 'create' ? '新增合同' : '编辑合同'"
      class="c08-modal"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            合同编号
            <i>*</i>
          </label>
          <NInput v-model:value="contractModal.form.code" size="small" placeholder="如 HT-2026-001" />
        </div>
        <div class="f-row">
          <label>
            合同名称
            <i>*</i>
          </label>
          <NInput v-model:value="contractModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>
            对方单位
            <i>*</i>
          </label>
          <NInput v-model:value="contractModal.form.party" size="small" />
        </div>
        <div class="f-row">
          <label>
            合同类别
            <i>*</i>
          </label>
          <NInput v-model:value="contractModal.form.category" size="small" />
        </div>
        <div class="f-row">
          <label>
            金额（万元）
            <i>*</i>
          </label>
          <NInputNumber
            v-model:value="contractModal.form.amountWan"
            size="small"
            :min="0"
            :show-button="false"
            class="full-width"
          />
        </div>
        <div class="f-row">
          <label>经办部门</label>
          <NInput v-model:value="contractModal.form.dept" size="small" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="contractModal.form.ownerName" size="small" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="contractModal.form.riskLevel" size="small" :options="riskOptions" />
        </div>
        <div class="f-row">
          <label>解析状态</label>
          <NSelect v-model:value="contractModal.form.parseStatus" size="small" :options="parseStatusOptions" />
        </div>
        <div class="f-row">
          <label>履行状态</label>
          <NSelect v-model:value="contractModal.form.status" size="small" :options="contractStatusOptions" />
        </div>
        <div class="f-row">
          <label>
            签署日期
            <i>*</i>
          </label>
          <NDatePicker v-model:value="contractModal.form.signDate" size="small" type="date" class="full-width" />
        </div>
        <div class="f-row">
          <label>到期日期</label>
          <NDatePicker v-model:value="contractModal.form.expireDate" size="small" type="date" class="full-width" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="contractModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitContract">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑风险条款 -->
    <NModal
      v-model:show="clauseModal.show"
      preset="card"
      :title="clauseModal.mode === 'create' ? '新增风险条款' : '编辑风险条款'"
      class="c08-modal"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            所属合同
            <i>*</i>
          </label>
          <NSelect
            v-model:value="clauseModal.form.contractCode"
            size="small"
            :options="rows.map(r => ({ label: `${r.code} · ${r.name}`, value: r.code }))"
          />
        </div>
        <div class="f-row">
          <label>条款类型</label>
          <NSelect v-model:value="clauseModal.form.clauseType" size="small" :options="clauseTypeOptions" />
        </div>
        <div class="f-row span2">
          <label>
            条款标题
            <i>*</i>
          </label>
          <NInput v-model:value="clauseModal.form.title" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            合同原文摘录
            <i>*</i>
          </label>
          <NInput v-model:value="clauseModal.form.original" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>标准模板口径</label>
          <NInput v-model:value="clauseModal.form.standard" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>偏离判定</label>
          <NSelect v-model:value="clauseModal.form.deviation" size="small" :options="deviationOptionsAll" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="clauseModal.form.riskLevel" size="small" :options="riskOptions" />
        </div>
        <div class="f-row span2">
          <label>
            修订建议
            <i>*</i>
          </label>
          <NInput v-model:value="clauseModal.form.suggestion" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="clauseModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitClause">保存</NButton>
        </div>
      </template>
    </NModal>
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
