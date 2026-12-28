<script setup lang="ts">
// 20261225-chenweihua：FE-W09-05 要情专报。
// 状态 / 期号筛选 + 分页列表 + 起草弹窗 + 详情抽屉（正文、签发、领导批示、落实进度）；签发 / 登记批示 / 办结走内存操作。
// 数据出口：insightCoreApi.briefing。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { insightCoreApi } from '../api/insight-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  BRIEFING_STATUS_MAP,
  BRIEFING_STATUS_MAP as STATUS_MAP,
  briefingClose as demoBriefingClose,
  briefingCreate as demoBriefingCreate,
  briefingRegisterRemark as demoBriefingRemark,
  briefingSign as demoBriefingSign
} from '../demo/ext/insight-core';
import type { Briefing, BriefingLog, BriefingStatus } from '../demo/ext/insight-core';
import {
  downloadCsv,
  downloadMarkdown,
  downloadWordDoc,
  escapeHtml,
  fileStamp,
  htmlTable
} from '../demo/ext/depth-C07';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import { getOperator } from './insight-common';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditInsightBriefing' });

const loading = ref(false);
const err = ref('');
const rows = ref<Briefing[]>([]);
const total = ref(0);
const operator = ref(getOperator());
const query = reactive({ status: null as BriefingStatus | null, keyword: '', pageNum: 1, pageSize: 8 });

const detail = ref<Briefing | null>(null);
const detailDrawer = ref(false);
const draftModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { title: '', dept: '', author: '', body: '' }
});
const remarkModal = reactive({ show: false, leader: '', content: '' });
const progressModal = reactive({ show: false, saving: false, id: '', progress: 0, note: '' });

const STATUS_OPTIONS = (Object.keys(BRIEFING_STATUS_MAP) as BriefingStatus[]).map(k => ({
  label: BRIEFING_STATUS_MAP[k],
  value: k
}));

const LOG_ACTION_TEXT: Record<BriefingLog['action'], string> = {
  CREATE: '起草',
  SIGN: '签发',
  REMARK: '登记批示',
  CLOSE: '办结'
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await insightCoreApi.briefing.page({
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

async function openDetail(target: Briefing | string): Promise<void> {
  const id = typeof target === 'string' ? target : target.id;
  try {
    detail.value = await insightCoreApi.briefing.detail(id);
    detailDrawer.value = true;
  } catch (e) {
    toastError(e);
  }
}

function openDraft(): void {
  draftModal.editingId = '';
  draftModal.form = { title: '', dept: '', author: '', body: '' };
  draftModal.show = true;
}

function openEdit(b: Briefing): void {
  if (b.status !== 'DRAFT') {
    toastError('仅草稿状态专报可编辑，已流转内容请通过批示与进度跟踪维护');
    return;
  }
  draftModal.editingId = b.id;
  draftModal.form = { title: b.title, dept: b.dept, author: b.author, body: b.body };
  draftModal.show = true;
}

async function submitDraft(): Promise<void> {
  const f = draftModal.form;
  if (!f.title.trim()) {
    toastError('专报标题不能为空');
    return;
  }
  if (!f.dept.trim()) {
    toastError('所属部门不能为空');
    return;
  }
  if (!f.author.trim()) {
    toastError('起草人不能为空');
    return;
  }
  if (!f.body.trim()) {
    toastError('专报正文不能为空');
    return;
  }
  draftModal.saving = true;
  try {
    if (draftModal.editingId) {
      await insightCoreApi.briefing.update(draftModal.editingId, { ...f });
      toastOk('草稿修改已保存');
    } else {
      demoBriefingCreate({ ...f, operator: operator.value });
      toastOk('专报已起草，待签发');
    }
    draftModal.show = false;
    await load();
    if (detail.value?.id === draftModal.editingId) await openDetail(draftModal.editingId);
  } catch (e) {
    toastError(e);
  } finally {
    draftModal.saving = false;
  }
}

async function removeBriefing(b: Briefing): Promise<void> {
  try {
    await insightCoreApi.briefing.remove(b.id);
    toastOk('草稿专报已删除');
    if (detail.value?.id === b.id) detailDrawer.value = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openProgress(b: Briefing): void {
  progressModal.id = b.id;
  progressModal.progress = b.progress;
  progressModal.note = '';
  progressModal.show = true;
}

async function submitProgress(): Promise<void> {
  if (!Number.isFinite(progressModal.progress) || progressModal.progress < 0 || progressModal.progress > 100) {
    toastError('落实进度需为 0-100 的整数');
    return;
  }
  progressModal.saving = true;
  try {
    await insightCoreApi.briefing.updateProgress(progressModal.id, {
      progress: Math.round(progressModal.progress),
      note: progressModal.note.trim() || undefined,
      operator: operator.value
    });
    toastOk('落实进度已更新并留痕');
    progressModal.show = false;
    await load();
    if (detail.value?.id === progressModal.id) await openDetail(progressModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    progressModal.saving = false;
  }
}

async function removeRemark(rId: string): Promise<void> {
  if (!detail.value) return;
  try {
    await insightCoreApi.briefing.remarkRemove(detail.value.id, rId);
    toastOk('批示登记已删除');
    await openDetail(detail.value);
  } catch (e) {
    toastError(e);
  }
}

async function exportListCsv(): Promise<void> {
  try {
    const page = await insightCoreApi.briefing.page({
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的专报');
      return;
    }
    downloadCsv(
      `要情专报台账_${fileStamp()}.csv`,
      ['期号', '标题', '部门', '起草人', '状态', '进度(%)', '起草时间', '签发时间', '批示数'],
      page.rows.map(b => [
        b.serial,
        b.title,
        b.dept,
        b.author,
        STATUS_MAP[b.status],
        b.progress,
        b.createdAt,
        b.signedAt || '',
        b.remarks.length
      ])
    );
    toastOk(`已导出 ${page.rows.length} 条专报（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function exportDetailWord(): void {
  const b = detail.value;
  if (!b) return;
  const body = [
    `<h2>一、基本信息</h2>`,
    htmlTable(
      ['期号', '状态', '部门', '起草人', '起草时间', '签发时间', '落实进度'],
      [[b.serial, STATUS_MAP[b.status], b.dept, b.author, b.createdAt, b.signedAt || '—', `${b.progress}%`]]
    ),
    `<h2>二、专报正文</h2><p>${escapeHtml(b.body).replace(/\n/g, '<br/>')}</p>`,
    `<h2>三、领导批示（${b.remarks.length}）</h2>`,
    b.remarks.length
      ? htmlTable(
          ['领导', '时间', '状态', '内容'],
          b.remarks.map(r => [r.leader, r.date, r.status === 'CLOSED' ? '已办结' : '落实中', r.content])
        )
      : '<p>暂无领导批示。</p>',
    `<h2>四、办理留痕（${b.logs.length}）</h2>`,
    htmlTable(
      ['时间', '动作', '操作人', '说明'],
      b.logs.map(l => [l.time, LOG_ACTION_TEXT[l.action], l.operator, l.detail])
    )
  ].join('');
  downloadWordDoc(`要情专报_${b.serial}_${fileStamp()}`, b.title, body);
  toastOk('Word 文档已开始下载');
}

function exportDetailMarkdown(): void {
  const b = detail.value;
  if (!b) return;
  const md = [
    `# ${b.title}`,
    '',
    `- 期号：${b.serial}`,
    `- 状态：${STATUS_MAP[b.status]}`,
    `- 部门 / 起草人：${b.dept} / ${b.author}`,
    `- 起草时间：${b.createdAt}`,
    `- 签发时间：${b.signedAt || '—'}`,
    `- 落实进度：${b.progress}%`,
    '',
    '## 专报正文',
    '',
    b.body,
    '',
    `## 领导批示（${b.remarks.length}）`,
    '',
    ...(b.remarks.length
      ? b.remarks.map(
          r => `- **${r.leader}**（${r.date}，${r.status === 'CLOSED' ? '已办结' : '落实中'}）：${r.content}`
        )
      : ['暂无领导批示。']),
    '',
    `## 办理留痕（${b.logs.length}）`,
    '',
    ...b.logs.map(l => `- ${l.time} [${LOG_ACTION_TEXT[l.action]}] ${l.operator}：${l.detail}`)
  ].join('\n');
  downloadMarkdown(`要情专报_${b.serial}_${fileStamp()}`, md);
  toastOk('Markdown 文件已开始下载');
}

async function sign(b: Briefing): Promise<void> {
  try {
    demoBriefingSign(b.id, operator.value);
    toastOk('专报已签发，操作已留痕');
    await load();
    if (detail.value?.id === b.id) await openDetail(b);
  } catch (e) {
    toastError(e);
  }
}

function openRemark(b: Briefing): void {
  remarkModal.leader = '';
  remarkModal.content = '';
  remarkModal.show = true;
  detail.value = b;
}

async function submitRemark(): Promise<void> {
  if (!detail.value) return;
  if (!remarkModal.leader.trim()) {
    toastError('批示领导不能为空');
    return;
  }
  if (!remarkModal.content.trim()) {
    toastError('批示内容不能为空');
    return;
  }
  try {
    demoBriefingRemark(detail.value.id, {
      leader: remarkModal.leader,
      content: remarkModal.content,
      operator: operator.value
    });
    toastOk('批示已登记，操作已留痕');
    remarkModal.show = false;
    await load();
    await openDetail(detail.value);
  } catch (e) {
    toastError(e);
  }
}

async function closeBriefing(b: Briefing): Promise<void> {
  try {
    demoBriefingClose(b.id, operator.value);
    toastOk('专报已办结，操作已留痕');
    await load();
    if (detail.value?.id === b.id) await openDetail(b);
  } catch (e) {
    toastError(e);
  }
}

function statusType(s: BriefingStatus): 'success' | 'warning' | 'error' | 'info' | 'default' {
  if (s === 'CLOSED') return 'success';
  if (s === 'IMPLEMENTING') return 'warning';
  if (s === 'SIGNED') return 'info';
  if (s === 'PENDING_SIGN') return 'default';
  return 'error';
}

const columns = [
  { title: '期号', key: 'serial', width: 110, render: (b: Briefing) => h('span', { class: 'mono' }, b.serial) },
  {
    title: '标题',
    key: 'title',
    minWidth: 180,
    render: (b: Briefing) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(b) }, () => b.title)
  },
  { title: '部门', key: 'dept', width: 150 },
  { title: '作者', key: 'author', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (b: Briefing) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusType(b.status) }, () => STATUS_MAP[b.status])
  },
  {
    title: '落实进度',
    key: 'progress',
    width: 120,
    render: (b: Briefing) =>
      h('div', { class: 'prog-row' }, [
        h('div', { class: 'hbar-track' }, [h('div', { class: 'hbar-fill', style: { width: `${b.progress}%` } })]),
        h('span', { class: 'prog-val' }, `${b.progress}%`)
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    render: (b: Briefing) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(b) }, () => '详情')
      ];
      if (b.status === 'DRAFT') {
        btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(b) }, () => '编辑'));
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeBriefing(b) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除草稿专报「${b.title}」？删除后不可恢复。`
            }
          )
        );
      }
      if (b.status === 'DRAFT' || b.status === 'PENDING_SIGN') {
        btns.push(h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => sign(b) }, () => '签发'));
      }
      if (b.status === 'SIGNED' || b.status === 'IMPLEMENTING') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openRemark(b) }, () => '登记批示')
        );
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => closeBriefing(b) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '办结'),
              default: () => '确认该专报已办结？'
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="要情专报" desc="审计要情专报起草、签发、领导批示登记与落实进度跟踪">
    <PageAiAdvice page-key="insight/briefing" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="状态"
          :options="STATUS_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="期号 / 标题 / 部门"
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NInput v-model:value="operator" size="small" class="operator-input" placeholder="操作人" />
      <NButton size="small" @click="openDraft">起草专报</NButton>
      <NButton size="small" @click="exportListCsv">导出台账</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <section class="panel">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(b: Briefing) => b.id"
        >
          <template #empty>
            <NEmpty description="暂无匹配的专报，可调整筛选或起草新专报" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openDraft">起草专报</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">共 {{ total }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </section>
    </NSpin>

    <!-- 起草 / 编辑专报 -->
    <NDrawer v-model:show="draftModal.show" :width="620" placement="right">
      <NDrawerContent :title="draftModal.editingId ? '编辑草稿专报' : '起草专报'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              标题
              <i>*</i>
            </label>
            <NInput v-model:value="draftModal.form.title" size="small" maxlength="80" />
          </div>
          <div class="f-row">
            <label>
              所属部门
              <i>*</i>
            </label>
            <NInput v-model:value="draftModal.form.dept" size="small" placeholder="如：审计与风控部" />
          </div>
          <div class="f-row">
            <label>
              起草人
              <i>*</i>
            </label>
            <NInput v-model:value="draftModal.form.author" size="small" />
          </div>
          <div class="f-row span2">
            <label>
              正文
              <i>*</i>
            </label>
            <NInput v-model:value="draftModal.form.body" type="textarea" size="small" :rows="8" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="draftModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="draftModal.saving" @click="submitDraft">
              {{ draftModal.editingId ? '保存修改' : '保存草稿' }}
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detailDrawer" :width="600" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.title }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.serial }}</span>
            <NTag size="tiny" :bordered="false" :type="statusType(detail.status)">{{ STATUS_MAP[detail.status] }}</NTag>
            <span>{{ detail.dept }} · {{ detail.author }}</span>
            <span>起草于 {{ detail.createdAt }}</span>
            <span v-if="detail.signedAt">签发于 {{ detail.signedAt }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>专报正文</label>
          <p class="body">{{ detail.body }}</p>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>落实进度</label>
            <NButton
              v-if="detail.status !== 'DRAFT' && detail.status !== 'CLOSED'"
              size="tiny"
              type="primary"
              ghost
              @click="openProgress(detail)"
            >
              更新进度
            </NButton>
          </div>
          <div class="prog-row big">
            <div class="hbar-track"><div class="hbar-fill" :style="{ width: detail.progress + '%' }" /></div>
            <span class="prog-val">{{ detail.progress }}%</span>
          </div>
          <div v-if="detail.status === 'CLOSED'" class="muted">专报已办结，进度锁定为 {{ detail.progress }}%。</div>
        </div>

        <div class="d-block">
          <label>领导批示（{{ detail.remarks.length }}）</label>
          <div v-if="detail.remarks.length" class="remark-list">
            <div v-for="r in detail.remarks" :key="r.id" class="remark-row">
              <div class="remark-head">
                <span class="remark-leader">{{ r.leader }}</span>
                <span class="remark-date">{{ r.date }}</span>
                <NTag size="tiny" :bordered="false" :type="r.status === 'CLOSED' ? 'success' : 'warning'">
                  {{ r.status === 'CLOSED' ? '已办结' : '落实中' }}
                </NTag>
                <NPopconfirm @positive-click="removeRemark(r.id)">
                  <template #trigger>
                    <NButton size="tiny" text type="error" class="remark-del">删除</NButton>
                  </template>
                  确认删除该条批示登记？删除操作将写入办理留痕。
                </NPopconfirm>
              </div>
              <p>{{ r.content }}</p>
            </div>
          </div>
          <div v-else><NEmpty description="暂无领导批示，可在下方操作区登记" size="small" /></div>
        </div>

        <div class="d-block">
          <label>办理留痕（{{ detail.logs.length }}）</label>
          <ul v-if="detail.logs.length" class="timeline">
            <li v-for="log in detail.logs" :key="log.id">
              <span class="tl-time">{{ log.time }}</span>
              <NTag size="tiny" :bordered="false" type="info">{{ LOG_ACTION_TEXT[log.action] }}</NTag>
              <span class="tl-operator">{{ log.operator }}</span>
              <span class="tl-detail">{{ log.detail }}</span>
            </li>
          </ul>
          <NEmpty v-else description="暂无办理记录" size="small" />
        </div>

        <div class="d-ops">
          <NButton v-if="detail.status === 'DRAFT'" size="small" @click="openEdit(detail)">编辑草稿</NButton>
          <NPopconfirm v-if="detail.status === 'DRAFT'" @positive-click="removeBriefing(detail)">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除草稿</NButton>
            </template>
            确认删除该草稿专报？删除后不可恢复。
          </NPopconfirm>
          <NButton
            v-if="detail.status === 'DRAFT' || detail.status === 'PENDING_SIGN'"
            type="success"
            size="small"
            @click="sign(detail)"
          >
            签发专报
          </NButton>
          <NButton
            v-if="detail.status === 'SIGNED' || detail.status === 'IMPLEMENTING'"
            type="primary"
            size="small"
            @click="openRemark(detail)"
          >
            登记批示
          </NButton>
          <NButton
            v-if="detail.status === 'SIGNED' || detail.status === 'IMPLEMENTING'"
            size="small"
            @click="openProgress(detail)"
          >
            更新进度
          </NButton>
          <NPopconfirm
            v-if="detail.status === 'SIGNED' || detail.status === 'IMPLEMENTING'"
            @positive-click="closeBriefing(detail)"
          >
            <template #trigger>
              <NButton type="warning" size="small">办结专报</NButton>
            </template>
            确认该专报已办结？办结后进度与内容锁定。
          </NPopconfirm>
          <NButton size="small" @click="exportDetailWord">导出 Word</NButton>
          <NButton size="small" @click="exportDetailMarkdown">导出 Markdown</NButton>
          <NButton size="small" @click="detailDrawer = false">关闭</NButton>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 更新落实进度 -->
    <NDrawer v-model:show="progressModal.show" :width="440" placement="right">
      <NDrawerContent title="更新落实进度" closable>
        <div class="form-grid single">
          <div class="f-row span2">
            <label>进度（%）</label>
            <NInputNumber
              v-model:value="progressModal.progress"
              size="small"
              :min="0"
              :max="100"
              :step="5"
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>进展说明</label>
            <NInput
              v-model:value="progressModal.note"
              type="textarea"
              size="small"
              :rows="4"
              maxlength="200"
              placeholder="如：已完成现场核查，正在汇总整改台账"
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
      </NDrawerContent>
    </NDrawer>

    <!-- 登记批示 -->
    <NDrawer v-model:show="remarkModal.show" :width="480" placement="right">
      <NDrawerContent title="登记领导批示" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              批示领导
              <i>*</i>
            </label>
            <NInput v-model:value="remarkModal.leader" size="small" placeholder="如：分管副总经理" />
          </div>
          <div class="f-row span2">
            <label>
              批示内容
              <i>*</i>
            </label>
            <NInput v-model:value="remarkModal.content" type="textarea" size="small" :rows="4" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="remarkModal.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submitRemark">登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.prog-row,
.dt :deep(.prog-row) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
  align-items: center;
  gap: 8px;
}
.prog-row.big {
  grid-template-columns: minmax(0, 1fr) 56px;
}
.prog-val,
.dt :deep(.prog-val) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.hbar-track,
.dt :deep(.hbar-track) {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill,
.dt :deep(.hbar-fill) {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-top: 16px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.body {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.6;
  white-space: pre-wrap;
}
.remark-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.remark-row {
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.remark-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.remark-leader {
  font-weight: 600;
  color: var(--pv-text);
}
.remark-date {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.remark-row p {
  margin: 0;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.d-ops {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--pv-border-soft);
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.block-head label {
  margin-bottom: 0;
}
.remark-del {
  margin-left: auto;
}
.form-grid.single {
  grid-template-columns: minmax(0, 1fr);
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
.operator-input {
  width: 150px;
}
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.timeline li {
  display: grid;
  grid-template-columns: 132px 72px 88px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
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
</style>
