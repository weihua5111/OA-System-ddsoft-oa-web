<script setup lang="ts">
// 20261226：需求追溯 FE-W04-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-H03 底稿编辑器（动态 id）。
// 底稿头信息 + 可编辑字段区（审计目标 / 程序执行记录 / 审计发现 / 结论，内存保存）；证据引用区跳证据详情；
// 编制 / 复核流转（保存草稿 → 提交复核 → 复核通过 / 退回）；复核意见时间线；支持添加审计记录行。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { REVIEW_STATUS_MAP, WP_CONCLUSION_MAP, WP_STATUS_MAP } from '../demo/ext/workpaper-ext';
import { c04Advice } from '../demo/ext/depth-C04';
import type { Evidence, Workpaper } from '../demo/ext/workpaper-ext';

defineOptions({ name: 'AuditWorkpaperEditor' });

const route = useRoute();
const router = useRouter();
const wpId = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const wp = ref<Workpaper | null>(null);
const evidences = ref<Evidence[]>([]);

const form = reactive({ objective: '', procedureRecord: '', findings: '', conclusionText: '' });
const newRecord = ref('');

type WpRecord = Workpaper['records'][number];

const recordColumns = [
  { title: '日期', key: 'date', width: 110, render: (r: WpRecord) => h('span', { class: 'mono' }, r.date) },
  { title: '记录人', key: 'operator', width: 100 },
  { title: '记录内容', key: 'content', minWidth: 200 }
];
const opinionModal = reactive({ show: false, saving: false, mode: 'approve' as 'approve' | 'reject', opinion: '' });
const saveSaving = ref(false);

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function workpaperMarkdown(): string {
  const w = wp.value;
  if (!w) return '';
  return [
    `# 审计工作底稿 ${w.name}`,
    '',
    `- 索引号：${w.indexNo} 编号：${w.code}`,
    `- 所属项目：${w.projectName} 业务循环：${w.cycle}`,
    `- 编制人：${w.preparer} 编制日期：${w.prepareDate}`,
    `- 复核人：${w.reviewer || '—'} 复核状态：${REVIEW_STATUS_MAP[w.reviewStatus]}`,
    `- 审计结论：${WP_CONCLUSION_MAP[w.conclusion]}`,
    '',
    '## 审计程序',
    w.procedure || '—',
    '',
    '## 审计目标',
    form.objective || '—',
    '',
    '## 审计程序执行记录',
    form.procedureRecord || '—',
    '',
    '## 审计发现',
    form.findings || '—',
    '',
    '## 审计结论',
    form.conclusionText || '—',
    '',
    '## 审计记录行',
    ...w.records.map(r => `- [${r.date}] ${r.operator}：${r.content}`),
    '',
    '## 复核流转',
    ...w.timeline.map(t => `- [${t.time}] ${t.actor} ${t.action}${t.opinion ? `：${t.opinion}` : ''}`)
  ].join('\n');
}

function exportMarkdown(): void {
  if (!wp.value) return;
  downloadBlob(`${wp.value.code}-${wp.value.name}.md`, workpaperMarkdown(), 'text/markdown;charset=utf-8');
  toastOk('已导出底稿 Markdown');
}

function exportWord(): void {
  const w = wp.value;
  if (!w) return;
  const rows = w.records
    .map(r => `<tr><td>${r.date}</td><td>${r.operator}</td><td>${r.content}</td></tr>`)
    .join('');
  const trails = w.timeline
    .map(t => `<li>[${t.time}] ${t.actor} ${t.action}${t.opinion ? `：${t.opinion}` : ''}</li>`)
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${w.name}</title>
<style>body{font-family:'SimSun',serif;font-size:11pt;line-height:1.7}h1{font-size:16pt;text-align:center}h2{font-size:13pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px;font-size:10pt}.meta{color:#444}</style>
</head><body>
<h1>审计工作底稿：${w.name}</h1>
<p class="meta">索引号：${w.indexNo} 编号：${w.code} 项目：${w.projectName} 循环：${w.cycle}<br/>编制：${w.preparer} ${w.prepareDate} 复核：${w.reviewer || '—'}（${REVIEW_STATUS_MAP[w.reviewStatus]}） 结论：${WP_CONCLUSION_MAP[w.conclusion]}</p>
<h2>一、审计程序</h2><p>${(w.procedure || '—').replace(/\n/g, '<br/>')}</p>
<h2>二、审计目标</h2><p>${(form.objective || '—').replace(/\n/g, '<br/>')}</p>
<h2>三、程序执行记录</h2><p>${(form.procedureRecord || '—').replace(/\n/g, '<br/>')}</p>
<h2>四、审计发现</h2><p>${(form.findings || '—').replace(/\n/g, '<br/>')}</p>
<h2>五、审计结论</h2><p>${(form.conclusionText || '—').replace(/\n/g, '<br/>')}</p>
<h2>六、审计记录行</h2>
<table><thead><tr><th>日期</th><th>记录人</th><th>内容</th></tr></thead><tbody>${rows || '<tr><td colspan="3">无</td></tr>'}</tbody></table>
<h2>七、复核流转</h2><ul>${trails || '<li>无</li>'}</ul>
</body></html>`;
  downloadBlob(`${w.code}-${w.name}.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('已导出底稿 Word（.doc）');
}

const readonly = computed(() => wp.value?.status === 'ARCHIVED');
const canReview = computed(() => wp.value?.reviewStatus === 'REVIEWING');

const evidenceRefs = computed(() => {
  if (!wp.value) return [];
  return evidences.value.filter(e => wp.value!.evidenceIds.includes(e.id));
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    wp.value = await workpaperApi.workpaper.get(wpId);
    form.objective = wp.value.objective;
    form.procedureRecord = wp.value.procedureRecord;
    form.findings = wp.value.findings;
    form.conclusionText = wp.value.conclusionText;
    const evPage = await workpaperApi.evidence.page({ pageNum: 1, pageSize: 500 });
    evidences.value = evPage.rows;
  } catch (e) {
    err.value = errText(e);
    wp.value = null;
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function saveDraft(): Promise<void> {
  if (!wp.value || saveSaving.value) return;
  saveSaving.value = true;
  try {
    await workpaperApi.workpaper.saveDraft(wp.value.id, { ...form });
    toastOk('草稿已保存');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    saveSaving.value = false;
  }
}

async function submitReview(): Promise<void> {
  if (!wp.value) return;
  try {
    await workpaperApi.workpaper.submitReview(wp.value.id);
    toastOk('已提交复核');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openOpinion(mode: 'approve' | 'reject'): void {
  opinionModal.mode = mode;
  opinionModal.opinion = '';
  opinionModal.show = true;
}

async function submitOpinion(): Promise<void> {
  if (!wp.value || opinionModal.saving) return;
  if (!opinionModal.opinion.trim()) {
    toastError('请填写复核意见');
    return;
  }
  opinionModal.saving = true;
  try {
    if (opinionModal.mode === 'approve') {
      await workpaperApi.workpaper.approve(wp.value.id, opinionModal.opinion.trim());
      toastOk('复核已通过，意见已写入流转记录');
    } else {
      await workpaperApi.workpaper.reject(wp.value.id, opinionModal.opinion.trim());
      toastOk('已退回编制人，退回意见已留痕');
    }
    opinionModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    opinionModal.saving = false;
  }
}

async function addRecord(): Promise<void> {
  if (!wp.value) return;
  if (!newRecord.value.trim()) {
    toastError('请填写记录内容');
    return;
  }
  try {
    await workpaperApi.workpaper.addRecord(wp.value.id, newRecord.value);
    newRecord.value = '';
    toastOk('审计记录已添加');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function reviewTagType(s: Workpaper['reviewStatus']): 'default' | 'info' | 'success' | 'warning' {
  if (s === 'REVIEWED') return 'success';
  if (s === 'REVIEWING') return 'info';
  if (s === 'RETURNED') return 'warning';
  return 'default';
}

// ---------------- 证据关联 / 解除 ----------------

const linkModal = reactive({ show: false, saving: false, evidenceId: null as string | null });

const linkableEvidence = computed(() => {
  if (!wp.value) return [];
  return evidences.value.filter(e => !wp.value!.evidenceIds.includes(e.id));
});

function openLink(): void {
  linkModal.evidenceId = null;
  linkModal.show = true;
}

async function submitLink(): Promise<void> {
  if (!wp.value) return;
  if (!linkModal.evidenceId) {
    toastError('请选择要关联的证据');
    return;
  }
  linkModal.saving = true;
  try {
    await workpaperApi.workpaper.linkEvidence(wp.value.id, linkModal.evidenceId);
    toastOk('证据已关联，操作已写入复核轨迹');
    linkModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    linkModal.saving = false;
  }
}

async function unlinkEvidence(e: Evidence): Promise<void> {
  if (!wp.value) return;
  try {
    await workpaperApi.workpaper.unlinkEvidence(wp.value.id, e.id);
    toastOk(`已解除与 ${e.code} 的关联（证据保留）`);
    await load();
  } catch (ex) {
    toastError(ex);
  }
}
</script>

<template>
  <AuditPage title="底稿编辑器" desc="底稿编制、证据引用与复核流转">
    <AiAdvice :advice="c04Advice('workpaper/editor')" page-key="workpaper/editor" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/workpaper/library')">返回底稿库</NButton>
      <NButton size="small" :disabled="!wp" @click="exportWord">导出 Word</NButton>
      <NButton size="small" :disabled="!wp" @click="exportMarkdown">导出 Markdown</NButton>
      <NButton size="small" :loading="saveSaving" :disabled="readonly" @click="saveDraft">保存草稿</NButton>
      <NPopconfirm
        v-if="!readonly && wp?.reviewStatus !== 'REVIEWING'"
        positive-text="提交"
        negative-text="取消"
        @positive-click="submitReview"
      >
        <template #trigger>
          <NButton size="small" type="primary">提交复核</NButton>
        </template>
        提交后底稿进入复核流程，复核通过前不可再编辑，确认提交？
      </NPopconfirm>
      <NButton v-else size="small" type="primary" disabled>提交复核</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" @click="load">重试</NButton>
      </div>

      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/workpaper/library')">返回底稿库</NButton>
        </div>
      </div>

      <div v-else-if="wp" class="profile">
        <section class="head-card">
          <div class="head-main">
            <div class="head-name">
              {{ wp.name }}
              <span class="head-code">{{ wp.code }}</span>
            </div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" :type="reviewTagType(wp.reviewStatus)">
                {{ REVIEW_STATUS_MAP[wp.reviewStatus] }}
              </NTag>
              <NTag size="small" :bordered="false" type="info">{{ WP_CONCLUSION_MAP[wp.conclusion] }}</NTag>
              <NTag size="small" :bordered="false" type="default">{{ WP_STATUS_MAP[wp.status] }}</NTag>
              <span>索引号：{{ wp.indexNo }}</span>
              <span>所属项目：{{ wp.projectName }}</span>
            </div>
          </div>
        </section>

        <div class="head-grid">
          <div>
            <label>审计程序</label>
            {{ wp.procedure }}
          </div>
          <div>
            <label>业务循环</label>
            {{ wp.cycle }}
          </div>
          <div>
            <label>编制人</label>
            {{ wp.preparer }}
          </div>
          <div>
            <label>编制日期</label>
            {{ wp.prepareDate }}
          </div>
          <div>
            <label>复核人</label>
            {{ wp.reviewer }}
          </div>
          <div>
            <label>关联证据</label>
            {{ evidenceRefs.length }} 份
          </div>
        </div>

        <div class="grid-2">
          <PanelCard title="底稿编制记录">
            <div class="form-block">
              <label>审计目标</label>
              <NInput v-model:value="form.objective" type="textarea" :rows="3" :disabled="readonly" />
            </div>
            <div class="form-block">
              <label>审计程序执行记录</label>
              <NInput v-model:value="form.procedureRecord" type="textarea" :rows="4" :disabled="readonly" />
            </div>
            <div class="form-block">
              <label>审计发现</label>
              <NInput v-model:value="form.findings" type="textarea" :rows="3" :disabled="readonly" />
            </div>
            <div class="form-block">
              <label>审计结论</label>
              <NInput v-model:value="form.conclusionText" type="textarea" :rows="3" :disabled="readonly" />
            </div>
          </PanelCard>

          <div class="side-col">
            <PanelCard
              title="证据引用"
            >
              <template #extra>
                <span class="pc-extra-wrap">
                  <span class="pc-extra-text">{{ evidenceRefs.length }} 份</span>
                  <NButton size="tiny" :disabled="readonly" @click="openLink">关联证据</NButton>
                </span>
              </template>
              <div v-if="evidenceRefs.length" class="ev-list">
                <div v-for="e in evidenceRefs" :key="e.id" class="ev-row">
                  <button class="ev-item" type="button" @click="router.push(`/audit/evidence/detail/${e.id}`)">
                    <span class="mono">{{ e.code }}</span>
                    <span class="ev-name">{{ e.name }}</span>
                  </button>
                  <NPopconfirm
                    v-if="!readonly"
                    @positive-click="unlinkEvidence(e)"
                  >
                    <template #trigger>
                      <NButton size="tiny" text type="error">解除</NButton>
                    </template>
                    解除该证据与本底稿的关联？证据本身不会被删除。
                  </NPopconfirm>
                </div>
              </div>
              <div v-else>
                <NEmpty description="暂无关联证据" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" :disabled="readonly" @click="openLink">关联证据</NButton>
                  </template>
                </NEmpty>
              </div>
            </PanelCard>

            <PanelCard title="复核流转">
              <div class="flow-actions">
                <NButton size="small" :disabled="!canReview" @click="openOpinion('approve')">复核通过</NButton>
                <NButton size="small" type="warning" :disabled="!canReview" @click="openOpinion('reject')">
                  退回编制人
                </NButton>
              </div>
              <div class="timeline">
                <template v-if="wp.timeline.length">
                  <div v-for="t in wp.timeline" :key="t.time + t.action" class="tl-item">
                    <div class="tl-head">
                      <span class="tl-action">{{ t.action }}</span>
                      <span class="tl-time">{{ t.time }}</span>
                    </div>
                    <div class="tl-meta">{{ t.actor }}</div>
                    <div class="tl-opinion">{{ t.opinion }}</div>
                  </div>
                </template>
                <NEmpty v-else description="暂无复核流转记录" size="small" />
              </div>
            </PanelCard>
          </div>
        </div>

        <PanelCard title="审计记录行" :extra="`${wp.records.length} 条`">
          <NDataTable
            class="dt"
            :columns="recordColumns"
            :data="wp.records"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: WpRecord) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无审计记录" size="small" />
            </template>
          </NDataTable>
          <div class="record-add">
            <NInput v-model:value="newRecord" size="small" placeholder="补充审计记录内容" :disabled="readonly" />
            <NButton size="small" type="primary" :disabled="readonly" @click="addRecord">添加记录</NButton>
          </div>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 复核意见弹窗 -->
    <NModal
      v-model:show="opinionModal.show"
      preset="card"
      :style="{ width: '520px' }"
      :title="opinionModal.mode === 'approve' ? '复核通过意见' : '退回意见'"
    >
      <div class="opinion-form">
        <label>
          复核意见
          <i>*</i>
        </label>
        <NInput v-model:value="opinionModal.opinion" type="textarea" :rows="4" placeholder="请填写复核结论与依据" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="opinionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="opinionModal.saving" @click="submitOpinion">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 关联证据 -->
    <NModal v-model:show="linkModal.show" preset="card" title="关联审计证据" style="width: 520px">
      <div class="link-form">
        <NSelect
          v-model:value="linkModal.evidenceId"
          filterable
          size="small"
          placeholder="选择尚未关联的证据（编号 / 名称）"
          :options="linkableEvidence.map(e => ({ label: `${e.code} · ${e.name}`, value: e.id }))"
        />
        <NEmpty v-if="!linkableEvidence.length" description="全部证据均已关联，或证据库暂无数据" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="linkModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="linkModal.saving" @click="submitLink">确认关联</NButton>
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
.head-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  font-size: 12px;
  color: var(--pv-text);
}
.head-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side-col > .pc {
  flex: 1 1 0;
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.form-block label,
.opinion-form label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-block label i,
.opinion-form label i {
  color: var(--pv-error);
  font-style: normal;
}
.ev-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ev-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  cursor: pointer;
  min-width: 0;
  text-align: left;
}
.ev-item:hover {
  border-color: var(--pv-primary);
  background: var(--pv-fill);
}
.ev-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--pv-text);
}
.empty-inline {
  font-size: 12px;
  color: var(--pv-muted);
}
.flow-actions {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-item {
  padding-left: 12px;
  border-left: 1px solid var(--pv-border-soft);
}
.tl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tl-action {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.tl-opinion {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.record-add {
  display: flex;
  gap: 12px;
  margin-top: 12px;
}
.record-add :first-child {
  flex: 1;
}
.opinion-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.ev-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ev-row .ev-item {
  flex: 1;
  min-width: 0;
}
.pc-extra-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.link-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
  .head-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
