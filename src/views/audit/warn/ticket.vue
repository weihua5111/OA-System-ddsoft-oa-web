<script setup lang="ts">
// 20261225-chenweihua：FE-W28-03 预警工单流转。
// 状态 / 超期筛选 + 关键词 + 分页；详情抽屉含流程时间线、附件清单与模拟上传；
// 核实 → 整改 → 复核 → 关闭 各环节意见弹窗，超期红色提示。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { type C08Trace, c08AppendTrace, c08Traces, useC08Selection } from '../demo/ext/depth-C08';
import type { WarnEventLevel, WarnTicket, WarnTicketStageKey } from '../demo/ext/warn-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWarnTicket' });

const STORE = 'warn.ticket';

const STAGE_MAP: Record<WarnTicketStageKey, string> = {
  VERIFY: '核实中',
  RECTIFY: '整改中',
  REVIEW: '复核中',
  CLOSED: '已关闭'
};
const STAGE_OPTIONS = Object.entries(STAGE_MAP).map(([value, label]) => ({ label, value }));
const LEVEL_MAP: Record<string, string> = { CRITICAL: '严重', HIGH: '高', MEDIUM: '中', LOW: '低' };
const LEVEL_OPTIONS = Object.entries(LEVEL_MAP).map(([value, label]) => ({ label, value }));

function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'CRITICAL') return 'error';
  if (level === 'HIGH') return 'warning';
  if (level === 'MEDIUM') return 'info';
  return 'default';
}

function stageTagType(stage: string): 'warning' | 'info' | 'success' | 'default' {
  if (stage === 'VERIFY') return 'warning';
  if (stage === 'RECTIFY') return 'info';
  if (stage === 'REVIEW') return 'success';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const rows = ref<WarnTicket[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  status: null as string | null,
  overdue: null as number | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await warnOpsApi.ticket.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      overdue: query.overdue === null ? undefined : query.overdue,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.overdue = null;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉与流转 ----------------

const detail = reactive({ show: false, ticket: null as WarnTicket | null });
const actionModal = reactive({ show: false, stage: '' as WarnTicketStageKey | '', opinion: '', saving: false });
const detailLoading = ref(false);
const uploading = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const drawerTraces = ref<C08Trace[]>([]);
const removingId = ref('');
const batchRemoving = ref(false);
const { checkedKeys, onChecked, clear: clearChecked } = useC08Selection<WarnTicket>();

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  mode: 'create' as 'create' | 'edit',
  deadlineTs: null as number | null,
  form: { title: '', eventName: '', orgName: '', assignee: '', level: 'MEDIUM' as WarnEventLevel, deadline: '' }
});

function refreshTraces(): void {
  drawerTraces.value = detail.ticket ? c08Traces(STORE, detail.ticket.id) : [];
}

async function openDetail(t: WarnTicket): Promise<void> {
  detailLoading.value = true;
  try {
    detail.ticket = await warnOpsApi.ticket.detail(t.id);
    detail.show = true;
    refreshTraces();
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

function openCreate(): void {
  editModal.mode = 'create';
  editModal.id = '';
  editModal.deadlineTs = null;
  editModal.form = { title: '', eventName: '', orgName: '', assignee: '', level: 'MEDIUM', deadline: '' };
  editModal.show = true;
}

function openEdit(t: WarnTicket): void {
  editModal.mode = 'edit';
  editModal.id = t.id;
  editModal.form = {
    title: t.title,
    eventName: t.eventName,
    orgName: t.orgName,
    assignee: t.assignee,
    level: t.level,
    deadline: t.deadline
  };
  editModal.deadlineTs = t.deadline ? new Date(`${t.deadline}T00:00:00`).getTime() : null;
  editModal.show = true;
}

function onDeadlineChange(ts: number | null): void {
  editModal.deadlineTs = ts;
  if (ts) {
    const d = new Date(ts);
    const m = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    editModal.form.deadline = `${d.getFullYear()}-${m}-${day}`;
  } else {
    editModal.form.deadline = '';
  }
}

async function submitEdit(): Promise<void> {
  const f = editModal.form;
  if (!f.title.trim()) {
    toastError('请填写工单标题');
    return;
  }
  if (!f.assignee.trim()) {
    toastError('请填写承办人');
    return;
  }
  if (!f.deadline) {
    toastError('请选择截止日期');
    return;
  }
  editModal.saving = true;
  try {
    if (editModal.mode === 'create') {
      const id = await warnOpsApi.ticket.create({ ...f });
      c08AppendTrace(STORE, id, { action: '人工建单', note: `创建工单「${f.title.trim()}」` });
      toastOk('工单已创建（演示内存态）');
    } else {
      await warnOpsApi.ticket.update(editModal.id, { ...f });
      c08AppendTrace(STORE, editModal.id, { action: '编辑工单', note: `更新工单「${f.title.trim()}」` });
      toastOk('工单已保存（演示内存态）');
      if (detail.ticket?.id === editModal.id) await openDetail({ id: editModal.id } as WarnTicket);
    }
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function removeOne(t: WarnTicket): Promise<void> {
  removingId.value = t.id;
  try {
    await warnOpsApi.ticket.remove(t.id);
    toastOk(`工单「${t.code}」已删除（已关闭工单受留痕保护不可删）`);
    if (detail.ticket?.id === t.id) detail.show = false;
    clearChecked();
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    removingId.value = '';
  }
}

async function batchRemove(): Promise<void> {
  const ids = checkedKeys.value;
  if (!ids.length) {
    toastError('请先勾选要删除的工单');
    return;
  }
  batchRemoving.value = true;
  const results = await Promise.allSettled(ids.map(id => warnOpsApi.ticket.remove(id)));
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  const ok = results.length - failed.length;
  batchRemoving.value = false;
  clearChecked();
  await load();
  if (failed.length) {
    toastError(
      `已删除 ${ok} 张，${failed.length} 张被拦截：${failed[0].reason instanceof Error ? failed[0].reason.message : '已关闭工单不可删除'}`
    );
  } else {
    toastOk(`已批量删除 ${ok} 张工单（演示内存态）`);
  }
}

async function removeAttachment(index: number): Promise<void> {
  if (!detail.ticket) return;
  try {
    await warnOpsApi.ticket.attachmentRemove(detail.ticket.id, index);
    c08AppendTrace(STORE, detail.ticket.id, { action: '删除附件', note: `删除第 ${index + 1} 个附件` });
    await openDetail(detail.ticket);
    toastOk('附件已删除');
  } catch (e) {
    toastError(e);
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function pickFile(): void {
  fileInput.value?.click();
}

/** 选择真实文件后调用演示态上传登记接口，并以真实文件元数据刷新附件清单 */
async function onFileChange(ev: Event): Promise<void> {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !detail.ticket) return;
  uploading.value = true;
  try {
    const att = await warnOpsApi.ticket.upload(detail.ticket.id);
    await openDetail(detail.ticket);
    const list = detail.ticket?.attachments || [];
    const last = list[list.length - 1];
    if (last && last.name === att.name) {
      last.name = file.name;
      last.size = formatFileSize(file.size);
    }
    toastOk(`附件「${file.name}」已上传并登记（演示内存态）`);
  } catch (e) {
    toastError(e);
  } finally {
    uploading.value = false;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 按当前筛选导出工单 CSV（最多 500 条） */
async function exportTickets(): Promise<void> {
  try {
    const page = await warnOpsApi.ticket.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      overdue: query.overdue === null ? undefined : query.overdue,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的工单');
      return;
    }
    const lines = [
      ['工单号', '事项', '关联事件', '级别', '状态', '超期天数', '截止日期', '责任人', '责任部门', '创建时间', '附件数']
        .map(csvCell)
        .join(','),
      ...list.map(t =>
        [
          t.code,
          t.title,
          t.eventCode,
          LEVEL_MAP[t.level] || t.level,
          STAGE_MAP[t.status],
          t.overdueDays,
          t.deadline,
          t.assignee,
          t.orgName,
          t.createdAt,
          t.attachments.length
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `预警工单清单-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 张工单`);
  } catch (e) {
    toastError(e);
  }
}

function openAction(stage: WarnTicketStageKey): void {
  actionModal.stage = stage;
  actionModal.opinion = '';
  actionModal.show = true;
}

async function submitAction(): Promise<void> {
  if (!detail.ticket) return;
  if (!actionModal.opinion.trim()) {
    toastError('请填写环节意见');
    return;
  }
  actionModal.saving = true;
  try {
    await warnOpsApi.ticket.advance(detail.ticket.id, actionModal.stage as WarnTicketStageKey, actionModal.opinion);
    c08AppendTrace(STORE, detail.ticket.id, {
      action: `流转至「${STAGE_MAP[actionModal.stage as WarnTicketStageKey]}」`,
      note: actionModal.opinion.trim()
    });
    toastOk('流转意见已提交并写入时间线');
    actionModal.show = false;
    await openDetail(detail.ticket);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    actionModal.saving = false;
  }
}

const NEXT: Record<WarnTicketStageKey, WarnTicketStageKey | null> = {
  VERIFY: 'RECTIFY',
  RECTIFY: 'REVIEW',
  REVIEW: 'CLOSED',
  CLOSED: null
};

function canAct(stage: WarnTicketStageKey): boolean {
  const cur = detail.ticket?.status;
  if (!cur || cur === 'CLOSED') return false;
  return stage === cur || NEXT[cur] === stage;
}

const ticketColumns = [
  { type: 'selection' as const, width: 42, fixed: 'left' as const },
  { title: '工单号', key: 'code', width: 128, render: (r: WarnTicket) => h('span', { class: 'mono' }, r.code) },
  {
    title: '事项',
    key: 'title',
    minWidth: 200,
    render: (r: WarnTicket) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title),
        h('div', { class: 'sub-text' }, r.eventName)
      ])
  },
  {
    title: '级别',
    key: 'level',
    width: 80,
    render: (r: WarnTicket) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTagType(r.level) }, () => LEVEL_MAP[r.level])
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: WarnTicket) =>
      h(NTag, { size: 'tiny', bordered: false, type: stageTagType(r.status) }, () => STAGE_MAP[r.status])
  },
  {
    title: '超期',
    key: 'overdueDays',
    width: 110,
    render: (r: WarnTicket) =>
      r.overdueDays > 0
        ? h(NTag, { size: 'tiny', type: 'error', bordered: false }, () => `已超期 ${r.overdueDays} 天`)
        : h('span', { class: 'muted' }, '未超期')
  },
  {
    title: '截止日期',
    key: 'deadline',
    width: 110,
    render: (r: WarnTicket) => h('span', { class: 'num' }, r.deadline)
  },
  { title: '责任人', key: 'assignee', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    fixed: 'right' as const,
    render: (r: WarnTicket) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除工单「${r.code}」？已关闭工单为闭环留痕不可删除。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="预警工单" desc="预警事件转办工单：核实、整改、复核、关闭全流程跟踪，超期工单红色标识">
    <PageAiAdvice page-key="warn/ticket" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="工单 / 标题 / 事件 / 责任人"
          clearable
          class="f-kw"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-status"
          :options="STAGE_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.overdue"
          size="small"
          placeholder="超期"
          clearable
          class="f-overdue"
          :options="[
            { label: '已超期', value: 1 },
            { label: '未超期', value: 0 }
          ]"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportTickets">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建工单</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <div v-if="checkedKeys.length" class="batch-bar">
        <span>已勾选 {{ checkedKeys.length }} 张工单</span>
        <NPopconfirm @positive-click="batchRemove">
          <template #trigger>
            <NButton size="tiny" type="error" ghost :loading="batchRemoving">批量删除</NButton>
          </template>
          确认删除勾选工单？已关闭工单会被拦截。
        </NPopconfirm>
        <NButton size="tiny" @click="clearChecked">取消选择</NButton>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="ticketColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: WarnTicket) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onChecked"
        >
          <template #empty>
            <NEmpty description="暂无预警工单，可人工建单或由预警事件转办" size="small">
              <NButton size="small" type="primary" @click="openCreate">新建工单</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.ticket" closable>
        <NSpin :show="detailLoading">
          <div class="d-head">
            <div class="d-name">{{ detail.ticket.title }}</div>
            <div class="d-meta">
              <NTag size="small" :bordered="false" :type="levelTagType(detail.ticket.level)">
                {{ LEVEL_MAP[detail.ticket.level] }}
              </NTag>
              <NTag size="small" :bordered="false" :type="stageTagType(detail.ticket.status)">
                {{ STAGE_MAP[detail.ticket.status] }}
              </NTag>
              <NTag v-if="detail.ticket.overdueDays > 0" size="small" type="error" :bordered="false">
                已超期 {{ detail.ticket.overdueDays }} 天
              </NTag>
              <span>{{ detail.ticket.code }}</span>
            </div>
          </div>

          <div class="d-grid">
            <div>
              <label>关联事件</label>
              {{ detail.ticket.eventCode }}
            </div>
            <div>
              <label>责任部门</label>
              {{ detail.ticket.orgName }}
            </div>
            <div>
              <label>责任人</label>
              {{ detail.ticket.assignee }}
            </div>
            <div>
              <label>创建时间</label>
              {{ detail.ticket.createdAt }}
            </div>
            <div>
              <label>截止日期</label>
              {{ detail.ticket.deadline }}
            </div>
            <div>
              <label>附件数</label>
              {{ detail.ticket.attachments.length }}
            </div>
          </div>

          <div class="d-block">
            <label>流程时间线</label>
            <div class="timeline">
              <div v-for="(s, i) in detail.ticket.timeline" :key="i" class="tl-item">
                <div class="tl-dot" :class="`is-${s.stage}`" />
                <div class="tl-body">
                  <div class="tl-head">
                    <span class="tl-stage">{{ STAGE_MAP[s.stage] }}</span>
                    <span class="tl-by">{{ s.by }}</span>
                    <span class="tl-at">{{ s.at }}</span>
                  </div>
                  <p class="tl-opinion">{{ s.opinion }}</p>
                </div>
              </div>
              <NEmpty v-if="!detail.ticket.timeline.length" description="暂无流程记录" size="small" />
            </div>
          </div>

          <div class="d-block">
            <label>附件清单</label>
            <div v-if="detail.ticket.attachments.length" class="att-list">
              <div v-for="(a, i) in detail.ticket.attachments" :key="i" class="att-row">
                <span class="att-name">{{ a.name }}</span>
                <span class="att-size">{{ a.size }}</span>
                <NPopconfirm @positive-click="removeAttachment(i)">
                  <template #trigger>
                    <NButton text size="tiny" type="error">删除</NButton>
                  </template>
                  确认删除该附件登记记录？（演示态仅移除内存记录）
                </NPopconfirm>
              </div>
            </div>
            <div v-else><NEmpty description="暂无附件" size="small" /></div>
            <input ref="fileInput" type="file" class="file-input" @change="onFileChange" />
            <NButton size="small" class="mt8" :loading="uploading" @click="pickFile">
              {{ uploading ? '上传中…' : '选择文件上传附件' }}
            </NButton>
            <span class="upload-hint">支持任意格式，演示态仅在当前内存数据中登记附件名称与大小</span>
          </div>

          <div class="d-links">
            <NButton
              v-for="stage in ['VERIFY', 'RECTIFY', 'REVIEW', 'CLOSED'] as WarnTicketStageKey[]"
              :key="stage"
              size="small"
              type="primary"
              :disabled="!canAct(stage)"
              :title="canAct(stage) ? '' : '当前环节不可执行该操作（工单已关闭或环节不匹配）'"
              @click="openAction(stage)"
            >
              {{ STAGE_MAP[stage] }}
            </NButton>
          </div>

          <div class="d-block">
            <label>补充操作留痕（演示内存态，流转记录见上方时间线）</label>
            <div v-for="(t, i) in drawerTraces" :key="i" class="trace-row">
              <span class="trace-time">{{ t.at }}</span>
              <NTag size="tiny" :bordered="false" type="success">{{ t.action }}</NTag>
              <span class="trace-by">{{ t.operator }}</span>
              <span v-if="t.note" class="trace-note">{{ t.note }}</span>
            </div>
            <NEmpty v-if="!drawerTraces.length" description="本次会话暂无补充留痕" size="small" />
          </div>
        </NSpin>
        <template #footer>
          <div class="m-foot drawer-foot">
            <NButton size="small" type="primary" ghost @click="openEdit(detail.ticket)">编辑工单</NButton>
            <NPopconfirm @positive-click="removeOne(detail.ticket)">
              <template #trigger>
                <NButton size="small" type="error" ghost :loading="removingId === detail.ticket.id">删除工单</NButton>
              </template>
              确认删除该工单？已关闭工单受留痕保护不可删除。
            </NPopconfirm>
            <NButton size="small" type="primary" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建 / 编辑工单 -->
    <NModal
      v-model:show="editModal.show"
      preset="card"
      class="edit-modal"
      :title="editModal.mode === 'create' ? '新建预警工单' : '编辑工单'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            工单标题
            <i>*</i>
          </label>
          <NInput
            v-model:value="editModal.form.title"
            size="small"
            maxlength="80"
            placeholder="如：应收账款逾期核查整改"
          />
        </div>
        <div class="f-row span2">
          <label>关联事件</label>
          <NInput
            v-model:value="editModal.form.eventName"
            size="small"
            maxlength="80"
            placeholder="事件名称 / 编号（人工建单可留空）"
          />
        </div>
        <div class="f-row">
          <label>级别</label>
          <NSelect v-model:value="editModal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="editModal.form.orgName" size="small" placeholder="如：内控管理部" />
        </div>
        <div class="f-row">
          <label>
            承办人
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.assignee" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>
            截止日期
            <i>*</i>
          </label>
          <NDatePicker
            :value="editModal.deadlineTs"
            type="date"
            size="small"
            class="full"
            clearable
            @update:value="onDeadlineChange"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 环节意见弹窗 -->
    <NModal v-model:show="actionModal.show" preset="card" class="action-modal" title="环节意见">
      <div class="form-block">
        <label>意见说明</label>
        <NInput
          v-model:value="actionModal.opinion"
          type="textarea"
          size="small"
          :rows="3"
          placeholder="填写本环节核实 / 整改 / 复核 / 关闭结论"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="actionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="actionModal.saving" @click="submitAction">提交</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.f-kw {
  width: 230px;
}
.f-status {
  width: 120px;
}
.f-overdue {
  width: 110px;
}
.action-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.file-input {
  display: none;
}
.upload-hint {
  font-size: 11px;
  color: var(--pv-muted);
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 280px;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.muted) {
  color: var(--pv-muted);
  font-size: 12px;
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
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
.mt8 {
  margin-top: 8px;
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 6px;
  color: var(--pv-muted);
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
  border-radius: 50%;
  background: var(--pv-muted);
}
.tl-dot.is-VERIFY {
  background: var(--pv-warning);
}
.tl-dot.is-RECTIFY {
  background: var(--pv-info);
}
.tl-dot.is-REVIEW {
  background: var(--pv-success);
}
.tl-dot.is-CLOSED {
  background: var(--pv-text-2);
}
.tl-body {
  min-width: 0;
  flex: 1;
}
.tl-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
}
.tl-stage {
  font-weight: 600;
}
.tl-by,
.tl-at {
  color: var(--pv-muted);
  font-size: 11px;
}
.tl-opinion {
  margin: 4px 0 0;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.att-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.att-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.att-name {
  color: var(--pv-text);
  font-size: 12px;
}
.att-size {
  color: var(--pv-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.d-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
  background: var(--pv-primary-soft);
  border-radius: var(--pv-radius-sm);
}
.trace-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 12px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-by {
  color: var(--pv-text-2);
}
.trace-note {
  flex-basis: 100%;
  color: var(--pv-text);
}
.drawer-foot {
  flex-wrap: wrap;
}
.edit-modal {
  width: 620px;
  max-width: calc(100vw - 32px);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
.full {
  width: 100%;
}
</style>
