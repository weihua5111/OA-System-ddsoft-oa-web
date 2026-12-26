<script setup lang="ts">
// 20261225-chenweihua：FE-W40-03 合规审查与强制咨询。
// 四类审查 Tab + SLA 倒计时；详情抽屉材料清单缺件红、承办意见表单（非通过必填理由）、出具意见与回执登记；
// 强制咨询范围配置；拦截演示卡（输入事项类型/金额 → 阻断并列出缺失项）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NSelect,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { cm2CoreApi } from '../api/cm2-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CompReview, OpinionType, ReviewType, ScopeRule } from '../demo/ext/cm2-core';

defineOptions({ name: 'Cm2Review' });

const loading = ref(false);
const err = ref('');
const reviews = ref<CompReview[]>([]);
const scopeRules = ref<ScopeRule[]>([]);
const activeTab = ref('重大决策');

const reviewTypes: ReviewType[] = ['重大决策', '规章制度', '重大合同', '境外项目'];

const stats = computed(() => ({
  pending: reviews.value.filter(r => r.status === '待受理').length,
  reviewing: reviews.value.filter(r => r.status === '审查中').length,
  done: reviews.value.filter(r => r.status === '已出意见').length,
  overdue: reviews.value.filter(r => r.status === '超时').length
}));

const filtered = computed(() => reviews.value.filter(r => r.type === activeTab.value));

function sla(r: CompReview): { tone: 'info' | 'yellow' | 'red'; text: string } {
  if (r.overdue) return { tone: 'red', text: '已超时' };
  const left = (new Date(r.dueAt).getTime() - Date.now()) / 3600000;
  if (left <= 2) return { tone: 'yellow', text: `剩余 ${Math.max(0, Math.round(left))} 小时` };
  return { tone: 'info', text: `剩余 ${Math.round(left)} 小时` };
}

const opinionTone = (o: OpinionType | ''): 'green' | 'yellow' | 'red' | 'neutral' => {
  if (o === '通过') return 'green';
  if (o === '附条件') return 'yellow';
  if (o === '不通过') return 'red';
  return 'neutral';
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [rv, sr] = await Promise.all([cm2CoreApi.review.list({}), cm2CoreApi.review.scopeRules()]);
    reviews.value = rv;
    scopeRules.value = sr;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detail = reactive({
  show: false,
  item: null as CompReview | null,
  opinion: '' as OpinionType | '',
  opinionText: '',
  clauseRef: '',
  riskPoint: ''
});

async function openDetail(r: CompReview): Promise<void> {
  try {
    detail.item = await cm2CoreApi.review.detail(r.id);
    detail.opinion = detail.item.opinion;
    detail.opinionText = detail.item.opinionText;
    detail.clauseRef = detail.item.clauseRef;
    detail.riskPoint = detail.item.riskPoint;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitOpinion(): Promise<void> {
  if (!detail.item) return;
  try {
    await cm2CoreApi.review.saveOpinion(detail.item.id, {
      opinion: detail.opinion,
      opinionText: detail.opinionText,
      clauseRef: detail.clauseRef,
      riskPoint: detail.riskPoint
    });
    toastOk('合规意见已出具');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function registerReceipt(): Promise<void> {
  if (!detail.item) return;
  try {
    const no = await cm2CoreApi.review.receipt(detail.item.id);
    toastOk(`回执已登记：${no}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function acceptReview(): Promise<void> {
  if (!detail.item) return;
  try {
    await cm2CoreApi.review.accept(detail.item.id);
    toastOk('已受理，进入审查');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 强制咨询范围 ----------------

async function toggleRule(id: string): Promise<void> {
  try {
    await cm2CoreApi.review.scopeToggle(id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 拦截演示 ----------------

const block = reactive({
  type: '重大合同' as ReviewType,
  amount: 6000,
  result: null as { blocked: boolean; missing: string[]; message: string } | null
});

async function runCheck(): Promise<void> {
  try {
    block.result = await cm2CoreApi.review.checkBlock({ type: block.type, amount: Number(block.amount) || 0 });
  } catch (e) {
    toastError(e);
  }
}

const opinionOptions: Array<{ label: string; value: OpinionType }> = [
  { label: '通过', value: '通过' },
  { label: '附条件', value: '附条件' },
  { label: '不通过', value: '不通过' }
];

function reviewStatusTone(status: CompReview['status']): 'red' | 'green' | 'info' | 'neutral' {
  if (status === '超时') return 'red';
  if (status === '已出意见') return 'green';
  if (status === '审查中') return 'info';
  return 'neutral';
}

const reviewColumns = [
  { title: '编号', key: 'no', width: 120, render: (r: CompReview) => h('span', { class: 'mono' }, r.no) },
  { title: '标题', key: 'title', minWidth: 200 },
  { title: '单位', key: 'unit', width: 130 },
  {
    title: '强制咨询',
    key: 'mandatory',
    width: 100,
    render: (r: CompReview) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.mandatory ? 'warning' : 'default' }, () =>
        r.mandatory ? '强制咨询' : '常规'
      )
  },
  {
    title: '提交时间',
    key: 'submitAt',
    width: 150,
    render: (r: CompReview) => h('span', { class: 'mono' }, r.submitAt)
  },
  {
    title: 'SLA 时限',
    key: 'sla',
    width: 120,
    render: (r: CompReview) => {
      const s = sla(r);
      return h(LightTag, { tone: s.tone, text: s.text });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: CompReview) => h(LightTag, { tone: reviewStatusTone(r.status), text: r.status })
  },
  {
    title: '意见类型',
    key: 'opinion',
    width: 100,
    render: (r: CompReview) => h(LightTag, { tone: opinionTone(r.opinion), text: r.opinion || '—' })
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (r: CompReview) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];

const scopeColumns = [
  { title: '规则', key: 'name', minWidth: 200 },
  { title: '类型', key: 'type', width: 110 },
  { title: '触发阈值', key: 'threshold', width: 140 },
  { title: '说明', key: 'note', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '启用',
    key: 'enabled',
    width: 90,
    render: (s: ScopeRule) => h(NSwitch, { value: s.enabled, size: 'small', 'onUpdate:value': () => toggleRule(s.id) })
  }
];
</script>

<template>
  <AuditPage title="合规审查与强制咨询" desc="重大决策、规章制度、重大合同与境外项目合规审查及强制咨询范围管理">
    <template #actions><NButton size="small" :loading="loading" @click="load">刷新</NButton></template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="stats">
        <div class="stat-card">
          <span class="stat-num">{{ stats.pending }}</span>
          <span class="stat-label">待受理</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.reviewing }}</span>
          <span class="stat-label">审查中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.done }}</span>
          <span class="stat-label">已出意见</span>
        </div>
        <div class="stat-card">
          <span class="stat-num danger">{{ stats.overdue }}</span>
          <span class="stat-label">超时</span>
        </div>
      </div>

      <NTabs v-model:value="activeTab" type="line">
        <NTabPane v-for="t in reviewTypes" :key="t" :name="t" :tab="t">
          <PanelCard :title="`${t}审查`" :extra="`${filtered.length} 件`">
            <NDataTable
              class="dt"
              :columns="reviewColumns"
              :data="filtered"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: CompReview) => r.id"
              :row-class-name="(r: CompReview) => (r.overdue ? 'overdue-row' : '')"
            >
              <template #empty>
                <NEmpty description="暂无该类审查事项" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <NTabPane name="scope" tab="强制咨询范围">
          <PanelCard title="强制咨询规则" extra="启用后对应事项签约 / 上会前必经合规审查">
            <NDataTable
              class="dt"
              :columns="scopeColumns"
              :data="scopeRules"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(s: ScopeRule) => s.id"
            >
              <template #empty>
                <NEmpty description="暂无强制咨询规则" size="small" />
              </template>
            </NDataTable>
          </PanelCard>

          <PanelCard title="拦截演示" extra="输入事项类型与金额，演示前置合规校验是否阻断">
            <div class="block-form">
              <NSelect
                v-model:value="block.type"
                size="small"
                :options="reviewTypes.map(t => ({ label: t, value: t }))"
                style="width: 160px"
              />
              <NInput
                v-model:value="block.amount"
                size="small"
                type="number"
                placeholder="金额（万元）"
                style="width: 160px"
              />
              <NButton size="small" type="primary" @click="runCheck">校验</NButton>
            </div>
            <div v-if="block.result" class="block-result" :class="{ blocked: block.result.blocked }">
              <LightTag :tone="block.result.blocked ? 'red' : 'green'" :text="block.result.message" />
              <ul v-if="block.result.missing.length" class="missing">
                <li v-for="m in block.result.missing" :key="m">{{ m }}</li>
              </ul>
            </div>
          </PanelCard>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.no} · ${detail.item.title}`" closable>
        <div class="d-meta">
          <NTag size="tiny" :bordered="false">{{ detail.item.type }}</NTag>
          <NTag v-if="detail.item.mandatory" size="tiny" :bordered="false" type="warning">强制咨询</NTag>
          <span>{{ detail.item.unit }}</span>
          <span class="mono">提交 {{ detail.item.submitAt }}</span>
        </div>

        <div class="box-title">材料清单</div>
        <ul class="material-list">
          <li v-for="m in detail.item.materials" :key="m.name" :class="{ missing: !m.ready }">
            <span>{{ m.name }}</span>
            <LightTag :tone="m.ready ? 'green' : 'red'" :text="m.ready ? '齐备' : '缺件'" />
          </li>
        </ul>

        <div class="box-title">承办意见</div>
        <div class="form-grid">
          <div class="f-row">
            <label>意见类型</label>
            <NSelect v-model:value="detail.opinion" size="small" :options="opinionOptions" />
          </div>
          <div class="f-row">
            <label>引用条款</label>
            <NInput v-model:value="detail.clauseRef" size="small" />
          </div>
          <div class="f-row span2">
            <label>风险点</label>
            <NInput v-model:value="detail.riskPoint" size="small" />
          </div>
          <div class="f-row span2">
            <label>
              意见正文
              <i>*</i>
            </label>
            <NInput
              v-model:value="detail.opinionText"
              type="textarea"
              :rows="3"
              size="small"
              placeholder="附条件 / 不通过必须填写理由"
            />
          </div>
        </div>

        <div v-if="detail.item.opinion" class="opinion-box">
          <div class="ob-head">
            <LightTag :tone="opinionTone(detail.item.opinion)" :text="detail.item.opinion" />
            <span class="mono">回执 {{ detail.item.receiptNo || '未登记' }}</span>
          </div>
          <p class="ob-body">{{ detail.item.opinionText }}</p>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton v-if="detail.item.status === '待受理'" size="small" @click="acceptReview">受理</NButton>
            <NButton size="small" @click="toastOk('意见书预览已打开（脱敏水印）')">预览意见书</NButton>
            <NButton size="small" @click="registerReceipt">回执登记</NButton>
            <NButton size="small" type="primary" @click="submitOpinion">出具意见书</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-num.danger {
  color: rgb(var(--error-color));
}
.stat-label {
  font-size: 12px;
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
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.overdue-row .n-data-table-td) {
  color: rgb(var(--error-color));
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}
.block-form {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
}
.block-result {
  margin-top: 8px;
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.block-result.blocked {
  border-color: rgb(var(--error-color) / 0.4);
}
.missing {
  margin: 8px 0 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.box-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin: 12px 0 8px;
}
.material-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.material-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
}
.material-list li.missing {
  border-color: rgb(var(--error-color) / 0.4);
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
.f-row i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.opinion-box {
  margin-top: 12px;
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.ob-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.ob-body {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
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
