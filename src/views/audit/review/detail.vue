<script setup lang="ts">
// 20261225-chenweihua：G2-报告三级复核（动态 id）。
// 报告基本信息与提交人；复核角色链（项目主审→部门负责人→总审计师）；要点检查清单勾选、审核意见填写、
// 通过 / 退回 / 交下一级；审核记录时间线。样例报告 RPT-2026-01。
import { computed, defineOptions, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCheckbox, NEmpty, NInput, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { REPORT_STATUS_MAP } from '../demo/ext/finding-report';
import type { AuditReport, ReviewRecord } from '../demo/ext/finding-report';
import { c05Advice, downloadWordDoc, fileStamp } from '../demo/ext/depth-C05';

defineOptions({ name: 'AuditReviewDetail' });

const aiAdvice = c05Advice('review/detail');

const route = useRoute();
const router = useRouter();
const reportId = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const report = ref<AuditReport | null>(null);
const review = ref<ReviewRecord | null>(null);
const opinion = ref('');
const saving = ref(false);

const roleIndex = computed(() => (review.value ? review.value.roles.indexOf(review.value.currentRole) : -1));
const checklistAllChecked = computed(() => (review.value?.checklist || []).every(c => c.checked));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    report.value = await findingReportApi.report.get(reportId);
    review.value = await findingReportApi.review.get(reportId);
  } catch (e) {
    err.value = errText(e);
    report.value = null;
    review.value = null;
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function toggleCheck(key: string): Promise<void> {
  try {
    await findingReportApi.review.toggleCheck(reportId, key);
    await load();
  } catch (e) {
    toastError(e);
  }
}

const DECISION_TEXT: Record<'APPROVE' | 'REJECT' | 'NEXT', string> = {
  APPROVE: '复核通过',
  REJECT: '退回修改',
  NEXT: '交下一级复核'
};

async function submitOpinion(decision: 'APPROVE' | 'REJECT' | 'NEXT'): Promise<void> {
  if (!opinion.value.trim()) {
    toastError('请填写复核意见');
    return;
  }
  if (!checklistAllChecked.value) {
    toastError('请先完成审核要点检查清单');
    return;
  }
  saving.value = true;
  try {
    await findingReportApi.review.addOpinion(reportId, opinion.value.trim(), decision);
    toastOk(`${DECISION_TEXT[decision]}已提交，复核意见已留痕`);
    opinion.value = '';
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    saving.value = false;
  }
}

function decisionText(d: ReviewRecord['opinions'][number]['decision']): string {
  if (d === 'REJECT') return '退回修改';
  if (d === 'APPROVE') return '复核通过';
  return '交下一级';
}

function exportReview(): void {
  if (!report.value || !review.value) return;
  const r = report.value;
  const rv = review.value;
  downloadWordDoc(`三级复核记录-${r.id}-${fileStamp()}.doc`, `审计报告三级复核记录 ${r.id}`, {
    header: ['复核时间', '复核角色', '复核人', '结论', '复核意见'],
    rows: rv.opinions.map(o => [o.time, o.role, o.actor, decisionText(o.decision), o.comment])
  });
  toastOk('已导出复核记录（Word .doc）');
}
</script>

<template>
  <AuditPage
    :title="report ? `报告复核 · ${report.title}` : '报告复核'"
    desc="三级复核：项目主审 → 部门负责人 → 总审计师；检查清单、审核意见与复核流转记录"
  >
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="review/detail" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/report/list')">返回报告列表</NButton>
      <NButton size="small" @click="router.push(`/audit/report/editor/${reportId}`)">查看编辑器</NButton>
      <NButton size="small" :disabled="!review" @click="exportReview">导出复核记录</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        加载失败：{{ err }}
        <NButton size="tiny" type="primary" text @click="load">重试</NButton>
      </div>
      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/report/list')">返回报告列表</NButton>
        </div>
      </div>

      <div v-else-if="report && review" class="review">
        <section class="head-card">
          <div class="head-main">
            <div class="head-name">
              {{ report.title }}
              <span class="head-code mono">{{ report.id }}</span>
            </div>
            <div class="head-meta">
              <NTag size="small" :bordered="false">{{ REPORT_STATUS_MAP[report.status] }}</NTag>
              <span>类型：{{ report.type }}</span>
              <span>被审计单位：{{ report.orgName }}</span>
              <span>撰稿人：{{ report.author }}</span>
            </div>
          </div>
          <div class="head-side">
            <div class="side-label">当前复核角色</div>
            <div class="side-role">{{ review.currentRole }}</div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-title">复核角色链</div>
          <div class="role-chain">
            <template v-for="(role, i) in review.roles" :key="role">
              <div class="role-node" :class="{ done: i < roleIndex, current: i === roleIndex }">
                {{ role }}
              </div>
              <div v-if="i < review.roles.length - 1" class="role-arrow">→</div>
            </template>
          </div>
        </section>

        <div class="grid-2">
          <section class="panel">
            <div class="panel-title">审核要点检查清单</div>
            <div class="check-list">
              <label v-for="item in review.checklist" :key="item.key" class="check-row">
                <NCheckbox :checked="item.checked" @update:checked="toggleCheck(item.key)" />
                <span class="check-label">{{ item.label }}</span>
              </label>
            </div>
          </section>

          <section class="panel">
            <div class="panel-title">审核意见</div>
            <NInput
              v-model:value="opinion"
              type="textarea"
              :rows="5"
              size="small"
              placeholder="填写复核意见、修改建议或退回理由"
            />
            <div class="opinion-ops">
              <NPopconfirm :disabled="!checklistAllChecked" @positive-click="submitOpinion('NEXT')">
                <template #trigger>
                  <NButton size="small" :disabled="!checklistAllChecked" :loading="saving">交下一级复核</NButton>
                </template>
                确认将报告交至下一级复核角色？意见将随复核记录留痕。
              </NPopconfirm>
              <NPopconfirm :disabled="!checklistAllChecked" @positive-click="submitOpinion('APPROVE')">
                <template #trigger>
                  <NButton size="small" type="success" :disabled="!checklistAllChecked" :loading="saving">
                    复核通过
                  </NButton>
                </template>
                确认复核通过？通过后将进入下一环节，复核意见留痕。
              </NPopconfirm>
              <NPopconfirm @positive-click="submitOpinion('REJECT')">
                <template #trigger>
                  <NButton size="small" type="error" :loading="saving">退回修改</NButton>
                </template>
                确认退回报告修改？退回理由将记录在复核时间线中。
              </NPopconfirm>
            </div>
          </section>
        </div>

        <section class="panel">
          <div class="panel-title">复核记录（{{ review.opinions.length }}）</div>
          <div class="timeline">
            <div v-for="op in review.opinions" :key="op.id" class="tl-item">
              <div class="tl-dot" />
              <div class="tl-body">
                <div class="tl-action">
                  <span class="mono">{{ op.id }}</span>
                  {{ op.role }} · {{ op.actor }}
                  <NTag
                    size="tiny"
                    :bordered="false"
                    :type="op.decision === 'REJECT' ? 'error' : op.decision === 'APPROVE' ? 'success' : 'info'"
                  >
                    {{ op.decision === 'REJECT' ? '退回' : op.decision === 'APPROVE' ? '通过' : '交下一级' }}
                  </NTag>
                </div>
                <div class="tl-comment">{{ op.comment }}</div>
                <div class="tl-meta">{{ op.time }}</div>
              </div>
            </div>
            <div v-if="!review.opinions.length"><NEmpty description="暂无复核意见" size="small" /></div>
          </div>
        </section>
      </div>
    </NSpin>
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
.review {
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
.head-side {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-end;
}
.side-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.side-role {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-primary);
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.panel {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.role-chain {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.role-node {
  padding: 8px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 13px;
  color: var(--pv-text-2);
}
.role-node.current {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
  font-weight: 600;
}
.role-node.done {
  background: var(--pv-fill);
  color: var(--pv-muted);
}
.role-arrow {
  color: var(--pv-muted);
}
.check-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.check-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--pv-text);
  cursor: pointer;
}
.check-label {
  min-width: 0;
}
.opinion-ops {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tl-item {
  display: flex;
  gap: 12px;
}
.tl-dot {
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  margin-top: 4px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
}
.tl-body {
  min-width: 0;
}
.tl-action {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--pv-text);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.tl-comment {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.tl-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.side-empty {
  font-size: 12px;
  color: var(--pv-muted);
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
