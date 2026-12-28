<script setup lang="ts">
// 20261225-chenweihua：FE-I06 整改跟踪详情（动态 id）。
// 分「整改计划 / 整改措施 / 佐证材料 / 验收记录 / 督办记录」区块；支持编辑措施、新增佐证、
// 提交验收、模拟验收通过 / 退回（填意见）；查看关联问题；记录不存在显示 NEmpty。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  ESC_LEVEL_MAP,
  ESC_STATUS_MAP,
  ISSUE_STATUS_MAP,
  REMEDY_STATUS_MAP,
  escLevelTagType,
  issueStatusTagType
} from '../demo/ext/remediation-ext';
import type { Escalation, Issue, Measure } from '../demo/ext/remediation-ext';
import { c05Advice, downloadWordDoc, fileStamp } from '../demo/ext/depth-C05';

defineOptions({ name: 'AuditRemedyDetail' });

const aiAdvice = c05Advice('remediation/detail');

const route = useRoute();
const router = useRouter();
const remedyId = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const issue = ref<Issue | null>(null);
const measures = ref<Measure[]>([]);
const escalations = ref<Escalation[]>([]);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const detail = await remediationApi.remedy.detail(remedyId);
    issue.value = detail.issue;
    measures.value = detail.measures;
    escalations.value = detail.escalations;
    notFound.value = false;
  } catch (e) {
    err.value = errText(e);
    issue.value = null;
    measures.value = [];
    escalations.value = [];
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const canSubmit = computed(() => {
  const s = issue.value?.status;
  return s !== 'PENDING_ACCEPT' && s !== 'ACCEPTED' && s !== 'CLOSED';
});
const canAccept = computed(() => issue.value?.status === 'PENDING_ACCEPT');
const canClose = computed(() => issue.value?.status === 'ACCEPTED');

// ---------------- 编辑措施 ----------------

const measureModal = reactive({
  show: false,
  saving: false,
  measureId: '',
  measureText: '',
  progressNote: ''
});

function openMeasure(m?: Measure): void {
  measureModal.measureId = m?.id || '';
  measureModal.measureText = m?.measureText || '';
  measureModal.progressNote = m?.progressNote || '';
  measureModal.show = true;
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
      await remediationApi.measure.create(remedyId, measureModal.measureText.trim());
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

async function removeMeasure(m: Measure): Promise<void> {
  try {
    await remediationApi.measure.remove(m.id);
    toastOk('整改措施已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 佐证移除 / 进度更新 / 导出 ----------------

async function removeEvidence(name: string): Promise<void> {
  try {
    await remediationApi.issue.evidenceRemove(remedyId, name);
    toastOk(`已移除佐证 ${name}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

const progressModal = reactive({ show: false, saving: false, progress: 0, note: '' });

function openProgress(): void {
  progressModal.progress = issue.value?.progress || 0;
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
    await remediationApi.issue.progress(remedyId, progressModal.progress, progressModal.note.trim());
    toastOk('进度已更新并留痕');
    progressModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    progressModal.saving = false;
  }
}

function exportWord(): void {
  if (!issue.value) return;
  const i = issue.value;
  downloadWordDoc(`整改跟踪-${i.id}-${fileStamp()}.doc`, `整改跟踪报告 ${i.id}`, {
    header: ['板块', '内容'],
    rows: [
      ['问题标题', i.title],
      ['状态 / 进度', `${ISSUE_STATUS_MAP[i.status]} / ${i.progress}%`],
      ['单位 / 责任人', `${i.unit} / ${i.owner}（${i.dept}）`],
      ['整改期限', i.deadline],
      ['整改要求', i.requirement],
      [
        '整改措施',
        measures.value
          .map(
            m =>
              `· ${m.measureText}（${REMEDY_STATUS_MAP[m.status]}）${m.progressNote ? `；进展：${m.progressNote}` : ''}`
          )
          .join('\n') || '无'
      ],
      ['佐证材料', i.evidence.join('；') || '无'],
      [
        '验收记录',
        i.acceptance
          ? `${i.acceptance.result} ${i.acceptance.date} ${i.acceptance.reviewer}：${i.acceptance.opinion}`
          : '未验收'
      ],
      [
        '督办记录',
        escalations.value
          .map(
            e => `${e.id} ${ESC_LEVEL_MAP[e.level]} ${ESC_STATUS_MAP[e.status]}${e.response ? `：${e.response}` : ''}`
          )
          .join('\n') || '无'
      ],
      ['处理轨迹', i.timeline.map(t => `[${t.date}] ${t.operator} ${t.action}`).join('\n')]
    ]
  });
  toastOk('已导出整改跟踪报告（Word .doc）');
}

// ---------------- 新增佐证 ----------------

const evidenceModal = reactive({ show: false, saving: false, name: '' });

function openEvidence(): void {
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
    await remediationApi.measure.evidenceAdd(remedyId, evidenceModal.name);
    toastOk('佐证材料已上传');
    evidenceModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    evidenceModal.saving = false;
  }
}

// ---------------- 提交验收 / 验收通过退回 ----------------

async function submitAcceptance(): Promise<void> {
  try {
    await remediationApi.measure.submitAcceptance(remedyId);
    toastOk('已提交验收，等待审计组验收');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function closeIssue(): Promise<void> {
  try {
    await remediationApi.issue.close(remedyId);
    toastOk('问题已销号归档');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const acceptModal = reactive({
  show: false,
  saving: false,
  result: '通过' as '通过' | '退回',
  opinion: ''
});

function openAccept(result: '通过' | '退回'): void {
  acceptModal.result = result;
  acceptModal.opinion = '';
  acceptModal.show = true;
}

async function submitAccept(): Promise<void> {
  if (!acceptModal.opinion.trim()) {
    toastError('请填写验收意见');
    return;
  }
  acceptModal.saving = true;
  try {
    await remediationApi.issue.accept(remedyId, { result: acceptModal.result, opinion: acceptModal.opinion });
    toastOk(acceptModal.result === '通过' ? '验收已通过' : '已退回整改');
    acceptModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    acceptModal.saving = false;
  }
}

function goIssue(): void {
  if (issue.value) router.push(`/audit/issue/detail/${issue.value.id}`);
}

const escalationColumns = [
  { title: '督办单号', key: 'id', width: 120, render: (e: Escalation) => h('span', { class: 'mono' }, e.id) },
  {
    title: '升级级别',
    key: 'level',
    width: 110,
    render: (e: Escalation) =>
      h(NTag, { size: 'tiny', bordered: false, type: escLevelTagType(e.level) }, () => ESC_LEVEL_MAP[e.level])
  },
  {
    title: '督办原因',
    key: 'reason',
    minWidth: 180,
    render: (e: Escalation) => h('div', { class: 'ellipsis', title: e.reason }, e.reason)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (e: Escalation) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: e.status === 'CLOSED' ? 'success' : 'info' },
        () => ESC_STATUS_MAP[e.status]
      )
  },
  {
    title: '响应说明',
    key: 'response',
    minWidth: 180,
    render: (e: Escalation) => h('div', { class: 'ellipsis' }, e.response || '尚未响应')
  }
];
</script>

<template>
  <AuditPage title="整改跟踪详情" desc="整改计划、措施、佐证材料、验收记录与督办记录的全过程跟踪">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="remediation/detail" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/issue/list')">返回问题清单</NButton>
      <NButton size="small" @click="goIssue">查看关联问题</NButton>
      <NButton size="small" :disabled="!canSubmit" @click="openProgress">更新进度</NButton>
      <NButton size="small" @click="exportWord">导出 Word</NButton>
      <NPopconfirm v-if="canSubmit" positive-text="确认提交" negative-text="取消" @positive-click="submitAcceptance">
        <template #trigger>
          <NButton size="small" type="primary">提交验收</NButton>
        </template>
        确认提交整改验收？提交后问题将进入「待验收」状态，验收通过前不可重复提交。
      </NPopconfirm>
      <NPopconfirm v-if="canClose" positive-text="确认销号" negative-text="取消" @positive-click="closeIssue">
        <template #trigger>
          <NButton size="small" type="success">销号归档</NButton>
        </template>
        确认该问题已验收通过并销号归档？销号后记录只读，不可再编辑。
      </NPopconfirm>
    </template>

    <NSpin :show="loading">
      <div v-if="err && !notFound" class="err">
        加载失败：{{ err }}
        <NButton size="tiny" type="primary" text @click="load">重试</NButton>
      </div>
      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" size="small" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/issue/list')">返回问题清单</NButton>
        </div>
      </div>

      <div v-else-if="issue" class="profile">
        <section class="head-card">
          <div class="head-main">
            <div class="head-name">
              {{ issue.title }}
              <span class="head-code">{{ issue.id }}</span>
            </div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" :type="issueStatusTagType(issue.status)">
                {{ ISSUE_STATUS_MAP[issue.status] }}
              </NTag>
              <span>{{ issue.unit }}</span>
              <span>责任人：{{ issue.owner }} / {{ issue.dept }}</span>
              <span>期限：{{ issue.deadline }}</span>
            </div>
          </div>
          <div class="head-progress">
            <span class="pct">{{ issue.progress }}%</span>
            <span class="track"><span class="fill" :style="{ width: `${issue.progress}%` }" /></span>
          </div>
        </section>

        <PanelCard title="整改计划">
          <div class="info-grid">
            <div>
              <label>整改要求</label>
              {{ issue.requirement || '-' }}
            </div>
            <div>
              <label>问题事实</label>
              {{ issue.facts || '-' }}
            </div>
            <div>
              <label>定性依据</label>
              {{ issue.basis || '-' }}
            </div>
          </div>
        </PanelCard>

        <div class="grid-2">
          <PanelCard title="整改措施" :extra="`共 ${measures.length} 条`">
            <div v-for="m in measures" :key="m.id" class="measure-block">
              <div class="measure-head">
                <NTag size="tiny" :bordered="false" type="info">{{ REMEDY_STATUS_MAP[m.status] }}</NTag>
                <span class="mono">{{ m.updatedAt }}</span>
                <span class="measure-ops">
                  <NButton size="tiny" text type="primary" @click="openMeasure(m)">编辑</NButton>
                  <NPopconfirm @positive-click="removeMeasure(m)">
                    <template #trigger>
                      <NButton size="tiny" text type="error">删除</NButton>
                    </template>
                    删除该条整改措施？删除后演示数据不可恢复。
                  </NPopconfirm>
                </span>
              </div>
              <p class="measure-text">{{ m.measureText || '暂未填写整改措施' }}</p>
              <p class="measure-note">{{ m.progressNote || '暂无进度说明' }}</p>
            </div>
            <div v-if="!measures.length">
              <NEmpty description="暂无整改措施" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openMeasure()">新增措施</NButton>
                </template>
              </NEmpty>
            </div>
            <div class="card-ops">
              <NButton size="small" text type="primary" @click="openMeasure()">新增措施</NButton>
            </div>
          </PanelCard>

          <PanelCard title="佐证材料" :extra="`共 ${issue.evidence.length} 份`">
            <div v-if="issue.evidence.length" class="chips">
              <span v-for="f in issue.evidence" :key="f" class="chip-row">
                <NTag size="small" :bordered="false" type="info">{{ f }}</NTag>
                <NPopconfirm @positive-click="removeEvidence(f)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">移除</NButton>
                  </template>
                  移除佐证材料「{{ f }}」？
                </NPopconfirm>
              </span>
            </div>
            <NEmpty v-else description="暂未上传佐证材料" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openEvidence">新增佐证</NButton>
              </template>
            </NEmpty>
            <div class="card-ops">
              <NButton size="small" text type="primary" @click="openEvidence">新增佐证</NButton>
            </div>
          </PanelCard>
        </div>

        <PanelCard title="验收记录">
          <div v-if="issue.acceptance" class="accept-box">
            <div class="accept-head">
              <NTag size="small" :bordered="false" :type="issue.acceptance.result === '通过' ? 'success' : 'error'">
                {{ issue.acceptance.result }}
              </NTag>
              <span class="mono">{{ issue.acceptance.date }}</span>
              <span>验收人：{{ issue.acceptance.reviewer }}</span>
            </div>
            <p class="accept-opinion">{{ issue.acceptance.opinion }}</p>
          </div>
          <NEmpty v-else description="尚未提交验收" size="small" />
          <div class="card-ops">
            <NButton size="small" type="success" :disabled="!canAccept" @click="openAccept('通过')">验收通过</NButton>
            <NButton size="small" type="warning" :disabled="!canAccept" @click="openAccept('退回')">退回整改</NButton>
          </div>
        </PanelCard>

        <PanelCard title="处理轨迹" :extra="`共 ${issue.timeline.length} 条`">
          <ol v-if="issue.timeline.length" class="trail">
            <li v-for="(t, idx) in issue.timeline" :key="`${t.date}-${idx}`" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-action">{{ t.action }}</div>
                <div class="trail-meta">
                  <span class="mono">{{ t.date }}</span>
                  <span>{{ t.operator }}</span>
                </div>
              </div>
            </li>
          </ol>
          <NEmpty v-else description="暂无处理轨迹" size="small" />
        </PanelCard>

        <PanelCard title="督办记录" :extra="`共 ${escalations.length} 条`">
          <NDataTable
            class="dt"
            :columns="escalationColumns"
            :data="escalations"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(e: Escalation) => e.id"
          >
            <template #empty>
              <NEmpty description="暂无督办记录" size="small" />
            </template>
          </NDataTable>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 新增 / 编辑措施 -->
    <NModal
      v-model:show="measureModal.show"
      preset="card"
      :title="measureModal.measureId ? '编辑整改措施' : '新增整改措施'"
      :style="{ width: '600px' }"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>整改措施</label>
          <NInput v-model:value="measureModal.measureText" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>进度说明</label>
          <NInput v-model:value="measureModal.progressNote" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="measureModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="measureModal.saving" @click="submitMeasure">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增佐证 -->
    <NModal v-model:show="evidenceModal.show" preset="card" title="新增佐证材料" :style="{ width: '520px' }">
      <div class="f-row block">
        <label>
          材料名称
          <i>*</i>
        </label>
        <NInput v-model:value="evidenceModal.name" size="small" placeholder="如：整改会议纪要.pdf" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="evidenceModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="evidenceModal.saving" @click="submitEvidence">上传</NButton>
        </div>
      </template>
    </NModal>

    <!-- 验收通过 / 退回 -->
    <NModal v-model:show="acceptModal.show" preset="card" title="验收结论" :style="{ width: '520px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>验收结论</label>
          <NRadioGroup v-model:value="acceptModal.result">
            <NRadio value="通过">验收通过</NRadio>
            <NRadio value="退回">退回整改</NRadio>
          </NRadioGroup>
        </div>
        <div class="f-row span2">
          <label>
            验收意见
            <i>*</i>
          </label>
          <NInput v-model:value="acceptModal.opinion" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="acceptModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="acceptModal.saving" @click="submitAccept">提交</NButton>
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
.missing {
  padding: 32px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}
.missing-actions {
  display: flex;
  gap: 12px;
}
.profile {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.head-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.head-main {
  min-width: 0;
}
.head-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
}
.head-code {
  margin-left: 8px;
  font-size: 12px;
  font-weight: 500;
  color: var(--pv-muted);
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.head-progress {
  flex: 0 0 160px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.track {
  flex: 1 1 auto;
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
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  font-size: 12px;
  color: var(--pv-text);
}
.info-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.measure-block {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.measure-block:last-of-type {
  border-bottom: 0;
}
.measure-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}
.measure-ops {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.chip-row {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.measure-text {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
}
.measure-note {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.card-ops {
  display: flex;
  gap: 12px;
  margin-top: 12px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.accept-box {
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.accept-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.accept-opinion {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.ellipsis,
.dt :deep(.ellipsis) {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.trail {
  list-style: none;
  margin: 0;
  padding: 4px 0 4px 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 0 0 16px 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
  border-left-color: transparent;
}
.trail-dot {
  position: absolute;
  left: -5px;
  top: 3px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 3px var(--pv-surface);
}
.trail-body {
  min-width: 0;
}
.trail-action {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
}
.trail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
.f-row.block {
  grid-template-columns: 104px minmax(0, 1fr);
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
@media (max-width: 1280px) {
  .grid-2,
  .info-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
