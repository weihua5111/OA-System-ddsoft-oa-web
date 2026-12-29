<script setup lang="ts">
// 20261225-chenweihua：G2-审计报告编辑器（动态 id）。
// 左侧章节导航，右侧分节可编辑内容；字数统计、发现引用清单、保存草稿、提交审核、真实 Word/Markdown 导出。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { REPORT_STATUS_MAP } from '../demo/ext/finding-report';
import type { AuditReport, Finding } from '../demo/ext/finding-report';
import { c05Advice } from '../demo/ext/depth-C05';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import { escapeHtml } from '@/utils/sanitizeHtml';
import { openPrintWindow } from '@/utils/printHtml';

defineOptions({ name: 'AuditReportEditor' });

const aiAdvice = c05Advice('report/editor');

interface TrailEntry {
  time: string;
  action: string;
  opinion: string;
}

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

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

const route = useRoute();
const router = useRouter();
const reportId = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const report = ref<AuditReport | null>(null);
const activeKey = ref('overview');
const draft = ref<Record<string, string>>({});

const wordCount = computed(() => {
  const text = Object.values(draft.value).join('');
  return text.replace(/\s/g, '').length;
});

const activeSection = computed(() => report.value?.sections.find(s => s.key === activeKey.value));

const findings = computed(() => report.value?.findingRefs || []);

// ---------------- 报告-发现关联维护 ----------------

const findingOptions = ref<Finding[]>([]);
const linkModal = reactive({ show: false, saving: false, findingId: null as string | null });
const linkable = computed(() =>
  findingOptions.value
    .filter(f => !findings.value.includes(f.id))
    .map(f => ({ label: `${f.id} ${f.title}`, value: f.id }))
);

async function loadFindingOptions(): Promise<void> {
  try {
    const page = await findingReportApi.finding.page({ pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    findingOptions.value = page.rows || [];
  } catch {
    findingOptions.value = [];
  }
}

function findingTitle(id: string): string {
  return findingOptions.value.find(f => f.id === id)?.title || '';
}

function openLink(): void {
  linkModal.findingId = null;
  linkModal.show = true;
}

async function submitLink(): Promise<void> {
  if (!report.value || !linkModal.findingId) {
    toastError('请选择要关联的审计发现');
    return;
  }
  linkModal.saving = true;
  try {
    await findingReportApi.report.linkFinding(report.value.id, linkModal.findingId, true);
    toastOk('发现已关联到报告');
    linkModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    linkModal.saving = false;
  }
}

async function unlinkFinding(findingId: string): Promise<void> {
  if (!report.value) return;
  try {
    await findingReportApi.report.linkFinding(report.value.id, findingId, false);
    toastOk('已解除发现关联');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    const r = await findingReportApi.report.get(reportId);
    report.value = r;
    const draftMap: Record<string, string> = {};
    r.sections.forEach(s => {
      draftMap[s.key] = s.content;
    });
    draft.value = draftMap;
  } catch (e) {
    err.value = errText(e);
    report.value = null;
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
  loadFindingOptions();
});

function selectSection(key: string): void {
  activeKey.value = key;
}

const saving = ref(false);
const trail = ref<TrailEntry[]>([]);

async function persistSections(): Promise<void> {
  if (!report.value) return;
  await Promise.all(
    report.value.sections.map(s =>
      findingReportApi.report.saveSection(report.value!.id, s.key, draft.value[s.key] || '')
    )
  );
  await findingReportApi.report.saveDraft(report.value.id);
}

async function saveDraft(): Promise<void> {
  if (!report.value || saving.value) return;
  saving.value = true;
  try {
    await persistSections();
    toastOk('草稿已保存');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    saving.value = false;
  }
}

const submitModal = reactive({ show: false, saving: false, opinion: '' });

function openSubmit(): void {
  submitModal.opinion = '';
  submitModal.show = true;
}

async function confirmSubmit(): Promise<void> {
  if (!report.value) return;
  if (!submitModal.opinion.trim()) {
    toastError('请填写提交说明');
    return;
  }
  submitModal.saving = true;
  try {
    // 提交前先持久化当前编辑内容，避免未保存章节丢失
    await persistSections();
    await findingReportApi.report.submitReview(report.value.id);
    trail.value.unshift({ time: nowText(), action: '提交内部审核', opinion: submitModal.opinion.trim() });
    toastOk('已提交内部审核，提交说明已留痕');
    submitModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    submitModal.saving = false;
  }
}

// ---------------- 真实导出：Word HTML .doc / Markdown / 打印 PDF ----------------

function sectionText(): Array<{ title: string; content: string }> {
  if (!report.value) return [];
  return report.value.sections.map(s => ({ title: s.title, content: draft.value[s.key] ?? s.content ?? '' }));
}

function reportMarkdown(): string {
  const r = report.value;
  if (!r) return '';
  const lines = [
    `# ${r.title}`,
    '',
    `- 报告编号：${r.id}`,
    `- 状态：${REPORT_STATUS_MAP[r.status]}`,
    `- 关联发现：${(r.findingRefs || []).join('、') || '无'}`,
    '',
    ...sectionText().flatMap(s => [`## ${s.title}`, s.content || '—', ''])
  ];
  return lines.join('\n');
}

function exportMarkdown(): void {
  if (!report.value) return;
  downloadBlob(`${report.value.id}-${report.value.title}.md`, reportMarkdown(), 'text/markdown;charset=utf-8');
  toastOk('已导出 Markdown 报告');
}

function buildExportHtml(r: AuditReport, mode: 'word' | 'print'): string {
  const title = escapeHtml(r.title);
  const meta = `编号：${escapeHtml(r.id)}　状态：${escapeHtml(REPORT_STATUS_MAP[r.status] ?? r.status)}　关联发现：${(r.findingRefs || []).length} 项`;
  const body = sectionText()
    .map(
      s =>
        `<h2>${escapeHtml(s.title)}</h2><p>${escapeHtml(s.content || '—').replace(/\n/g, '<br/>')}</p>`
    )
    .join('');
  if (mode === 'word') {
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:'SimSun',serif;font-size:12pt;line-height:1.8}h1{font-size:18pt;text-align:center}h2{font-size:14pt;margin-top:18px}.meta{text-align:center;color:#555}</style>
</head><body>
<h1>${title}</h1>
<p class="meta">${meta}</p>
${body}
</body></html>`;
  }
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:'SimSun',serif;font-size:12pt;line-height:1.8;max-width:760px;margin:24px auto;padding:0 24px;color:#111}h1{font-size:18pt;text-align:center}h2{font-size:14pt;margin-top:18px}.meta{text-align:center;color:#555;font-size:10pt}@media print{body{margin:0}}</style>
</head><body><h1>${title}</h1><p class="meta">${meta}</p>
${body}
</body></html>`;
}

function exportWord(): void {
  const r = report.value;
  if (!r) return;
  const html = buildExportHtml(r, 'word');
  downloadBlob(`${r.id}-${r.title}.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('已导出 Word 报告（.doc）');
}

function printPdf(): void {
  const r = report.value;
  if (!r) return;
  if (!openPrintWindow(buildExportHtml(r, 'print'))) {
    toastError('浏览器拦截了打印窗口，请允许弹出窗口后重试');
  }
}

function goFinding(id: string): void {
  router.push(`/audit/finding/detail/${id}`);
}
</script>

<template>
  <AuditPage
    :title="report ? report.title : '报告编辑器'"
    desc="按章节撰写报告正文，关联审计发现；保存草稿后提交三级复核"
  >
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="report/editor" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/report/list')">返回报告列表</NButton>
      <NButton size="small" @click="exportWord">导出 Word</NButton>
      <NButton size="small" @click="exportMarkdown">导出 Markdown</NButton>
      <NButton size="small" @click="printPdf">打印 / PDF</NButton>
      <NButton size="small" :loading="saving" @click="saveDraft">保存草稿</NButton>
      <NButton
        size="small"
        type="primary"
        :disabled="report?.status === 'ARCHIVED' || report?.status === 'ISSUED'"
        @click="openSubmit"
      >
        提交审核
      </NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" text @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/report/list')">返回报告列表</NButton>
        </div>
      </div>

      <div v-else-if="report" class="editor">
        <aside class="nav-panel">
          <div class="nav-head">
            <span class="mono">{{ report.id }}</span>
            <NTag size="tiny" :bordered="false">{{ REPORT_STATUS_MAP[report.status] }}</NTag>
          </div>
          <div class="nav-list">
            <button
              v-for="s in report.sections"
              :key="s.key"
              class="nav-item"
              :class="{ active: activeKey === s.key }"
              @click="selectSection(s.key)"
            >
              {{ s.title }}
            </button>
          </div>
          <div class="nav-side">
            <div class="side-head">
              <span class="side-title">关联发现（{{ findings.length }}）</span>
              <NButton
                v-if="report.status !== 'ISSUED' && report.status !== 'ARCHIVED'"
                size="tiny"
                type="primary"
                text
                @click="openLink"
              >
                关联
              </NButton>
            </div>
            <div v-for="f in findings" :key="f" class="side-finding">
              <button class="side-link" :title="findingTitle(f)" @click="goFinding(f)">
                {{ f }}
                <span v-if="findingTitle(f)" class="side-finding-title">{{ findingTitle(f) }}</span>
              </button>
              <NPopconfirm
                v-if="report.status !== 'ISSUED' && report.status !== 'ARCHIVED'"
                @positive-click="unlinkFinding(f)"
              >
                <template #trigger>
                  <NButton size="tiny" text type="error">解除</NButton>
                </template>
                解除该发现与本报告的引用关联？
              </NPopconfirm>
            </div>
            <div v-if="!findings.length">
              <NEmpty description="暂无关联发现" size="small">
                <template #extra>
                  <NButton
                    v-if="report.status !== 'ISSUED' && report.status !== 'ARCHIVED'"
                    size="tiny"
                    type="primary"
                    @click="openLink"
                  >
                    关联发现
                  </NButton>
                </template>
              </NEmpty>
            </div>
          </div>
        </aside>

        <section class="content-panel">
          <div v-if="activeSection" class="content-head">
            <div class="content-title">{{ activeSection.title }}</div>
            <div class="content-meta">
              当前正文字数：{{ wordCount }} 字 · 章节字数：{{ (draft[activeKey] || '').replace(/\s/g, '').length }}
            </div>
          </div>
          <NInput
            v-model:value="draft[activeKey]"
            type="textarea"
            :rows="16"
            size="small"
            placeholder="撰写本节内容…"
            class="content-editor"
          />
        </section>
      </div>

      <div v-if="trail.length" class="trail-panel">
        <div class="trail-title">操作留痕（本次会话）</div>
        <div v-for="(t, i) in trail" :key="i" class="trail-row">
          <span class="trail-time mono">{{ t.time }}</span>
          <NTag size="tiny" :bordered="false" type="info">{{ t.action }}</NTag>
          <span class="trail-opinion">{{ t.opinion }}</span>
        </div>
      </div>
    </NSpin>

    <NModal v-model:show="submitModal.show" preset="card" title="提交报告审核" style="width: 520px">
      <div class="submit-form">
        <label>
          提交说明
          <i>*</i>
        </label>
        <NInput
          v-model:value="submitModal.opinion"
          type="textarea"
          size="small"
          :rows="4"
          placeholder="提交前将自动保存全部章节；说明将随报告进入三级复核"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="submitModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="submitModal.saving" @click="confirmSubmit">确认提交</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="linkModal.show" preset="card" title="关联审计发现" style="width: 520px">
      <NSelect
        v-model:value="linkModal.findingId"
        size="small"
        filterable
        placeholder="选择审计发现（编号 + 标题）"
        :options="linkable"
      />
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
.editor {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
  min-width: 0;
}
.nav-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.nav-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nav-item {
  padding: 8px 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  text-align: left;
  font-size: 13px;
  color: var(--pv-text-2);
  cursor: pointer;
}
.nav-item:hover {
  background: var(--pv-fill);
}
.nav-item.active {
  background: var(--pv-primary-softer);
  color: var(--pv-primary);
  font-weight: 600;
}
.nav-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.side-title {
  font-size: 12px;
  color: var(--pv-muted);
}
.side-finding {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.side-finding .side-link {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.side-finding-title {
  color: var(--pv-muted);
}
.side-link {
  padding: 6px 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  text-align: left;
  font-size: 12px;
  color: var(--pv-primary);
  cursor: pointer;
}
.side-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.content-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.content-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.content-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.content-meta {
  font-size: 12px;
  color: var(--pv-muted);
}
.content-editor {
  min-width: 0;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.trail-panel {
  margin-top: 16px;
  padding: 14px 18px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.trail-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 10px;
}
.trail-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  font-size: 12px;
  border-bottom: 1px dashed var(--pv-border-soft);
}
.trail-row:last-child {
  border-bottom: 0;
}
.trail-time {
  color: var(--pv-muted);
  white-space: nowrap;
}
.trail-opinion {
  color: var(--pv-text-2);
  min-width: 0;
}
.submit-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.submit-form label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .editor {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
