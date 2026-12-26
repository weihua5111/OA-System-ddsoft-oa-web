<script setup lang="ts">
// 20261225-chenweihua：FE-W09-02 审计委员会工作报告。
// 左侧章节目录 + 中间章节内容编辑（标题 / 正文 / 数据块插入）+ 右侧议题与决议（新增议题、表决通过 / 否决）；
// 生成预览与导出为模拟操作。数据出口：insightCoreApi.committee。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NDrawer, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { insightCoreApi } from '../api/insight-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CommitteeChapter, CommitteeTopic } from '../demo/ext/insight-core';

defineOptions({ name: 'AuditInsightCommittee' });

const loading = ref(false);
const err = ref('');
const chapters = ref<CommitteeChapter[]>([]);
const topics = ref<CommitteeTopic[]>([]);
const activeId = ref('');

const draft = reactive({ title: '', content: '', dataBlock: '' });

const activeChapter = computed(() => chapters.value.find(c => c.id === activeId.value) || null);

const DATA_BLOCKS = [
  '年度计划完成率 86.5% · 已完成项目 23 / 计划 26',
  '发现问题 142 项 · 整改率 78.9% · 追回金额 3268.4 万元',
  '重大风险 9 项 · 重点领域 4 类',
  '计划项目 28 个 · 新增专项 5 个'
];

const blockModal = reactive({ show: false, picked: '' });
const topicModal = reactive({ show: false, saving: false, form: { title: '', proposer: '', dept: '', summary: '' } });
const previewModal = reactive({ show: false });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [ch, tp] = await Promise.all([insightCoreApi.committee.chapters(), insightCoreApi.committee.topics()]);
    chapters.value = ch;
    topics.value = tp;
    if (!activeId.value && ch.length) activeId.value = ch[0].id;
    fillDraft(activeChapter.value);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function fillDraft(ch?: CommitteeChapter | null): void {
  draft.title = ch?.title || '';
  draft.content = ch?.content || '';
  draft.dataBlock = ch?.dataBlock || '';
}

function selectChapter(id: string): void {
  activeId.value = id;
  fillDraft(chapters.value.find(c => c.id === id));
}

async function saveChapter(): Promise<void> {
  if (!activeChapter.value) return;
  if (!draft.title.trim()) {
    toastError('章节标题不能为空');
    return;
  }
  try {
    await insightCoreApi.committee.updateChapter(activeChapter.value.id, {
      title: draft.title.trim(),
      content: draft.content,
      dataBlock: draft.dataBlock || null
    });
    toastOk('章节已保存');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openBlockModal(): void {
  blockModal.picked = draft.dataBlock;
  blockModal.show = true;
}

function insertBlock(): void {
  draft.dataBlock = blockModal.picked;
  blockModal.show = false;
  toastOk('数据块已插入');
}

function openTopicModal(): void {
  topicModal.form = { title: '', proposer: '', dept: '', summary: '' };
  topicModal.show = true;
}

async function submitTopic(): Promise<void> {
  if (!topicModal.form.title.trim()) {
    toastError('议题标题不能为空');
    return;
  }
  topicModal.saving = true;
  try {
    await insightCoreApi.committee.createTopic(topicModal.form);
    toastOk('议题已提交，待表决');
    topicModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    topicModal.saving = false;
  }
}

async function vote(t: CommitteeTopic, decision: 'PASSED' | 'REJECTED'): Promise<void> {
  try {
    await insightCoreApi.committee.vote(t.id, decision);
    toastOk(decision === 'PASSED' ? '已表决通过' : '已表决否决');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function topicTagType(status: string): 'success' | 'warning' | 'error' | 'default' {
  if (status === 'PASSED') return 'success';
  if (status === 'REJECTED') return 'error';
  return 'warning';
}

function topicStatusText(status: string): string {
  if (status === 'PASSED') return '已通过';
  if (status === 'REJECTED') return '已否决';
  return '表决中';
}

function exportReport(): void {
  toastOk('报告已导出（模拟）');
}

onMounted(load);
</script>

<template>
  <AuditPage title="审计委员会工作报告" desc="报告章节编排、议题审议与决议登记，支持数据块插入与预览导出">
    <template #actions>
      <NButton size="small" @click="previewModal.show = true">生成预览</NButton>
      <NButton size="small" type="primary" @click="exportReport">导出</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="layout">
        <aside class="side">
          <div class="side-title">报告章节</div>
          <div
            v-for="c in chapters"
            :key="c.id"
            class="chapter-item"
            :class="{ active: c.id === activeId }"
            @click="selectChapter(c.id)"
          >
            <span class="chapter-no">{{ c.no }}</span>
            <span class="chapter-name">{{ c.title }}</span>
          </div>
        </aside>

        <section class="editor">
          <div v-if="activeChapter" class="panel">
            <div class="editor-head">
              <span class="panel-title">章节内容编辑</span>
              <NButton size="small" @click="openBlockModal">插入数据块</NButton>
            </div>
            <div class="form-grid">
              <div class="f-row span2">
                <label>章节标题</label>
                <NInput v-model:value="draft.title" size="small" maxlength="60" />
              </div>
              <div class="f-row span2">
                <label>正文内容</label>
                <NInput v-model:value="draft.content" type="textarea" size="small" :rows="8" />
              </div>
              <div class="f-row span2">
                <label>数据块</label>
                <NInput v-model:value="draft.dataBlock" size="small" placeholder="由数据块插入，可手动补充" />
              </div>
            </div>
            <div class="m-foot">
              <NButton size="small" type="primary" @click="saveChapter">保存章节</NButton>
            </div>
          </div>
          <div v-else class="panel empty-sm">请选择左侧章节</div>
        </section>

        <aside class="side-right">
          <div class="side-head">
            <span class="panel-title">议题与决议</span>
            <NButton size="small" type="primary" @click="openTopicModal">新增议题</NButton>
          </div>
          <div v-for="t in topics" :key="t.id" class="topic-card">
            <div class="topic-top">
              <NTag size="tiny" :bordered="false" :type="topicTagType(t.status)">{{ topicStatusText(t.status) }}</NTag>
              <span class="topic-date">{{ t.date }}</span>
            </div>
            <div class="topic-title">{{ t.title }}</div>
            <div class="topic-meta">提案人：{{ t.proposer }} · {{ t.dept }}</div>
            <div class="topic-summary">{{ t.summary }}</div>
            <div class="topic-votes">
              <span>赞成 {{ t.votesFor }}</span>
              <span>反对 {{ t.votesAgainst }}</span>
            </div>
            <div v-if="t.resolution" class="topic-resolution">{{ t.resolution }}</div>
            <div v-if="t.status === 'VOTING'" class="topic-ops">
              <NButton size="tiny" type="success" @click="vote(t, 'PASSED')">表决通过</NButton>
              <NPopconfirm @positive-click="vote(t, 'REJECTED')">
                <template #trigger>
                  <NButton size="tiny" type="error">表决否决</NButton>
                </template>
                确认否决该议题？
              </NPopconfirm>
            </div>
          </div>
        </aside>
      </div>
    </NSpin>

    <!-- 数据块选择 -->
    <NModal v-model:show="blockModal.show" preset="card" title="选择数据块" :style="{ width: '480px' }">
      <NSelect
        v-model:value="blockModal.picked"
        size="small"
        :options="DATA_BLOCKS.map(b => ({ label: b, value: b }))"
        placeholder="选择要插入的数据块"
      />
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="blockModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="insertBlock">插入</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增议题 -->
    <NModal v-model:show="topicModal.show" preset="card" title="新增议题" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            议题标题
            <i>*</i>
          </label>
          <NInput v-model:value="topicModal.form.title" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>提案人</label>
          <NInput v-model:value="topicModal.form.proposer" size="small" />
        </div>
        <div class="f-row">
          <label>所属部门</label>
          <NInput v-model:value="topicModal.form.dept" size="small" />
        </div>
        <div class="f-row span2">
          <label>议题说明</label>
          <NInput v-model:value="topicModal.form.summary" type="textarea" size="small" :rows="4" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="topicModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="topicModal.saving" @click="submitTopic">提交议题</NButton>
        </div>
      </template>
    </NModal>

    <!-- 报告预览 -->
    <!-- 20261226-chenweihua：抽屉内容四周留 12px 内边距（通过 contentStyle 作用于 .n-drawer-content-wrapper，仅本抽屉生效） -->
    <NDrawer v-model:show="previewModal.show" :width="620" placement="right" :content-style="{ padding: '12px' }">
      <div class="d-head">
        <div class="d-name">审计委员会工作报告（预览）</div>
        <div class="d-meta">共 {{ chapters.length }} 个章节 · {{ topics.length }} 项议题</div>
      </div>
      <div v-for="c in chapters" :key="c.id" class="preview-block">
        <div class="preview-chapter">{{ c.no }}、{{ c.title }}</div>
        <p>{{ c.content }}</p>
        <div v-if="c.dataBlock" class="preview-block-tag">{{ c.dataBlock }}</div>
      </div>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: start;
  min-width: 0;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.side-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.chapter-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  cursor: pointer;
  font-size: 12px;
  min-width: 0;
}
.chapter-item.active {
  border-color: var(--pv-primary);
  background: var(--pv-fill);
}
.chapter-no {
  flex: 0 0 auto;
  color: var(--pv-muted);
}
.chapter-name {
  min-width: 0;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.editor {
  min-width: 0;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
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
  margin-top: 16px;
}
.side-right {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.topic-card {
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.topic-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.topic-date {
  font-size: 11px;
  color: var(--pv-muted);
}
.topic-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.topic-meta,
.topic-summary {
  font-size: 12px;
  color: var(--pv-muted);
}
.topic-summary {
  line-height: 1.5;
}
.topic-votes {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.topic-resolution {
  padding: 8px 12px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.topic-ops {
  display: flex;
  gap: 8px;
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
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.preview-block {
  margin-bottom: 16px;
}
.preview-chapter {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.preview-block p {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
  white-space: pre-wrap;
}
.preview-block-tag {
  margin-top: 6px;
  display: inline-block;
  padding: 4px 10px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-muted);
}
.empty-sm {
  padding: 20px;
  text-align: center;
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
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
