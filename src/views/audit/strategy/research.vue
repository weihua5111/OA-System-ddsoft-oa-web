<script setup lang="ts">
// 20261226：需求追溯 FE-W19-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：W19-07 战略研究。
// 研究课题列表（研究领域 / 负责人 / 阶段 / 成果形态 / 状态），领域 / 状态 + 关键词筛选与分页；
// 成果摘要抽屉、登记课题与提交成果弹窗内存操作。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10StratOpsApi, stratOpsApi } from '../api/strat-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  RESEARCH_PHASE_MAP,
  RESEARCH_STATUS_MAP,
  RESEARCH_STATUS_OPTIONS,
  type ResearchPhase,
  type ResearchStatus,
  type ResearchTopic,
  type ResearchUpdateCmd
} from '../demo/ext/strat-ops';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditStrategyResearch' });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态课题处理轨迹（模块级响应式，会话内保留）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
function ensureTrail(id: string, seed: TrailEntry[]): TrailEntry[] {
  if (!trailMap[id]) trailMap[id] = seed;
  return trailMap[id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  const list = trailMap[id];
  list.unshift({ at: nowText(), action, operator: '审计专员（演示）', note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<ResearchTopic[]>([]);
const total = ref(0);

const query = reactive({
  field: null as string | null,
  status: null as ResearchStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${total.value} 条`;
});

const fieldOptions = computed(() => {
  const set = new Set(rows.value.map(r => r.field));
  return [...set].map(f => ({ label: f, value: f }));
});
const outputOptions = ['研究报告', '专题简报', '数据白皮书', '决策建议'].map(o => ({ label: o, value: o }));

function phaseTagType(p: ResearchTopic['phase']): 'info' | 'warning' | 'success' | 'default' {
  if (p === 'PROPOSE') return 'default';
  if (p === 'RESEARCH') return 'info';
  if (p === 'DRAFT') return 'warning';
  return 'success';
}

function statusTagType(s: ResearchStatus): 'info' | 'success' | 'warning' {
  if (s === 'COMPLETED') return 'success';
  if (s === 'SUSPENDED') return 'warning';
  return 'info';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await stratOpsApi.research.page({
      field: query.field || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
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
  query.field = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as ResearchTopic | null });

function openDetail(item: ResearchTopic): void {
  ensureTrail(item.id, [
    { at: item.startedAt, action: '课题登记立项', operator: item.ownerName || '审计组' },
    ...(item.status === 'COMPLETED' && item.deliveredAt
      ? [{ at: item.deliveredAt, action: '研究成果提交', operator: item.ownerName || '审计组' }]
      : [])
  ]);
  detail.item = item;
  detail.show = true;
}

// ---------------- 登记课题弹窗 ----------------

const registerModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    name: '',
    field: '',
    ownerName: '',
    outputForm: '研究报告',
    summary: '',
    phase: 'PROPOSE' as ResearchPhase,
    status: 'ONGOING' as ResearchStatus
  }
});

function emptyRegister() {
  return {
    name: '',
    field: '',
    ownerName: '',
    outputForm: '研究报告',
    summary: '',
    phase: 'PROPOSE' as ResearchPhase,
    status: 'ONGOING' as ResearchStatus
  };
}

function openRegister(): void {
  registerModal.editingId = '';
  registerModal.form = emptyRegister();
  registerModal.show = true;
}

function openEdit(r: ResearchTopic): void {
  registerModal.editingId = r.id;
  registerModal.form = {
    name: r.name,
    field: r.field,
    ownerName: r.ownerName,
    outputForm: r.outputForm,
    summary: r.summary,
    phase: r.phase,
    status: r.status
  };
  registerModal.show = true;
}

async function submitRegister(): Promise<void> {
  const f = registerModal.form;
  const msg = requireFields([
    { label: '课题名称', value: f.name },
    { label: '研究领域', value: f.field }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  registerModal.saving = true;
  try {
    if (registerModal.editingId) {
      const cmd: ResearchUpdateCmd = {
        name: f.name,
        field: f.field,
        ownerName: f.ownerName,
        outputForm: f.outputForm,
        phase: f.phase,
        status: f.status,
        summary: f.summary
      };
      await c10StratOpsApi.research.update(registerModal.editingId, cmd);
      toastOk('课题已更新');
    } else {
      await stratOpsApi.research.create({
        name: f.name,
        field: f.field,
        ownerName: f.ownerName,
        outputForm: f.outputForm,
        summary: f.summary
      });
      toastOk('研究课题已登记');
    }
    registerModal.show = false;
    await load();
    if (detail.item && detail.item.id === registerModal.editingId) {
      const fresh = rows.value.find(r => r.id === registerModal.editingId);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  } finally {
    registerModal.saving = false;
  }
}

async function removeTopic(r: ResearchTopic): Promise<void> {
  try {
    await c10StratOpsApi.research.remove(r.id);
    toastOk(`课题 ${r.code} 已删除`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await stratOpsApi.research.page({
      field: query.field || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `战略研究课题-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '课题名称', key: 'name' },
        { title: '领域', key: 'field' },
        { title: '负责人', key: 'ownerName' },
        { title: '阶段', render: (r: ResearchTopic) => RESEARCH_PHASE_MAP[r.phase] },
        { title: '成果形态', key: 'outputForm' },
        { title: '状态', render: (r: ResearchTopic) => RESEARCH_STATUS_MAP[r.status] },
        { title: '启动', key: 'startedAt' },
        { title: '交付', key: 'deliveredAt' },
        { title: '摘要', key: 'summary' }
      ],
      page.rows
    );
    toastOk(`已按当前筛选导出 ${page.rows.length} 个课题（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

// ---------------- 提交成果弹窗 ----------------

const submitModal = reactive({
  show: false,
  saving: false,
  item: null as ResearchTopic | null,
  summary: ''
});

function openSubmit(item: ResearchTopic): void {
  submitModal.item = item;
  submitModal.summary = item.summary;
  submitModal.show = true;
}

async function submitResult(): Promise<void> {
  if (!submitModal.item) return;
  if (!submitModal.summary.trim()) {
    toastError('请填写研究成果摘要后再提交');
    return;
  }
  submitModal.saving = true;
  try {
    const updated = await stratOpsApi.research.submit(submitModal.item.id, submitModal.summary);
    pushTrail(updated.id, '研究成果提交', `成果形态：${updated.outputForm}`);
    toastOk('研究成果已提交，轨迹已记录');
    submitModal.show = false;
    await load();
    if (detail.item && detail.item.id === updated.id) detail.item = updated;
  } catch (e) {
    toastError(e);
  } finally {
    submitModal.saving = false;
  }
}

const researchColumns = [
  { title: '课题编号', key: 'code', width: 108, render: (r: ResearchTopic) => h('span', { class: 'mono' }, r.code) },
  {
    title: '研究课题',
    key: 'name',
    minWidth: 200,
    render: (r: ResearchTopic) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, `${r.startedAt} 启动${r.deliveredAt ? ` · ${r.deliveredAt} 交付` : ''}`)
      ])
  },
  { title: '研究领域', key: 'field', width: 100 },
  {
    title: '负责人',
    key: 'ownerName',
    width: 110,
    render: (r: ResearchTopic) => h('span', { class: 'ellipsis' }, r.ownerName)
  },
  {
    title: '阶段',
    key: 'phase',
    width: 96,
    render: (r: ResearchTopic) =>
      h(NTag, { size: 'tiny', bordered: false, type: phaseTagType(r.phase) }, () => RESEARCH_PHASE_MAP[r.phase])
  },
  { title: '成果形态', key: 'outputForm', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ResearchTopic) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => RESEARCH_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (r: ResearchTopic) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        r.status === 'COMPLETED'
          ? null
          : h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openSubmit(r) }, () => '提交成果'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTopic(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除课题 ${r.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="战略研究" desc="战略课题立项、调研跟踪与成果交付；研究成果摘要与价值建议纳入决策参考">
    <PageAiAdvice page-key="strategy/research" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.field"
          size="small"
          placeholder="研究领域"
          clearable
          :options="fieldOptions"
          class="w-140"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="RESEARCH_STATUS_OPTIONS"
          class="w-110"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="课题 / 领域 / 负责人 / 成果形态"
          clearable
          class="w-240"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openRegister">登记课题</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="researchColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ResearchTopic) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无研究课题，可登记立项" size="small">
              <NButton size="small" type="primary" @click="openRegister">登记课题</NButton>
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

    <!-- 成果摘要抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="phaseTagType(detail.item.phase)">
              {{ RESEARCH_PHASE_MAP[detail.item.phase] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ RESEARCH_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>研究领域</label>
            {{ detail.item.field }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>成果形态</label>
            {{ detail.item.outputForm }}
          </div>
          <div>
            <label>启动日期</label>
            {{ detail.item.startedAt }}
          </div>
          <div>
            <label>交付日期</label>
            {{ detail.item.deliveredAt || '待交付' }}
          </div>
          <div>
            <label>当前状态</label>
            {{ RESEARCH_STATUS_MAP[detail.item.status] }}
          </div>
        </div>
        <div class="d-block">
          <label>成果摘要</label>
          <p>{{ detail.item.summary || '待补充研究成果摘要' }}</p>
        </div>
        <div class="d-block">
          <label>处理轨迹（{{ trailMap[detail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无处理轨迹" size="small" />
        </div>
        <div class="m-foot">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑</NButton>
          <NButton
            v-if="detail.item.status !== 'COMPLETED'"
            size="small"
            type="warning"
            @click="openSubmit(detail.item)"
          >
            提交成果
          </NButton>
          <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeTopic(detail.item!)">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除</NButton>
            </template>
            确认删除该课题？仅作用于演示内存态。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记 / 编辑课题 -->
    <NDrawer v-model:show="registerModal.show" :width="600" placement="right">
      <NDrawerContent :title="registerModal.editingId ? '编辑研究课题' : '登记研究课题'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              课题名称
              <i>*</i>
            </label>
            <NInput v-model:value="registerModal.form.name" size="small" maxlength="120" />
          </div>
          <div class="f-row">
            <label>
              研究领域
              <i>*</i>
            </label>
            <NInput v-model:value="registerModal.form.field" size="small" placeholder="如：行业趋势" />
          </div>
          <div class="f-row">
            <label>负责人</label>
            <NInput v-model:value="registerModal.form.ownerName" size="small" placeholder="部门-姓名" />
          </div>
          <div class="f-row">
            <label>成果形态</label>
            <NSelect v-model:value="registerModal.form.outputForm" size="small" :options="outputOptions" />
          </div>
          <template v-if="registerModal.editingId">
            <div class="f-row">
              <label>研究阶段</label>
              <NSelect
                v-model:value="registerModal.form.phase"
                size="small"
                :options="
                  (Object.keys(RESEARCH_PHASE_MAP) as ResearchPhase[]).map(k => ({
                    label: RESEARCH_PHASE_MAP[k],
                    value: k
                  }))
                "
              />
            </div>
            <div class="f-row">
              <label>状态</label>
              <NSelect v-model:value="registerModal.form.status" size="small" :options="RESEARCH_STATUS_OPTIONS" />
            </div>
          </template>
          <div class="f-row span2">
            <label>研究摘要</label>
            <NInput v-model:value="registerModal.form.summary" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="registerModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="registerModal.saving" @click="submitRegister">登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 提交成果 -->
    <NDrawer v-model:show="submitModal.show" :width="600" placement="right">
      <NDrawerContent v-if="submitModal.item" :title="`提交成果 · ${submitModal.item.name}`" closable>
        <div class="d-grid">
          <div>
            <label>研究领域</label>
            {{ submitModal.item.field }}
          </div>
          <div>
            <label>负责人</label>
            {{ submitModal.item.ownerName }}
          </div>
          <div>
            <label>成果形态</label>
            {{ submitModal.item.outputForm }}
          </div>
        </div>
        <div class="f-row span2">
          <label>
            成果摘要
            <i>*</i>
          </label>
          <NInput
            v-model:value="submitModal.summary"
            type="textarea"
            size="small"
            :rows="5"
            maxlength="2000"
            show-count
            placeholder="请填写研究结论、主要发现与决策建议"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="submitModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="submitModal.saving" @click="submitResult">提交</NButton>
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
.w-110 {
  width: 110px;
}
.w-140 {
  width: 140px;
}
.w-240 {
  width: 240px;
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
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 120px;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
