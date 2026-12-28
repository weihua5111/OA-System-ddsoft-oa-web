<script setup lang="ts">
// 20261225-chenweihua：FE-W09-02 审计委员会工作报告（20261226 生产级收口）。
// 左侧章节目录 + 中间章节编辑（动态数据块插入 / 编辑 / 删除）+ 右侧议题治理（委员名单、应到实到、
// 委员表决明细、通过 / 驳回 / 暂缓、操作人与时间线留痕）；预览与 Word / Markdown / 打印 PDF 导出
// 共用同一份报告模型，草稿修改实时反映到预览，保存后状态与时间清晰。
// 数据出口：演示态直接走 ../demo/ext/insight-core 内存库（含委员会扩展能力），读接口保留 insightCoreApi 口径。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import {
  type DropdownOption,
  NButton,
  NCheckbox,
  NDropdown,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpin,
  NTag,
  type SelectOption
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import {
  committeeAddExportLog,
  committeeBlockOptions,
  committeeBuildBlock,
  committeeChapters,
  committeeExportLogs,
  committeeMembers,
  committeeReportMeta,
  committeeSaveReportMeta,
  committeeTopicCreate,
  committeeTopicDecide,
  committeeTopicResume,
  committeeTopics,
  committeeUpdateChapter,
  nowDateTime,
  todayDate
} from '../demo/ext/insight-core';
import type {
  CommitteeBlock,
  CommitteeChapter,
  CommitteeExportLog,
  CommitteeMember,
  CommitteeReportMeta,
  CommitteeTopic,
  TopicBallot,
  TopicStatus,
  VoteChoice
} from '../demo/ext/insight-core';
import { errText, toastError, toastOk } from '../feedback';
import {
  type CommitteeReportModel,
  TOPIC_STATUS_TEXT,
  VOTE_CHOICE_TEXT,
  downloadReportDocx,
  downloadReportMarkdown,
  downloadReportWord,
  printReport
} from './committee-export';
import { getOperator, setOperator } from './insight-common';

defineOptions({ name: 'AuditInsightCommittee' });

function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

// 弹窗宽度统一走脚本常量，避免模板内静态样式字面量
const MODAL_STYLE = {
  w440: { width: '440px' },
  w560: { width: '560px' },
  w620: { width: '620px' },
  w680: { width: '680px' },
  w720: { width: '720px' }
} as const;

const loading = ref(false);
const err = ref('');
const meta = ref<CommitteeReportMeta | null>(null);
const members = ref<CommitteeMember[]>([]);
const chapters = ref<CommitteeChapter[]>([]);
const topics = ref<CommitteeTopic[]>([]);
const exportLogs = ref<CommitteeExportLog[]>([]);
const activeId = ref('');
const operator = ref(getOperator());

const draft = reactive<{ title: string; content: string; blocks: CommitteeBlock[] }>({
  title: '',
  content: '',
  blocks: []
});
const savedSnapshot = ref('');

const activeChapter = computed(() => chapters.value.find(c => c.id === activeId.value) || null);
const dirty = computed(
  () =>
    Boolean(activeChapter.value) &&
    JSON.stringify({ title: draft.title, content: draft.content, blocks: draft.blocks }) !== savedSnapshot.value
);

// ---------------- 数据加载 ----------------

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    meta.value = committeeReportMeta();
    members.value = committeeMembers();
    chapters.value = committeeChapters();
    topics.value = committeeTopics();
    exportLogs.value = committeeExportLogs();
    if (!activeId.value && chapters.value.length) activeId.value = chapters.value[0].id;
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
  draft.blocks = ch ? cloneJson(ch.blocks || []) : [];
  savedSnapshot.value = JSON.stringify({ title: draft.title, content: draft.content, blocks: draft.blocks });
}

function onOperatorChange(v: string): void {
  operator.value = v;
  setOperator(v);
}

// ---------------- 章节切换（未保存确认） ----------------

const switchConfirm = reactive({ show: false, pendingId: '' });

function requestSelectChapter(id: string): void {
  if (id === activeId.value) return;
  if (dirty.value) {
    switchConfirm.pendingId = id;
    switchConfirm.show = true;
    return;
  }
  selectChapter(id);
}

function selectChapter(id: string): void {
  activeId.value = id;
  fillDraft(chapters.value.find(c => c.id === id));
}

async function saveAndSwitch(): Promise<void> {
  const ok = await saveChapter();
  if (ok) {
    switchConfirm.show = false;
    selectChapter(switchConfirm.pendingId);
  }
}

function discardAndSwitch(): void {
  switchConfirm.show = false;
  selectChapter(switchConfirm.pendingId);
}

// ---------------- 章节保存 ----------------

async function saveChapter(): Promise<boolean> {
  if (!activeChapter.value) return false;
  if (!draft.title.trim()) {
    toastError('章节标题不能为空');
    return false;
  }
  try {
    committeeUpdateChapter(activeChapter.value.id, {
      title: draft.title.trim(),
      content: draft.content,
      blocks: cloneJson(draft.blocks),
      operator: operator.value
    });
    toastOk('章节已保存，预览与导出已同步');
    await load();
    return true;
  } catch (e) {
    toastError(e);
    return false;
  }
}

// ---------------- 报告信息 ----------------

const metaModal = reactive({ show: false, saving: false });
const metaForm = reactive({ title: '', period: '', meetingName: '', reportDate: '', issuer: '' });

function openMetaModal(): void {
  const m = meta.value || committeeReportMeta();
  metaForm.title = m.title;
  metaForm.period = m.period;
  metaForm.meetingName = m.meetingName;
  metaForm.reportDate = m.reportDate;
  metaForm.issuer = m.issuer;
  metaModal.show = true;
}

async function saveMeta(): Promise<void> {
  if (!metaForm.title.trim()) {
    toastError('报告标题不能为空');
    return;
  }
  metaModal.saving = true;
  try {
    meta.value = committeeSaveReportMeta({ ...metaForm, operator: operator.value });
    toastOk('报告信息已保存');
    metaModal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    metaModal.saving = false;
  }
}

// ---------------- 数据块插入 / 编辑 / 删除 ----------------

const blockModal = reactive({ show: false, picked: null as string | null });

const blockGroupOptions = computed<SelectOption[]>(() => {
  const g = committeeBlockOptions();
  return [
    {
      type: 'group',
      label: '核心指标（来自洞察总览 KPI）',
      key: 'g-metric',
      children: g.metrics.map(o => ({ label: `${o.label}（${o.hint}）`, value: o.id }))
    },
    {
      type: 'group',
      label: '图表（趋势 / 分布 / BI 画布）',
      key: 'g-chart',
      children: g.charts.map(o => ({ label: `${o.label}（${o.hint}）`, value: o.id }))
    },
    {
      type: 'group',
      label: '统计表格（多维统计）',
      key: 'g-table',
      children: g.tables.map(o => ({ label: `${o.label}（${o.hint}）`, value: o.id }))
    }
  ];
});

function openBlockModal(): void {
  blockModal.picked = null;
  blockModal.show = true;
}

function insertBlock(): void {
  if (!blockModal.picked) {
    toastError('请先选择要插入的数据块');
    return;
  }
  try {
    const block = committeeBuildBlock(blockModal.picked);
    draft.blocks.push(block);
    blockModal.show = false;
    toastOk(`已插入数据块「${block.title}」，保存章节后随报告导出`);
  } catch (e) {
    toastError(e);
  }
}

function removeBlock(idx: number): void {
  draft.blocks.splice(idx, 1);
}

function moveBlock(idx: number, dir: -1 | 1): void {
  const target = idx + dir;
  if (target < 0 || target >= draft.blocks.length) return;
  const [item] = draft.blocks.splice(idx, 1);
  draft.blocks.splice(target, 0, item);
}

function blockKindText(kind: CommitteeBlock['kind']): string {
  if (kind === 'METRIC') return '指标';
  if (kind === 'CHART') return '图表';
  if (kind === 'TABLE') return '表格';
  return '文本';
}

function blockTagType(kind: CommitteeBlock['kind']): 'primary' | 'success' | 'warning' | 'info' {
  if (kind === 'METRIC') return 'primary';
  if (kind === 'CHART') return 'success';
  if (kind === 'TABLE') return 'warning';
  return 'info';
}

function blockMax(block: CommitteeBlock): number {
  return Math.max(1, ...(block.chartData || []).map(d => d.value));
}

function blockBarPct(block: CommitteeBlock, value: number): number {
  return Math.max(2, Math.round((value / blockMax(block)) * 100));
}

// ---------------- 新增议题 ----------------

const TOPIC_TYPES = ['审计报告审议', '整改方案审议', '审计立项', '预算调整', '制度修订', '风险处置', '其他议案'];
const VOTE_RULES = ['全体委员过半数同意', '全体委员三分之二以上同意', '出席委员过半数同意'];

const topicModal = reactive({
  show: false,
  saving: false,
  today: todayDate(),
  form: { title: '', type: null as string | null, proposer: '', dept: '', voteRule: null as string | null, summary: '' }
});

const topicTypeOptions = TOPIC_TYPES.map(t => ({ label: t, value: t }));
const voteRuleOptions = VOTE_RULES.map(t => ({ label: t, value: t }));

function openTopicModal(): void {
  topicModal.today = todayDate();
  topicModal.form = {
    title: '',
    type: null,
    proposer: operator.value === '审计委员会办公室' ? '' : operator.value,
    dept: '',
    voteRule: VOTE_RULES[0],
    summary: ''
  };
  topicModal.show = true;
}

async function submitTopic(): Promise<void> {
  const f = topicModal.form;
  if (!f.title.trim()) {
    toastError('议题标题不能为空');
    return;
  }
  if (!f.type) {
    toastError('请选择议题类型');
    return;
  }
  if (!f.proposer.trim()) {
    toastError('汇报人（提案人）不能为空');
    return;
  }
  if (!f.dept.trim()) {
    toastError('所属部门不能为空');
    return;
  }
  if (!f.voteRule) {
    toastError('请选择表决要求');
    return;
  }
  if (!f.summary.trim()) {
    toastError('议题说明不能为空');
    return;
  }
  topicModal.saving = true;
  try {
    committeeTopicCreate({
      title: f.title.trim(),
      type: f.type,
      proposer: f.proposer.trim(),
      dept: f.dept.trim(),
      summary: f.summary.trim(),
      voteRule: f.voteRule,
      shouldAttend: members.value.length || 11,
      attendees: members.value.length || 11,
      operator: operator.value
    });
    toastOk('议题已提交，状态为「表决中」');
    topicModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    topicModal.saving = false;
  }
}

// ---------------- 表决治理 ----------------

const voteModal = reactive({
  show: false,
  saving: false,
  topicId: '',
  action: 'PASS' as 'PASS' | 'REJECT' | 'POSTPONE',
  attendMap: {} as Record<string, boolean>,
  choiceMap: {} as Record<string, VoteChoice>,
  resolution: '',
  reason: ''
});

const voteTopic = computed(() => topics.value.find(t => t.id === voteModal.topicId) || null);

const attendMembers = computed(() => members.value.filter(m => voteModal.attendMap[m.id]));

const voteCounts = computed(() => {
  const c: Record<VoteChoice, number> = { FOR: 0, AGAINST: 0, ABSTAIN: 0 };
  attendMembers.value.forEach(m => {
    const choice = voteModal.choiceMap[m.id];
    if (choice) c[choice] += 1;
  });
  return c;
});

function openVote(t: CommitteeTopic): void {
  voteModal.topicId = t.id;
  voteModal.action = 'PASS';
  voteModal.resolution = '';
  voteModal.reason = '';
  const attend: Record<string, boolean> = {};
  const choice: Record<string, VoteChoice> = {};
  members.value.forEach(m => {
    attend[m.id] = true;
    choice[m.id] = 'FOR';
  });
  t.ballots.forEach(b => {
    attend[b.memberId] = true;
    choice[b.memberId] = b.choice;
  });
  voteModal.attendMap = attend;
  voteModal.choiceMap = choice;
  voteModal.show = true;
}

function setAllChoice(c: VoteChoice): void {
  attendMembers.value.forEach(m => {
    voteModal.choiceMap[m.id] = c;
  });
}

async function submitVote(): Promise<void> {
  const t = voteTopic.value;
  if (!t) return;
  if (!attendMembers.value.length) {
    toastError('请至少登记 1 名出席委员');
    return;
  }
  if (voteModal.action === 'POSTPONE' && !voteModal.reason.trim()) {
    toastError('暂缓议题必须填写原因');
    return;
  }
  const ballots: TopicBallot[] = attendMembers.value.map(m => ({
    memberId: m.id,
    memberName: m.name,
    choice: voteModal.choiceMap[m.id] || 'FOR',
    time: nowDateTime()
  }));
  const decisionMap: Record<typeof voteModal.action, 'PASSED' | 'REJECTED' | 'POSTPONED'> = {
    PASS: 'PASSED',
    REJECT: 'REJECTED',
    POSTPONE: 'POSTPONED'
  };
  const decision = decisionMap[voteModal.action];
  voteModal.saving = true;
  try {
    committeeTopicDecide(t.id, {
      decision,
      operator: operator.value,
      ballots,
      attendees: attendMembers.value.length,
      resolution: voteModal.resolution.trim() || undefined,
      reason: voteModal.reason.trim() || undefined
    });
    if (voteModal.action === 'PASS') toastOk('已登记表决通过，决议留痕');
    else if (voteModal.action === 'REJECT') toastOk('已登记表决驳回，决议留痕');
    else toastOk('议题已暂缓并记录原因');
    voteModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    voteModal.saving = false;
  }
}

async function resumeTopic(t: CommitteeTopic): Promise<void> {
  try {
    committeeTopicResume(t.id, operator.value);
    toastOk('议题已恢复审议');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const expandedId = ref<string | null>(null);
function toggleExpand(id: string): void {
  expandedId.value = expandedId.value === id ? null : id;
}

function topicTagType(status: TopicStatus): 'success' | 'error' | 'warning' | 'info' {
  if (status === 'PASSED') return 'success';
  if (status === 'REJECTED') return 'error';
  if (status === 'POSTPONED') return 'warning';
  return 'info';
}

// ---------------- 委员名单 / 导出记录弹窗 ----------------

const memberModal = reactive({ show: false });
const exportLogModal = reactive({ show: false });

// ---------------- 预览（草稿合并）与导出 ----------------

const previewShow = ref(false);

const fallbackMeta: CommitteeReportMeta = {
  title: '审计委员会工作报告',
  period: '',
  meetingName: '',
  reportDate: todayDate(),
  issuer: '审计委员会',
  status: 'DRAFT',
  updatedAt: null,
  updatedBy: null
};

const previewChapters = computed<CommitteeChapter[]>(() =>
  chapters.value.map(c =>
    c.id === activeId.value ? { ...c, title: draft.title, content: draft.content, blocks: cloneJson(draft.blocks) } : c
  )
);

const previewModel = computed<CommitteeReportModel>(() => ({
  meta: meta.value || fallbackMeta,
  chapters: previewChapters.value,
  topics: topics.value,
  members: members.value,
  generatedAt: nowDateTime(),
  operator: operator.value
}));

function logExport(format: string, filename: string, scope: string): void {
  committeeAddExportLog({ format, filename, scope, operator: operator.value });
  exportLogs.value = committeeExportLogs();
}

function doExportWord(): void {
  try {
    const filename = downloadReportWord(previewModel.value);
    logExport('Word(.doc)', filename, `报告全文 · ${chapters.value.length} 章 / ${topics.value.length} 项议题`);
    toastOk(`已触发浏览器下载：${filename}`);
  } catch (e) {
    toastError(e, 'Word 导出失败');
  }
}

function doExportMarkdown(): void {
  try {
    const filename = downloadReportMarkdown(previewModel.value);
    logExport('Markdown(.md)', filename, `报告全文 · ${chapters.value.length} 章 / ${topics.value.length} 项议题`);
    toastOk(`已触发浏览器下载：${filename}`);
  } catch (e) {
    toastError(e, 'Markdown 导出失败');
  }
}

async function doExportDocx(): Promise<void> {
  try {
    const filename = await downloadReportDocx(previewModel.value);
    logExport('Word(.docx/OOXML)', filename, `报告全文 · ${chapters.value.length} 章 / ${topics.value.length} 项议题`);
    toastOk(`已触发浏览器下载（OOXML .docx）：${filename}`);
  } catch (e) {
    toastError(e, 'Word（.docx）导出失败');
  }
}

function doPrint(): void {
  const ok = printReport(previewModel.value);
  if (!ok) {
    toastError('打印窗口被浏览器拦截，已改为下载 Word 文件');
    doExportWord();
    return;
  }
  logExport(
    '打印 / PDF',
    `打印窗口 · ${previewModel.value.meta.title}`,
    `报告全文 · ${chapters.value.length} 章 / ${topics.value.length} 项议题`
  );
  toastOk('已打开打印窗口，可选择“另存为 PDF”');
}

const exportOptions: DropdownOption[] = [
  { label: '导出 Word（.docx，OOXML）', key: 'docx' },
  { label: '导出 Word（.doc，HTML 兼容）', key: 'word' },
  { label: '导出 Markdown（.md）', key: 'md' },
  { label: '打印 / 另存为 PDF', key: 'print' },
  { type: 'divider', key: 'd1' },
  { label: '查看导出留痕记录', key: 'logs' }
];

async function onExportSelect(key: string | number): Promise<void> {
  if (key === 'docx') await doExportDocx();
  else if (key === 'word') doExportWord();
  else if (key === 'md') doExportMarkdown();
  else if (key === 'print') doPrint();
  else if (key === 'logs') exportLogModal.show = true;
}

onMounted(load);
</script>

<template>
  <AuditPage
    title="审计委员会工作报告"
    desc="报告章节编排、动态数据块插入、议题审议表决与决议留痕，支持完整预览及 Word / Markdown / PDF 导出"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <PageAiAdvice page-key="insight/committee" />
    <template #actions>
      <NInput
        v-model:value="operator"
        size="small"
        class="operator-input"
        placeholder="操作人"
        @change="onOperatorChange"
      />
      <NButton size="small" @click="memberModal.show = true">委员名单</NButton>
      <NButton size="small" @click="openMetaModal">报告信息</NButton>
      <NButton size="small" @click="exportLogModal.show = true">导出记录</NButton>
      <NButton size="small" @click="previewShow = true">生成预览</NButton>
      <NButton size="small" type="primary" @click="doExportWord">导出 Word</NButton>
      <NButton
        size="small"
        type="primary"
        ghost
        title="导出真正的 OOXML .docx（Word/WPS 可直接编辑），保留原 .doc 兼容导出"
        @click="doExportDocx"
      >
        导出 Word（.docx）
      </NButton>
      <NDropdown :options="exportOptions" trigger="click" @select="onExportSelect">
        <NButton size="small" type="primary" ghost>更多导出</NButton>
      </NDropdown>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div class="layout">
        <!-- 左：章节目录 -->
        <aside class="side">
          <div class="side-title">报告章节（{{ chapters.length }}）</div>
          <div
            v-for="c in chapters"
            :key="c.id"
            class="chapter-item"
            :class="{ active: c.id === activeId }"
            @click="requestSelectChapter(c.id)"
          >
            <span class="chapter-no">{{ c.no }}</span>
            <span class="chapter-name">{{ c.title }}</span>
            <i v-if="c.id === activeId && dirty" class="dirty-dot" title="有未保存修改"></i>
          </div>
          <div v-if="!chapters.length" class="empty-sm">暂无章节</div>
          <div v-if="activeChapter" class="side-save">
            <template v-if="dirty">
              <NTag size="tiny" type="warning" :bordered="false">有未保存修改</NTag>
            </template>
            <template v-else>
              <NTag size="tiny" type="success" :bordered="false">已保存</NTag>
              <span class="save-time">{{ activeChapter.updatedAt || '—' }}</span>
            </template>
          </div>
        </aside>

        <!-- 中：章节编辑 -->
        <section class="editor">
          <div v-if="activeChapter" class="panel">
            <div class="editor-head">
              <span class="panel-title">章节内容编辑 · {{ activeChapter.no }}、{{ activeChapter.title }}</span>
              <NButton size="small" type="primary" ghost @click="openBlockModal">插入数据块</NButton>
            </div>
            <div class="form-grid">
              <div class="f-row span2">
                <label>章节标题</label>
                <NInput v-model:value="draft.title" size="small" maxlength="60" />
              </div>
              <div class="f-row span2">
                <label>正文内容</label>
                <NInput
                  v-model:value="draft.content"
                  type="textarea"
                  size="small"
                  :rows="8"
                  placeholder="支持多段文本，预览与导出按原文换行呈现"
                />
              </div>
            </div>

            <div class="blocks-head">
              <span class="panel-title">数据块（{{ draft.blocks.length }}）</span>
              <span class="blocks-hint">从洞察总览动态取数，插入后可改标题 / 备注、排序或删除</span>
            </div>
            <div v-if="draft.blocks.length" class="block-list">
              <div v-for="(b, idx) in draft.blocks" :key="b.id" class="block-card">
                <div class="block-head">
                  <NTag size="tiny" :type="blockTagType(b.kind)" :bordered="false">{{ blockKindText(b.kind) }}</NTag>
                  <NInput v-model:value="b.title" size="tiny" class="block-title-input" placeholder="数据块标题" />
                  <NButton size="tiny" :disabled="idx === 0" @click="moveBlock(idx, -1)">上移</NButton>
                  <NButton size="tiny" :disabled="idx === draft.blocks.length - 1" @click="moveBlock(idx, 1)">
                    下移
                  </NButton>
                  <NButton size="tiny" type="error" ghost @click="removeBlock(idx)">删除</NButton>
                </div>
                <div class="block-body">
                  <template v-if="b.kind === 'METRIC'">
                    <div class="block-metric">
                      <span class="bm-value">{{ b.value }}</span>
                      <span class="bm-unit">{{ b.unit }}</span>
                    </div>
                    <div class="block-source">{{ b.source }}</div>
                  </template>
                  <template v-else>
                    <div v-if="b.chartData && b.chartData.length" class="mini-bars">
                      <div v-for="d in b.chartData" :key="d.code" class="mini-bar-row">
                        <span class="mini-bar-label" :title="d.label">{{ d.label }}</span>
                        <div class="mini-bar-track">
                          <div class="mini-bar-fill" :style="{ width: blockBarPct(b, d.value) + '%' }" />
                        </div>
                        <span class="mini-bar-val">{{ d.value }}</span>
                      </div>
                    </div>
                    <table v-if="b.columns && b.rows" class="block-table">
                      <thead>
                        <tr>
                          <th v-for="col in b.columns" :key="col">{{ col }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="(r, ri) in b.rows" :key="ri">
                          <td v-for="(cell, ci) in r" :key="ci">{{ cell }}</td>
                        </tr>
                      </tbody>
                    </table>
                    <div class="block-source">数据来源：{{ b.source }}</div>
                  </template>
                  <NInput
                    v-model:value="b.note"
                    size="tiny"
                    class="block-note"
                    placeholder="备注（可选，将随报告预览与导出）"
                  />
                </div>
              </div>
            </div>
            <div v-else class="blocks-empty">尚未插入数据块，点击右上角「插入数据块」选择指标 / 图表 / 表格。</div>

            <div class="m-foot">
              <span v-if="dirty" class="foot-tip">当前有未保存修改，预览将实时包含这些修改</span>
              <NButton size="small" type="primary" @click="saveChapter">保存章节</NButton>
            </div>
          </div>
          <div v-else class="panel empty-sm">请选择左侧章节</div>
        </section>

        <!-- 右：议题与决议 -->
        <aside class="side-right">
          <div class="side-head">
            <span class="panel-title">议题与决议（{{ topics.length }}）</span>
            <NButton size="small" type="primary" @click="openTopicModal">新增议题</NButton>
          </div>
          <div v-if="!topics.length" class="panel empty-sm">暂无议题，点击「新增议题」提交</div>
          <div v-for="t in topics" :key="t.id" class="topic-card">
            <div class="topic-top">
              <NTag size="tiny" :bordered="false" :type="topicTagType(t.status)">
                {{ TOPIC_STATUS_TEXT[t.status] }}
              </NTag>
              <NTag size="tiny" :bordered="false" type="info">{{ t.type }}</NTag>
              <span class="topic-date">{{ t.date }}</span>
            </div>
            <div class="topic-title">{{ t.title }}</div>
            <div class="topic-meta">提案人：{{ t.proposer }} · {{ t.dept }}</div>
            <div class="topic-meta">
              表决要求：{{ t.voteRule }} · 应到 {{ t.shouldAttend }} / 实到 {{ t.attendees }}
            </div>
            <div class="topic-summary">{{ t.summary }}</div>
            <div class="topic-votes">
              <span class="vote-for">赞成 {{ t.votesFor }}</span>
              <span class="vote-against">反对 {{ t.votesAgainst }}</span>
              <span class="vote-abstain">弃权 {{ t.votesAbstain }}</span>
            </div>
            <div v-if="t.resolution" class="topic-resolution">{{ t.resolution }}</div>
            <div v-if="t.postponeReason" class="topic-postpone">暂缓原因：{{ t.postponeReason }}</div>

            <div v-if="expandedId === t.id" class="topic-detail">
              <div class="td-sub">委员表决明细（{{ t.ballots.length }}）</div>
              <table v-if="t.ballots.length" class="ballot-table">
                <thead>
                  <tr>
                    <th>委员</th>
                    <th>意见</th>
                    <th>登记时间</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="b in t.ballots" :key="b.memberId">
                    <td>{{ b.memberName }}</td>
                    <td :class="`choice-${b.choice.toLowerCase()}`">{{ VOTE_CHOICE_TEXT[b.choice] }}</td>
                    <td class="mono">{{ b.time }}</td>
                  </tr>
                </tbody>
              </table>
              <NEmpty v-else description="暂无委员表决明细" size="small" />
              <div class="td-sub">办理留痕（{{ t.logs.length }}）</div>
              <ul class="timeline">
                <li v-for="l in t.logs" :key="l.id">
                  <span class="tl-time">{{ l.time }}</span>
                  <span class="tl-operator">{{ l.operator }}</span>
                  <span class="tl-detail">{{ l.detail }}</span>
                </li>
              </ul>
            </div>

            <div class="topic-ops">
              <NButton size="tiny" text type="primary" @click="toggleExpand(t.id)">
                {{ expandedId === t.id ? '收起明细' : '表决明细 / 留痕' }}
              </NButton>
              <NButton v-if="t.status === 'VOTING'" size="tiny" type="success" @click="openVote(t)">表决登记</NButton>
              <NPopconfirm v-if="t.status === 'POSTPONED'" @positive-click="resumeTopic(t)">
                <template #trigger>
                  <NButton size="tiny" type="warning">恢复审议</NButton>
                </template>
                确认恢复该议题审议？恢复后可继续登记表决。
              </NPopconfirm>
            </div>
          </div>
        </aside>
      </div>
    </NSpin>

    <!-- 数据块选择 -->
    <NModal
      v-model:show="blockModal.show"
      preset="card"
      title="插入数据块（来自洞察总览 / 多维统计）"
      :style="MODAL_STYLE.w560"
    >
      <NSelect
        v-model:value="blockModal.picked"
        size="small"
        :options="blockGroupOptions"
        placeholder="选择指标、图表或表格"
        filterable
      />
      <div class="modal-tip">
        插入时对当前洞察数据做快照，之后可在章节内编辑标题与备注；预览、Word / Markdown 导出同步呈现。
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="blockModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="insertBlock">插入</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增议题 -->
    <NModal v-model:show="topicModal.show" preset="card" title="新增审议议题" :style="MODAL_STYLE.w620">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            议题标题
            <i>*</i>
          </label>
          <NInput v-model:value="topicModal.form.title" size="small" maxlength="100" placeholder="请输入议题标题" />
        </div>
        <div class="f-row">
          <label>
            议题类型
            <i>*</i>
          </label>
          <NSelect
            v-model:value="topicModal.form.type"
            size="small"
            :options="topicTypeOptions"
            placeholder="选择类型"
          />
        </div>
        <div class="f-row">
          <label>提交日期</label>
          <NInput :value="topicModal.today" size="small" disabled />
        </div>
        <div class="f-row">
          <label>
            汇报人
            <i>*</i>
          </label>
          <NInput v-model:value="topicModal.form.proposer" size="small" placeholder="提案 / 汇报人" />
        </div>
        <div class="f-row">
          <label>
            所属部门
            <i>*</i>
          </label>
          <NInput v-model:value="topicModal.form.dept" size="small" placeholder="如：审计与风控部" />
        </div>
        <div class="f-row span2">
          <label>
            表决要求
            <i>*</i>
          </label>
          <NSelect v-model:value="topicModal.form.voteRule" size="small" :options="voteRuleOptions" />
        </div>
        <div class="f-row span2">
          <label>
            议题说明
            <i>*</i>
          </label>
          <NInput
            v-model:value="topicModal.form.summary"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="议题背景、审议事项与拟办意见"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="topicModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="topicModal.saving" @click="submitTopic">提交议题</NButton>
        </div>
      </template>
    </NModal>

    <!-- 表决登记 -->
    <NModal v-model:show="voteModal.show" preset="card" title="议题表决登记" :style="MODAL_STYLE.w720">
      <div v-if="voteTopic" class="vote-modal">
        <div class="vm-title">{{ voteTopic.title }}</div>
        <div class="vm-meta">
          {{ voteTopic.type }} · {{ voteTopic.voteRule }} · 应到 {{ voteTopic.shouldAttend }} 人
          <span class="vm-attend">
            实到
            <b>{{ attendMembers.length }}</b>
            人（以出席勾选为准）
          </span>
        </div>

        <div class="vm-quick">
          <span>快捷登记：</span>
          <NButton size="tiny" @click="setAllChoice('FOR')">全部赞成</NButton>
          <NButton size="tiny" @click="setAllChoice('AGAINST')">全部反对</NButton>
          <NButton size="tiny" @click="setAllChoice('ABSTAIN')">全部弃权</NButton>
          <span class="vm-counts">
            当前：赞成 {{ voteCounts.FOR }} · 反对 {{ voteCounts.AGAINST }} · 弃权 {{ voteCounts.ABSTAIN }}
          </span>
        </div>

        <div class="member-vote-list">
          <div v-for="m in members" :key="m.id" class="member-vote-row">
            <NCheckbox v-model:checked="voteModal.attendMap[m.id]" size="small">
              <span class="mv-name">{{ m.name }}</span>
              <span class="mv-role">{{ m.role }}</span>
            </NCheckbox>
            <NRadioGroup v-model:value="voteModal.choiceMap[m.id]" size="small" :disabled="!voteModal.attendMap[m.id]">
              <NRadio value="FOR">赞成</NRadio>
              <NRadio value="AGAINST">反对</NRadio>
              <NRadio value="ABSTAIN">弃权</NRadio>
            </NRadioGroup>
          </div>
        </div>

        <div class="vm-action">
          <span class="vm-label">登记结果：</span>
          <NRadioGroup v-model:value="voteModal.action" size="small">
            <NRadio value="PASS">表决通过</NRadio>
            <NRadio value="REJECT">表决驳回</NRadio>
            <NRadio value="POSTPONE">暂缓审议</NRadio>
          </NRadioGroup>
        </div>
        <div v-if="voteModal.action === 'POSTPONE'" class="f-row span2">
          <label>
            暂缓原因
            <i>*</i>
          </label>
          <NInput
            v-model:value="voteModal.reason"
            type="textarea"
            size="small"
            :rows="2"
            placeholder="必填，将写入决议时间线"
          />
        </div>
        <div v-else class="f-row span2">
          <label>决议意见</label>
          <NInput
            v-model:value="voteModal.resolution"
            type="textarea"
            size="small"
            :rows="2"
            placeholder="留空则按票数自动生成决议文案"
          />
        </div>
        <div class="vm-operator">操作人：{{ operator }}（可在页头修改，自动记忆）</div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="voteModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="voteModal.saving" @click="submitVote">确认登记并留痕</NButton>
        </div>
      </template>
    </NModal>

    <!-- 委员名单 -->
    <NModal v-model:show="memberModal.show" preset="card" title="审计委员会委员名单" :style="MODAL_STYLE.w560">
      <div class="member-summary">应到委员 {{ members.length }} 人 · 委员名单与表决明细一一对应</div>
      <div class="member-list">
        <div v-for="(m, i) in members" :key="m.id" class="member-row">
          <span class="member-no">{{ i + 1 }}</span>
          <span class="member-name">{{ m.name }}</span>
          <span class="member-role">{{ m.role }}</span>
        </div>
      </div>
    </NModal>

    <!-- 导出记录 -->
    <NModal v-model:show="exportLogModal.show" preset="card" title="报告导出留痕" :style="MODAL_STYLE.w680">
      <NEmpty
        v-if="!exportLogs.length"
        description="本次会话暂无导出记录，点击「导出 Word / 更多导出」后在此留痕"
        size="small"
      />
      <div v-else class="export-log-list">
        <div v-for="log in exportLogs" :key="log.id" class="export-log-row">
          <NTag size="tiny" type="info" :bordered="false">{{ log.format }}</NTag>
          <span class="el-filename" :title="log.filename">{{ log.filename }}</span>
          <span class="el-scope">{{ log.scope }}</span>
          <span class="el-meta">{{ log.operator }} · {{ log.time }}</span>
        </div>
      </div>
    </NModal>

    <!-- 报告信息 -->
    <NModal
      v-model:show="metaModal.show"
      preset="card"
      title="报告信息（标题 / 报告期 / 落款）"
      :style="MODAL_STYLE.w560"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            报告标题
            <i>*</i>
          </label>
          <NInput v-model:value="metaForm.title" size="small" maxlength="80" />
        </div>
        <div class="f-row span2">
          <label>报告期</label>
          <NInput
            v-model:value="metaForm.period"
            size="small"
            placeholder="如：2026 年度（2026-01-01 至 2026-12-31）"
          />
        </div>
        <div class="f-row span2">
          <label>审议会议</label>
          <NInput v-model:value="metaForm.meetingName" size="small" />
        </div>
        <div class="f-row">
          <label>落款日期</label>
          <NInput v-model:value="metaForm.reportDate" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>落款单位</label>
          <NInput v-model:value="metaForm.issuer" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="metaModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="metaModal.saving" @click="saveMeta">保存报告信息</NButton>
        </div>
      </template>
    </NModal>

    <!-- 未保存切换确认 -->
    <NModal v-model:show="switchConfirm.show" preset="dialog" title="章节有未保存修改" :style="MODAL_STYLE.w440">
      <div class="switch-tip">当前章节的修改尚未保存，切换章节前请选择处理方式。</div>
      <template #action>
        <NButton size="small" @click="switchConfirm.show = false">取消</NButton>
        <NButton size="small" type="error" ghost @click="discardAndSwitch">放弃修改并切换</NButton>
        <NButton size="small" type="primary" @click="saveAndSwitch">保存并切换</NButton>
      </template>
    </NModal>

    <!-- 报告预览（草稿实时合并） -->
    <NDrawer v-model:show="previewShow" :width="880" placement="right" :content-style="{ padding: '0' }">
      <div class="preview-wrap">
        <div class="preview-toolbar">
          <div class="pt-left">
            <span class="pt-title">报告预览</span>
            <NTag v-if="dirty" size="tiny" type="warning" :bordered="false">含当前章节未保存草稿</NTag>
            <NTag v-else size="tiny" type="success" :bordered="false">与已保存内容一致</NTag>
          </div>
          <div class="pt-ops">
            <NButton size="tiny" @click="doPrint">打印 / PDF</NButton>
            <NButton size="tiny" @click="doExportMarkdown">导出 MD</NButton>
            <NButton size="tiny" type="primary" @click="doExportWord">导出 Word</NButton>
          </div>
        </div>

        <div class="report-paper">
          <h1 class="rp-title">{{ previewModel.meta.title }}</h1>
          <div class="rp-sub">{{ previewModel.meta.meetingName }} · {{ previewModel.meta.period }}</div>
          <div class="rp-meta">报告期：{{ previewModel.meta.period || '—' }}</div>
          <div class="rp-meta">审议会议：{{ previewModel.meta.meetingName || '—' }}</div>
          <div class="rp-meta">落款日期：{{ previewModel.meta.reportDate || '—' }}</div>

          <div v-for="c in previewModel.chapters" :key="c.id" class="rp-chapter">
            <h2>{{ c.no }}、{{ c.title }}</h2>
            <p class="rp-body">{{ c.content || '（本章暂无正文）' }}</p>
            <div v-if="c.dataBlock && !c.blocks.length" class="rp-legacy-block">{{ c.dataBlock }}</div>
            <div v-for="b in c.blocks" :key="b.id" class="rp-block">
              <h4>{{ b.title }}</h4>
              <div v-if="b.kind === 'METRIC'" class="rp-metric">
                <span class="rp-metric-value">{{ b.value }}</span>
                <span class="rp-metric-unit">{{ b.unit }}</span>
                <span class="rp-block-source">数据来源：{{ b.source }}</span>
              </div>
              <template v-else>
                <div v-if="b.chartData && b.chartData.length" class="rp-bars">
                  <div v-for="d in b.chartData" :key="d.code" class="rp-bar-row">
                    <span class="rp-bar-label" :title="d.label">{{ d.label }}</span>
                    <div class="rp-bar-track">
                      <div class="rp-bar-fill" :style="{ width: blockBarPct(b, d.value) + '%' }" />
                    </div>
                    <span class="rp-bar-val">{{ d.value }}</span>
                  </div>
                </div>
                <table v-if="b.columns && b.rows" class="rp-table">
                  <thead>
                    <tr>
                      <th v-for="col in b.columns" :key="col">{{ col }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(r, ri) in b.rows" :key="ri">
                      <td v-for="(cell, ci) in r" :key="ci">{{ cell }}</td>
                    </tr>
                  </tbody>
                </table>
                <div class="rp-block-source">数据来源：{{ b.source }}</div>
              </template>
              <div v-if="b.note" class="rp-note">备注：{{ b.note }}</div>
            </div>
          </div>

          <h2 class="rp-section-h">审议议题与表决结果</h2>
          <div v-for="(t, i) in previewModel.topics" :key="t.id" class="rp-topic">
            <h3>{{ i + 1 }}. {{ t.title }}</h3>
            <div class="rp-topic-meta">
              {{ t.type }}｜{{ TOPIC_STATUS_TEXT[t.status] }}｜提案人：{{ t.proposer }}（{{ t.dept }}）｜{{ t.date }}
            </div>
            <div class="rp-topic-meta">
              表决要求：{{ t.voteRule }}｜应到 {{ t.shouldAttend }} 人，实到 {{ t.attendees }} 人
            </div>
            <div class="rp-votes">
              赞成
              <b>{{ t.votesFor }}</b>
              票&nbsp;&nbsp;反对
              <b>{{ t.votesAgainst }}</b>
              票&nbsp;&nbsp;弃权
              <b>{{ t.votesAbstain }}</b>
              票
            </div>
            <table v-if="t.ballots.length" class="rp-table ballot">
              <thead>
                <tr>
                  <th>委员</th>
                  <th>表决意见</th>
                  <th>登记时间</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="b in t.ballots" :key="b.memberId">
                  <td>{{ b.memberName }}</td>
                  <td>{{ VOTE_CHOICE_TEXT[b.choice] }}</td>
                  <td>{{ b.time }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="t.resolution" class="rp-resolution">
              <b>决议：</b>
              {{ t.resolution }}
            </div>
            <div v-if="t.postponeReason" class="rp-postpone">
              <b>暂缓原因：</b>
              {{ t.postponeReason }}
            </div>
            <ul v-if="t.logs.length" class="rp-logs">
              <li v-for="l in t.logs" :key="l.id">{{ l.time }}｜{{ l.operator }}｜{{ l.detail }}</li>
            </ul>
          </div>

          <div class="rp-sign">
            <p>{{ previewModel.meta.issuer }}</p>
            <p>{{ previewModel.meta.reportDate }}</p>
          </div>
        </div>
      </div>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
:deep(.ap-head) {
  flex-wrap: wrap;
  row-gap: 8px;
}
.operator-input {
  width: 150px;
}
.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 340px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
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
.dirty-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-warning, #d99a1c);
}
.side-save {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  padding-top: 10px;
  border-top: 1px solid var(--pv-border-soft);
}
.save-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.editor {
  min-width: 0;
  /* 20261227-chenweihua：编辑列改为纵向 flex，让面板撑满列高 */
  display: flex;
  flex-direction: column;
}
/* 20261227-chenweihua：列内卡片撑满整列，避免底部留空 */
.editor > .panel {
  flex: 1 1 0;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.editor-head,
.blocks-head,
.side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.blocks-head {
  margin-top: 18px;
  margin-bottom: 10px;
  padding-bottom: 8px;
}
.blocks-hint {
  font-size: 11px;
  color: var(--pv-muted);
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
  grid-template-columns: 88px minmax(0, 1fr);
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
  margin-left: 2px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
.foot-tip {
  margin-right: auto;
  font-size: 11px;
  color: var(--pv-warning, #d99a1c);
}
.blocks-empty {
  padding: 18px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
  border: 1px dashed var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.block-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.block-card {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 10px 12px;
  background: var(--pv-fill);
}
.block-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.block-title-input {
  flex: 1 1 auto;
  min-width: 0;
}
.block-body {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.block-metric {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.bm-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.bm-unit {
  font-size: 12px;
  color: var(--pv-muted);
}
.block-source {
  font-size: 11px;
  color: var(--pv-muted);
}
.block-note {
  margin-top: 2px;
}
.mini-bars,
.rp-bars {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mini-bar-row,
.rp-bar-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}
.mini-bar-label,
.rp-bar-label {
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mini-bar-track,
.rp-bar-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-surface);
  overflow: hidden;
}
.mini-bar-fill,
.rp-bar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
}
.mini-bar-val,
.rp-bar-val {
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.block-table,
.ballot-table,
.rp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.block-table th,
.block-table td,
.ballot-table th,
.ballot-table td,
.rp-table th,
.rp-table td {
  border: 1px solid var(--pv-border-soft);
  padding: 5px 8px;
  text-align: left;
  color: var(--pv-text-2);
}
.block-table th,
.ballot-table th,
.rp-table th {
  background: var(--pv-fill);
  color: var(--pv-text);
  font-weight: 600;
}
.side-right {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
/* 20261227-chenweihua：列内议题卡片平分列高，撑满整列避免底部留空 */
.side-right > .topic-card {
  flex: 1 1 0;
}
.side-head {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: 0;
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
  gap: 8px;
}
.topic-date {
  margin-left: auto;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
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
  gap: 14px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.vote-for {
  color: var(--pv-success, #2f9e6e);
  font-weight: 600;
}
.vote-against {
  color: var(--pv-error);
  font-weight: 600;
}
.vote-abstain {
  color: var(--pv-muted);
}
.topic-resolution {
  padding: 8px 12px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.topic-postpone {
  padding: 8px 12px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.topic-detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--pv-border-soft);
}
.td-sub {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.choice-for {
  color: var(--pv-success, #2f9e6e);
}
.choice-against {
  color: var(--pv-error);
}
.choice-abstain {
  color: var(--pv-muted);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.timeline li {
  display: grid;
  grid-template-columns: 108px 76px minmax(0, 1fr);
  gap: 8px;
  font-size: 11px;
  line-height: 1.5;
}
.tl-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-operator {
  color: var(--pv-text-2);
  font-weight: 600;
}
.tl-detail {
  color: var(--pv-text-2);
}
.topic-ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.empty-sm {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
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
.modal-tip {
  margin-top: 10px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.vote-modal {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.vm-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.vm-meta {
  font-size: 12px;
  color: var(--pv-muted);
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.vm-attend {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.vm-quick {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--pv-text-2);
}
.vm-counts {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.member-vote-list {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.member-vote-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.member-vote-row:last-child {
  border-bottom: 0;
}
.mv-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-right: 8px;
}
.mv-role {
  font-size: 11px;
  color: var(--pv-muted);
}
.vm-action {
  display: flex;
  align-items: center;
  gap: 12px;
}
.vm-label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.vm-operator {
  font-size: 11px;
  color: var(--pv-muted);
}
.member-summary {
  font-size: 12px;
  color: var(--pv-muted);
  margin-bottom: 10px;
}
.member-list {
  display: flex;
  flex-direction: column;
}
.member-row {
  display: grid;
  grid-template-columns: 32px 88px minmax(0, 1fr);
  gap: 8px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.member-no {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.member-name {
  font-weight: 600;
  color: var(--pv-text);
}
.member-role {
  color: var(--pv-muted);
}
.export-log-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 420px;
  overflow-y: auto;
}
.export-log-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1.4fr) minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 11px;
}
.el-filename {
  color: var(--pv-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.el-scope,
.el-meta {
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.switch-tip {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
.preview-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--pv-fill);
}
.preview-toolbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
}
.pt-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pt-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.pt-ops {
  display: flex;
  gap: 8px;
}
.report-paper {
  flex: 1 1 auto;
  overflow-y: auto;
  margin: 16px;
  padding: 36px 44px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  color: var(--pv-text);
}
.rp-title {
  margin: 0 0 8px;
  text-align: center;
  font-size: 20px;
  font-weight: 700;
}
.rp-sub {
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
  margin-bottom: 14px;
}
.rp-meta {
  font-size: 12px;
  color: var(--pv-text-2);
  margin: 2px 0;
}
.rp-chapter {
  margin-top: 20px;
}
.rp-chapter h2,
.rp-section-h {
  font-size: 15px;
  font-weight: 700;
  margin: 18px 0 8px;
}
.rp-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--pv-text-2);
  white-space: pre-wrap;
  text-indent: 2em;
}
.rp-legacy-block {
  margin-top: 8px;
  padding: 8px 12px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
}
.rp-block {
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.rp-block h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--pv-text);
}
.rp-metric {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
}
.rp-metric-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.rp-metric-unit {
  font-size: 12px;
  color: var(--pv-muted);
}
.rp-block-source {
  font-size: 11px;
  color: var(--pv-muted);
}
.rp-bars {
  margin-bottom: 8px;
}
.rp-table {
  margin: 6px 0;
}
.rp-note {
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.rp-topic {
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.rp-topic h3 {
  margin: 0 0 6px;
  font-size: 13px;
}
.rp-topic-meta {
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.7;
}
.rp-votes {
  font-size: 12px;
  margin: 6px 0;
  font-variant-numeric: tabular-nums;
}
.rp-resolution,
.rp-postpone {
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  line-height: 1.6;
}
.rp-resolution {
  background: var(--pv-fill);
}
.rp-postpone {
  background: var(--pv-fill);
}
.rp-logs {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.7;
}
.rp-sign {
  margin-top: 36px;
  text-align: right;
  font-size: 13px;
  color: var(--pv-text);
}
.rp-sign p {
  margin: 4px 0;
}
@media (max-width: 1440px) {
  .layout {
    grid-template-columns: 200px minmax(0, 1fr);
  }
  .side-right {
    grid-column: 1 / -1;
  }
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .report-paper {
    padding: 24px 18px;
    margin: 10px;
  }
}
</style>
