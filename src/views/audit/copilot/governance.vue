<script setup lang="ts">
// 20261225-chenweihua：FE-W25-06 模型治理。
// 治理制度清单 + 模型风险评估（公平性 / 可解释性 / 数据合规检查状态）+ 人工复核记录 + 停用下线审批；
// 发起评估、审批批准 / 驳回均为内存操作，评估记录详情抽屉。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { mgApi } from '../api/mg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  AiModel,
  AssessmentStatus,
  CheckStatus,
  GovernancePolicy,
  ManualReview,
  OfflineApproval,
  RiskAssessment
} from '../demo/ext/mg-core';

defineOptions({ name: 'CopilotGovernance' });

const loading = ref(false);
const err = ref('');
const policies = ref<GovernancePolicy[]>([]);
const assessments = ref<RiskAssessment[]>([]);
const reviews = ref<ManualReview[]>([]);
const approvals = ref<OfflineApproval[]>([]);
const modelOptions = ref<AiModel[]>([]);

const stats = reactive({ policies: 0, assessments: 0, reviews: 0, pending: 0 });

const CHECK_MAP: Record<CheckStatus, string> = { PASS: '通过', PARTIAL: '部分通过', FAIL: '不通过', NA: '待评测' };
const ASSESS_MAP: Record<AssessmentStatus, string> = { PASS: '已通过', REVIEW: '复核中', FAIL: '不通过' };
const REVIEW_MAP = { ADOPT: '采纳', MODIFY: '修改', REJECT: '驳回' } as const;
const APPROVAL_MAP = { PENDING: '待审批', APPROVED: '已批准', REJECTED: '已驳回' } as const;

const CHECK_TAG_TYPE: Record<CheckStatus, 'success' | 'warning' | 'error' | 'default'> = {
  PASS: 'success',
  PARTIAL: 'warning',
  FAIL: 'error',
  NA: 'default'
};
const ASSESS_TAG_TYPE: Record<AssessmentStatus, 'success' | 'warning' | 'error'> = {
  PASS: 'success',
  REVIEW: 'warning',
  FAIL: 'error'
};
const REVIEW_TAG_TYPE: Record<ManualReview['result'], 'success' | 'warning' | 'error'> = {
  ADOPT: 'success',
  MODIFY: 'warning',
  REJECT: 'error'
};
const APPROVAL_TAG_TYPE: Record<OfflineApproval['status'], 'warning' | 'success' | 'error'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error'
};
const RISK_TAG_TYPE: Record<RiskAssessment['riskLevel'], 'error' | 'warning' | 'success'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'success'
};
function checkTagType(s: CheckStatus): 'success' | 'warning' | 'error' | 'default' {
  return CHECK_TAG_TYPE[s];
}
function assessTagType(s: AssessmentStatus): 'success' | 'warning' | 'error' {
  return ASSESS_TAG_TYPE[s];
}
function reviewTagType(r: ManualReview['result']): 'success' | 'warning' | 'error' {
  return REVIEW_TAG_TYPE[r];
}
function approvalTagType(s: OfflineApproval['status']): 'warning' | 'success' | 'error' {
  return APPROVAL_TAG_TYPE[s];
}
function riskTagType(r: RiskAssessment['riskLevel']): 'error' | 'warning' | 'success' {
  return RISK_TAG_TYPE[r];
}
function riskLabel(r: RiskAssessment['riskLevel']): string {
  if (r === 'HIGH') return '高';
  if (r === 'MEDIUM') return '中';
  return '低';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [policyList, assessPage, reviewList, approvalPage, models] = await Promise.all([
      mgApi.governance.policies(),
      mgApi.governance.assessments({ pageNum: 1, pageSize: 500 }),
      mgApi.governance.reviews(),
      mgApi.governance.approvals({ pageNum: 1, pageSize: 500 }),
      mgApi.model.page({ pageNum: 1, pageSize: 500 })
    ]);
    policies.value = policyList;
    assessments.value = assessPage.rows;
    reviews.value = reviewList;
    approvals.value = approvalPage.rows;
    modelOptions.value = models.rows;
    stats.policies = policyList.length;
    stats.assessments = assessPage.total;
    stats.reviews = reviewList.length;
    stats.pending = approvalPage.rows.filter(a => a.status === 'PENDING').length;
  } catch (e) {
    err.value = errText(e);
    policies.value = [];
    assessments.value = [];
    reviews.value = [];
    approvals.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 评估详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RiskAssessment | null });

function openDetail(item: RiskAssessment): void {
  detail.item = item;
  detail.show = true;
}

// ---------------- 发起评估 ----------------

const assessModal = reactive({
  show: false,
  saving: false,
  form: { modelCode: '', owner: '', conclusion: '' }
});

function openAssess(): void {
  assessModal.form = { modelCode: '', owner: '', conclusion: '' };
  assessModal.show = true;
}

async function submitAssess(): Promise<void> {
  if (!assessModal.form.modelCode) {
    toastError('请选择待评估模型');
    return;
  }
  assessModal.saving = true;
  try {
    await mgApi.governance.startAssessment({ ...assessModal.form });
    toastOk('评估任务已发起，进入复核流程');
    assessModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    assessModal.saving = false;
  }
}

// ---------------- 审批流转 ----------------

async function decide(item: OfflineApproval, decision: 'APPROVED' | 'REJECTED'): Promise<void> {
  try {
    await mgApi.governance.decideApproval(
      item.id,
      decision,
      decision === 'APPROVED' ? '同意审批结论' : '依据评估结论不予通过'
    );
    toastOk(decision === 'APPROVED' ? '已批准' : '已驳回');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 表格列 ----------------

const policyColumns = [
  {
    title: '制度名称',
    key: 'title',
    minWidth: 200,
    render: (r: GovernancePolicy) =>
      h('div', {}, [h('div', { class: 'policy-name' }, r.title), h('div', { class: 'sub-text' }, r.desc)])
  },
  { title: '发布部门', key: 'issuer', width: 130 },
  {
    title: '版本',
    key: 'version',
    width: 80,
    render: (r: GovernancePolicy) => h('span', { class: 'mono' }, r.version)
  },
  {
    title: '生效日期',
    key: 'effectiveDate',
    width: 110,
    render: (r: GovernancePolicy) => h('span', { class: 'num' }, r.effectiveDate)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: GovernancePolicy) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.status === 'ACTIVE' ? 'success' : 'warning' }, () =>
        r.status === 'ACTIVE' ? '现行' : '修订中'
      )
  }
];

const assessmentColumns = [
  {
    title: '模型',
    key: 'modelName',
    minWidth: 180,
    render: (r: RiskAssessment) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.modelName),
        h('div', { class: 'sub-text mono' }, `${r.modelCode} · ${r.owner}`)
      ])
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 70,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: riskTagType(r.riskLevel) }, () => riskLabel(r.riskLevel))
  },
  {
    title: '公平性',
    key: 'fairness',
    width: 80,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: checkTagType(r.fairness) }, () => CHECK_MAP[r.fairness])
  },
  {
    title: '可解释性',
    key: 'explainability',
    width: 80,
    render: (r: RiskAssessment) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: checkTagType(r.explainability) },
        () => CHECK_MAP[r.explainability]
      )
  },
  {
    title: '数据合规',
    key: 'compliance',
    width: 80,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: checkTagType(r.compliance) }, () => CHECK_MAP[r.compliance])
  },
  {
    title: '评估状态',
    key: 'status',
    width: 90,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: assessTagType(r.status) }, () => ASSESS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (r: RiskAssessment) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];

const approvalColumns = [
  {
    title: '模型',
    key: 'modelName',
    minWidth: 160,
    render: (r: OfflineApproval) =>
      h('div', {}, [h('div', { class: 'policy-name' }, r.modelName), h('div', { class: 'sub-text mono' }, r.modelCode)])
  },
  {
    title: '申请原因',
    key: 'reason',
    minWidth: 200,
    render: (r: OfflineApproval) => h('span', { class: 'ellipsis', title: r.reason }, r.reason)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: OfflineApproval) =>
      h(NTag, { size: 'tiny', bordered: false, type: approvalTagType(r.status) }, () => APPROVAL_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 120,
    render: (r: OfflineApproval) =>
      h('div', { class: 'ops' }, [
        r.status === 'PENDING'
          ? h(
              NButton,
              { text: true, type: 'success', size: 'tiny', onClick: () => decide(r, 'APPROVED') },
              () => '批准'
            )
          : null,
        r.status === 'PENDING'
          ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => decide(r, 'REJECTED') }, () => '驳回')
          : null,
        r.status !== 'PENDING' ? h('span', { class: 'sub-text' }, r.note) : null
      ])
  }
];

const reviewColumns = [
  {
    title: '模型',
    key: 'modelName',
    width: 130,
    render: (r: ManualReview) =>
      h('div', {}, [h('div', { class: 'policy-name' }, r.modelName), h('div', { class: 'sub-text mono' }, r.modelCode)])
  },
  { title: '场景', key: 'scene', minWidth: 120 },
  { title: '复核人', key: 'reviewer', width: 90 },
  { title: '时间', key: 'time', width: 150, render: (r: ManualReview) => h('span', { class: 'num' }, r.time) },
  {
    title: '结论',
    key: 'result',
    width: 80,
    render: (r: ManualReview) =>
      h(NTag, { size: 'tiny', bordered: false, type: reviewTagType(r.result) }, () => REVIEW_MAP[r.result])
  },
  {
    title: '复核意见',
    key: 'opinion',
    minWidth: 200,
    render: (r: ManualReview) => h('div', {}, [h('div', {}, r.opinion), h('div', { class: 'sub-text' }, r.note)])
  }
];
</script>

<template>
  <AuditPage
    title="模型治理"
    desc="AI 模型全生命周期治理：制度清单、风险评估、人工复核记录与停用下线审批，高风险模型保持 100% 人工复核"
  >
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openAssess">发起评估</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-label">治理制度</div>
        <div class="kpi-value">{{ stats.policies }}</div>
        <div class="kpi-sub">准入 / 合规 / 复核 / 成本等口径</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">风险评估记录</div>
        <div class="kpi-value">{{ stats.assessments }}</div>
        <div class="kpi-sub">公平性 / 可解释性 / 合规检查</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">人工复核记录</div>
        <div class="kpi-value">{{ stats.reviews }}</div>
        <div class="kpi-sub">采纳 / 修改 / 驳回留痕</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">待审批下线</div>
        <div class="kpi-value">{{ stats.pending }}</div>
        <div class="kpi-sub">待风险管控 / 信息化部门审批</div>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <!-- 治理制度清单 -->
      <div class="card">
        <div class="card-title">治理制度清单</div>
        <NDataTable
          class="dt"
          :columns="policyColumns"
          :data="policies"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无治理制度" size="small" />
          </template>
        </NDataTable>
      </div>

      <div class="layout">
        <!-- 模型风险评估 -->
        <div class="card">
          <div class="card-title">模型风险评估</div>
          <NDataTable
            class="dt"
            :columns="assessmentColumns"
            :data="assessments"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="r => r.id"
          >
            <template #empty>
              <NEmpty description="暂无评估记录" size="small" />
            </template>
          </NDataTable>
        </div>

        <!-- 停用 / 下线审批 -->
        <div class="card">
          <div class="card-title">停用 / 下线审批</div>
          <NDataTable
            class="dt"
            :columns="approvalColumns"
            :data="approvals"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="r => r.id"
          >
            <template #empty>
              <NEmpty description="暂无审批记录" size="small" />
            </template>
          </NDataTable>
        </div>
      </div>

      <!-- 人工复核记录 -->
      <div class="card">
        <div class="card-title">人工复核记录</div>
        <NDataTable
          class="dt"
          :columns="reviewColumns"
          :data="reviews"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无复核记录" size="small" />
          </template>
        </NDataTable>
      </div>
    </NSpin>

    <!-- 评估详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.modelName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="assessTagType(detail.item.status)">
              {{ ASSESS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.modelCode }}</span>
            <span>{{ detail.item.assessedAt }} · {{ detail.item.owner }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>风险等级</label>
            {{ detail.item.riskLevel === 'HIGH' ? '高' : detail.item.riskLevel === 'MEDIUM' ? '中' : '低' }}
          </div>
          <div>
            <label>评估时间</label>
            {{ detail.item.assessedAt }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.owner }}
          </div>
        </div>

        <div class="d-block">
          <label>检查项结果</label>
          <div class="check-row">
            <span>公平性</span>
            <NTag size="tiny" :bordered="false" :type="checkTagType(detail.item.fairness)">
              {{ CHECK_MAP[detail.item.fairness] }}
            </NTag>
          </div>
          <div class="check-row">
            <span>可解释性</span>
            <NTag size="tiny" :bordered="false" :type="checkTagType(detail.item.explainability)">
              {{ CHECK_MAP[detail.item.explainability] }}
            </NTag>
          </div>
          <div class="check-row">
            <span>数据合规</span>
            <NTag size="tiny" :bordered="false" :type="checkTagType(detail.item.compliance)">
              {{ CHECK_MAP[detail.item.compliance] }}
            </NTag>
          </div>
        </div>

        <div class="d-block">
          <label>评估结论</label>
          <p>{{ detail.item.conclusion }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起评估 -->
    <NDrawer v-model:show="assessModal.show" :width="560" placement="right">
      <NDrawerContent title="发起模型风险评估" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              待评估模型
              <i>*</i>
            </label>
            <NSelect
              v-model:value="assessModal.form.modelCode"
              size="small"
              :options="modelOptions.map(m => ({ label: `${m.name}（${m.code}）`, value: m.code }))"
              placeholder="选择在用或灰度模型"
            />
          </div>
          <div class="f-row">
            <label>评估负责人</label>
            <NInput v-model:value="assessModal.form.owner" size="small" placeholder="如：陈志远" />
          </div>
          <div class="f-row span2">
            <label>评估说明</label>
            <NInput
              v-model:value="assessModal.form.conclusion"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="本次评估重点关注的风险维度"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="assessModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="assessModal.saving" @click="submitAssess">发起评估</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.policy-name) {
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  max-width: 220px;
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
.policy-name {
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.check-row:last-child {
  border-bottom: 0;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
