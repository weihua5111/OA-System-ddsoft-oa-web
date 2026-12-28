<script setup lang="ts">
// 20261225-chenweihua：FE-W28-10 数据质量监控。
// DQ 规则列表与执行结果；质量评分 SVG 环形仪表；问题清单；问题一键生成预警工单（内存生成并跳转）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { type C08Trace, c08AppendTrace, c08Traces, useC08Selection } from '../demo/ext/depth-C08';
import type { WarnDqIssue, WarnDqResult, WarnDqRule, WarnEventLevel } from '../demo/ext/warn-ops';

defineOptions({ name: 'AuditWarnDq' });

const STORE = 'warn.dq';
const router = useRouter();

const RESULT_MAP: Record<WarnDqResult, string> = { PASS: '通过', FAIL: '失败', WARN: '告警' };
const LEVEL_MAP: Record<string, string> = { CRITICAL: '严重', HIGH: '高', MEDIUM: '中', LOW: '低' };

function resultTagType(result: string): 'success' | 'error' | 'warning' {
  if (result === 'PASS') return 'success';
  if (result === 'FAIL') return 'error';
  return 'warning';
}

function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'CRITICAL') return 'error';
  if (level === 'HIGH') return 'warning';
  if (level === 'MEDIUM') return 'info';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const rules = ref<WarnDqRule[]>([]);
const selectedId = ref<string | null>(null);
const ticketLoadingId = ref('');
const selected = computed(() => rules.value.find(r => r.id === selectedId.value) || null);
const removingId = ref('');
const batchRemoving = ref(false);
const { checkedKeys, onChecked, clear: clearChecked } = useC08Selection<WarnDqRule>();
const detailTraces = ref<C08Trace[]>([]);

const ruleModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: { code: '', name: '', dataset: '', dimension: '完整性', threshold: 90, result: 'WARN' as WarnDqResult }
});
const issueModal = reactive({
  show: false,
  saving: false,
  ruleId: '',
  form: { desc: '', level: 'MEDIUM' as WarnEventLevel, refCode: '' }
});

const DIMENSION_OPTIONS = ['完整性', '准确性', '一致性', '及时性', '唯一性', '有效性'].map(v => ({
  label: v,
  value: v
}));
const RESULT_OPTIONS = Object.entries(RESULT_MAP).map(([value, label]) => ({ label, value }));
const LEVEL_OPTIONS = Object.entries(LEVEL_MAP).map(([value, label]) => ({ label, value }));

function refreshTraces(): void {
  detailTraces.value = selectedId.value ? c08Traces(STORE, selectedId.value) : [];
}

function openRuleCreate(): void {
  ruleModal.mode = 'create';
  ruleModal.id = '';
  ruleModal.form = { code: '', name: '', dataset: '', dimension: '完整性', threshold: 90, result: 'WARN' };
  ruleModal.show = true;
}

function openRuleEdit(r: WarnDqRule): void {
  ruleModal.mode = 'edit';
  ruleModal.id = r.id;
  ruleModal.form = {
    code: r.code,
    name: r.name,
    dataset: r.dataset,
    dimension: r.dimension,
    threshold: r.threshold,
    result: r.result
  };
  ruleModal.show = true;
}

async function submitRule(): Promise<void> {
  const f = ruleModal.form;
  if (!f.name.trim() || !f.dataset.trim()) {
    toastError('规则名称与监控数据集为必填项');
    return;
  }
  ruleModal.saving = true;
  try {
    if (ruleModal.mode === 'create') {
      const id = await warnOpsApi.dq.create({ ...f });
      c08AppendTrace(STORE, id, { action: '新增 DQ 规则', note: f.name.trim() });
      toastOk('DQ 规则已创建（演示内存态）');
      selectedId.value = id;
    } else {
      await warnOpsApi.dq.update(ruleModal.id, { ...f });
      c08AppendTrace(STORE, ruleModal.id, { action: '编辑 DQ 规则', note: f.name.trim() });
      toastOk('DQ 规则已保存');
    }
    ruleModal.show = false;
    await load();
    refreshTraces();
  } catch (e) {
    toastError(e);
  } finally {
    ruleModal.saving = false;
  }
}

async function removeRule(r: WarnDqRule): Promise<void> {
  removingId.value = r.id;
  try {
    await warnOpsApi.dq.remove(r.id);
    toastOk(`规则「${r.name}」已删除（演示内存态）`);
    if (selectedId.value === r.id) selectedId.value = null;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    removingId.value = '';
  }
}

async function batchRemoveRules(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) {
    toastError('请先勾选要删除的 DQ 规则');
    return;
  }
  batchRemoving.value = true;
  try {
    const results = await Promise.allSettled(ids.map(id => warnOpsApi.dq.remove(id)));
    const ok = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.length - ok;
    if (selectedId.value && ids.includes(selectedId.value)) selectedId.value = null;
    toastOk(
      failed ? `已删除 ${ok} 条规则，${failed} 条失败（演示内存态）` : `已批量删除 ${ok} 条 DQ 规则（演示内存态）`
    );
    clearChecked();
    await load();
    refreshTraces();
  } finally {
    batchRemoving.value = false;
  }
}

function openIssueCreate(): void {
  if (!selected.value) return;
  issueModal.ruleId = selected.value.id;
  issueModal.form = { desc: '', level: 'MEDIUM', refCode: '' };
  issueModal.show = true;
}

async function submitIssue(): Promise<void> {
  if (!issueModal.form.desc.trim()) {
    toastError('请填写问题描述');
    return;
  }
  issueModal.saving = true;
  try {
    await warnOpsApi.dq.issueAdd(issueModal.ruleId, { ...issueModal.form });
    c08AppendTrace(STORE, issueModal.ruleId, { action: '登记质量问题', note: issueModal.form.desc.trim() });
    toastOk('质量问题已登记');
    issueModal.show = false;
    await load();
    refreshTraces();
  } catch (e) {
    toastError(e);
  } finally {
    issueModal.saving = false;
  }
}

async function removeIssue(issue: WarnDqIssue): Promise<void> {
  if (!selected.value) return;
  try {
    await warnOpsApi.dq.issueRemove(selected.value.id, issue.id);
    c08AppendTrace(STORE, selected.value.id, { action: '删除质量问题', note: issue.desc });
    toastOk('问题记录已删除');
    await load();
    refreshTraces();
  } catch (e) {
    toastError(e);
  }
}

const stats = computed(() => {
  const list = rules.value;
  const pass = list.filter(r => r.result === 'PASS').length;
  const fail = list.filter(r => r.result === 'FAIL').length;
  const warn = list.filter(r => r.result === 'WARN').length;
  const avg = list.length ? Math.round((list.reduce((acc, r) => acc + r.score, 0) / list.length) * 10) / 10 : 0;
  return { total: list.length, pass, fail, warn, avg };
});

// 环形仪表：半径 44，周长按 0-100 折算
const gauge = computed(() => {
  const score = selected.value?.score ?? 0;
  const r = 44;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.min(100, Math.max(0, score)) / 100);
  return { r, c, offset, score };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const list = await warnOpsApi.dq.list();
    rules.value = list || [];
    if (!selectedId.value && rules.value.length) selectedId.value = rules.value[0].id;
  } catch (e) {
    err.value = errText(e);
    rules.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function pickRule(r: WarnDqRule): Promise<void> {
  selectedId.value = r.id;
  refreshTraces();
}

async function createTicket(issue: WarnDqIssue): Promise<void> {
  if (!selected.value) return;
  ticketLoadingId.value = issue.id;
  try {
    const ticket = await warnOpsApi.dq.generateTicket(selected.value.id, issue.id);
    c08AppendTrace(STORE, selected.value.id, { action: '问题转工单', note: `${issue.refCode} → ${ticket.code}` });
    toastOk(`已生成整改工单 ${ticket.code}，可在工单台账跟踪处置`);
    refreshTraces();
    router.push('/audit/warn/ticket');
  } catch (e) {
    toastError(e);
  } finally {
    ticketLoadingId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出全部 DQ 规则下的质量问题清单 CSV */
function exportIssues(): void {
  const rows = rules.value.flatMap(rule => rule.issues.map(issue => ({ rule, issue })));
  if (!rows.length) {
    toastError('当前没有可导出的质量问题');
    return;
  }
  const lines = [
    ['规则编号', '规则名称', '数据集', '质量维度', '问题编号', '级别', '关联对象', '问题描述'].map(csvCell).join(','),
    ...rows.map(({ rule, issue }) =>
      [
        rule.code,
        rule.name,
        rule.dataset,
        rule.dimension,
        issue.id,
        LEVEL_MAP[issue.level] || issue.level,
        issue.refCode,
        issue.desc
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
  a.download = `数据质量问题清单-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${rows.length} 条质量问题`);
}

const ruleColumns = [
  { type: 'selection' as const, width: 44 },
  { title: '规则编号', key: 'code', width: 128, render: (r: WarnDqRule) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则名称',
    key: 'name',
    minWidth: 200,
    render: (r: WarnDqRule) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => pickRule(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.dataset)
      ])
  },
  { title: '维度', key: 'dimension', width: 96 },
  {
    title: '结果',
    key: 'result',
    width: 80,
    render: (r: WarnDqRule) =>
      h(NTag, { size: 'tiny', bordered: false, type: resultTagType(r.result) }, () => RESULT_MAP[r.result])
  },
  { title: '评分', key: 'score', width: 80, render: (r: WarnDqRule) => h('span', { class: 'num' }, String(r.score)) },
  {
    title: '问题数',
    key: 'issueCount',
    width: 90,
    render: (r: WarnDqRule) => h('span', { class: 'num' }, String(r.issueCount))
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    fixed: 'right' as const,
    render: (r: WarnDqRule) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openRuleEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRule(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除 DQ 规则「${r.name}」及其问题清单？`
          }
        )
      ])
  }
];

function ruleRowClass(r: WarnDqRule): string {
  return selectedId.value === r.id ? 'active' : '';
}
</script>

<template>
  <AuditPage title="数据质量监控" desc="预警指标与业务主数据质量规则执行结果、评分仪表与问题整改工单联动">
    <PageAiAdvice page-key="warn/dq" />
    <template #actions>
      <NButton size="small" ghost type="primary" @click="exportIssues">导出问题 CSV</NButton>
      <NButton size="small" type="primary" @click="openRuleCreate">新增规则</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">规则总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pass }}</span>
        <span class="stat-label">通过</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.fail }}</span>
        <span class="stat-label">失败</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.warn }}</span>
        <span class="stat-label">告警</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avg }}</span>
        <span class="stat-label">平均质量分</span>
      </div>
    </div>

    <div class="layout">
      <div class="card">
        <div v-if="checkedKeys.length" class="batch-bar">
          <span>已勾选 {{ checkedKeys.length }} 条 DQ 规则</span>
          <NPopconfirm @positive-click="batchRemoveRules">
            <template #trigger>
              <NButton size="tiny" type="error" ghost :loading="batchRemoving">批量删除</NButton>
            </template>
            确认删除勾选规则及其问题清单？删除后当前会话不可恢复（刷新复位）。
          </NPopconfirm>
        </div>
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="ruleColumns"
            :data="rules"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: WarnDqRule) => r.id"
            :row-class-name="ruleRowClass"
            :checked-row-keys="checkedKeys"
            @update:checked-row-keys="onChecked"
          >
            <template #empty>
              <NEmpty description="暂无数据质量规则，可新增监控规则" size="small">
                <NButton size="small" type="primary" @click="openRuleCreate">新增规则</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="side">
        <div v-if="selected" class="card">
          <div class="panel-head">
            <span class="panel-title">{{ selected.name }}</span>
            <span class="head-ops">
              <NTag size="small" :bordered="false" :type="resultTagType(selected.result)">
                {{ RESULT_MAP[selected.result] }}
              </NTag>
              <NButton size="tiny" type="primary" ghost @click="openRuleEdit(selected)">编辑规则</NButton>
              <NPopconfirm @positive-click="removeRule(selected)">
                <template #trigger>
                  <NButton size="tiny" type="error" ghost :loading="removingId === selected.id">删除</NButton>
                </template>
                确认删除该 DQ 规则及其问题清单？
              </NPopconfirm>
            </span>
          </div>

          <div class="gauge-row">
            <svg viewBox="0 0 110 110" class="gauge">
              <circle :cx="55" :cy="55" :r="gauge.r" class="gauge-track" />
              <circle
                :cx="55"
                :cy="55"
                :r="gauge.r"
                class="gauge-fill"
                :stroke-dasharray="gauge.c"
                :stroke-dashoffset="gauge.offset"
              />
              <text x="55" y="52" text-anchor="middle" class="gauge-score">{{ gauge.score }}</text>
              <text x="55" y="68" text-anchor="middle" class="gauge-unit">质量分</text>
            </svg>
            <div class="gauge-meta">
              <div class="meta-row">
                <label>数据集</label>
                <span>{{ selected.dataset }}</span>
              </div>
              <div class="meta-row">
                <label>质量维度</label>
                <span>{{ selected.dimension }}</span>
              </div>
              <div class="meta-row">
                <label>阈值</label>
                <span>{{ selected.threshold }} 分</span>
              </div>
              <div class="meta-row">
                <label>最近执行</label>
                <span>{{ selected.lastRunAt }}</span>
              </div>
            </div>
          </div>

          <div class="block">
            <div class="sub-head">
              <label>问题清单（{{ selected.issues.length }}）</label>
              <NButton size="tiny" type="primary" ghost @click="openIssueCreate">登记问题</NButton>
            </div>
            <div v-if="selected.issues.length" class="issue-list">
              <div v-for="issue in selected.issues" :key="issue.id" class="issue-row">
                <div class="issue-main">
                  <div class="issue-head">
                    <NTag size="tiny" :bordered="false" :type="levelTagType(issue.level)">
                      {{ LEVEL_MAP[issue.level] }}
                    </NTag>
                    <span class="issue-ref">{{ issue.refCode }}</span>
                  </div>
                  <p class="issue-desc">{{ issue.desc }}</p>
                </div>
                <span class="issue-ops">
                  <NPopconfirm @positive-click="createTicket(issue)">
                    <template #trigger>
                      <NButton size="small" type="primary" :loading="ticketLoadingId === issue.id">生成工单</NButton>
                    </template>
                    确认将该数据质量问题生成预警整改工单？生成后可在工单台账跟踪。
                  </NPopconfirm>
                  <NPopconfirm @positive-click="removeIssue(issue)">
                    <template #trigger>
                      <NButton size="small" type="error" ghost>删除</NButton>
                    </template>
                    确认删除该问题记录？
                  </NPopconfirm>
                </span>
              </div>
            </div>
            <NEmpty v-else description="未发现质量问题，可手动登记" size="small">
              <NButton size="tiny" type="primary" @click="openIssueCreate">登记问题</NButton>
            </NEmpty>
          </div>

          <div class="block">
            <label>操作留痕（演示内存态）</label>
            <div v-for="(t, i) in detailTraces" :key="i" class="trace-row">
              <span class="trace-time">{{ t.at }}</span>
              <NTag size="tiny" :bordered="false" type="success">{{ t.action }}</NTag>
              <span class="trace-by">{{ t.operator }}</span>
              <span v-if="t.note" class="trace-note">{{ t.note }}</span>
            </div>
            <NEmpty v-if="!detailTraces.length" description="本次会话暂无写操作留痕" size="small" />
          </div>
        </div>
        <div v-else>
          <NEmpty description="暂无规则详情，请选择或新增规则" size="small">
            <NButton size="small" type="primary" @click="openRuleCreate">新增规则</NButton>
          </NEmpty>
        </div>
      </div>
    </div>

    <!-- 新增 / 编辑 DQ 规则 -->
    <NModal
      v-model:show="ruleModal.show"
      preset="card"
      class="rule-modal"
      :title="ruleModal.mode === 'create' ? '新增数据质量规则' : '编辑数据质量规则'"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>规则编号</label>
          <NInput v-model:value="ruleModal.form.code" size="small" maxlength="40" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>质量维度</label>
          <NSelect v-model:value="ruleModal.form.dimension" size="small" :options="DIMENSION_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            规则名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="ruleModal.form.name"
            size="small"
            maxlength="60"
            placeholder="如：客户主数据证件号完整性"
          />
        </div>
        <div class="f-row span2">
          <label>
            监控数据集
            <i>*</i>
          </label>
          <NInput
            v-model:value="ruleModal.form.dataset"
            size="small"
            maxlength="80"
            placeholder="如：mdm_customer / 客户主数据"
          />
        </div>
        <div class="f-row">
          <label>合格阈值</label>
          <NInputNumber
            v-model:value="ruleModal.form.threshold"
            size="small"
            :min="0"
            :max="100"
            :show-button="false"
            class="full"
          />
        </div>
        <div class="f-row">
          <label>初始结果</label>
          <NSelect v-model:value="ruleModal.form.result" size="small" :options="RESULT_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="ruleModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="ruleModal.saving" @click="submitRule">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 登记质量问题 -->
    <NModal v-model:show="issueModal.show" preset="card" class="issue-modal" title="登记质量问题">
      <div class="form-grid">
        <div class="f-row">
          <label>级别</label>
          <NSelect v-model:value="issueModal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>关联对象</label>
          <NInput v-model:value="issueModal.form.refCode" size="small" maxlength="40" placeholder="留空自动生成" />
        </div>
        <div class="f-row span2">
          <label>
            问题描述
            <i>*</i>
          </label>
          <NInput
            v-model:value="issueModal.form.desc"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            placeholder="描述缺失/不一致/延迟等具体问题"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="issueModal.saving" @click="submitIssue">登记</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片撑满整列，避免底部留空 */
.side > .card {
  flex: 1 1 0;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261227-chenweihua：--pv-fill 为半透明色，叠加到不透明卡片底色上，避免固定列横向滚动透出下层内容 */
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.active .n-data-table-td) {
  background: var(--pv-fill);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.gauge-row {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 12px;
}
.gauge {
  width: 110px;
  height: 110px;
  flex: 0 0 110px;
}
.gauge-track {
  fill: none;
  stroke: var(--pv-fill);
  stroke-width: 10;
}
.gauge-fill {
  fill: none;
  stroke: rgb(var(--primary-color));
  stroke-width: 10;
  stroke-linecap: round;
  transform: rotate(-90deg);
  transform-origin: 50% 50%;
}
.gauge-score {
  font-size: 20px;
  font-weight: 600;
  fill: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.gauge-unit {
  font-size: 11px;
  fill: var(--pv-muted);
}
.gauge-meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.meta-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
}
.meta-row label {
  color: var(--pv-muted);
}
.block {
  margin-bottom: 12px;
}
.block label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.issue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.issue-main {
  min-width: 0;
}
.issue-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.issue-ref {
  font-size: 11px;
  color: var(--pv-muted);
}
.issue-desc {
  margin: 6px 0 0;
  color: var(--pv-text-2);
  line-height: 1.55;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.head-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.sub-head label {
  margin: 0;
}
.issue-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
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
.rule-modal,
.issue-modal {
  width: 620px;
  max-width: calc(100vw - 32px);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
.full {
  width: 100%;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
