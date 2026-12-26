<script setup lang="ts">
// 20261225-chenweihua：G2-审计报告编辑器（动态 id）。
// 左侧章节导航，右侧分节可编辑内容；字数统计、发现引用清单、保存草稿、提交审核、模拟导出。
import { computed, defineOptions, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { REPORT_STATUS_MAP } from '../demo/ext/finding-report';
import type { AuditReport } from '../demo/ext/finding-report';

defineOptions({ name: 'AuditReportEditor' });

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

onMounted(load);

function selectSection(key: string): void {
  activeKey.value = key;
}

async function saveDraft(): Promise<void> {
  if (!report.value) return;
  try {
    await Promise.all(
      report.value.sections.map(s =>
        findingReportApi.report.saveSection(report.value!.id, s.key, draft.value[s.key] || '')
      )
    );
    await findingReportApi.report.saveDraft(report.value.id);
    toastOk('草稿已保存');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function submitReview(): Promise<void> {
  if (!report.value) return;
  try {
    await findingReportApi.report.submitReview(report.value.id);
    toastOk('已提交内部审核');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportMock(): void {
  toastOk('已模拟导出报告 PDF（内存）');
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
    <template #actions>
      <NButton size="small" @click="router.push('/audit/report/list')">返回报告列表</NButton>
      <NButton size="small" @click="exportMock">模拟导出</NButton>
      <NButton size="small" @click="saveDraft">保存草稿</NButton>
      <NButton
        size="small"
        type="primary"
        :disabled="report?.status === 'ARCHIVED' || report?.status === 'ISSUED'"
        @click="submitReview"
      >
        提交审核
      </NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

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
            <div class="side-title">关联发现（{{ findings.length }}）</div>
            <button v-for="f in findings" :key="f" class="side-link" @click="goFinding(f)">{{ f }}</button>
            <div v-if="!findings.length"><NEmpty description="暂无关联发现" size="small" /></div>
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
.editor {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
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
.side-title {
  font-size: 12px;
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
@media (max-width: 1280px) {
  .editor {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
