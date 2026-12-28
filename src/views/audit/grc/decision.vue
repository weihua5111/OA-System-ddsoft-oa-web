<script setup lang="ts">
// 20261225-chenweihua：FE-W30-03 决策事项管理。
// 「三重一大」决策事项台账（层级 / 议题 / 决策日期 / 执行状态；层级 + 状态 + 关键词筛选 + 分页）+
// 详情抽屉（决策依据 / 参会人员 / 执行跟踪）+ 登记事项弹窗。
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
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcMainApi } from '../api/grc-core-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import type {
  DecisionAttendee,
  DecisionItem,
  DecisionLevel,
  DecisionTrack,
  ExecStatus
} from '../demo/ext/grc-core-main';

defineOptions({ name: 'AuditGrcDecision' });

const LEVEL_MAP: Record<DecisionLevel, string> = {
  PARTY_COMMITTEE: '党委会',
  BOARD: '董事会',
  GM_MEETING: '总经理办公会'
};
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as DecisionLevel[]).map(k => ({ label: LEVEL_MAP[k], value: k }));
const EXEC_MAP: Record<ExecStatus, string> = {
  NOT_STARTED: '未启动',
  EXECUTING: '执行中',
  DONE: '已完成',
  BLOCKED: '受阻'
};
const EXEC_OPTIONS = (Object.keys(EXEC_MAP) as ExecStatus[]).map(k => ({ label: EXEC_MAP[k], value: k }));
const levelTag = (l: DecisionLevel): 'primary' | 'info' | 'warning' => {
  if (l === 'BOARD') return 'primary';
  if (l === 'PARTY_COMMITTEE') return 'info';
  return 'warning';
};
const execTag = (s: ExecStatus): 'success' | 'warning' | 'error' | 'default' => {
  if (s === 'DONE') return 'success';
  if (s === 'EXECUTING') return 'warning';
  if (s === 'BLOCKED') return 'error';
  return 'default';
};

const loading = ref(false);
const err = ref('');
const rows = ref<DecisionItem[]>([]);
const total = ref(0);

const query = reactive({
  level: null as DecisionLevel | null,
  execStatus: null as ExecStatus | null,
  keyword: '',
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
    const page = await grcMainApi.decision.page({
      level: query.level || undefined,
      execStatus: query.execStatus || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const mergedPage = overlayPage('c01-decision', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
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
  query.level = null;
  query.execStatus = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as DecisionItem | null });

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { subject: '', level: 'BOARD' as DecisionLevel, topic: '', decisionDate: '', basis: '' }
});

async function openDetail(item: DecisionItem): Promise<void> {
  try {
    const fetched = await grcMainApi.decision.detail(item.id);
    const [merged] = overlayList('c01-decision', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function advance(status: ExecStatus): Promise<void> {
  if (!detail.item) return;
  const before = detail.item.execStatus;
  try {
    await grcMainApi.decision.advance(detail.item.id, status);
    addTrace(traceScope('grc-decision', detail.item.id), '执行状态流转', `${EXEC_MAP[before]} → ${EXEC_MAP[status]}`);
    toastOk('执行状态已更新并留痕');
    await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 ----------------

function openEdit(item: DecisionItem): void {
  modal.editId = item.id;
  modal.form = {
    subject: item.subject,
    level: item.level,
    topic: item.topic,
    decisionDate: item.decisionDate,
    basis: item.basis
  };
  modal.show = true;
}

async function removeDecision(item: DecisionItem): Promise<void> {
  overlayRemove('c01-decision', item.id);
  addTrace(traceScope('grc-decision', item.id), '删除决策事项', `${item.code} ${item.subject}`);
  toastOk('决策事项已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  await load();
}

const exportColumns: C01Column<DecisionItem>[] = [
  { title: '编号', key: 'code' },
  { title: '决策事项', key: 'subject' },
  { title: '决策层级', key: 'level', format: d => LEVEL_MAP[d.level] },
  { title: '议题', key: 'topic' },
  { title: '决策日期', key: 'decisionDate' },
  { title: '执行状态', key: 'execStatus', format: d => EXEC_MAP[d.execStatus] },
  { title: '决策依据', key: 'basis' }
];

async function exportDecisions(): Promise<void> {
  try {
    const page = await grcMainApi.decision.page({
      level: query.level || undefined,
      execStatus: query.execStatus || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-decision', page.rows || []);
    const count = exportCsv(`决策事项台账-${fileStamp()}`, exportColumns, exportRows);
    addTrace(traceScope('grc-decision', '*'), '导出决策台账 CSV', `导出 ${count} 条`);
    toastOk(`已按当前筛选导出 ${count} 条决策事项（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 参会人员子表 ----------------

const attendeeModal = reactive({
  show: false,
  editIndex: -1,
  form: { name: '', role: '' }
});

function openAttendeeCreate(): void {
  attendeeModal.editIndex = -1;
  attendeeModal.form = { name: '', role: '' };
  attendeeModal.show = true;
}

function openAttendeeEdit(index: number): void {
  const a = detail.item?.attendees[index];
  if (!a) return;
  attendeeModal.editIndex = index;
  attendeeModal.form = { name: a.name, role: a.role };
  attendeeModal.show = true;
}

function persistDecision(): void {
  if (!detail.item) return;
  overlayUpsert('c01-decision', detail.item, true);
}

function submitAttendee(): void {
  const item = detail.item;
  if (!item) return;
  if (!attendeeModal.form.name.trim()) {
    toastError('请填写参会人姓名');
    return;
  }
  if (!attendeeModal.form.role.trim()) {
    toastError('请填写参会角色（如 董事 / 监事 / 部门负责人）');
    return;
  }
  const attendee: DecisionAttendee = {
    name: attendeeModal.form.name.trim(),
    role: attendeeModal.form.role.trim()
  };
  if (attendeeModal.editIndex >= 0) item.attendees.splice(attendeeModal.editIndex, 1, attendee);
  else item.attendees.push(attendee);
  persistDecision();
  addTrace(traceScope('grc-decision', item.id), '维护参会人员', `${attendee.name} · ${attendee.role}`);
  attendeeModal.show = false;
  toastOk('参会人员已保存');
}

function removeAttendee(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.attendees.splice(index, 1);
  persistDecision();
  addTrace(traceScope('grc-decision', item.id), '移除参会人员', removed?.name ?? '');
  toastOk('参会人员已移除');
}

// ---------------- 执行跟踪子表 ----------------

const trackModal = reactive({ show: false, form: { action: '', owner: '', date: dayjs().format('YYYY-MM-DD') } });

function openTrackCreate(): void {
  trackModal.form = { action: '', owner: '', date: dayjs().format('YYYY-MM-DD') };
  trackModal.show = true;
}

function submitTrack(): void {
  const item = detail.item;
  if (!item) return;
  if (!trackModal.form.action.trim()) {
    toastError('请填写跟踪动作 / 进展说明');
    return;
  }
  if (!trackModal.form.owner.trim()) {
    toastError('请填写经办责任人');
    return;
  }
  if (!trackModal.form.date) {
    toastError('请选择跟踪日期');
    return;
  }
  const record: DecisionTrack = {
    date: trackModal.form.date,
    action: trackModal.form.action.trim(),
    owner: trackModal.form.owner.trim()
  };
  item.track.unshift(record);
  persistDecision();
  addTrace(traceScope('grc-decision', item.id), '追加执行跟踪', `${record.date} ${record.action}`);
  trackModal.show = false;
  toastOk('跟踪记录已追加');
}

function removeTrack(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.track.splice(index, 1);
  persistDecision();
  addTrace(traceScope('grc-decision', item.id), '删除跟踪记录', removed?.action ?? '');
  toastOk('跟踪记录已删除');
}

// ---------------- 登记 / 编辑事项 ----------------

function openCreate(): void {
  modal.editId = '';
  modal.form = {
    subject: '',
    level: 'BOARD',
    topic: '',
    decisionDate: dayjs().format('YYYY-MM-DD'),
    basis: ''
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.subject.trim()) {
    toastError('请填写决策事项名称');
    return;
  }
  if (!f.decisionDate) {
    toastError('请选择决策日期');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editId) {
      const origin = rows.value.find(d => d.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('决策事项不存在或已被删除');
      const updated: DecisionItem = {
        ...origin,
        subject: f.subject.trim(),
        level: f.level,
        topic: f.topic.trim(),
        decisionDate: f.decisionDate,
        basis: f.basis.trim()
      };
      overlayUpsert('c01-decision', updated, true);
      addTrace(traceScope('grc-decision', updated.id), '编辑决策事项', `${updated.code} ${updated.subject}`);
      toastOk('事项已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
    } else {
      await grcMainApi.decision.create(f);
      addTrace(traceScope('grc-decision', '*'), '登记决策事项', `${f.subject}（${LEVEL_MAP[f.level]}）`);
      toastOk('事项已登记');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (d: DecisionItem) => h('span', { class: 'mono' }, d.code) },
  {
    title: '决策事项',
    key: 'subject',
    minWidth: 180,
    render: (d: DecisionItem) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(d) }, () => d.subject)
  },
  {
    title: '决策层级',
    key: 'level',
    width: 140,
    render: (d: DecisionItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTag(d.level) }, () => LEVEL_MAP[d.level])
  },
  {
    title: '议题',
    key: 'topic',
    minWidth: 180,
    render: (d: DecisionItem) => h('span', { class: 'ellipsis', title: d.topic }, d.topic)
  },
  {
    title: '决策日期',
    key: 'decisionDate',
    width: 110,
    render: (d: DecisionItem) => h('span', { class: 'muted' }, d.decisionDate)
  },
  {
    title: '执行状态',
    key: 'execStatus',
    width: 90,
    render: (d: DecisionItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: execTag(d.execStatus) }, () => EXEC_MAP[d.execStatus])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    fixed: 'right' as const,
    render: (d: DecisionItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(d) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(d) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeDecision(d) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除决策事项「${d.subject}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="决策事项管理" desc="「三重一大」决策事项台账：决策层级、议题、决策依据、参会人员与执行跟踪闭环">
    <PageAiAdvice page-key="grc/decision" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="决策层级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.execStatus"
          size="small"
          placeholder="执行状态"
          clearable
          :options="EXEC_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事项 / 议题"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportDecisions">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记事项</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1160"
          :row-key="(r: DecisionItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的决策事项" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">登记决策事项</NButton>
            </NEmpty>
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.subject }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="levelTag(detail.item.level)">
              {{ LEVEL_MAP[detail.item.level] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="execTag(detail.item.execStatus)">
              {{ EXEC_MAP[detail.item.execStatus] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>议题</label>
            {{ detail.item.topic }}
          </div>
          <div>
            <label>决策日期</label>
            {{ detail.item.decisionDate }}
          </div>
        </div>
        <div class="d-block">
          <label>决策依据</label>
          <p>{{ detail.item.basis }}</p>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>参会人员（{{ detail.item.attendees.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openAttendeeCreate">新增参会人</NButton>
          </div>
          <div class="attendee-list">
            <div v-for="(a, i) in detail.item.attendees" :key="`${a.name}-${i}`" class="attendee-row">
              <NTag size="small" :bordered="false" type="info">{{ a.name }} · {{ a.role }}</NTag>
              <span class="row-ops">
                <NButton text type="primary" size="tiny" @click="openAttendeeEdit(i)">编辑</NButton>
                <NPopconfirm @positive-click="removeAttendee(i)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">移除</NButton>
                  </template>
                  确认移除参会人「{{ a.name }}」？
                </NPopconfirm>
              </span>
            </div>
            <NEmpty v-if="!detail.item.attendees.length" description="暂无参会记录，点击右上角新增" size="small">
              <NButton size="tiny" type="primary" @click="openAttendeeCreate">新增参会人</NButton>
            </NEmpty>
          </div>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>执行跟踪（{{ detail.item.track.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openTrackCreate">追加跟踪</NButton>
          </div>
          <div class="track-list">
            <div v-for="(t, i) in detail.item.track" :key="`${t.date}-${i}`" class="track-item">
              <span class="muted">{{ t.date }}</span>
              <div class="track-main">
                <div>{{ t.action }}</div>
                <div class="muted">经办：{{ t.owner }}</div>
              </div>
              <NPopconfirm @positive-click="removeTrack(i)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除该条跟踪记录？
              </NPopconfirm>
            </div>
            <NEmpty v-if="!detail.item.track.length" description="尚未启动执行跟踪，可手动追加" size="small">
              <NButton size="tiny" type="primary" @click="openTrackCreate">追加跟踪记录</NButton>
            </NEmpty>
          </div>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-decision" />
        </div>
        <template #footer>
          <div class="d-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDecisions">导出台账</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="advance('EXECUTING')">
              <template #trigger>
                <NButton
                  size="small"
                  :disabled="detail.item.execStatus === 'EXECUTING' || detail.item.execStatus === 'DONE'"
                >
                  启动执行
                </NButton>
              </template>
              确认将该事项状态更新为执行中？
            </NPopconfirm>
            <NPopconfirm @positive-click="advance('DONE')">
              <template #trigger>
                <NButton size="small" type="success" :disabled="detail.item.execStatus === 'DONE'">标记完成</NButton>
              </template>
              确认该事项已执行完成？
            </NPopconfirm>
            <NPopconfirm @positive-click="advance('BLOCKED')">
              <template #trigger>
                <NButton size="small" type="warning" :disabled="detail.item.execStatus === 'BLOCKED'">标记受阻</NButton>
              </template>
              确认将该事项标记为执行受阻？状态变更将记入执行跟踪。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记 / 编辑事项 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑决策事项' : '登记决策事项'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            事项名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.subject" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>决策层级</label>
          <NSelect v-model:value="modal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>决策日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.decisionDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="请选择决策日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>议题</label>
          <NInput v-model:value="modal.form.topic" size="small" placeholder="本次会议审议议题" />
        </div>
        <div class="f-row span2">
          <label>决策依据</label>
          <NInput v-model:value="modal.form.basis" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 参会人新增 / 编辑 -->
    <NModal
      v-model:show="attendeeModal.show"
      preset="card"
      :title="attendeeModal.editIndex >= 0 ? '编辑参会人' : '新增参会人'"
      style="width: 420px"
    >
      <div class="form-block">
        <label>
          姓名
          <i>*</i>
        </label>
        <NInput v-model:value="attendeeModal.form.name" size="small" placeholder="参会人姓名" />
        <label>
          角色
          <i>*</i>
        </label>
        <NInput v-model:value="attendeeModal.form.role" size="small" placeholder="如 董事 / 监事 / 部门负责人" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="attendeeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitAttendee">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 追加执行跟踪 -->
    <NModal v-model:show="trackModal.show" preset="card" title="追加执行跟踪记录" style="width: 460px">
      <div class="form-block">
        <label>
          跟踪日期
          <i>*</i>
        </label>
        <NDatePicker
          v-model:formatted-value="trackModal.form.date"
          type="date"
          value-format="yyyy-MM-dd"
          size="small"
          style="width: 100%"
        />
        <label>
          进展 / 动作说明
          <i>*</i>
        </label>
        <NInput v-model:value="trackModal.form.action" type="textarea" :rows="3" size="small" />
        <label>
          经办责任人
          <i>*</i>
        </label>
        <NInput v-model:value="trackModal.form.owner" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="trackModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitTrack">追加</NButton>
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
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.track-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.track-item {
  display: flex;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text);
}
.track-main {
  flex: 1 1 auto;
  min-width: 0;
}
.d-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.d-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.d-label-row label {
  margin: 0;
}
.attendee-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.attendee-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.row-ops {
  display: inline-flex;
  gap: 2px;
  flex: 0 0 auto;
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.form-block label {
  color: var(--pv-text-2);
}
.form-block label i,
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>
