<script setup lang="ts">
// 20261225-chenweihua：FE-W15-03 合规审查详情（送审信息、要点勾选、条款匹配、意见书编辑器、CGO 签批 / 驳回、流程节点条）。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCheckbox, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceApi } from '../api/compliance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  ComplianceReview,
  ReviewChecklistItem,
  ReviewConclusion,
  ReviewOpinion,
  ReviewStage,
  ReviewType
} from '../demo/ext/compliance-core';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceState,
  exportWord,
  genId,
  traceKey,
  tracesOf
} from '../demo/ext/depth-C02';

defineOptions({ name: 'ComplianceReviewDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const record = ref<ComplianceReview | null>(null);

const TYPE_MAP: Record<ReviewType, string> = {
  STD: '制度',
  CONTRACT: '合同',
  DECISION: '重大决策',
  BID: '招投标',
  INVESTMENT: '对外投资',
  NEW_BIZ: '新业务',
  OTHER: '其他'
};

const STAGE_MAP: Record<ReviewStage, string> = {
  ACCEPTED: '已受理',
  REVIEWING: '审查中',
  APPROVED: '已通过',
  FEEDBACK: '已反馈'
};

const CONCLUSION_MAP: Record<ReviewConclusion, { label: string; type: 'success' | 'warning' | 'error' }> = {
  PASS: { label: '通过', type: 'success' },
  CONDITIONAL: { label: '有条件通过', type: 'warning' },
  REJECTED: { label: '否决', type: 'error' }
};
const CONCLUSION_OPTIONS = (Object.keys(CONCLUSION_MAP) as ReviewConclusion[]).map(v => ({
  label: CONCLUSION_MAP[v].label,
  value: v
}));

const flowNodes = [
  { key: 'ACCEPTED', label: '受理' },
  { key: 'REVIEWING', label: '审查' },
  { key: 'SIGNOFF', label: '签批' },
  { key: 'FEEDBACK', label: '反馈' }
];

const activeStageIndex = computed(() => {
  if (!record.value) return 0;
  switch (record.value.stage) {
    case 'ACCEPTED':
      return 0;
    case 'REVIEWING':
      return 1;
    case 'APPROVED':
      return 2;
    case 'FEEDBACK':
      return 3;
    default:
      return 0;
  }
});

const archived = computed(() => record.value?.stage === 'APPROVED' || record.value?.stage === 'FEEDBACK');

const opinionForm = reactive<ReviewOpinion>({ conclusion: null, citedObligationIds: [], suggestion: '' });

const citedOptions = computed(() =>
  (record.value?.matched || []).map(m => ({
    label: `${m.code} · ${m.title}（${m.articleNo}）`,
    value: m.obligationId
  }))
);

const opinionValid = computed(() => Boolean(opinionForm.conclusion) && opinionForm.citedObligationIds.length > 0);

async function load(): Promise<void> {
  const id = String(route.params.id || '');
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    const detail = await complianceApi.review.detail(id);
    record.value = detail;
    opinionForm.conclusion = detail.opinion.conclusion;
    opinionForm.citedObligationIds = [...detail.opinion.citedObligationIds];
    opinionForm.suggestion = detail.opinion.suggestion;
  } catch (e) {
    const msg = errText(e, '记录不存在');
    if (msg.includes('404')) notFound.value = true;
    err.value = msg;
    record.value = null;
  } finally {
    loading.value = false;
  }
}

async function toggleCheck(itemId: string): Promise<void> {
  if (!record.value || archived.value) return;
  try {
    await complianceApi.review.toggleCheck(record.value.id, itemId);
    const item = record.value.checklist.find(c => c.id === itemId);
    addTrace(
      traceKey('compliance-review', record.value.id),
      item?.checked ? '取消要点核对' : '完成要点核对',
      item?.title || itemId
    );
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function saveOpinion(): Promise<void> {
  if (!record.value) return;
  if (!opinionForm.conclusion) {
    toastError('请选择审查结论');
    return;
  }
  if (!opinionForm.citedObligationIds.length) {
    toastError('意见书须引用至少一条依据条款，未引用条款不可提交');
    return;
  }
  try {
    await complianceApi.review.saveOpinion(record.value.id, {
      conclusion: opinionForm.conclusion,
      citedObligationIds: [...opinionForm.citedObligationIds],
      suggestion: opinionForm.suggestion
    });
    toastOk('意见书已提交');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 签批 / 驳回 ----------------

const signoffModal = reactive({ show: false, mode: 'signoff' as 'signoff' | 'reject', remark: '', saving: false });

function openSignoff(): void {
  if (!record.value) return;
  signoffModal.mode = 'signoff';
  signoffModal.remark = '';
  signoffModal.show = true;
}

function openReject(): void {
  if (!record.value) return;
  signoffModal.mode = 'reject';
  signoffModal.remark = '';
  signoffModal.show = true;
}

async function submitSignoff(): Promise<void> {
  if (!record.value) return;
  if (signoffModal.mode === 'reject' && !signoffModal.remark.trim()) {
    toastError('驳回须填写驳回意见');
    return;
  }
  signoffModal.saving = true;
  try {
    if (signoffModal.mode === 'signoff') {
      await complianceApi.review.signoff(record.value.id, signoffModal.remark);
      addTrace(traceKey('compliance-review', record.value.id), 'CGO 签批', signoffModal.remark || '同意');
      toastOk('已完成 CGO 签批');
    } else {
      await complianceApi.review.reject(record.value.id, signoffModal.remark);
      addTrace(traceKey('compliance-review', record.value.id), '驳回审查', signoffModal.remark);
      toastOk('已驳回并反馈送审部门');
    }
    signoffModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    signoffModal.saving = false;
  }
}

function back(): void {
  router.push('/audit/compliance/review');
}

// ---------------- C02 深度：操作区 / 要点子表维护 / 轨迹 / 导出 / 删除 ----------------

const entityId = computed(() => String(route.params.id || ''));
const traceShow = ref(false);
const traceRows = computed(() => tracesOf(traceKey('compliance-review', entityId.value)));

const editShow = ref(false);
const editFields: DepthField[] = [
  { key: 'title', label: '送审事项', required: true, full: true },
  {
    key: 'reviewType',
    label: '送审类型',
    type: 'select',
    required: true,
    options: (Object.keys(TYPE_MAP) as ReviewType[]).map(v => ({ label: TYPE_MAP[v], value: v }))
  },
  { key: 'applicantName', label: '申请人' },
  { key: 'dept', label: '所属部门' },
  { key: 'subject', label: '事项说明', type: 'textarea', full: true }
];

function saveEdit(form: Record<string, unknown>): void {
  const row = record.value;
  if (!row) return;
  row.title = String(form.title || row.title);
  row.reviewType = (form.reviewType as ReviewType) || row.reviewType;
  row.applicantName = String(form.applicantName || '');
  row.dept = String(form.dept || '');
  row.subject = String(form.subject || '');
  const target = complianceState.reviews.find(r => r.id === row.id);
  if (target) Object.assign(target, row);
  addTrace(traceKey('compliance-review', row.id), '编辑送审信息', `更新送审事项「${row.title}」`);
  toastOk('送审信息已更新（演示内存态）');
  editShow.value = false;
  load();
}

function removeReview(): void {
  const row = record.value;
  if (!row) return;
  const idx = complianceState.reviews.findIndex(r => r.id === row.id);
  if (idx >= 0) complianceState.reviews.splice(idx, 1);
  addTrace(traceKey('compliance-review', row.id), '删除送审事项', `${row.code} ${row.title}`);
  toastOk('送审事项已删除（演示内存态）');
  router.push('/audit/compliance/review');
}

const newCheckTitle = ref('');

function addCheck(): void {
  const row = record.value;
  if (!row) return;
  if (!newCheckTitle.value.trim()) {
    toastError('请填写审查要点内容');
    return;
  }
  const item: ReviewChecklistItem = { id: genId('RCI'), title: newCheckTitle.value.trim(), checked: false, note: '' };
  row.checklist.push(item);
  const target = complianceState.reviews.find(r => r.id === row.id);
  if (target) target.checklist = row.checklist;
  addTrace(traceKey('compliance-review', row.id), '新增审查要点', item.title);
  newCheckTitle.value = '';
  toastOk('审查要点已新增（演示内存态）');
}

function removeCheck(item: ReviewChecklistItem): void {
  const row = record.value;
  if (!row) return;
  const idx = row.checklist.findIndex(c => c.id === item.id);
  if (idx >= 0) row.checklist.splice(idx, 1);
  const target = complianceState.reviews.find(r => r.id === row.id);
  if (target) target.checklist = row.checklist;
  addTrace(traceKey('compliance-review', row.id), '删除审查要点', item.title);
  toastOk('审查要点已删除');
}

const detailColumns = [
  { title: '编号', key: 'code' },
  { title: '类型', format: (r: ComplianceReview) => TYPE_MAP[r.reviewType] },
  { title: '送审事项', key: 'title' },
  { title: '申请人', key: 'applicantName' },
  { title: '部门', key: 'dept' },
  { title: '提交日期', key: 'submitDate' },
  { title: '阶段', format: (r: ComplianceReview) => STAGE_MAP[r.stage] },
  {
    title: '审查结论',
    format: (r: ComplianceReview) => (r.opinion.conclusion ? CONCLUSION_MAP[r.opinion.conclusion].label : '未出具')
  },
  { title: '意见建议', key: 'opinion.suggestion' }
];

function exportDetail(): void {
  if (!record.value) return;
  exportWord({
    baseName: `合规审查-${record.value.code}`,
    title: `合规审查意见书 ${record.value.code}`,
    columns: detailColumns,
    rows: [record.value]
  });
}

onMounted(load);
</script>

<template>
  <AuditPage title="合规审查详情" desc="送审要点核对、义务条款匹配、意见书出具与 CGO 签批留痕">
    <PageAiAdvice page-key="compliance/review/:id" />
    <template #actions>
      <NButton size="small" @click="back">返回列表</NButton>
      <NButton size="small" :disabled="!record" @click="exportDetail">导出意见书</NButton>
      <NButton size="small" :disabled="!record" @click="traceShow = true">操作轨迹</NButton>
      <NButton size="small" type="primary" :disabled="!record" @click="editShow = true">编辑送审信息</NButton>
      <NPopconfirm v-if="record" @positive-click="removeReview">
        <template #trigger>
          <NButton size="small" type="error">删除</NButton>
        </template>
        确认删除该送审事项及其审查记录？仅影响演示内存数据。
      </NPopconfirm>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <div v-if="notFound" class="not-found">
        <NEmpty description="未找到对应审查记录">
          <NButton size="small" type="primary" @click="back">返回审查工作台</NButton>
        </NEmpty>
      </div>

      <template v-else-if="record">
        <!-- 送审信息 -->
        <PanelCard :title="record.title">
          <div class="head-meta">
            <NTag size="small" :bordered="false" type="info">{{ TYPE_MAP[record.reviewType] }}</NTag>
            <NTag size="small" :bordered="false" :type="record.stage === 'APPROVED' ? 'success' : 'warning'">
              {{ STAGE_MAP[record.stage] }}
            </NTag>
            <span class="mono">{{ record.code }}</span>
            <span>申请人：{{ record.applicantName }}</span>
            <span>部门：{{ record.dept || '-' }}</span>
            <span>提交日期：{{ record.submitDate }}</span>
          </div>
          <div class="subject">{{ record.subject }}</div>
        </PanelCard>

        <!-- 流程节点状态条 -->
        <div class="flow">
          <div
            v-for="(node, i) in flowNodes"
            :key="node.key"
            class="flow-node"
            :class="{ active: i <= activeStageIndex, done: i < activeStageIndex }"
          >
            <div class="flow-dot">{{ i + 1 }}</div>
            <div class="flow-label">{{ node.label }}</div>
          </div>
        </div>

        <div class="layout">
          <div class="col-main">
            <!-- 要点勾选清单 -->
            <PanelCard
              title="审查要点清单"
              :extra="`${record.checklist.filter(c => c.checked).length}/${record.checklist.length} 已核对`"
            >
              <div class="check-list">
                <div v-for="item in record.checklist" :key="item.id" class="check-item">
                  <div class="check-row">
                    <NCheckbox :checked="item.checked" :disabled="archived" @update:checked="toggleCheck(item.id)">
                      {{ item.title }}
                    </NCheckbox>
                    <NPopconfirm v-if="!archived" @positive-click="removeCheck(item)">
                      <template #trigger>
                        <NButton size="tiny" type="error" text>删除</NButton>
                      </template>
                      确认删除该审查要点？
                    </NPopconfirm>
                  </div>
                  <div v-if="item.note" class="check-note">{{ item.note }}</div>
                </div>
                <NEmpty v-if="!record.checklist.length" description="暂无审查要点，可在下方新增" size="small" />
              </div>
              <div v-if="!archived" class="check-add">
                <NInput
                  v-model:value="newCheckTitle"
                  size="small"
                  placeholder="新增审查要点，如：合同付款条款合规性"
                  @keyup.enter="addCheck"
                />
                <NButton size="small" type="primary" @click="addCheck">新增要点</NButton>
              </div>
            </PanelCard>

            <!-- 意见书编辑器 -->
            <PanelCard title="审查意见书">
              <div class="opinion-form">
                <div class="f-row">
                  <label>
                    审查结论
                    <i>*</i>
                  </label>
                  <NSelect
                    v-model:value="opinionForm.conclusion"
                    size="small"
                    :disabled="archived"
                    placeholder="选择通过 / 有条件通过 / 否决"
                    :options="CONCLUSION_OPTIONS"
                    style="width: 200px"
                  />
                </div>
                <div class="f-row">
                  <label>
                    依据条款
                    <i>*</i>
                  </label>
                  <NSelect
                    v-model:value="opinionForm.citedObligationIds"
                    size="small"
                    multiple
                    :disabled="archived"
                    placeholder="须引用匹配到的义务条款"
                    :options="citedOptions"
                    style="width: 100%"
                  />
                </div>
                <div class="f-row">
                  <label>修改建议</label>
                  <NInput
                    v-model:value="opinionForm.suggestion"
                    type="textarea"
                    size="small"
                    :rows="3"
                    :disabled="archived"
                    maxlength="500"
                    placeholder="有条件通过 / 否决时须填写修改建议"
                  />
                </div>
                <div class="opinion-actions">
                  <NButton
                    size="small"
                    type="primary"
                    :disabled="archived || !opinionValid"
                    :loading="loading"
                    @click="saveOpinion"
                  >
                    提交意见书
                  </NButton>
                  <span v-if="!opinionValid" class="hint">未引用依据条款不可提交意见书</span>
                </div>
              </div>
            </PanelCard>
          </div>

          <div class="col-side">
            <!-- 义务条款匹配 -->
            <PanelCard title="匹配义务条款" :extra="`${record.matched.length} 条`">
              <div v-if="record.matched.length" class="match-list">
                <div v-for="m in record.matched" :key="m.obligationId" class="match-item">
                  <div class="match-code mono">{{ m.code }}</div>
                  <div class="match-title">{{ m.title }}</div>
                  <div class="match-art">条款：{{ m.articleNo }}</div>
                </div>
              </div>
              <div v-else class="empty">尚未匹配到义务条款</div>
            </PanelCard>

            <!-- 签批留痕 -->
            <PanelCard title="CGO 签批留痕">
              <div v-if="record.signoff" class="signoff">
                <div class="signoff-head">
                  <NTag size="small" :bordered="false" type="success">已签批</NTag>
                  <span class="mono">{{ record.signoff.signedAt }}</span>
                </div>
                <div class="signoff-signer">签批人：{{ record.signoff.signerName }}（首席合规官）</div>
                <div class="signoff-remark">{{ record.signoff.remark || '无附加意见' }}</div>
              </div>
              <div v-else class="signoff-actions">
                <p class="hint">意见书出具并引用依据条款后，由首席合规官签批或驳回。</p>
                <NButton
                  size="small"
                  type="primary"
                  :disabled="archived || !record.opinion.conclusion"
                  @click="openSignoff"
                >
                  CGO 签批
                </NButton>
                <NButton size="small" type="warning" :disabled="archived" @click="openReject">驳回</NButton>
              </div>
            </PanelCard>
          </div>
        </div>
      </template>
    </NSpin>

    <!-- 签批 / 驳回确认弹窗 -->
    <NModal
      v-model:show="signoffModal.show"
      preset="card"
      :title="signoffModal.mode === 'signoff' ? 'CGO 签批确认' : '驳回确认'"
      style="width: 520px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            {{ signoffModal.mode === 'signoff' ? '签批意见' : '驳回意见' }}
            <i v-if="signoffModal.mode === 'reject'">*</i>
          </label>
          <NInput
            v-model:value="signoffModal.remark"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="500"
            :placeholder="signoffModal.mode === 'signoff' ? '可填写签批附加意见（选填）' : '请填写驳回原因与整改要求'"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="signoffModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="signoffModal.saving" @click="submitSignoff">
            {{ signoffModal.mode === 'signoff' ? '确认签批' : '确认驳回' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <DepthEditModal v-model:show="editShow" title="编辑送审信息" :fields="editFields" :row="record" @save="saveEdit" />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规审查操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.check-add {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.not-found {
  padding: 32px 0;
  display: flex;
  justify-content: center;
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.head-meta .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.subject {
  font-size: 13px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.flow {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.flow-node {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.flow-dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--pv-muted);
  background: var(--pv-fill);
}
.flow-node.active .flow-dot {
  color: #fff;
  background: var(--pv-primary);
}
.flow-node.done .flow-dot {
  color: #fff;
  background: var(--pv-success);
}
.flow-label {
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
.col-main,
.col-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.col-main > .pc,
.col-side > .pc {
  flex: 1 1 0;
}
.check-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.check-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.check-note {
  margin-top: 4px;
  margin-left: 24px;
  font-size: 11px;
  color: var(--pv-muted);
}
.opinion-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.opinion-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.match-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.match-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.match-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.match-title {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.match-art {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty {
  padding: 16px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.signoff {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.signoff-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.signoff-head .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.signoff-signer {
  font-size: 12px;
  color: var(--pv-text-2);
}
.signoff-remark {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
}
.signoff-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
