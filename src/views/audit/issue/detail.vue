<script setup lang="ts">
// 20261225-chenweihua：FE-I02 审计问题详情（动态 id）。
// 基本信息 / 问题事实 / 定性依据 / 整改要求 / 责任人与部门 / 进展时间线 / 整改证据 / 验收记录 / 追责关联；
// 支持编辑要点、发起验收（通过 / 退回并填意见）、销号、跳转整改跟踪与返回列表；记录不存在显示 NEmpty。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NRadio, NRadioGroup, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  ISSUE_SEVERITY_MAP,
  ISSUE_SOURCE_MAP,
  ISSUE_STATUS_MAP,
  issueStatusTagType,
  severityTagType
} from '../demo/ext/remediation-ext';
import type { Issue } from '../demo/ext/remediation-ext';
import { c05Advice, downloadWordDoc, fileStamp } from '../demo/ext/depth-C05';

defineOptions({ name: 'AuditIssueDetail' });

const aiAdvice = c05Advice('issue/detail');

const route = useRoute();
const router = useRouter();
const issueId = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const item = ref<Issue | null>(null);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    item.value = await remediationApi.issue.get(issueId);
    notFound.value = false;
  } catch (e) {
    err.value = errText(e);
    item.value = null;
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const canEdit = computed(() => item.value !== null && item.value.status !== 'CLOSED');
const canAccept = computed(() => item.value?.status === 'PENDING_ACCEPT');
const canClose = computed(() => item.value?.status === 'ACCEPTED');

// ---------------- 编辑要点 ----------------

const editModal = reactive({
  show: false,
  saving: false,
  form: { title: '', facts: '', basis: '', requirement: '' }
});

function openEdit(): void {
  if (!item.value) return;
  editModal.form = {
    title: item.value.title,
    facts: item.value.facts,
    basis: item.value.basis,
    requirement: item.value.requirement
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!item.value) return;
  if (!editModal.form.title.trim()) {
    toastError('问题标题不能为空');
    return;
  }
  editModal.saving = true;
  try {
    await remediationApi.issue.update(item.value.id, editModal.form);
    toastOk('要点已保存');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- 验收 ----------------

const acceptModal = reactive({
  show: false,
  saving: false,
  result: '通过' as '通过' | '退回',
  opinion: ''
});

function openAccept(): void {
  acceptModal.result = '通过';
  acceptModal.opinion = '';
  acceptModal.show = true;
}

async function submitAccept(): Promise<void> {
  if (!item.value) return;
  if (!acceptModal.opinion.trim()) {
    toastError('请填写验收意见');
    return;
  }
  acceptModal.saving = true;
  try {
    await remediationApi.issue.accept(item.value.id, { result: acceptModal.result, opinion: acceptModal.opinion });
    toastOk(acceptModal.result === '通过' ? '验收已通过' : '已退回整改');
    acceptModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    acceptModal.saving = false;
  }
}

async function closeIssue(): Promise<void> {
  if (!item.value) return;
  try {
    await remediationApi.issue.close(item.value.id);
    toastOk('问题已销号');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function goRemediation(): void {
  if (item.value) router.push(`/audit/remediation/${item.value.id}`);
}

// ---------------- 进度更新 ----------------

const progressModal = reactive({ show: false, saving: false, progress: 0, note: '' });

function openProgress(): void {
  if (!item.value) return;
  progressModal.progress = item.value.progress;
  progressModal.note = '';
  progressModal.show = true;
}

async function submitProgress(): Promise<void> {
  if (!item.value) return;
  if (progressModal.progress === null || progressModal.progress < 0 || progressModal.progress > 100) {
    toastError('进度须为 0-100 的数字');
    return;
  }
  if (!progressModal.note.trim()) {
    toastError('请填写本次进展说明（将写入轨迹）');
    return;
  }
  progressModal.saving = true;
  try {
    await remediationApi.issue.progress(item.value.id, progressModal.progress, progressModal.note.trim());
    toastOk('整改进度已更新并留痕');
    progressModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    progressModal.saving = false;
  }
}

// ---------------- 佐证材料维护 ----------------

const evidenceModal = reactive({ show: false, saving: false, name: '' });

function openEvidence(): void {
  evidenceModal.name = '';
  evidenceModal.show = true;
}

async function submitEvidence(): Promise<void> {
  if (!item.value) return;
  const name = evidenceModal.name.trim();
  if (!name) {
    toastError('请填写佐证材料名称（演示环境以文件名登记）');
    return;
  }
  evidenceModal.saving = true;
  try {
    await remediationApi.measure.evidenceAdd(item.value.id, name);
    toastOk('佐证材料已登记');
    evidenceModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    evidenceModal.saving = false;
  }
}

async function removeEvidence(name: string): Promise<void> {
  if (!item.value) return;
  try {
    await remediationApi.issue.evidenceRemove(item.value.id, name);
    toastOk(`已移除佐证 ${name}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportWord(): void {
  if (!item.value) return;
  const i = item.value;
  downloadWordDoc(`审计问题-${i.id}-${fileStamp()}.doc`, `审计问题整改台账 ${i.id}`, {
    header: ['项目', '内容'],
    rows: [
      ['问题标题', i.title],
      ['来源 / 状态', `${ISSUE_SOURCE_MAP[i.source] || i.source} / ${ISSUE_STATUS_MAP[i.status]}`],
      ['被审计单位', i.unit],
      ['类别 / 严重程度', `${i.category} / ${ISSUE_SEVERITY_MAP[i.severity] || i.severity}`],
      ['金额（万元）', i.amount.toFixed(1)],
      ['责任人 / 部门', `${i.owner} / ${i.dept}`],
      ['整改期限 / 进度', `${i.deadline} / ${i.progress}%`],
      ['问题事实', i.facts],
      ['定性依据', i.basis],
      ['整改要求', i.requirement],
      ['佐证材料', i.evidence.join('；') || '无'],
      [
        '验收结论',
        i.acceptance
          ? `${i.acceptance.result}（${i.acceptance.date} ${i.acceptance.reviewer}）：${i.acceptance.opinion}`
          : '尚未验收'
      ],
      ['追责关联', i.accountabilityNo || '无'],
      ['处理轨迹', i.timeline.map(t => `[${t.date}] ${t.operator} ${t.action}`).join('\n')]
    ]
  });
  toastOk('已导出问题整改台账（Word .doc）');
}
</script>

<template>
  <AuditPage title="审计问题详情" desc="问题事实、定性依据、整改要求、进展时间线、证据与验收记录">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="issue/detail" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/issue/list')">返回问题清单</NButton>
      <NButton size="small" :disabled="!canEdit" @click="openProgress">更新进度</NButton>
      <NButton size="small" @click="exportWord">导出 Word</NButton>
      <NButton size="small" type="primary" :disabled="!canAccept" @click="openAccept">发起验收</NButton>
      <NPopconfirm v-if="canClose" @positive-click="closeIssue">
        <template #trigger>
          <NButton size="small" type="warning">销号</NButton>
        </template>
        确认对该问题予以销号归档？销号后不可再更新整改数据。
      </NPopconfirm>
    </template>

    <NSpin :show="loading">
      <div v-if="err && !notFound" class="err">
        加载失败：{{ err }}
        <NButton size="tiny" type="primary" text @click="load">重试</NButton>
      </div>
      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/issue/list')">返回问题清单</NButton>
        </div>
      </div>

      <div v-else-if="item" class="profile">
        <section class="head-card">
          <div class="head-main">
            <div class="head-name">
              {{ item.title }}
              <span class="head-code">{{ item.id }}</span>
            </div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" :type="issueStatusTagType(item.status)">
                {{ ISSUE_STATUS_MAP[item.status] }}
              </NTag>
              <NTag size="small" :bordered="false" :type="severityTagType(item.severity)">
                {{ ISSUE_SEVERITY_MAP[item.severity] || item.severity }}
              </NTag>
              <span>{{ ISSUE_SOURCE_MAP[item.source] || item.source }}</span>
              <span>{{ item.unit }}</span>
            </div>
          </div>
          <NButton size="small" :disabled="!canEdit" @click="openEdit">编辑要点</NButton>
        </section>

        <div class="grid-2">
          <PanelCard title="基本信息">
            <div class="info-grid">
              <div>
                <label>被审计单位</label>
                {{ item.unit }}
              </div>
              <div>
                <label>问题类别</label>
                {{ item.category }}
              </div>
              <div>
                <label>问题金额(万元)</label>
                {{ item.amount.toFixed(1) }}
              </div>
              <div>
                <label>责任人</label>
                {{ item.owner }}
              </div>
              <div>
                <label>责任部门</label>
                {{ item.dept }}
              </div>
              <div>
                <label>整改期限</label>
                {{ item.deadline }}
              </div>
              <div>
                <label>登记时间</label>
                {{ item.createdAt }}
              </div>
              <div>
                <label>整改进度</label>
                {{ item.progress }}%
              </div>
            </div>
          </PanelCard>

          <PanelCard title="追责关联">
            <div v-if="item.accountabilityNo" class="acc-link">
              <NTag size="small" type="info" :bordered="false">{{ item.accountabilityNo }}</NTag>
              <span class="sub-text">该问题已关联问责记录，可在问责管理台账中查阅。</span>
            </div>
            <div v-else><NEmpty description="暂无关联问责记录" size="small" /></div>
          </PanelCard>
        </div>

        <PanelCard title="问题事实与定性依据">
          <div class="d-block">
            <label>问题事实</label>
            <p>{{ item.facts || '-' }}</p>
          </div>
          <div class="d-block">
            <label>定性依据</label>
            <p>{{ item.basis || '-' }}</p>
          </div>
          <div class="d-block">
            <label>整改要求</label>
            <p>{{ item.requirement || '-' }}</p>
          </div>
        </PanelCard>

        <div class="grid-2">
          <PanelCard title="整改进展时间线" :extra="`共 ${item.timeline.length} 条`">
            <div class="timeline">
              <div v-for="(t, i) in item.timeline" :key="i" class="tl-item">
                <span class="tl-dot" />
                <div class="tl-body">
                  <div class="tl-action">{{ t.action }}</div>
                  <div class="tl-meta">{{ t.date }} · {{ t.operator }}</div>
                </div>
              </div>
              <div v-if="!item.timeline.length"><NEmpty description="暂无进展记录" size="small" /></div>
            </div>
          </PanelCard>

          <PanelCard title="整改证据与验收记录">
            <div class="d-block">
              <div class="block-head">
                <label>整改佐证材料（{{ item.evidence.length }}）</label>
                <NButton size="tiny" type="primary" @click="openEvidence">登记佐证</NButton>
              </div>
              <div v-if="item.evidence.length" class="chips">
                <span v-for="f in item.evidence" :key="f" class="chip-row">
                  <NTag size="small" :bordered="false" type="info">{{ f }}</NTag>
                  <NPopconfirm @positive-click="removeEvidence(f)">
                    <template #trigger>
                      <NButton size="tiny" text type="error">移除</NButton>
                    </template>
                    移除佐证材料「{{ f }}」？该操作会写入轨迹。
                  </NPopconfirm>
                </span>
              </div>
              <div v-else class="empty-inline">
                暂未上传佐证材料
                <NButton size="tiny" text type="primary" @click="openEvidence">立即登记</NButton>
              </div>
            </div>
            <div class="d-block">
              <label>验收记录</label>
              <div v-if="item.acceptance" class="accept-box">
                <div class="accept-head">
                  <NTag size="small" :bordered="false" :type="item.acceptance.result === '通过' ? 'success' : 'error'">
                    {{ item.acceptance.result }}
                  </NTag>
                  <span class="mono">{{ item.acceptance.date }}</span>
                  <span>验收人：{{ item.acceptance.reviewer }}</span>
                </div>
                <p class="accept-opinion">{{ item.acceptance.opinion }}</p>
              </div>
              <div v-else class="empty-inline">尚未提交验收</div>
            </div>
          </PanelCard>
        </div>

        <div class="d-actions">
          <NButton size="small" type="primary" @click="goRemediation">进入整改跟踪</NButton>
          <NButton size="small" :disabled="!canEdit" @click="openProgress">更新进度</NButton>
          <NButton size="small" @click="exportWord">导出 Word</NButton>
          <NButton size="small" @click="router.push('/audit/issue/list')">返回问题清单</NButton>
        </div>
      </div>
    </NSpin>

    <!-- 编辑要点 -->
    <NModal v-model:show="editModal.show" preset="card" title="编辑问题要点" :style="{ width: '640px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题标题
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row span2">
          <label>问题事实</label>
          <NInput v-model:value="editModal.form.facts" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>定性依据</label>
          <NInput v-model:value="editModal.form.basis" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>整改要求</label>
          <NInput v-model:value="editModal.form.requirement" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 发起验收 -->
    <NModal v-model:show="acceptModal.show" preset="card" title="发起验收" :style="{ width: '520px' }">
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
          <NInput
            v-model:value="acceptModal.opinion"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="填写验收意见 / 退回理由"
          />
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
            placeholder="如：已完成银行账户核对，剩余往来款函证中"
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

    <!-- 登记佐证 -->
    <NModal v-model:show="evidenceModal.show" preset="card" title="登记整改佐证材料" :style="{ width: '480px' }">
      <div class="f-row">
        <label>
          材料名称
          <i>*</i>
        </label>
        <NInput
          v-model:value="evidenceModal.name"
          size="small"
          maxlength="120"
          placeholder="如：整改报告及银行回单.pdf"
        />
      </div>
      <div class="modal-tip">演示环境以文件名登记到问题佐证清单；接入后端后将走真实附件上传。</div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="evidenceModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="evidenceModal.saving" @click="submitEvidence">登记</NButton>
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
  align-items: flex-start;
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
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  font-size: 12px;
  color: var(--pv-text);
}
.info-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block:last-child {
  margin-bottom: 0;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.acc-link {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sub-text {
  font-size: 12px;
  color: var(--pv-muted);
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-item {
  display: flex;
  gap: 10px;
}
.tl-dot {
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  margin-top: 4px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.tl-body {
  min-width: 0;
}
.tl-action {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.tl-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip-row {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;
}
.block-head label {
  margin-bottom: 0;
}
.modal-tip {
  margin-top: 10px;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.5;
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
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
.d-actions {
  display: flex;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
