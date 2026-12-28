<script setup lang="ts">
// 20261225-chenweihua：FE-H08 审计证据详情（动态 id）。
// 基本信息 / 来源与取得方式 / 描述与证明事项 / 关联发现与关联底稿（跳编辑器）/ 附件清单 / 证据链时间线 / 保管信息；
// 编辑描述、补充附件（内存）、确认入库、退回；返回列表。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { EVIDENCE_LEVEL_MAP, EVIDENCE_STATUS_MAP, EVIDENCE_TYPE_MAP } from '../demo/ext/workpaper-ext';
import { c04Advice } from '../demo/ext/depth-C04';
import type { Evidence } from '../demo/ext/workpaper-ext';

defineOptions({ name: 'AuditEvidenceDetail' });

const route = useRoute();
const router = useRouter();
const evId = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const evidence = ref<Evidence | null>(null);

const editModal = reactive({ show: false, saving: false, description: '', matter: '', sourceMethod: '' });
const attachModal = reactive({ show: false, saving: false, name: '' });
const returnModal = reactive({ show: false, saving: false, opinion: '' });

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

function exportJson(): void {
  if (!evidence.value) return;
  downloadBlob(`${evidence.value.code}-证据.json`, JSON.stringify(evidence.value, null, 2), 'application/json;charset=utf-8');
  toastOk('已导出证据档案 JSON');
}

function exportMarkdown(): void {
  const e = evidence.value;
  if (!e) return;
  const md = [
    `# 审计证据 ${e.name}`,
    '',
    `- 证据编号：${e.code}`,
    `- 类型：${EVIDENCE_TYPE_MAP[e.type]} 证明力：${EVIDENCE_LEVEL_MAP[e.level]} 状态：${EVIDENCE_STATUS_MAP[e.status]}`,
    `- 所属项目：${e.projectName} 关联底稿：${e.workpaperId || '—'}`,
    `- 来源单位：${e.sourceUnit} 收集人：${e.collector} 收集日期：${e.collectDate}`,
    `- 取得方式：${e.sourceMethod || '—'} 保管信息：${e.custody || '—'}`,
    '',
    '## 证明事项',
    e.matter || '—',
    '',
    '## 证据描述',
    e.description || '—',
    '',
    '## 附件清单',
    ...e.attachments.map(a => `- ${a.name}（${a.size}，${a.time}）`),
    '',
    '## 证据链时间线',
    ...e.chain.map(c => `- [${c.time}] ${c.actor} ${c.action}`)
  ].join('\n');
  downloadBlob(`${e.code}-证据.md`, md, 'text/markdown;charset=utf-8');
  toastOk('已导出证据档案 Markdown');
}

const readonly = computed(() => evidence.value?.status === 'ARCHIVED');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    evidence.value = await workpaperApi.evidence.get(evId);
  } catch (e) {
    err.value = errText(e);
    evidence.value = null;
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openEdit(): void {
  if (!evidence.value) return;
  editModal.description = evidence.value.description;
  editModal.matter = evidence.value.matter;
  editModal.sourceMethod = evidence.value.sourceMethod;
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!evidence.value || editModal.saving) return;
  editModal.saving = true;
  try {
    await workpaperApi.evidence.update(evidence.value.id, {
      description: editModal.description.trim(),
      matter: editModal.matter.trim(),
      sourceMethod: editModal.sourceMethod.trim()
    });
    toastOk('证据信息已更新');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

function openAttach(): void {
  attachModal.name = '';
  attachModal.show = true;
}

async function submitAttach(): Promise<void> {
  if (!evidence.value || attachModal.saving) return;
  if (!attachModal.name.trim()) {
    toastError('请填写附件文件名');
    return;
  }
  attachModal.saving = true;
  try {
    await workpaperApi.evidence.addAttachment(evidence.value.id, attachModal.name.trim());
    toastOk('附件已补充并写入证据链');
    attachModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    attachModal.saving = false;
  }
}

async function confirmStore(): Promise<void> {
  if (!evidence.value) return;
  try {
    await workpaperApi.evidence.confirm(evidence.value.id);
    toastOk('已确认入库');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openReturn(): void {
  returnModal.opinion = '';
  returnModal.show = true;
}

async function submitReturn(): Promise<void> {
  if (!evidence.value || returnModal.saving) return;
  if (!returnModal.opinion.trim()) {
    toastError('请填写退回原因');
    return;
  }
  returnModal.saving = true;
  try {
    await workpaperApi.evidence.return(evidence.value.id, returnModal.opinion.trim());
    toastOk('证据已退回，退回原因已留痕');
    returnModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    returnModal.saving = false;
  }
}

function statusTagType(s: Evidence['status']): 'default' | 'success' | 'warning' | 'info' | 'error' {
  if (s === 'STORED') return 'success';
  if (s === 'PENDING') return 'warning';
  if (s === 'ARCHIVED') return 'info';
  return 'error';
}

type AttachmentRow = Evidence['attachments'][number];

const attachmentColumns = [
  {
    title: '附件名称',
    key: 'name',
    minWidth: 200,
    render: (a: AttachmentRow) => h('div', { class: 'ellipsis', title: a.name }, a.name)
  },
  { title: '大小', key: 'size', width: 90, render: (a: AttachmentRow) => h('span', { class: 'num' }, a.size) },
  { title: '上传时间', key: 'time', width: 150, render: (a: AttachmentRow) => h('span', { class: 'mono' }, a.time) },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (a: AttachmentRow, index: number) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeAttachment(index) },
        {
          trigger: () =>
            h(NButton, { text: true, type: 'error', size: 'tiny', disabled: readonly.value }, () => '移除'),
          default: () => `确认移除附件「${a.name}」？移除操作会写入证据链。`
        }
      )
  }
];

async function removeAttachment(index: number): Promise<void> {
  if (!evidence.value) return;
  try {
    await workpaperApi.evidence.removeAttachment(evidence.value.id, index);
    toastOk('附件已移除，操作已写入证据链');
    await load();
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage title="审计证据详情" desc="证据来源、证明事项、关联底稿与附件、证据链留痕">
    <AiAdvice :advice="c04Advice('evidence/detail')" page-key="evidence/detail" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/evidence/list')">返回证据库</NButton>
      <NButton size="small" :disabled="!evidence" @click="exportMarkdown">导出 MD</NButton>
      <NButton size="small" :disabled="!evidence" @click="exportJson">导出 JSON</NButton>
      <NButton size="small" :disabled="readonly" @click="openEdit">编辑描述</NButton>
      <NButton size="small" :disabled="readonly" @click="openAttach">补充附件</NButton>
      <NPopconfirm
        v-if="evidence?.status === 'PENDING'"
        positive-text="确认入库"
        negative-text="取消"
        @positive-click="confirmStore"
      >
        <template #trigger>
          <NButton size="small" type="primary">确认入库</NButton>
        </template>
        确认证据审核通过并入库？入库动作将写入证据链时间线。
      </NPopconfirm>
      <NButton
        v-if="evidence && evidence.status !== 'ARCHIVED' && evidence.status !== 'RETURNED'"
        size="small"
        type="warning"
        @click="openReturn"
      >
        退回
      </NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" @click="load">重试</NButton>
      </div>

      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" size="small" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/evidence/list')">返回证据库</NButton>
        </div>
      </div>

      <div v-else-if="evidence" class="profile">
        <section class="head-card">
          <div class="head-main">
            <div class="head-name">
              {{ evidence.name }}
              <span class="head-code">{{ evidence.code }}</span>
            </div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" :type="statusTagType(evidence.status)">
                {{ EVIDENCE_STATUS_MAP[evidence.status] }}
              </NTag>
              <NTag size="small" :bordered="false" type="info">{{ EVIDENCE_TYPE_MAP[evidence.type] }}</NTag>
              <NTag size="small" :bordered="false" type="default">证明力 {{ EVIDENCE_LEVEL_MAP[evidence.level] }}</NTag>
              <span>收集日期：{{ evidence.collectDate }}</span>
            </div>
          </div>
        </section>

        <div class="grid-2">
          <PanelCard title="基本信息">
            <div class="d-grid">
              <div>
                <label>所属项目</label>
                {{ evidence.projectName }}
              </div>
              <div>
                <label>来源单位</label>
                {{ evidence.sourceUnit }}
              </div>
              <div>
                <label>收集人</label>
                {{ evidence.collector }}
              </div>
              <div>
                <label>取得方式</label>
                {{ evidence.sourceMethod }}
              </div>
              <div>
                <label>证明力评分</label>
                <span class="score-line">
                  充分性 {{ evidence.scores.sufficiency }} · 相关性 {{ evidence.scores.relevance }} · 可靠性
                  {{ evidence.scores.reliability }}
                </span>
              </div>
              <div>
                <label>保管信息</label>
                {{ evidence.custody }}
              </div>
            </div>
          </PanelCard>

          <PanelCard title="证明事项与描述">
            <div class="d-block">
              <label>证明事项</label>
              <p>{{ evidence.matter || '-' }}</p>
            </div>
            <div class="d-block">
              <label>证据描述</label>
              <p>{{ evidence.description || '-' }}</p>
            </div>
          </PanelCard>
        </div>

        <div class="grid-2">
          <PanelCard title="关联发现与底稿">
            <div class="rel-block">
              <label>关联发现（FD）</label>
              <div v-if="evidence.findingIds.length" class="rel-chips">
                <NTag v-for="f in evidence.findingIds" :key="f" size="small" :bordered="false" type="warning">
                  {{ f }}
                </NTag>
              </div>
              <div v-else><NEmpty description="暂无关联发现" size="small" /></div>
            </div>
            <div class="rel-block">
              <label>关联底稿</label>
              <button
                v-if="evidence.workpaperId"
                class="link"
                @click="router.push(`/audit/workpaper/editor/${evidence.workpaperId}`)"
              >
                {{ evidence.workpaperId }}
              </button>
              <div v-else><NEmpty description="暂无关联底稿" size="small" /></div>
            </div>
          </PanelCard>

          <PanelCard title="附件清单" :extra="`${evidence.attachments.length} 个附件`">
            <NDataTable
              class="dt"
              :columns="attachmentColumns"
              :data="evidence.attachments"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(a: AttachmentRow) => a.name"
            >
              <template #empty>
                <NEmpty description="暂无附件" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
        </div>

        <PanelCard title="证据链时间线">
          <div class="timeline">
            <div v-for="c in evidence.chain" :key="c.time + c.action" class="tl-item">
              <div class="tl-head">
                <span class="tl-action">{{ c.action }}</span>
                <span class="tl-time">{{ c.time }}</span>
              </div>
              <div class="tl-meta">{{ c.actor }}</div>
            </div>
            <NEmpty v-if="!evidence.chain.length" description="暂无证据链记录" size="small" />
          </div>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 编辑描述 -->
    <NDrawer v-model:show="editModal.show" :width="560" placement="right">
      <NDrawerContent title="编辑证据信息" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>取得方式</label>
            <NInput v-model:value="editModal.sourceMethod" size="small" />
          </div>
          <div class="f-row span2">
            <label>证明事项</label>
            <NInput v-model:value="editModal.matter" type="textarea" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>证据描述</label>
            <NInput v-model:value="editModal.description" type="textarea" :rows="4" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="editModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 补充附件 -->
    <NDrawer v-model:show="attachModal.show" :width="520" placement="right">
      <NDrawerContent title="补充附件" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              附件文件名
              <i>*</i>
            </label>
            <NInput v-model:value="attachModal.name" size="small" placeholder="如：EVD-2026-01-补充凭证.pdf" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="attachModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="attachModal.saving" @click="submitAttach">添加附件</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 退回原因 -->
    <NDrawer v-model:show="returnModal.show" :width="520" placement="right">
      <NDrawerContent title="退回证据" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              退回原因
              <i>*</i>
            </label>
            <NInput
              v-model:value="returnModal.opinion"
              type="textarea"
              :rows="4"
              placeholder="材料缺失、相关性不足或需补充原件等"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="returnModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="returnModal.saving" @click="submitReturn">确认退回</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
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
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.score-line {
  font-variant-numeric: tabular-nums;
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
.rel-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.rel-block:last-child {
  margin-bottom: 0;
}
.rel-block label {
  display: block;
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.rel-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.empty-inline {
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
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
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.ellipsis,
.dt :deep(.ellipsis) {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
}
.link:hover {
  text-decoration: underline;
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
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
