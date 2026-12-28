<script setup lang="ts">
// 20261225-chenweihua：FE-W13-02 工程审计。
// 项目库筛选（状态 / 关键词）+ 全过程节点链（立项→决算）+ 超概算预警（超 10% 红色）+ 委外协审列表；详情抽屉。
// 数据出口：specialCoreApi.eng。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialCoreApi, specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  ENG_STATUS_MAP,
  ENG_STATUS_OPTIONS,
  type EngNode,
  type EngProject,
  type EngStatus
} from '../demo/ext/special-core';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import EngBench from './bench/eng/EngBench.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialEng' });

const trails = createTraceMap();

const ENG_NEXT_ACTIONS: Record<EngStatus, { value: EngStatus; label: string }[]> = {
  ONGOING: [
    { value: 'SETTLED', label: '结算完成' },
    { value: 'SUSPENDED', label: '暂停' }
  ],
  SETTLED: [
    { value: 'FINALED', label: '决算完成' },
    { value: 'ONGOING', label: '退回在建' }
  ],
  FINALED: [],
  SUSPENDED: [{ value: 'ONGOING', label: '恢复在建' }]
};

const loading = ref(false);
const err = ref('');
const rows = ref<EngProject[]>([]);

const query = reactive({
  status: null as EngStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.name, i.code, i.location, i.owner].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  ongoing: rows.value.filter(i => i.status === 'ONGOING').length,
  overBudget: rows.value.filter(i => i.overPct > 10).length,
  reviewers: rows.value.reduce((s, i) => s + i.reviewers.length, 0)
}));

function statusTagType(status: EngStatus): 'default' | 'info' | 'success' | 'warning' {
  if (status === 'ONGOING') return 'info';
  if (status === 'SETTLED') return 'warning';
  if (status === 'FINALED') return 'success';
  return 'default';
}

function overTagType(pct: number): 'error' | 'warning' | 'success' {
  if (pct > 10) return 'error';
  if (pct > 0) return 'warning';
  return 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialCoreApi.eng.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as EngProject | null });

async function openDetail(item: EngProject): Promise<void> {
  try {
    detail.item = await specialCoreApi.eng.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function nodeStatusClass(status: 'DONE' | 'DOING' | 'PENDING'): string {
  if (status === 'DONE') return 'node-done';
  if (status === 'DOING') return 'node-doing';
  return 'node-pending';
}

async function refreshDetail(id: string): Promise<void> {
  if (detail.show && detail.item?.id === id) detail.item = await specialCoreApi.eng.detail(id);
}

// ---------------- 项目新增 / 编辑 / 删除 / 流转 ----------------

const formModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { code: '', name: '', location: '', investWan: 0, budgetWan: 0, owner: '', startedAt: null as string | null }
});

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = { code: '', name: '', location: '', investWan: 0, budgetWan: 0, owner: '', startedAt: null };
  formModal.show = true;
}

function openEdit(r: EngProject): void {
  formModal.editingId = r.id;
  formModal.form = {
    code: r.code,
    name: r.name,
    location: r.location,
    investWan: r.investWan,
    budgetWan: r.budgetWan,
    owner: r.owner,
    startedAt: r.startedAt
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  const msg = requireFields([
    { label: '项目名称', value: f.name },
    { label: '项目地点', value: f.location }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (Number(f.investWan) < 0 || Number(f.budgetWan) < 0) {
    toastError('投资额与概算不能为负数');
    return;
  }
  formModal.saving = true;
  try {
    if (formModal.editingId) {
      await c10SpecialCoreApi.eng.update(formModal.editingId, { ...f, startedAt: f.startedAt || undefined });
      trails.push(formModal.editingId, '编辑工程项目', { note: f.name });
      toastOk('工程项目已更新');
      await refreshDetail(formModal.editingId);
    } else {
      const id = await c10SpecialCoreApi.eng.create({ ...f, startedAt: f.startedAt || undefined });
      trails.ensure(id, [{ time: '', operator: '当前用户', action: '新增工程项目', note: f.name }]);
      toastOk('工程项目已创建（演示内存态，刷新复位）');
    }
    formModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeRow(r: EngProject): Promise<void> {
  try {
    await c10SpecialCoreApi.eng.remove(r.id);
    toastOk(`项目 ${r.code} 已删除（演示内存态）`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function changeStatus(r: EngProject, status: EngStatus): Promise<void> {
  try {
    await c10SpecialCoreApi.eng.status(r.id, status);
    trails.push(r.id, `状态流转为${ENG_STATUS_MAP[status]}`);
    toastOk(`状态已更新为${ENG_STATUS_MAP[status]}`);
    await load();
    await refreshDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `工程审计项目台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '项目名称', key: 'name' },
      { title: '地点', key: 'location' },
      { title: '投资额(万元)', key: 'investWan' },
      { title: '概算(万元)', key: 'budgetWan' },
      { title: '实际(万元)', key: 'actualWan' },
      { title: '超概算(%)', key: 'overPct' },
      { title: '形象进度(%)', key: 'progress' },
      { title: '状态', render: (r: EngProject) => ENG_STATUS_MAP[r.status] },
      { title: '负责人', key: 'owner' },
      { title: '开工日期', key: 'startedAt' }
    ],
    filtered.value
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 个项目（CSV）`);
}

// ---------------- 节点 / 外协子表 ----------------

const nodeModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { name: '', status: 'PENDING' as EngNode['status'], date: '' }
});

function openNodeCreate(r: EngProject): void {
  nodeModal.id = r.id;
  nodeModal.form = { name: '', status: 'PENDING', date: '' };
  nodeModal.show = true;
}

async function submitNode(): Promise<void> {
  if (!nodeModal.form.name.trim()) {
    toastError('请填写节点名称');
    return;
  }
  nodeModal.saving = true;
  try {
    await c10SpecialCoreApi.eng.nodeAdd(nodeModal.id, { ...nodeModal.form });
    trails.push(nodeModal.id, '新增全过程节点', { note: nodeModal.form.name });
    toastOk('节点已新增');
    nodeModal.show = false;
    await refreshDetail(nodeModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    nodeModal.saving = false;
  }
}

async function removeNode(r: EngProject, index: number): Promise<void> {
  try {
    await c10SpecialCoreApi.eng.nodeRemove(r.id, index);
    trails.push(r.id, '删除全过程节点');
    toastOk('节点已删除');
    await refreshDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

const reviewerModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { org: '', contractWan: 0, progress: 0, scope: '' }
});

function openReviewerCreate(r: EngProject): void {
  reviewerModal.id = r.id;
  reviewerModal.form = { org: '', contractWan: 0, progress: 0, scope: '' };
  reviewerModal.show = true;
}

async function submitReviewer(): Promise<void> {
  const f = reviewerModal.form;
  if (!f.org.trim()) {
    toastError('请填写外协/评审单位名称');
    return;
  }
  reviewerModal.saving = true;
  try {
    await c10SpecialCoreApi.eng.reviewerAdd(reviewerModal.id, { ...f });
    trails.push(reviewerModal.id, '新增委外协审机构', { note: f.org });
    toastOk('外协机构已登记');
    reviewerModal.show = false;
    await refreshDetail(reviewerModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    reviewerModal.saving = false;
  }
}

async function removeReviewer(r: EngProject, index: number): Promise<void> {
  try {
    await c10SpecialCoreApi.eng.reviewerRemove(r.id, index);
    trails.push(r.id, '删除委外协审机构');
    toastOk('外协记录已删除');
    await refreshDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

const engColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: EngProject) => h('span', { class: 'mono' }, r.code) },
  {
    title: '项目名称 / 地点',
    key: 'name',
    minWidth: 180,
    render: (r: EngProject) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.location)
      ])
  },
  {
    title: '投资额（万元）',
    key: 'investWan',
    width: 130,
    render: (r: EngProject) => h('span', { class: 'nowrap num' }, r.investWan.toLocaleString())
  },
  {
    title: '形象进度',
    key: 'progress',
    width: 150,
    render: (r: EngProject) =>
      h('div', { class: 'score-line' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${r.progress}%` } })]),
        h('span', { class: 'score-num' }, `${r.progress}%`)
      ])
  },
  {
    title: '概算 / 实际（万元）',
    key: 'budgetWan',
    width: 170,
    render: (r: EngProject) =>
      h('span', { class: 'nowrap num' }, `${r.budgetWan.toLocaleString()} / ${r.actualWan.toLocaleString()}`)
  },
  {
    title: '超概算',
    key: 'overPct',
    width: 100,
    render: (r: EngProject) =>
      h(NTag, { size: 'small', bordered: false, type: overTagType(r.overPct) }, () =>
        r.overPct > 0 ? `+${r.overPct}%` : `${r.overPct}%`
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: EngProject) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => ENG_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (r: EngProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status !== 'FINALED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        ...ENG_NEXT_ACTIONS[r.status].map(a =>
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(r, a.value) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => a.label),
              default: () => `确认将项目状态流转为「${ENG_STATUS_MAP[a.value]}」？非法流转将被阻断。`
            }
          )
        ),
        r.status !== 'FINALED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除项目 ${r.code}？仅作用于演示内存态。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="工程审计" desc="工程项目全过程节点核查、概算偏差预警与委外协审跟踪">
    <PageAiAdvice page-key="special/eng" />
    <EngBench />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="项目状态"
          clearable
          :options="ENG_STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目名 / 编号 / 地点"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增工程项目</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">工程项目</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.ongoing }}</span>
        <span class="kpi-label">在建项目</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.overBudget }}</span>
        <span class="kpi-label">超概算超 10%</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.reviewers }}</span>
        <span class="kpi-label">委外协审机构</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="engColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EngProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无工程项目，可新增工程审计台账" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增工程项目</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="720" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ENG_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.location }}</span>
          </div>
        </div>

        <div v-if="detail.item.overPct > 10" class="warn-banner">
          超概算预警：实际造价较概算超 {{ detail.item.overPct }}%（超过 10% 红线），需核查变更与结算依据。
        </div>

        <div class="d-grid">
          <div>
            <label>投资额（万元）</label>
            {{ detail.item.investWan.toLocaleString() }}
          </div>
          <div>
            <label>概算（万元）</label>
            {{ detail.item.budgetWan.toLocaleString() }}
          </div>
          <div>
            <label>实际（万元）</label>
            {{ detail.item.actualWan.toLocaleString() }}
          </div>
        </div>

        <div class="d-block">
          <label>
            全过程节点链（{{ detail.item.nodes.length }}）
            <NButton
              v-if="detail.item.status !== 'FINALED'"
              size="tiny"
              quaternary
              type="primary"
              @click="openNodeCreate(detail.item)"
            >
              新增节点
            </NButton>
          </label>
          <div class="node-chain">
            <div
              v-for="(node, idx) in detail.item.nodes"
              :key="`${node.name}-${idx}`"
              class="node-item"
              :class="nodeStatusClass(node.status)"
            >
              <span class="node-dot" />
              <span class="node-name">{{ node.name }}</span>
              <span class="node-date">{{ node.date || '—' }}</span>
              <NPopconfirm v-if="detail.item.status !== 'FINALED'" @positive-click="removeNode(detail.item!, idx)">
                <template #trigger>
                  <NButton size="tiny" text type="error" class="node-del">删除</NButton>
                </template>
                确认删除节点「{{ node.name }}」？
              </NPopconfirm>
            </div>
          </div>
        </div>

        <div class="d-block">
          <label>
            委外协审机构（{{ detail.item.reviewers.length }}）
            <NButton
              v-if="detail.item.status !== 'FINALED'"
              size="tiny"
              quaternary
              type="primary"
              @click="openReviewerCreate(detail.item)"
            >
              登记外协
            </NButton>
          </label>
          <div v-if="detail.item.reviewers.length" class="reviewer-list">
            <div v-for="(rv, idx) in detail.item.reviewers" :key="`${rv.org}-${idx}`" class="reviewer-row">
              <div class="reviewer-head">
                <span class="reviewer-org">{{ rv.org }}</span>
                <span class="reviewer-amount">{{ rv.contractWan }} 万元 · 进度 {{ rv.progress }}%</span>
                <NPopconfirm
                  v-if="detail.item.status !== 'FINALED'"
                  @positive-click="removeReviewer(detail.item!, idx)"
                >
                  <template #trigger>
                    <NButton size="tiny" text type="error">移除</NButton>
                  </template>
                  确认移除该外协机构记录？
                </NPopconfirm>
              </div>
              <div class="reviewer-scope">{{ rv.scope }}</div>
            </div>
          </div>
          <NEmpty v-else description="暂无委外协审机构，可登记" size="small">
            <NButton
              v-if="detail.item.status !== 'FINALED'"
              size="tiny"
              type="primary"
              @click="openReviewerCreate(detail.item)"
            >
              登记外协
            </NButton>
          </NEmpty>
        </div>

        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              v-if="detail.item.status !== 'FINALED'"
              size="small"
              type="primary"
              @click="openEdit(detail.item!)"
            >
              编辑项目
            </NButton>
            <NPopconfirm
              v-for="a in ENG_NEXT_ACTIONS[detail.item.status]"
              :key="a.value"
              @positive-click="changeStatus(detail.item!, a.value)"
            >
              <template #trigger>
                <NButton size="small" type="warning">{{ a.label }}</NButton>
              </template>
              确认流转为「{{ ENG_STATUS_MAP[a.value] }}」？
            </NPopconfirm>
            <NPopconfirm
              v-if="detail.item.status !== 'FINALED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeRow(detail.item!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该项目？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑工程项目' : '新增工程项目'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>项目编号</label>
          <NInput v-model:value="formModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="formModal.form.owner" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.name" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            建设地点
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.location" size="small" />
        </div>
        <div class="f-row">
          <label>投资额(万元)</label>
          <NInputNumber v-model:value="formModal.form.investWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>概算(万元)</label>
          <NInputNumber v-model:value="formModal.form.budgetWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>开工日期</label>
          <NDatePicker
            v-model:formatted-value="formModal.form.startedAt"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="nodeModal.show" preset="card" title="新增全过程节点" style="width: 480px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            节点名称
            <i>*</i>
          </label>
          <NInput v-model:value="nodeModal.form.name" size="small" placeholder="如：竣工结算审计" />
        </div>
        <div class="f-row">
          <label>节点状态</label>
          <NSelect
            v-model:value="nodeModal.form.status"
            size="small"
            :options="[
              { label: '已完成', value: 'DONE' },
              { label: '进行中', value: 'DOING' },
              { label: '未开始', value: 'PENDING' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>完成日期</label>
          <NDatePicker
            v-model:formatted-value="nodeModal.form.date"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="nodeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="nodeModal.saving" @click="submitNode">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="reviewerModal.show" preset="card" title="登记委外协审机构" style="width: 520px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            机构名称
            <i>*</i>
          </label>
          <NInput v-model:value="reviewerModal.form.org" size="small" />
        </div>
        <div class="f-row">
          <label>合同额(万元)</label>
          <NInputNumber v-model:value="reviewerModal.form.contractWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>进度(%)</label>
          <NInputNumber
            v-model:value="reviewerModal.form.progress"
            size="small"
            :min="0"
            :max="100"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>审计范围</label>
          <NInput v-model:value="reviewerModal.form.scope" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reviewerModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewerModal.saving" @click="submitReviewer">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/eng" />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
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
  border-bottom: 1px solid var(--pv-border-soft);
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
.dt :deep(.score-line) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  min-width: 60px;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.score-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.empty {
  padding: 20px;
  text-align: center;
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
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.warn-banner {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
.node-chain {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.node-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  min-width: 88px;
}
.node-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.node-done .node-dot {
  background: var(--pv-success);
}
.node-doing .node-dot {
  background: var(--pv-primary);
}
.node-pending .node-dot {
  background: var(--pv-faint);
}
.node-name {
  font-size: 12px;
  color: var(--pv-text);
}
.node-date {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.reviewer-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.reviewer-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.reviewer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}
.reviewer-org {
  color: var(--pv-text);
}
.reviewer-amount {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.reviewer-scope {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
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
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
.node-item {
  position: relative;
}
.node-del {
  margin-top: 2px;
}
</style>
