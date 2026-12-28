<script setup lang="ts">
// 20261226：需求追溯 FE-W05-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-I03 我的整改任务（责任方视角）。
// 顶部切换「我负责的 / 我部门负责的 / 全部」；任务卡片展示问题编号、整改要求、剩余天数（逾期红标）、
// 进度与状态；支持填写整改措施、上传进度说明与模拟附件、提交验收；点击进入整改跟踪详情。
import { defineOptions, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NRadio, NRadioGroup, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ISSUE_STATUS_MAP, REMEDY_STATUS_MAP, issueStatusTagType } from '../demo/ext/remediation-ext';
import type { Issue, IssueStatus, RemedyStatus } from '../demo/ext/remediation-ext';
import { c05Advice, downloadCsv, fileStamp } from '../demo/ext/depth-C05';

defineOptions({ name: 'AuditRemedyMy' });

const aiAdvice = c05Advice('remediation/my');
const router = useRouter();

const scope = ref<'mine' | 'dept' | 'all'>('mine');
const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const tasks = ref<Issue[]>([]);

const REMEDY_FROM_ISSUE: Record<IssueStatus, RemedyStatus> = {
  UNFIXED: 'PLANNING',
  FIXING: 'IN_REMEDY',
  PENDING_ACCEPT: 'PENDING_ACCEPT',
  ACCEPTED: 'ACCEPTED',
  CLOSED: 'ACCEPTED',
  OVERDUE: 'IN_REMEDY'
};

function remedyStatus(i: Issue): RemedyStatus {
  return REMEDY_FROM_ISSUE[i.status];
}

function remainDays(deadline: string): number {
  return dayjs(deadline).diff(dayjs(), 'day');
}

function isOverdue(i: Issue): boolean {
  return i.status === 'OVERDUE' || dayjs(i.deadline).isBefore(dayjs(), 'day');
}

const scopeOptions: Array<{ label: string; value: 'mine' | 'dept' | 'all' }> = [
  { label: '我负责的', value: 'mine' },
  { label: '我部门负责的', value: 'dept' },
  { label: '全部任务', value: 'all' }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    tasks.value = await remediationApi.remedy.tasks(scope.value);
  } catch (e) {
    err.value = errText(e);
    tasks.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function switchScope(v: 'mine' | 'dept' | 'all'): void {
  scope.value = v;
  load();
}

function goDetail(id: string): void {
  router.push(`/audit/remediation/${id}`);
}

// ---------------- 填写措施 / 上传佐证 / 提交验收 ----------------

const measureModal = reactive({
  show: false,
  saving: false,
  issueId: '',
  measureId: '',
  measureText: '',
  progressNote: ''
});

async function openMeasure(item: Issue): Promise<void> {
  try {
    const measures = await remediationApi.measure.list(item.id);
    const m = measures[0];
    measureModal.issueId = item.id;
    measureModal.measureId = m?.id || '';
    measureModal.measureText = m?.measureText || '';
    measureModal.progressNote = m?.progressNote || '';
    measureModal.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitMeasure(): Promise<void> {
  if (!measureModal.measureText.trim()) {
    toastError('请填写整改措施内容');
    return;
  }
  measureModal.saving = true;
  try {
    if (measureModal.measureId) {
      await remediationApi.measure.update(measureModal.measureId, {
        measureText: measureModal.measureText,
        progressNote: measureModal.progressNote
      });
      toastOk('整改措施已保存');
    } else {
      await remediationApi.measure.create(measureModal.issueId, measureModal.measureText.trim());
      toastOk('整改措施已新增');
    }
    measureModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    measureModal.saving = false;
  }
}

// ---------------- 进度更新 ----------------

const progressModal = reactive({ show: false, saving: false, issueId: '', progress: 0, note: '' });

function openProgress(item: Issue): void {
  progressModal.issueId = item.id;
  progressModal.progress = item.progress;
  progressModal.note = '';
  progressModal.show = true;
}

async function submitProgress(): Promise<void> {
  if (progressModal.progress === null || progressModal.progress < 0 || progressModal.progress > 100) {
    toastError('进度须为 0-100 的数字');
    return;
  }
  if (!progressModal.note.trim()) {
    toastError('请填写进展说明');
    return;
  }
  progressModal.saving = true;
  try {
    await remediationApi.issue.progress(progressModal.issueId, progressModal.progress, progressModal.note.trim());
    toastOk('进度已更新并写入轨迹');
    progressModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    progressModal.saving = false;
  }
}

// ---------------- 导出当前视角任务 ----------------

async function exportCsv(): Promise<void> {
  if (!tasks.value.length) {
    toastError('当前视角暂无可导出的任务');
    return;
  }
  exporting.value = true;
  try {
    downloadCsv(
      `我的整改任务-${scope.value}-${fileStamp()}.csv`,
      ['问题编号', '标题', '单位', '责任人', '状态', '进度%', '整改期限', '是否逾期', '整改要求'],
      tasks.value.map(i => [
        i.id,
        i.title,
        i.unit,
        i.owner,
        ISSUE_STATUS_MAP[i.status],
        i.progress,
        i.deadline,
        isOverdue(i) ? '是' : '否',
        i.requirement
      ])
    );
    toastOk(`已导出当前视角 ${tasks.value.length} 项任务（CSV）`);
  } finally {
    exporting.value = false;
  }
}

const evidenceModal = reactive({
  show: false,
  saving: false,
  issueId: '',
  name: ''
});

function openEvidence(item: Issue): void {
  evidenceModal.issueId = item.id;
  evidenceModal.name = '';
  evidenceModal.show = true;
}

async function submitEvidence(): Promise<void> {
  if (!evidenceModal.name.trim()) {
    toastError('请填写佐证材料名称');
    return;
  }
  evidenceModal.saving = true;
  try {
    await remediationApi.measure.evidenceAdd(evidenceModal.issueId, evidenceModal.name);
    toastOk('佐证材料已上传');
    evidenceModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    evidenceModal.saving = false;
  }
}

async function submitAcceptance(item: Issue): Promise<void> {
  try {
    await remediationApi.measure.submitAcceptance(item.id);
    toastOk('已提交验收');
    await load();
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage title="我的整改任务" desc="按责任人 / 部门归集的整改任务，跟踪措施落地、佐证上传与验收提交">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="remediation/my" />
    <template #actions>
      <NRadioGroup :value="scope" size="small" @update:value="switchScope">
        <NRadio v-for="o in scopeOptions" :key="o.value" :value="o.value">{{ o.label }}</NRadio>
      </NRadioGroup>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        加载失败：{{ err }}
        <NButton size="tiny" type="primary" text @click="load">重试</NButton>
      </div>

      <div v-if="tasks.length" class="cards">
        <div v-for="item in tasks" :key="item.id" class="task-card">
          <div class="card-head">
            <button class="link" @click="goDetail(item.id)">{{ item.title }}</button>
            <NTag size="tiny" :bordered="false" :type="issueStatusTagType(item.status)">
              {{ ISSUE_STATUS_MAP[item.status] }}
            </NTag>
          </div>
          <div class="card-meta">
            <span class="mono">{{ item.id }}</span>
            <span>{{ item.unit }}</span>
            <span>责任人：{{ item.owner }}</span>
          </div>
          <div class="card-req">{{ item.requirement || '暂无整改要求' }}</div>
          <div class="card-bottom">
            <div class="progress">
              <span class="track"><span class="fill" :style="{ width: `${item.progress}%` }" /></span>
              <span class="pct">{{ item.progress }}%</span>
            </div>
            <div class="remain" :class="{ overdue: isOverdue(item) }">
              <span>
                {{
                  isOverdue(item)
                    ? `已超期 ${Math.abs(remainDays(item.deadline))} 天`
                    : `剩余 ${remainDays(item.deadline)} 天`
                }}
              </span>
              <span class="status-tag">{{ REMEDY_STATUS_MAP[remedyStatus(item)] }}</span>
            </div>
          </div>
          <div class="card-ops">
            <NButton text type="primary" size="tiny" @click="openMeasure(item)">填写措施</NButton>
            <NButton text type="primary" size="tiny" @click="openProgress(item)">更新进度</NButton>
            <NButton text type="primary" size="tiny" @click="openEvidence(item)">上传佐证</NButton>
            <NPopconfirm
              :disabled="item.status === 'PENDING_ACCEPT' || item.status === 'ACCEPTED' || item.status === 'CLOSED'"
              positive-text="确认提交"
              negative-text="取消"
              @positive-click="submitAcceptance(item)"
            >
              <template #trigger>
                <NButton
                  text
                  type="success"
                  size="tiny"
                  :disabled="item.status === 'PENDING_ACCEPT' || item.status === 'ACCEPTED' || item.status === 'CLOSED'"
                >
                  提交验收
                </NButton>
              </template>
              确认提交「{{ item.id }}」整改验收？提交后进入待验收状态。
            </NPopconfirm>
            <NButton text type="primary" size="tiny" @click="goDetail(item.id)">跟踪详情</NButton>
          </div>
        </div>
      </div>

      <div v-else-if="!loading" class="empty-box">
        <NEmpty description="暂无符合当前视角的整改任务">
          <template #extra>
            <NButton size="small" @click="load">刷新</NButton>
            <NButton size="small" type="primary" @click="switchScope('all')">查看全部任务</NButton>
          </template>
        </NEmpty>
      </div>
    </NSpin>

    <!-- 填写 / 新增整改措施 -->
    <NModal
      v-model:show="measureModal.show"
      preset="card"
      :title="measureModal.measureId ? '填写整改措施' : '新增整改措施'"
      :style="{ width: '600px' }"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>整改措施</label>
          <NInput
            v-model:value="measureModal.measureText"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="描述拟采取的整改动作与责任分工"
          />
        </div>
        <div class="f-row span2">
          <label>进度说明</label>
          <NInput
            v-model:value="measureModal.progressNote"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="当前进展、已完成事项与下一步计划"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="measureModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="measureModal.saving" @click="submitMeasure">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 上传佐证 -->
    <NModal v-model:show="evidenceModal.show" preset="card" title="上传整改佐证材料" :style="{ width: '520px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            材料名称
            <i>*</i>
          </label>
          <NInput v-model:value="evidenceModal.name" size="small" placeholder="如：整改会议纪要.pdf" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="evidenceModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="evidenceModal.saving" @click="submitEvidence">上传</NButton>
        </div>
      </template>
    </NModal>

    <!-- 更新进度 -->
    <NModal v-model:show="progressModal.show" preset="card" title="更新整改进度" :style="{ width: '520px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            当前进度(%)
            <i>*</i>
          </label>
          <NInputNumber
            v-model:value="progressModal.progress"
            size="small"
            :min="0"
            :max="100"
            :show-button="false"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>
            进展说明
            <i>*</i>
          </label>
          <NInput
            v-model:value="progressModal.note"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="说明本次进展、已完成事项与下一步计划"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="progressModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="progressModal.saving" @click="submitProgress">
            保存并留痕
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 16px;
}
.task-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 14px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  min-width: 0;
}
.link:hover {
  color: var(--pv-primary);
}
.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.card-req {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.progress {
  flex: 1 1 auto;
  min-width: 120px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.track {
  flex: 1 1 auto;
  min-width: 60px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.pct {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.remain {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.remain.overdue {
  color: var(--pv-error);
}
.status-tag {
  font-size: 11px;
  color: var(--pv-text-2);
}
.card-ops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  border-top: 1px solid var(--pv-border-soft);
  padding-top: 10px;
}
.empty-box {
  padding: 32px 0;
  display: flex;
  justify-content: center;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
