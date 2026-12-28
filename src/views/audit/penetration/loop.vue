<script setup lang="ts">
// 20261225-chenweihua：FE-W20-04 穿透闭环（发现→线索→核查→整改→销号看板 + 闭环记录 + 阶段推进）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { penOpsApi } from '../api/pen-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { LOOP_STAGE_MAP, LOOP_STAGE_ORDER, LOOP_STATUS_MAP } from '../demo/ext/pen-ops';
import type { LoopStage, LoopStatus, PenLoop } from '../demo/ext/pen-ops';
import { DepthFormDrawer, DepthTrailTimeline, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPenLoop' });

const loading = ref(false);
const err = ref('');
const all = ref<PenLoop[]>([]);
const query = reactive({
  stage: null as LoopStage | null,
  status: null as LoopStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const STAGE_OPTIONS = LOOP_STAGE_ORDER.map(k => ({ label: LOOP_STAGE_MAP[k], value: k }));
const STATUS_OPTIONS = (Object.keys(LOOP_STATUS_MAP) as LoopStatus[]).map(k => ({
  label: LOOP_STATUS_MAP[k],
  value: k
}));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return all.value.filter(l => {
    if (query.stage && l.stage !== query.stage) return false;
    if (query.status && l.status !== query.status) return false;
    if (
      text &&
      !l.target.toLowerCase().includes(text) &&
      !l.code.toLowerCase().includes(text) &&
      !l.source.toLowerCase().includes(text)
    )
      return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const stageCounts = computed(() => {
  const out = {} as Record<LoopStage, number>;
  LOOP_STAGE_ORDER.forEach(s => {
    out[s] = all.value.filter(l => l.stage === s).length;
  });
  return out;
});

const statusCounts = computed(() => ({
  OPEN: all.value.filter(l => l.status === 'OPEN').length,
  OVERDUE: all.value.filter(l => l.status === 'OVERDUE').length,
  CLOSED: all.value.filter(l => l.status === 'CLOSED').length
}));

/** 流程条高亮到当前已出现的最深阶段，避免写死前三步 */
const reachedStageIndex = computed(() => {
  let max = -1;
  all.value.forEach(l => {
    const idx = LOOP_STAGE_ORDER.indexOf(l.stage);
    if (idx > max) max = idx;
  });
  return max;
});

const advancingId = ref('');
const detailLoading = ref(false);

function stageTagType(s: LoopStage): 'info' | 'warning' | 'success' | 'default' {
  if (s === 'DISCOVER') return 'info';
  if (s === 'CLUE') return 'default';
  if (s === 'CHECK') return 'warning';
  if (s === 'RECTIFY') return 'success';
  return 'default';
}

function statusTagType(s: LoopStatus): 'warning' | 'error' | 'success' {
  if (s === 'OPEN') return 'warning';
  if (s === 'OVERDUE') return 'error';
  return 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await penOpsApi.loop.page({ pageNum: 1, pageSize: 500 });
    all.value = page.rows;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.stage = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const drawer = reactive({ show: false, item: null as PenLoop | null });

async function advance(l: PenLoop): Promise<void> {
  advancingId.value = l.id;
  try {
    const res = await penOpsApi.loop.advance(l.id);
    toastOk(`「${l.target}」已推进至${LOOP_STAGE_MAP[res.stage]}`);
    if (drawer.item?.id === l.id) drawer.item = res;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    advancingId.value = '';
  }
}

async function openDrawer(l: PenLoop): Promise<void> {
  detailLoading.value = true;
  try {
    drawer.item = await penOpsApi.loop.detail(l.id);
    drawer.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

const { trailMap, log: logTrail } = useDepthTrail();

const loopForm = reactive({
  show: false,
  saving: false,
  editId: '',
  model: {
    source: '',
    target: '',
    ownerName: '',
    dueDate: '',
    amountWan: 0,
    stage: 'DISCOVER' as LoopStage,
    status: 'OPEN' as LoopStatus,
    summary: ''
  }
});

const loopFields = [
  { key: 'source', label: '来源', required: true },
  { key: 'target', label: '穿透对象', required: true },
  { key: 'ownerName', label: '责任人', required: true },
  { key: 'dueDate', label: '期限', type: 'date' as const, required: true },
  { key: 'amountWan', label: '金额(万元)', type: 'number' as const, min: 0 },
  { key: 'stage', label: '当前阶段', type: 'select' as const, options: STAGE_OPTIONS },
  { key: 'status', label: '状态', type: 'select' as const, options: STATUS_OPTIONS },
  { key: 'summary', label: '摘要', type: 'textarea' as const }
];

function openCreate(): void {
  loopForm.editId = '';
  loopForm.model = {
    source: '审计穿透',
    target: '',
    ownerName: '',
    dueDate: new Date().toISOString().slice(0, 10),
    amountWan: 0,
    stage: 'DISCOVER',
    status: 'OPEN',
    summary: ''
  };
  loopForm.show = true;
}

function openEdit(l: PenLoop): void {
  loopForm.editId = l.id;
  loopForm.model = {
    source: l.source,
    target: l.target,
    ownerName: l.ownerName,
    dueDate: l.dueDate,
    amountWan: l.amountWan,
    stage: l.stage,
    status: l.status,
    summary: l.summary
  };
  loopForm.show = true;
}

async function submitLoop(): Promise<void> {
  loopForm.saving = true;
  try {
    if (loopForm.editId) {
      await penOpsApi.loop.update(loopForm.editId, { ...loopForm.model });
      logTrail(loopForm.editId, '编辑闭环记录', `更新「${loopForm.model.target}」`);
      toastOk('闭环记录已更新（演示内存态）');
      if (drawer.item?.id === loopForm.editId) await openDrawer({ id: loopForm.editId } as PenLoop);
    } else {
      const id = await penOpsApi.loop.create({ ...loopForm.model });
      logTrail(id, '新增闭环记录', `登记「${loopForm.model.target}」`);
      toastOk('闭环记录已登记（演示内存态，刷新复位）');
    }
    loopForm.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    loopForm.saving = false;
  }
}

async function removeLoop(l: PenLoop): Promise<void> {
  try {
    await penOpsApi.loop.remove(l.id);
    logTrail(l.id, '删除闭环记录', `删除「${l.target}」`);
    toastOk('闭环记录已删除（演示内存态）');
    if (drawer.item?.id === l.id) drawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const noteModal = reactive({
  show: false,
  saving: false,
  id: '',
  model: { stage: 'CHECK' as LoopStage, note: '', operator: '' }
});
const noteFields = [
  { key: 'stage', label: '所属阶段', type: 'select' as const, options: STAGE_OPTIONS, required: true },
  { key: 'operator', label: '操作人', required: true },
  { key: 'note', label: '进展说明', type: 'textarea' as const, required: true }
];

function openNote(l: PenLoop): void {
  noteModal.id = l.id;
  noteModal.model = { stage: l.stage, note: '', operator: l.ownerName };
  noteModal.show = true;
}

async function submitNote(): Promise<void> {
  noteModal.saving = true;
  try {
    await penOpsApi.loop.timelineAdd(noteModal.id, { ...noteModal.model });
    logTrail(noteModal.id, '追加阶段记录', noteModal.model.note);
    toastOk('阶段记录已追加（演示内存态）');
    noteModal.show = false;
    if (drawer.item?.id === noteModal.id) await openDrawer({ id: noteModal.id } as PenLoop);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    noteModal.saving = false;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选结果闭环台账 CSV */
function exportRows(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  const lines = [
    ['编号', '来源', '穿透对象', '摘要', '当前阶段', '状态', '责任人', '期限', '金额(万元)'].map(csvCell).join(','),
    ...list.map(l =>
      [
        l.code,
        l.source,
        l.target,
        l.summary,
        LOOP_STAGE_MAP[l.stage],
        LOOP_STATUS_MAP[l.status],
        l.ownerName,
        l.dueDate,
        l.amountWan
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
  a.download = `穿透闭环台账-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${list.length} 条闭环记录`);
}

const loopColumns = [
  { title: '编号', key: 'code', width: 120, render: (l: PenLoop) => h('span', { class: 'mono' }, l.code) },
  { title: '来源', key: 'source', width: 140, ellipsis: { tooltip: true } },
  {
    title: '穿透对象',
    key: 'target',
    minWidth: 220,
    render: (l: PenLoop) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDrawer(l) }, () => l.target),
        h('div', { class: 'sub-text', title: l.summary }, l.summary)
      ])
  },
  {
    title: '当前阶段',
    key: 'stage',
    width: 110,
    render: (l: PenLoop) =>
      h(NTag, { size: 'tiny', bordered: false, type: stageTagType(l.stage) }, () => LOOP_STAGE_MAP[l.stage])
  },
  { title: '责任人', key: 'ownerName', width: 100 },
  { title: '期限', key: 'dueDate', width: 110 },
  {
    title: '金额(万元)',
    key: 'amountWan',
    width: 110,
    align: 'right' as const,
    render: (l: PenLoop) => h('span', { class: 'num' }, l.amountWan.toLocaleString())
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (l: PenLoop) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(l.status) }, () => LOOP_STATUS_MAP[l.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 280,
    fixed: 'right' as const,
    render: (l: PenLoop) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(l) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(l) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeLoop(l) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除闭环记录「${l.target}」？`
          }
        ),
        h(
          NPopconfirm,
          { disabled: l.status === 'CLOSED', onPositiveClick: () => advance(l) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'success',
                  size: 'tiny',
                  disabled: l.status === 'CLOSED',
                  loading: advancingId.value === l.id
                },
                () => '推进阶段'
              ),
            default: () => `确认将「${l.target}」推进至下一阶段？`
          }
        )
      ])
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="穿透闭环" desc="穿透发现 → 线索登记 → 核查核实 → 整改落实 → 销号闭环全流程看板与记录跟踪">
    <PageAiAdvice page-key="penetration/loop" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.stage"
          size="small"
          clearable
          class="f-stage"
          placeholder="当前阶段"
          :options="STAGE_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          class="f-status"
          placeholder="状态"
          :options="STATUS_OPTIONS"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          class="f-keyword"
          placeholder="对象 / 编号 / 来源"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportRows">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增闭环记录</NButton>
    </template>

    <NSpin :show="loading">
      <div class="stages">
        <div v-for="s in LOOP_STAGE_ORDER" :key="s" class="stage-card">
          <span class="stage-num">{{ stageCounts[s] }}</span>
          <span class="stage-name">{{ LOOP_STAGE_MAP[s] }}</span>
        </div>
        <div class="stage-card muted">
          <span class="stage-num">{{ statusCounts.CLOSED }}</span>
          <span class="stage-name">已闭环</span>
        </div>
      </div>

      <div class="flow">
        <template v-for="(s, i) in LOOP_STAGE_ORDER" :key="s">
          <div class="flow-step" :class="{ active: i <= reachedStageIndex }">{{ LOOP_STAGE_MAP[s] }}</div>
          <div v-if="i < LOOP_STAGE_ORDER.length - 1" class="flow-arrow">→</div>
        </template>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="闭环记录列表">
        <template #extra>
          <span class="pc-note">共 {{ filtered.length }} 条</span>
          <NButton size="tiny" type="primary" ghost @click="openCreate">新增</NButton>
          <NButton size="tiny" ghost type="primary" @click="exportRows">导出 CSV</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="loopColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PenLoop) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无闭环记录" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), search())">上一页</NButton>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), search())">
            下一页
          </NButton>
        </div>
      </PanelCard>

      <NDrawer v-model:show="drawer.show" :width="600" placement="right">
        <NDrawerContent v-if="drawer.item" :title="`${drawer.item.code} · ${drawer.item.target}`" closable>
          <NSpin :show="detailLoading">
            <div class="d-grid">
              <div>
                <label>当前阶段</label>
                {{ LOOP_STAGE_MAP[drawer.item.stage] }}
              </div>
              <div>
                <label>状态</label>
                {{ LOOP_STATUS_MAP[drawer.item.status] }}
              </div>
              <div>
                <label>责任人</label>
                {{ drawer.item.ownerName }}
              </div>
              <div>
                <label>期限</label>
                {{ drawer.item.dueDate }}
              </div>
              <div>
                <label>金额(万元)</label>
                {{ drawer.item.amountWan.toLocaleString() }}
              </div>
              <div>
                <label>来源</label>
                {{ drawer.item.source }}
              </div>
            </div>
            <div class="d-block">
              <label>线索说明</label>
              <p>{{ drawer.item.summary }}</p>
            </div>
            <div class="d-block">
              <label>阶段时间线</label>
              <div v-if="drawer.item.timeline.length" class="timeline">
                <div v-for="t in drawer.item.timeline" :key="t.stage + t.at" class="tl-item">
                  <div class="tl-dot" />
                  <div class="tl-body">
                    <div class="tl-head">
                      <NTag size="tiny" :bordered="false" :type="stageTagType(t.stage)">
                        {{ LOOP_STAGE_MAP[t.stage] }}
                      </NTag>
                      <span class="tl-at">{{ t.at }}</span>
                      <span class="tl-op">{{ t.operator }}</span>
                    </div>
                    <p class="tl-note">{{ t.note }}</p>
                  </div>
                </div>
              </div>
              <NEmpty v-else description="暂无阶段时间线" size="small" />
            </div>
            <div class="d-block">
              <label>维护留痕</label>
              <DepthTrailTimeline :items="trailMap.get(drawer.item.id) || []" />
            </div>
          </NSpin>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton size="small" type="primary" ghost @click="openNote(drawer.item)">追加阶段记录</NButton>
              <NButton
                size="small"
                type="success"
                ghost
                :disabled="drawer.item.status === 'CLOSED'"
                @click="advance(drawer.item)"
              >
                推进阶段
              </NButton>
              <NButton size="small" type="primary" @click="openEdit(drawer.item)">编辑</NButton>
              <NPopconfirm @positive-click="removeLoop(drawer.item)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除</NButton>
                </template>
                确认删除该闭环记录？
              </NPopconfirm>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <DepthFormDrawer
        v-model:show="loopForm.show"
        :title="loopForm.editId ? '编辑闭环记录' : '新增闭环记录'"
        :fields="loopFields"
        :model="loopForm.model"
        :saving="loopForm.saving"
        @submit="submitLoop"
      />
      <DepthFormDrawer
        v-model:show="noteModal.show"
        title="追加阶段记录"
        :fields="noteFields"
        :model="noteModal.model"
        :saving="noteModal.saving"
        @submit="submitNote"
      />
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.stages {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
}
.stage-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stage-card.muted {
  border-style: dashed;
}
.stage-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stage-name {
  font-size: 12px;
  color: var(--pv-muted);
}
.flow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.flow-step {
  padding: 6px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  font-size: 12px;
  color: var(--pv-text-2);
}
.flow-step.active {
  border-color: rgb(var(--primary-color));
  color: var(--pv-primary);
}
.flow-arrow {
  color: var(--pv-muted);
  font-size: 12px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-stage {
  width: 140px;
}
.f-status {
  width: 130px;
}
.f-keyword {
  width: 200px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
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
  max-width: 260px;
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
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 4px 0 12px;
  font-size: 12px;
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
  white-space: pre-wrap;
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
  margin-top: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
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
}
.tl-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-op {
  color: var(--pv-text-2);
}
.tl-note {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
