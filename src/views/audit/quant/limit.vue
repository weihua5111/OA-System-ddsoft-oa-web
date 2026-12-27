<script setup lang="ts">
// 20261225-chenweihua：FE-W29-01 风险偏好与限额。
// 偏好声明卡（版本 / 定性声明 / 审批状态）；顶部 KPI（限额总数 / 超限项 / 平均使用率 / 预警项）；
// 限额列表（类别 / 指标 / 限额值 / 已用 / 使用率进度条 / 状态）；超限清单处置弹窗与额度调整弹窗，内存更新。
// 数据出口：quantCoreApi（/audit/v1/quant/**）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NSpin } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { quantCoreApi } from '../api/quant-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { LimitStatus, PrefStatement, RiskLimit } from '../demo/ext/quant-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'QuantLimit' });

const loading = ref(false);
const err = ref('');
const preferences = ref<PrefStatement[]>([]);
const limits = ref<RiskLimit[]>([]);
const selectedPref = ref('');

const query = reactive({
  keyword: '',
  category: null as string | null,
  status: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const STATUS_MAP: Record<LimitStatus, { text: string; tone: 'green' | 'yellow' | 'red' | 'info' }> = {
  NORMAL: { text: '正常', tone: 'green' },
  WATCH: { text: '预警', tone: 'yellow' },
  BREACH: { text: '超限', tone: 'red' },
  HANDLED: { text: '已处置', tone: 'info' }
};

const PREF_STATUS_MAP: Record<PrefStatement['status'], { text: string; tone: 'green' | 'yellow' | 'info' }> = {
  APPROVED: { text: '已审批', tone: 'green' },
  REVIEWING: { text: '评审中', tone: 'yellow' },
  DRAFT: { text: '草稿', tone: 'info' }
};

const categories = computed(() => [...new Set(limits.value.map(l => l.category))]);
const categoryOptions = computed(() => categories.value.map(c => ({ label: c, value: c })));
const statusOptions = computed(() =>
  (Object.keys(STATUS_MAP) as LimitStatus[]).map(k => ({ label: STATUS_MAP[k].text, value: k }))
);

const filtered = computed(() =>
  limits.value.filter(l => {
    if (query.category && l.category !== query.category) return false;
    if (query.status && l.status !== query.status) return false;
    const text = query.keyword.trim().toLowerCase();
    if (text && !`${l.indicator}${l.code}${l.owner}${l.org}`.toLowerCase().includes(text)) return false;
    return true;
  })
);

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const paged = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});
const rangeText = computed(() => {
  if (!filtered.value.length) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(filtered.value.length, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${filtered.value.length} 条`;
});

const kpis = computed(() => {
  const total = limits.value.length;
  const breach = limits.value.filter(l => l.status === 'BREACH').length;
  const watch = limits.value.filter(l => l.status === 'WATCH').length;
  const avg = total ? limits.value.reduce((s, l) => s + (l.usedValue / l.limitValue) * 100, 0) / total : 0;
  return { total, breach, watch, avg: Math.round(avg * 10) / 10 };
});

const activePref = computed(() => preferences.value.find(p => p.id === selectedPref.value) || preferences.value[0]);

function usageRate(l: RiskLimit): number {
  return l.limitValue > 0 ? (l.usedValue / l.limitValue) * 100 : 0;
}

function rateTone(l: RiskLimit): string {
  const r = usageRate(l);
  if (r >= 100) return 'danger';
  if (r >= 80) return 'warn';
  return 'ok';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [prefs, list] = await Promise.all([quantCoreApi.preference.list(), quantCoreApi.limit.list()]);
    preferences.value = prefs;
    limits.value = list;
    if (!selectedPref.value && prefs.length) selectedPref.value = prefs[0].id;
  } catch (e) {
    err.value = errText(e);
    limits.value = [];
    preferences.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.keyword = '';
  query.category = null;
  query.status = null;
  query.pageNum = 1;
}

// ---------------- 处置弹窗 ----------------

const dispModal = reactive({ show: false, id: '', measure: '', saving: false });

function openDisp(l: RiskLimit): void {
  dispModal.id = l.id;
  dispModal.measure = l.disposition;
  dispModal.show = true;
}

async function submitDisp(): Promise<void> {
  const measure = dispModal.measure.trim();
  if (!measure) {
    toastError('请填写处置措施');
    return;
  }
  dispModal.saving = true;
  try {
    await quantCoreApi.limit.disposition(dispModal.id, measure);
    toastOk('处置措施已提交，限额状态已更新');
    dispModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    dispModal.saving = false;
  }
}

// ---------------- 额度调整弹窗 ----------------

const adjModal = reactive({ show: false, id: '', newLimit: 0, saving: false });

function openAdj(l: RiskLimit): void {
  adjModal.id = l.id;
  adjModal.newLimit = l.limitValue;
  adjModal.show = true;
}

async function submitAdj(): Promise<void> {
  const v = Number(adjModal.newLimit);
  if (!Number.isFinite(v) || v <= 0) {
    toastError('限额值必须大于 0');
    return;
  }
  adjModal.saving = true;
  try {
    await quantCoreApi.limit.adjust(adjModal.id, v);
    toastOk('限额已调整');
    adjModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    adjModal.saving = false;
  }
}

const limitColumns = [
  { title: '风险类别', key: 'category', width: 110 },
  {
    title: '限额指标',
    key: 'indicator',
    minWidth: 180,
    render: (l: RiskLimit) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'cell-name' }, l.indicator),
        h('span', { class: 'cell-sub' }, l.code)
      ])
  },
  {
    title: '限额值',
    key: 'limitValue',
    width: 110,
    render: (l: RiskLimit) => h('span', { class: 'num' }, `${l.limitValue} ${l.unit}`)
  },
  {
    title: '已用',
    key: 'usedValue',
    width: 110,
    render: (l: RiskLimit) => h('span', { class: 'num' }, `${l.usedValue} ${l.unit}`)
  },
  {
    title: '使用率',
    key: 'usage',
    width: 200,
    render: (l: RiskLimit) =>
      h('div', { class: 'rate-cell' }, [
        h('span', { class: 'rate-track' }, [
          h('span', { class: ['rate-fill', rateTone(l)], style: { width: `${Math.min(usageRate(l), 100)}%` } })
        ]),
        h('span', { class: ['rate-num', rateTone(l)] }, `${usageRate(l).toFixed(1)}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (l: RiskLimit) => h(LightTag, { tone: STATUS_MAP[l.status].tone, text: STATUS_MAP[l.status].text })
  },
  {
    title: '责任人 / 组织',
    key: 'owner',
    minWidth: 150,
    render: (l: RiskLimit) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'cell-name' }, l.owner),
        h('span', { class: 'cell-sub' }, l.org)
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (l: RiskLimit) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDisp(l) }, () => '处置'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openAdj(l) }, () => '调整额度')
      ])
  }
];
</script>

<template>
  <AuditPage title="风险偏好与限额" desc="风险偏好定性声明 · 限额分解下达 · 使用率监测 · 超限处置与额度调整">
    <PageAiAdvice page-key="quant/limit" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="风险类别"
          clearable
          class="f-cat"
          :options="categoryOptions"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-status"
          :options="statusOptions"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="指标 / 编号 / 责任人"
          clearable
          class="f-kw"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <!-- KPI -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-num">{{ kpis.total }}</span>
          <span class="kpi-label">限额总数</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num danger">{{ kpis.breach }}</span>
          <span class="kpi-label">超限项</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num warn">{{ kpis.watch }}</span>
          <span class="kpi-label">预警项</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpis.avg }}%</span>
          <span class="kpi-label">平均使用率</span>
        </div>
      </div>

      <!-- 偏好声明 -->
      <PanelCard title="风险偏好声明" :extra="activePref ? `${activePref.version} · ${activePref.scope}` : ''">
        <div class="pref-head">
          <NSelect
            v-model:value="selectedPref"
            size="small"
            placeholder="选择偏好声明版本"
            class="pref-select"
            :options="preferences.map(p => ({ label: `${p.version} · ${p.title}`, value: p.id }))"
          />
          <LightTag
            v-if="activePref"
            :tone="PREF_STATUS_MAP[activePref.status].tone"
            :text="PREF_STATUS_MAP[activePref.status].text"
          />
        </div>
        <div v-if="activePref" class="pref-body">
          <div class="pref-statement">{{ activePref.statement }}</div>
          <div class="pref-meta">
            <span>审批人：{{ activePref.approver }}</span>
            <span v-if="activePref.approvedAt">审批时间：{{ activePref.approvedAt }}</span>
            <span>更新时间：{{ activePref.updatedAt }}</span>
          </div>
          <div class="pref-note">{{ activePref.note }}</div>
        </div>
      </PanelCard>

      <!-- 限额列表 -->
      <PanelCard title="限额清单" extra="使用率 ≥80% 预警，≥100% 标红超限；处置后状态转为已处置">
        <NDataTable
          class="dt"
          :columns="limitColumns"
          :data="paged"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: RiskLimit) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的限额记录" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), search())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), search())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 处置弹窗 -->
    <NModal v-model:show="dispModal.show" preset="card" class="disp-modal" title="超限处置">
      <div class="form-col">
        <label>处置措施</label>
        <NInput
          v-model:value="dispModal.measure"
          type="textarea"
          :rows="4"
          size="small"
          placeholder="填写压降敞口、追加担保、压缩授信、套期保值等处置措施与责任分工"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="dispModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="dispModal.saving" @click="submitDisp">提交处置</NButton>
        </div>
      </template>
    </NModal>

    <!-- 额度调整弹窗 -->
    <NModal v-model:show="adjModal.show" preset="card" class="adj-modal" title="额度调整">
      <div class="form-col">
        <label>新限额值（须大于 0）</label>
        <NInput
          :value="inputText(adjModal.newLimit)"
          size="small"
          :type="numberInputType"
          placeholder="请输入调整后的限额值"
          @update:value="(v: string) => setInputValue(adjModal, 'newLimit', v)"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="adjModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="adjModal.saving" @click="submitAdj">保存调整</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-num.danger {
  color: rgb(var(--error-color));
}
.kpi-num.warn {
  color: rgb(var(--warning-color));
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.pref-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.pref-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pref-statement {
  font-size: 14px;
  line-height: 1.7;
  color: var(--pv-text);
}
.pref-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pref-note {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-cat {
  width: 150px;
}
.f-status {
  width: 120px;
}
.f-kw {
  width: 220px;
}
.pref-select {
  width: 320px;
  max-width: 100%;
}
.disp-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.adj-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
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
.dt :deep(.cell-main) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-name) {
  font-size: 13px;
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
  white-space: nowrap;
}
.dt :deep(.rate-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.rate-track) {
  flex: 1 1 auto;
  min-width: 60px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.rate-fill) {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.rate-fill.ok) {
  background: rgb(var(--primary-color) / 0.7);
}
.dt :deep(.rate-fill.warn) {
  background: rgb(var(--warning-color) / 0.8);
}
.dt :deep(.rate-fill.danger) {
  background: rgb(var(--error-color) / 0.85);
}
.dt :deep(.rate-num) {
  flex: 0 0 56px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.dt :deep(.rate-num.warn) {
  color: rgb(var(--warning-color));
}
.dt :deep(.rate-num.danger) {
  color: rgb(var(--error-color));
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
.form-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-col label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
