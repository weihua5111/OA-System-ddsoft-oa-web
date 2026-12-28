<script setup lang="ts">
// 20261225-chenweihua：FE-W31-06 管理评审。
// 评审会议列表（年度 / 状态 + 分页）+ 详情抽屉（评审输入 / 输出 / 决议跟踪）+ 新建评审弹窗 + 决议闭环操作。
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
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayNewId,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type {
  DecisionStatus,
  MgmtReview,
  ReviewDecision,
  ReviewMaterial,
  ReviewStatus
} from '../demo/ext/grc-arch-main';
import { DECISION_STATUS_MAP, REVIEW_STATUS_MAP, REVIEW_STATUS_OPTIONS } from '../demo/ext/grc-arch-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcMgmtReview' });

const loading = ref(false);
const err = ref('');
const rows = ref<MgmtReview[]>([]);
const total = ref(0);

const query = reactive({ year: '', status: null as ReviewStatus | null, pageNum: 1, pageSize: 10 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const reviewTag: Record<ReviewStatus, 'warning' | 'info' | 'success'> = {
  PLANNED: 'warning',
  HELD: 'info',
  CLOSED: 'success'
};
const decisionTag: Record<DecisionStatus, 'warning' | 'info' | 'success'> = {
  OPEN: 'warning',
  DOING: 'info',
  CLOSED: 'success'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchMainApi.review.page({
      year: query.year.trim() || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const mergedPage = overlayPage('c01-review', page.rows || [], page.total || 0);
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

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.year = '';
  query.status = null;
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<MgmtReview | null>(null);

async function openDetail(item: MgmtReview): Promise<void> {
  try {
    const fetched = await grcArchMainApi.review.detail(item.id);
    const [merged] = overlayList('c01-review', [fetched]);
    detail.value = merged ?? fetched;
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

function persistDetail(): void {
  const item = detail.value;
  if (!item) return;
  item.inputCount = item.inputs.length;
  item.outputCount = item.outputs.length;
  item.decisionCount = item.decisions.length;
  overlayUpsert('c01-review', item, true);
  const idx = rows.value.findIndex(r => r.id === item.id);
  if (idx >= 0) rows.value[idx] = item;
}

// ---------------- 评审编辑 / 删除 / 导出 / 状态流转 ----------------

const editModal = reactive({ show: false, editId: '', form: { period: '', host: '', date: '' } });

function openEdit(item: MgmtReview): void {
  editModal.editId = item.id;
  editModal.form = { period: item.period, host: item.host, date: item.date };
  editModal.show = true;
}

function submitEdit(): void {
  const origin = detail.value ?? rows.value.find(r => r.id === editModal.editId);
  if (!origin) return;
  if (!editModal.form.period.trim()) {
    toastError('请填写评审期次');
    return;
  }
  if (!editModal.form.date) {
    toastError('请选择评审日期');
    return;
  }
  const updated: MgmtReview = {
    ...origin,
    period: editModal.form.period.trim(),
    host: editModal.form.host.trim(),
    date: editModal.form.date
  };
  overlayUpsert('c01-review', updated, true);
  addTrace(traceScope('grc-review', updated.id), '编辑管理评审', updated.period);
  if (detail.value?.id === updated.id) detail.value = updated;
  editModal.show = false;
  toastOk('评审记录已更新（演示内存态，刷新复位）');
  load();
}

async function removeReview(item: MgmtReview): Promise<void> {
  overlayRemove('c01-review', item.id);
  addTrace(traceScope('grc-review', item.id), '删除管理评审', item.period);
  toastOk('评审记录已删除（演示内存态，刷新复位）');
  if (detail.value?.id === item.id) detailShow.value = false;
  await load();
}

const NEXT_REVIEW: Partial<Record<ReviewStatus, { to: ReviewStatus; label: string }>> = {
  PLANNED: { to: 'HELD', label: '召开评审会' },
  HELD: { to: 'CLOSED', label: '评审闭环' }
};

function advanceReview(item: MgmtReview): void {
  const next = NEXT_REVIEW[item.status];
  if (!next) {
    toastError('评审已闭环，不可继续流转');
    return;
  }
  const updated: MgmtReview = { ...item, status: next.to };
  overlayUpsert('c01-review', updated, true);
  addTrace(
    traceScope('grc-review', item.id),
    '评审状态流转',
    `${REVIEW_STATUS_MAP[item.status]} → ${REVIEW_STATUS_MAP[next.to]}`
  );
  if (detail.value?.id === item.id) detail.value = updated;
  toastOk(`已流转为「${REVIEW_STATUS_MAP[next.to]}」并留痕`);
  load();
}

const exportColumns: C01Column<MgmtReview>[] = [
  { title: '编号', key: 'code' },
  { title: '评审期次', key: 'period' },
  { title: '日期', key: 'date' },
  { title: '主持人', key: 'host' },
  { title: '输入材料数', key: 'inputCount' },
  { title: '输出结论数', key: 'outputCount' },
  { title: '决议数', key: 'decisionCount' },
  { title: '状态', key: 'status', format: r => REVIEW_STATUS_MAP[r.status] }
];

async function exportReviews(): Promise<void> {
  try {
    const page = await grcArchMainApi.review.page({
      year: query.year.trim() || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-review', page.rows || []);
    const count = exportCsv(`管理评审台账-${fileStamp()}`, exportColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 条评审记录（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 决议子表 ----------------

const decisionModal = reactive({
  show: false,
  editId: '',
  form: { title: '', owner: '', dueDate: '' }
});

function openDecisionCreate(): void {
  decisionModal.editId = '';
  decisionModal.form = { title: '', owner: '', dueDate: dayjs().add(30, 'day').format('YYYY-MM-DD') };
  decisionModal.show = true;
}

function openDecisionEdit(d: ReviewDecision): void {
  decisionModal.editId = d.id;
  decisionModal.form = { title: d.title, owner: d.owner, dueDate: d.dueDate };
  decisionModal.show = true;
}

function submitDecision(): void {
  const item = detail.value;
  if (!item) return;
  if (!decisionModal.form.title.trim()) {
    toastError('请填写决议事项');
    return;
  }
  if (!decisionModal.form.owner.trim()) {
    toastError('请填写责任部门 / 责任人');
    return;
  }
  if (!decisionModal.form.dueDate) {
    toastError('请选择完成期限');
    return;
  }
  if (decisionModal.editId) {
    const target = item.decisions.find(d => d.id === decisionModal.editId);
    if (target) {
      target.title = decisionModal.form.title.trim();
      target.owner = decisionModal.form.owner.trim();
      target.dueDate = decisionModal.form.dueDate;
      addTrace(traceScope('grc-review', item.id), '编辑决议事项', target.title);
    }
  } else {
    const decision: ReviewDecision = {
      id: overlayNewId('C01DEC'),
      code: `DEC-LOCAL-${Date.now().toString(36).toUpperCase()}`,
      title: decisionModal.form.title.trim(),
      owner: decisionModal.form.owner.trim(),
      status: 'OPEN',
      dueDate: decisionModal.form.dueDate
    };
    item.decisions.push(decision);
    addTrace(
      traceScope('grc-review', item.id),
      '新增决议事项',
      `${decision.title}（${decision.owner}，期限 ${decision.dueDate}）`
    );
  }
  persistDetail();
  decisionModal.show = false;
  toastOk('决议已保存');
}

function removeDecision(id: string): void {
  const item = detail.value;
  if (!item) return;
  const idx = item.decisions.findIndex(d => d.id === id);
  const [removed] = item.decisions.splice(idx, 1);
  persistDetail();
  addTrace(traceScope('grc-review', item.id), '删除决议事项', removed?.title ?? '');
  toastOk('决议已删除');
}

const NEXT_DECISION: Partial<Record<DecisionStatus, DecisionStatus>> = { OPEN: 'DOING', DOING: 'CLOSED' };

function closeDecision(decisionId: string): void {
  const item = detail.value;
  if (!item) return;
  const target = item.decisions.find(d => d.id === decisionId);
  if (!target) return;
  const next = NEXT_DECISION[target.status];
  if (!next) {
    toastError('该决议已闭环');
    return;
  }
  target.status = next;
  persistDetail();
  addTrace(traceScope('grc-review', item.id), '决议状态流转', `${target.title} → ${DECISION_STATUS_MAP[next]}`);
  toastOk(`决议已流转为「${DECISION_STATUS_MAP[next]}」并留痕`);
}

// ---------------- 输入 / 输出材料子表 ----------------

const matForm = reactive({ inputLabel: '', inputContent: '', outputLabel: '', outputContent: '' });

function addMaterial(kind: 'inputs' | 'outputs'): void {
  const item = detail.value;
  if (!item) return;
  const label = (kind === 'inputs' ? matForm.inputLabel : matForm.outputLabel).trim();
  const content = (kind === 'inputs' ? matForm.inputContent : matForm.outputContent).trim();
  if (!label || !content) {
    toastError('请填写材料名称与内容摘要');
    return;
  }
  const mat: ReviewMaterial = { label, content };
  item[kind].push(mat);
  persistDetail();
  addTrace(traceScope('grc-review', item.id), kind === 'inputs' ? '新增评审输入材料' : '新增评审输出结论', label);
  if (kind === 'inputs') {
    matForm.inputLabel = '';
    matForm.inputContent = '';
  } else {
    matForm.outputLabel = '';
    matForm.outputContent = '';
  }
  toastOk('材料已添加');
}

function removeMaterial(kind: 'inputs' | 'outputs', index: number): void {
  const item = detail.value;
  if (!item) return;
  const [removed] = item[kind].splice(index, 1);
  persistDetail();
  addTrace(
    traceScope('grc-review', item.id),
    kind === 'inputs' ? '删除输入材料' : '删除输出结论',
    removed?.label ?? ''
  );
  toastOk('材料已删除');
}

// ---------------- 新建评审 ----------------

const modal = reactive({ show: false, saving: false, form: { period: '', host: '', date: '' } });

function openCreate(): void {
  modal.form = { period: '', host: '', date: dayjs().format('YYYY-MM-DD') };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.period.trim()) {
    toastError('请填写评审期次');
    return;
  }
  if (!modal.form.date) {
    toastError('请选择评审日期');
    return;
  }
  modal.saving = true;
  try {
    await grcArchMainApi.review.create({
      period: modal.form.period.trim(),
      host: modal.form.host.trim(),
      date: modal.form.date
    });
    toastOk('管理评审已创建');
    addTrace(traceScope('grc-review', '*'), '新建管理评审', modal.form.period.trim());
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 80, render: (item: MgmtReview) => h('span', { class: 'mono' }, item.code) },
  {
    title: '评审期次',
    key: 'period',
    minWidth: 180,
    render: (item: MgmtReview) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.period)
  },
  { title: '日期', key: 'date', width: 110 },
  { title: '主持人', key: 'host', width: 150 },
  {
    title: '输入材料',
    key: 'inputCount',
    width: 90,
    render: (item: MgmtReview) => h('span', { class: 'num' }, String(item.inputCount))
  },
  {
    title: '决议事项',
    key: 'decisionCount',
    width: 90,
    render: (item: MgmtReview) => h('span', { class: 'num' }, String(item.decisionCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: MgmtReview) =>
      h(NTag, { size: 'small', bordered: false, type: reviewTag[item.status] }, () => REVIEW_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (item: MgmtReview) =>
      h('div', { class: 'row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReview(item) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除评审记录「${item.period}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="管理评审" desc="管理评审会议输入材料、输出决议与决议事项闭环跟踪">
    <PageAiAdvice page-key="grc/mgmt-review" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.year"
          size="small"
          placeholder="年度 / 期次关键词"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="REVIEW_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportReviews">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建评审</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="940"
          :row-key="(r: MgmtReview) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无管理评审记录" size="small" />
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
      </div>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="640" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.period }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="reviewTag[detail.status]">
              {{ REVIEW_STATUS_MAP[detail.status] }}
            </NTag>
            <span>主持人 {{ detail.host }}</span>
            <span>{{ detail.date }}</span>
            <span>编号 {{ detail.code }}</span>
          </div>
        </div>

        <div class="d-block">
          <div class="d-label-row">
            <label>评审输入材料（{{ detail.inputs.length }}）</label>
          </div>
          <div v-if="detail.inputs.length" class="mat-list">
            <div v-for="(m, i) in detail.inputs" :key="`${m.label}-${i}`" class="mat-row">
              <div class="mat-label">{{ m.label }}</div>
              <div class="mat-content">{{ m.content }}</div>
              <NButton text type="error" size="tiny" @click="removeMaterial('inputs', i)">删除</NButton>
            </div>
          </div>
          <div v-else><NEmpty description="暂无输入材料，可在下方登记" size="small" /></div>
          <div class="mat-add">
            <NInput v-model:value="matForm.inputLabel" size="small" placeholder="材料名称，如：风险评估报告" />
            <NInput v-model:value="matForm.inputContent" size="small" placeholder="内容摘要" />
            <NButton size="small" type="primary" ghost @click="addMaterial('inputs')">添加输入</NButton>
          </div>
        </div>

        <div class="d-block">
          <div class="d-label-row">
            <label>评审输出（{{ detail.outputs.length }}）</label>
          </div>
          <div v-if="detail.outputs.length" class="mat-list">
            <div v-for="(m, i) in detail.outputs" :key="`${m.label}-${i}`" class="mat-row">
              <div class="mat-label">{{ m.label }}</div>
              <div class="mat-content">{{ m.content }}</div>
              <NButton text type="error" size="tiny" @click="removeMaterial('outputs', i)">删除</NButton>
            </div>
          </div>
          <div v-else><NEmpty description="暂无输出结论，可在下方登记" size="small" /></div>
          <div class="mat-add">
            <NInput v-model:value="matForm.outputLabel" size="small" placeholder="输出名称，如：整改决议" />
            <NInput v-model:value="matForm.outputContent" size="small" placeholder="结论摘要" />
            <NButton size="small" type="primary" ghost @click="addMaterial('outputs')">添加输出</NButton>
          </div>
        </div>

        <div class="d-block">
          <div class="d-label-row">
            <label>决议跟踪（{{ detail.decisions.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openDecisionCreate">新增决议</NButton>
          </div>
          <div v-if="detail.decisions.length" class="dec-list">
            <div v-for="d in detail.decisions" :key="d.id" class="dec-row">
              <div class="dec-main">
                <div class="dec-title">{{ d.title }}</div>
                <div class="dec-meta">
                  <span>责任 {{ d.owner }}</span>
                  <span>期限 {{ d.dueDate }}</span>
                  <NTag size="tiny" :bordered="false" :type="decisionTag[d.status]">
                    {{ DECISION_STATUS_MAP[d.status] }}
                  </NTag>
                </div>
              </div>
              <div class="dec-ops">
                <NButton size="tiny" text type="primary" @click="openDecisionEdit(d)">编辑</NButton>
                <NPopconfirm v-if="d.status !== 'CLOSED'" @positive-click="closeDecision(d.id)">
                  <template #trigger>
                    <NButton size="tiny" type="success" text>
                      {{ d.status === 'OPEN' ? '启动落实' : '闭环' }}
                    </NButton>
                  </template>
                  确认推进决议「{{ d.title }}」状态？流转将写入留痕。
                </NPopconfirm>
                <NPopconfirm @positive-click="removeDecision(d.id)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除决议「{{ d.title }}」？
                </NPopconfirm>
              </div>
            </div>
          </div>
          <NEmpty v-else description="暂无决议事项，可点击右上角新增" size="small">
            <NButton size="tiny" type="primary" @click="openDecisionCreate">新增决议</NButton>
          </NEmpty>
        </div>

        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.id" entity="grc-review" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" @click="exportReviews">导出</NButton>
            <NButton size="small" @click="openEdit(detail)">编辑评审</NButton>
            <NPopconfirm v-if="detail.status !== 'CLOSED'" @positive-click="advanceReview(detail)">
              <template #trigger>
                <NButton size="small" type="primary">{{ NEXT_REVIEW[detail.status]?.label ?? '状态流转' }}</NButton>
              </template>
              确认推进评审状态？流转将写入留痕。
            </NPopconfirm>
            <NButton v-else size="small" disabled>已闭环（终态）</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="decisionModal.show"
      preset="card"
      :title="decisionModal.editId ? '编辑决议' : '新增决议'"
      :style="{ width: '520px' }"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            决议事项
            <i>*</i>
          </label>
          <NInput v-model:value="decisionModal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>
            责任部门 / 责任人
            <i>*</i>
          </label>
          <NInput v-model:value="decisionModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>
            完成期限
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="decisionModal.form.dueDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="decisionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitDecision">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="editModal.show" preset="card" title="编辑管理评审" :style="{ width: '480px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            评审期次
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.period" size="small" />
        </div>
        <div class="f-row">
          <label>主持人</label>
          <NInput v-model:value="editModal.form.host" size="small" />
        </div>
        <div class="f-row">
          <label>
            评审日期
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="editModal.form.date"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '480px' }" title="新建管理评审">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            评审期次
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.period" size="small" placeholder="如：2027 年上半年" />
        </div>
        <div class="f-row">
          <label>主持人</label>
          <NInput v-model:value="modal.form.host" size="small" placeholder="如：集团分管领导" />
        </div>
        <div class="f-row">
          <label>评审日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.date"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="请选择评审日期"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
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
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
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
.mat-add {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.mat-add .n-input {
  flex: 1 1 180px;
}
.dec-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.tbl .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.mat-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mat-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.mat-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.mat-content {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.dec-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.dec-row:last-child {
  border-bottom: 0;
}
.dec-main {
  min-width: 0;
}
.dec-title {
  font-size: 12px;
  color: var(--pv-text);
}
.dec-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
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
