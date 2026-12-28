<script setup lang="ts">
// 20261225-chenweihua：FE-W28-01 预警规则配置。
// 规则列表（指标 / 8 类规则类型 / 条件表达式 / 等级 / 启停）；新增/编辑弹窗按规则类型动态切换字段；
// 表达式校验提示；试运行结果弹窗（明确不产生预警事件）；启停；跳转预警事件。数据出口：warnCoreApi.rule。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AuditGlyph from '../components/AuditGlyph.vue';
import { warnCoreApi } from '../api/warn-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C08SubRecord,
  type C08Trace,
  c08AppendTrace,
  c08Now,
  c08SubCreate,
  c08SubRecords,
  c08SubRemove,
  c08Traces,
  useC08Selection
} from '../demo/ext/depth-C08';
import {
  RULE_SEVERITY_MAP,
  RULE_SEVERITY_OPTIONS,
  RULE_TYPE_MAP,
  RULE_TYPE_OPTIONS,
  type RuleSeverity,
  type RuleStatus,
  type RuleTestResult,
  type RuleType,
  type WarnIndicator,
  type WarnRule
} from '../demo/ext/warn-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWarnRule' });

const STORE = 'warn.rule';
const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<WarnRule[]>([]);
const indicators = ref<WarnIndicator[]>([]);
const total = ref(0);
const testingId = ref('');
const togglingId = ref('');
const removingId = ref('');
const batchRemoving = ref(false);
const { checkedKeys, onChecked, clear: clearChecked } = useC08Selection<WarnRule>();
const runRecords = ref<C08SubRecord[]>([]);
const drawerTraces = ref<C08Trace[]>([]);
const testRuleId = ref('');

const query = reactive({
  indicatorId: null as string | null,
  ruleType: null as RuleType | null,
  severity: null as RuleSeverity | null,
  status: null as RuleStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const indicatorOptions = computed(() => indicators.value.map(i => ({ label: `${i.code} · ${i.name}`, value: i.id })));

function indicatorName(id: string): string {
  return indicators.value.find(i => i.id === id)?.name || id;
}

async function loadIndicators(): Promise<void> {
  const page = await warnCoreApi.indicator.page({ pageNum: 1, pageSize: 500 });
  indicators.value = page.rows || [];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await warnCoreApi.rule.page({
      indicatorId: query.indicatorId ?? undefined,
      ruleType: query.ruleType,
      severity: query.severity,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  try {
    await loadIndicators();
    await load();
  } catch (e) {
    err.value = errText(e);
  }
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.indicatorId = null;
  query.ruleType = null;
  query.severity = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function severityTagType(s: RuleSeverity): 'error' | 'warning' | 'info' {
  if (s === 'RED') return 'error';
  if (s === 'ORANGE') return 'warning';
  return 'info';
}

// ---------------- 新增 / 编辑 ----------------

const TYPE_HINT: Record<RuleType, string> = {
  THRESHOLD: '阈值突破：当前值突破静态阈值（>、≥、<、≤），示例 current > 12',
  YOY_MOM: '同比环比：本期相对上期/同期变动幅度超阈值，示例 yoy < -15% AND current < 0.8',
  VOLATILITY: '波动率：当期值偏离近 N 期均值的比例超阈值，示例 abs((current - avg) / avg) > 20%',
  CONSECUTIVE: '连续超限：连续 N 期满足条件，示例 current < 96 FOR 2 PERIODS',
  TREND_DEVIATE: '趋势偏离：序列斜率方向与偏离幅度同时满足，示例 slope < 0 AND current < 98',
  COMBINED: '组合条件：多指标条件用 AND / OR 嵌套连接，示例 risk.a > 15 AND finance.b < 0.8',
  RANGE_BREACH: '区间越界：取值超出 [下限, 上限] 区间，示例 current < 0 OR current > 8',
  CUSTOM_EXPR: '自定义表达式：自由编写条件，支持 current、avg、benchmark、yoy、mom 等变量'
};

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    indicatorId: '',
    ruleType: 'THRESHOLD' as RuleType,
    conditionExpr: '',
    severity: 'YELLOW' as RuleSeverity,
    ownerName: '',
    effectiveFrom: '',
    effectiveTo: '',
    dedupWindowMinutes: 1440,
    description: ''
  }
});

const typeTemplates: Record<RuleType, string> = {
  THRESHOLD: 'current > 阈值',
  YOY_MOM: 'yoy < -15% AND current < 0.8',
  VOLATILITY: 'abs((current - avg) / avg) > 20%',
  CONSECUTIVE: 'current < 96 FOR 2 PERIODS',
  TREND_DEVIATE: 'slope < 0 AND current < 98',
  COMBINED: 'risk.a > 15 AND finance.b < 0.8',
  RANGE_BREACH: 'current < 下限 OR current > 上限',
  CUSTOM_EXPR: ''
};

function onTypeChange(t: RuleType): void {
  modal.form.conditionExpr = typeTemplates[t];
}

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    name: '',
    indicatorId: query.indicatorId || '',
    ruleType: 'THRESHOLD',
    conditionExpr: typeTemplates.THRESHOLD,
    severity: 'YELLOW',
    ownerName: '',
    effectiveFrom: '',
    effectiveTo: '',
    dedupWindowMinutes: 1440,
    description: ''
  };
  modal.show = true;
}

function openEdit(rule: WarnRule): void {
  modal.mode = 'edit';
  modal.id = rule.id;
  modal.form = {
    name: rule.name,
    indicatorId: rule.indicatorId,
    ruleType: rule.ruleType,
    conditionExpr: rule.conditionExpr,
    severity: rule.severity,
    ownerName: rule.ownerName,
    effectiveFrom: rule.effectiveFrom,
    effectiveTo: rule.effectiveTo,
    dedupWindowMinutes: rule.dedupWindowMinutes,
    description: rule.description
  };
  modal.show = true;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写规则名称');
    return;
  }
  if (!f.indicatorId) {
    toastError('请选择关联指标');
    return;
  }
  if (!f.conditionExpr.trim()) {
    toastError('请填写条件表达式');
    return;
  }
  if (f.ownerName && !f.ownerName.trim()) {
    toastError('责任人格式不正确');
    return;
  }
  if (f.effectiveFrom && !DATE_RE.test(f.effectiveFrom.trim())) {
    toastError('生效起始日期格式应为 YYYY-MM-DD');
    return;
  }
  if (f.effectiveTo && !DATE_RE.test(f.effectiveTo.trim())) {
    toastError('生效截止日期格式应为 YYYY-MM-DD');
    return;
  }
  if (f.effectiveFrom && f.effectiveTo && f.effectiveFrom > f.effectiveTo) {
    toastError('生效起始日期不能晚于截止日期');
    return;
  }
  if (!Number.isFinite(Number(f.dedupWindowMinutes)) || Number(f.dedupWindowMinutes) < 0) {
    toastError('去重窗口须为不小于 0 的分钟数');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      const id = await warnCoreApi.rule.create({ ...f });
      c08AppendTrace(STORE, id, { action: '新增规则', note: `创建规则「${f.name.trim()}」` });
      toastOk('规则已创建（演示内存态）');
    } else {
      await warnCoreApi.rule.update(modal.id, { ...f });
      c08AppendTrace(STORE, modal.id, { action: '编辑规则', note: `更新规则「${f.name.trim()}」` });
      toastOk('规则已保存（演示内存态）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 启停 / 删除 / 批量 ----------------

async function toggleStatus(rule: WarnRule): Promise<void> {
  const next: RuleStatus = rule.status === 'ENABLE' ? 'DISABLE' : 'ENABLE';
  togglingId.value = rule.id;
  try {
    await warnCoreApi.rule.status(rule.id, next);
    c08AppendTrace(STORE, rule.id, {
      action: next === 'ENABLE' ? '启用规则' : '停用规则',
      note: `状态变更为${next === 'ENABLE' ? '启用' : '停用'}`
    });
    toastOk(next === 'ENABLE' ? '规则已启用' : '规则已停用');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    togglingId.value = '';
  }
}

async function removeOne(rule: WarnRule): Promise<void> {
  removingId.value = rule.id;
  try {
    await warnCoreApi.rule.remove(rule.id);
    toastOk(`规则「${rule.name}」已删除（演示内存态，刷新复位）`);
    clearChecked();
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    removingId.value = '';
  }
}

async function batchRemove(): Promise<void> {
  const ids = checkedKeys.value;
  if (!ids.length) {
    toastError('请先勾选要删除的规则');
    return;
  }
  batchRemoving.value = true;
  const results = await Promise.allSettled(ids.map(id => warnCoreApi.rule.remove(id)));
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  const ok = results.length - failed.length;
  batchRemoving.value = false;
  clearChecked();
  await load();
  if (failed.length) {
    toastError(
      `已删除 ${ok} 项，${failed.length} 项被拦截：${failed[0].reason instanceof Error ? failed[0].reason.message : '启用中规则须先停用'}`
    );
  } else {
    toastOk(`已批量删除 ${ok} 条规则（演示内存态）`);
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 按当前筛选导出预警规则 CSV（最多 500 条） */
async function exportRules(): Promise<void> {
  try {
    const page = await warnCoreApi.rule.page({
      indicatorId: query.indicatorId ?? undefined,
      ruleType: query.ruleType,
      severity: query.severity,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的规则');
      return;
    }
    const lines = [
      [
        '规则编号',
        '规则名称',
        '关联指标',
        '规则类型',
        '条件表达式',
        '严重等级',
        '状态',
        '责任人',
        '生效起始',
        '生效截止',
        '去重窗口(分)'
      ]
        .map(csvCell)
        .join(','),
      ...list.map(r =>
        [
          r.code,
          r.name,
          indicatorName(r.indicatorId),
          RULE_TYPE_MAP[r.ruleType],
          r.conditionExpr,
          RULE_SEVERITY_MAP[r.severity],
          r.status === 'ENABLE' ? '启用' : '停用',
          r.ownerName,
          r.effectiveFrom,
          r.effectiveTo,
          r.dedupWindowMinutes
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `预警规则清单-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 条预警规则`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 试运行 ----------------

const test = reactive({ show: false, result: null as RuleTestResult | null, ruleName: '' });

function runRecordKey(id: string): string {
  return `${STORE}.runs:${id}`;
}

function refreshTestExtras(): void {
  if (!testRuleId.value) return;
  runRecords.value = c08SubRecords(runRecordKey(testRuleId.value), []) as C08SubRecord[];
  drawerTraces.value = c08Traces(STORE, testRuleId.value);
}

async function runTest(rule: WarnRule): Promise<void> {
  testingId.value = rule.id;
  try {
    const result = await warnCoreApi.rule.testRun(rule.id);
    test.result = result;
    test.ruleName = rule.name;
    testRuleId.value = rule.id;
    c08SubCreate(runRecordKey(rule.id), {
      at: c08Now(),
      hit: result.hit ? '命中' : '未命中',
      matchedRows: result.matchedRows,
      sample: result.sample.join('；')
    });
    c08AppendTrace(STORE, rule.id, {
      action: '规则试运行',
      note: `${result.hit ? '命中' : '未命中'}，匹配 ${result.matchedRows} 期`
    });
    refreshTestExtras();
    test.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    testingId.value = '';
  }
}

function removeRunRecord(rec: C08SubRecord): void {
  if (!testRuleId.value) return;
  c08SubRemove(runRecordKey(testRuleId.value), rec.id);
  refreshTestExtras();
  toastOk('运行记录已删除');
}

function goEvent(): void {
  router.push('/audit/warn/event');
}

function ruleStatusType(status: RuleStatus): 'success' | 'default' {
  return status === 'ENABLE' ? 'success' : 'default';
}

function toggleActionText(rule: WarnRule): string {
  return rule.status === 'ENABLE' ? '停用' : '启用';
}

const ruleColumns = [
  { type: 'selection' as const, width: 42, fixed: 'left' as const },
  { title: '编号', key: 'code', width: 110, render: (r: WarnRule) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则名称',
    key: 'name',
    minWidth: 160,
    render: (r: WarnRule) => h('button', { class: 'link', type: 'button', onClick: () => openEdit(r) }, () => r.name)
  },
  {
    title: '关联指标',
    key: 'indicatorId',
    width: 170,
    render: (r: WarnRule) =>
      h('div', { class: 'ellipsis', title: indicatorName(r.indicatorId) }, indicatorName(r.indicatorId))
  },
  { title: '规则类型', key: 'ruleType', width: 110, render: (r: WarnRule) => RULE_TYPE_MAP[r.ruleType] },
  {
    title: '条件表达式',
    key: 'conditionExpr',
    minWidth: 220,
    render: (r: WarnRule) => h('div', { class: 'expr', title: r.conditionExpr }, r.conditionExpr)
  },
  {
    title: '等级',
    key: 'severity',
    width: 100,
    render: (r: WarnRule) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: severityTagType(r.severity) },
        () => RULE_SEVERITY_MAP[r.severity]
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (r: WarnRule) =>
      h(NTag, { size: 'small', bordered: false, type: ruleStatusType(r.status) }, () =>
        r.status === 'ENABLE' ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 272,
    fixed: 'right' as const,
    render: (r: WarnRule) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            loading: testingId.value === r.id,
            onClick: () => runTest(r)
          },
          () => '试运行'
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggleStatus(r) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: r.status === 'ENABLE' ? 'warning' : 'success',
                  size: 'tiny',
                  loading: togglingId.value === r.id
                },
                () => toggleActionText(r)
              ),
            default: () => `确认${toggleActionText(r)}规则「${r.name}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除规则「${r.name}」？启用中规则须先停用；删除为演示内存态，刷新复位。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="预警规则配置" desc="8 类规则类型的条件表达式、严重等级与生效期；试运行仅模拟命中，不产生预警事件">
    <PageAiAdvice page-key="warn/rule" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.indicatorId"
          size="small"
          placeholder="关联指标"
          clearable
          class="f-indicator"
          :options="indicatorOptions"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.ruleType"
          size="small"
          placeholder="规则类型"
          clearable
          class="f-type"
          :options="RULE_TYPE_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重等级"
          clearable
          class="f-severity"
          :options="RULE_SEVERITY_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-status"
          :options="[
            { label: '启用', value: 'ENABLE' },
            { label: '停用', value: 'DISABLE' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="规则名 / 表达式 / 责任人"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportRules">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增规则</NButton>
      <NButton size="small" @click="goEvent">预警事件</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <div v-if="checkedKeys.length" class="batch-bar">
        <span>已勾选 {{ checkedKeys.length }} 条规则</span>
        <NPopconfirm @positive-click="batchRemove">
          <template #trigger>
            <NButton size="tiny" type="error" ghost :loading="batchRemoving">批量删除</NButton>
          </template>
          确认删除勾选规则？启用中规则会被拦截，须先停用。
        </NPopconfirm>
        <NButton size="tiny" @click="clearChecked">取消选择</NButton>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="ruleColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: WarnRule) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onChecked"
        >
          <template #empty>
            <NEmpty description="暂无预警规则，可新增规则或从指标字典配置" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增规则</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 新增 / 编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      class="rule-modal"
      :title="modal.mode === 'create' ? '新增预警规则' : '编辑预警规则'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            规则名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" placeholder="如：应收账款逾期率超阈值" />
        </div>
        <div class="f-row">
          <label>
            关联指标
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.indicatorId" size="small" :options="indicatorOptions" />
        </div>
        <div class="f-row">
          <label>规则类型</label>
          <NSelect
            v-model:value="modal.form.ruleType"
            size="small"
            :options="RULE_TYPE_OPTIONS"
            @update:value="onTypeChange"
          />
        </div>
        <div class="f-row">
          <label>严重等级</label>
          <NSelect v-model:value="modal.form.severity" size="small" :options="RULE_SEVERITY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>生效起始</label>
          <NInput v-model:value="modal.form.effectiveFrom" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>生效截止</label>
          <NInput v-model:value="modal.form.effectiveTo" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>去重窗口(分)</label>
          <NInputNumber v-model:value="modal.form.dedupWindowMinutes" size="small" :min="0" :show-button="false" />
        </div>
        <div class="f-row span2">
          <label>
            条件表达式
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.conditionExpr" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
        <div class="f-row span2 hint">
          <label>校验提示</label>
          <span>{{ TYPE_HINT[modal.form.ruleType] }}</span>
        </div>
        <div class="f-row span2">
          <label>规则说明</label>
          <NInput
            v-model:value="modal.form.description"
            type="textarea"
            size="small"
            :rows="2"
            maxlength="300"
            placeholder="触发后通知对象、核查要求与处置口径"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 试运行结果 -->
    <NModal v-model:show="test.show" preset="card" class="test-modal" title="规则试运行结果">
      <template v-if="test.result">
        <div class="test-note">
          <NTag size="small" :bordered="false" :type="test.result.hit ? 'error' : 'success'">
            {{ test.result.hit ? '命中预警条件' : '未命中' }}
          </NTag>
          <span class="test-rule">规则：{{ test.ruleName }}</span>
        </div>
        <div class="test-grid">
          <div>
            <label>模拟命中期数</label>
            <span class="num">{{ test.result.matchedRows }}</span>
          </div>
          <div>
            <label>样本数据</label>
            <span class="num">{{ test.result.sample.length }} 期</span>
          </div>
        </div>
        <div class="d-block">
          <label>近 6 期样本</label>
          <ul class="sample-list">
            <li v-for="s in test.result.sample" :key="s">{{ s }}</li>
          </ul>
          <NEmpty v-if="!test.result.sample.length" description="暂无样本数据" size="small" />
        </div>
        <div class="test-warning"><AuditGlyph name="warn" :size="14" /> {{ test.result.note }}</div>
        <div class="d-block">
          <label>本次会话运行记录（可删除）</label>
          <div v-for="rec in runRecords" :key="rec.id" class="run-row">
            <span class="run-time">{{ rec.at }}</span>
            <NTag size="tiny" :bordered="false" :type="rec.hit === '命中' ? 'error' : 'success'">{{ rec.hit }}</NTag>
            <span class="run-meta">匹配 {{ rec.matchedRows }} 期 · {{ rec.sample }}</span>
            <NButton text size="tiny" type="error" @click="removeRunRecord(rec)">删除</NButton>
          </div>
          <NEmpty v-if="!runRecords.length" description="暂无运行记录，点击列表「试运行」生成" size="small" />
        </div>
        <div class="d-block">
          <label>操作留痕</label>
          <div v-for="(t, i) in drawerTraces" :key="i" class="trace-row">
            <span class="trace-time">{{ t.at }}</span>
            <NTag size="tiny" :bordered="false" type="success">{{ t.action }}</NTag>
            <span class="trace-by">{{ t.operator }}</span>
            <span v-if="t.note" class="trace-note">{{ t.note }}</span>
          </div>
          <NEmpty v-if="!drawerTraces.length" description="暂无写操作留痕" size="small" />
        </div>
      </template>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" type="primary" @click="test.show = false">关闭</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.f-indicator {
  width: 240px;
}
.f-type {
  width: 130px;
}
.f-severity {
  width: 120px;
}
.f-status {
  width: 100px;
}
.f-keyword {
  width: 210px;
}
.rule-modal {
  width: 680px;
  max-width: calc(100vw - 32px);
}
.test-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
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
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 170px;
}
.dt :deep(.expr) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-text);
  max-width: 320px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.hint span {
  color: var(--pv-muted);
  line-height: 1.55;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.test-note {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.test-rule {
  color: var(--pv-muted);
}
.test-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin: 12px 0;
  font-size: 12px;
}
.test-grid label {
  display: block;
  color: var(--pv-muted);
  margin-bottom: 2px;
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
  font-weight: 600;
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
.sample-list {
  margin: 0;
  padding-left: 16px;
  color: var(--pv-text);
  line-height: 1.8;
}
.test-warning {
  padding: 12px 16px;
  border: 1px solid var(--pv-warning);
  border-radius: var(--pv-radius-sm);
  color: var(--pv-warning);
  font-size: 12px;
  line-height: 1.6;
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
  background: var(--pv-primary-soft);
  border-radius: var(--pv-radius-sm);
}
.run-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 12px;
}
.run-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.run-meta {
  color: var(--pv-text-2);
  flex: 1;
  min-width: 120px;
}
.trace-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 12px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-by {
  color: var(--pv-text-2);
}
.trace-note {
  flex-basis: 100%;
  color: var(--pv-text);
}
</style>
