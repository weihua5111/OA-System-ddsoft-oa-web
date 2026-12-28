<script setup lang="ts">
// 20261225-chenweihua：FE-W17-03 RPA 机器人台账。
// 机器人列表（编号 / 名称 / 业务 / 频率 / 最近运行 / 成功率 / 状态）；状态与业务筛选 + 分页；
// 运行一次、新建机器人弹窗；运行日志抽屉（阶段 / 状态 / 消息）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { procCoreApi } from '../api/proc-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { RpaBot, RpaLog, RpaStatus } from '../demo/ext/proc-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProcRpa' });

const STATUS_MAP: Record<RpaStatus, string> = { RUNNING: '运行中', STOPPED: '已停用', ERROR: '异常' };
const STATUS_TAG: Record<RpaStatus, 'success' | 'default' | 'error'> = {
  RUNNING: 'success',
  STOPPED: 'default',
  ERROR: 'error'
};

const loading = ref(false);
const err = ref('');
const bots = ref<RpaBot[]>([]);

const query = reactive({
  status: null as string | null,
  business: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return bots.value.filter(b => {
    if (query.status && b.status !== query.status) return false;
    if (query.business && b.business !== query.business) return false;
    if (text && !b.name.toLowerCase().includes(text) && !b.org.toLowerCase().includes(text)) return false;
    return true;
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const businessOptions = computed(() =>
  [...new Set(bots.value.map(b => b.business))].map(b => ({ label: b, value: b }))
);
const stats = computed(() => ({
  total: bots.value.length,
  running: bots.value.filter(b => b.status === 'RUNNING').length,
  error: bots.value.filter(b => b.status === 'ERROR').length,
  avg: bots.value.length
    ? Math.round((bots.value.reduce((s, b) => s + b.successRate, 0) / bots.value.length) * 10) / 10
    : 0
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    bots.value = await procCoreApi.rpa.list({
      status: query.status,
      business: query.business,
      keyword: query.keyword.trim()
    });
  } catch (e) {
    err.value = errText(e);
    bots.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, bot: null as RpaBot | null, logs: [] as RpaLog[] });

async function runOne(bot: RpaBot): Promise<void> {
  try {
    await procCoreApi.rpa.run(bot.id);
    toastOk('机器人已手动触发，执行完成');
    await load();
    if (detail.show && detail.bot && detail.bot.id === bot.id) {
      const full = await procCoreApi.rpa.get(bot.id);
      detail.bot = full;
      detail.logs = full.logs;
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 日志抽屉 ----------------

async function openLogs(bot: RpaBot): Promise<void> {
  try {
    const full = await procCoreApi.rpa.get(bot.id);
    detail.bot = full;
    detail.logs = full.logs;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建机器人 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', business: '', frequency: '', owner: '', org: '' }
});

function openCreate(): void {
  modal.form = { name: '', business: '', frequency: '', owner: '', org: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写机器人名称');
    return;
  }
  if (!modal.form.business) {
    toastError('请选择所属业务');
    return;
  }
  if (!modal.form.frequency.trim()) {
    toastError('请填写运行频率');
    return;
  }
  if (!modal.form.owner.trim()) {
    toastError('请填写责任人');
    return;
  }
  modal.saving = true;
  try {
    await procCoreApi.rpa.create({ ...modal.form, name: modal.form.name.trim() });
    toastOk('机器人已建档');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 编辑 / 删除 / 启停（页面演示内存态，刷新复位） ----------------

const { trailMap, log: logTrail } = useDepthTrail();

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  model: { name: '', business: '', frequency: '', owner: '', org: '', status: 'RUNNING' as RpaStatus, successRate: 100 }
});
const editFields = [
  { key: 'name', label: '机器人名称', required: true },
  { key: 'business', label: '所属业务', required: true },
  { key: 'frequency', label: '运行频率', required: true },
  { key: 'owner', label: '责任人', required: true },
  { key: 'org', label: '所属单位' },
  { key: 'successRate', label: '成功率(%)', type: 'number' as const, min: 0, max: 100 },
  {
    key: 'status',
    label: '状态',
    type: 'select' as const,
    options: [
      { label: '运行中', value: 'RUNNING' },
      { label: '已停用', value: 'STOPPED' },
      { label: '异常', value: 'ERROR' }
    ]
  }
];

function openEdit(b: RpaBot): void {
  editModal.id = b.id;
  editModal.model = {
    name: b.name,
    business: b.business,
    frequency: b.frequency,
    owner: b.owner,
    org: b.org,
    status: b.status,
    successRate: b.successRate
  };
  editModal.show = true;
}

function submitEdit(): void {
  const m = editModal.model;
  if (!m.name.trim() || !m.business.trim() || !m.frequency.trim() || !m.owner.trim()) {
    toastError('名称、业务、频率与责任人必填');
    return;
  }
  const target = bots.value.find(x => x.id === editModal.id);
  if (!target) {
    toastError('机器人不存在或已被删除');
    editModal.show = false;
    return;
  }
  Object.assign(target, { ...m, name: m.name.trim() });
  logTrail(target.id, '编辑机器人', target.name);
  if (detail.bot?.id === target.id) detail.bot = target;
  toastOk('机器人信息已更新（演示内存态）');
  editModal.show = false;
}

function removeBot(b: RpaBot): void {
  bots.value = bots.value.filter(x => x.id !== b.id);
  logTrail(b.id, '删除机器人', b.name);
  if (detail.bot?.id === b.id) detail.show = false;
  toastOk('机器人已删除（演示内存态，刷新复位）');
}

function toggleStatus(b: RpaBot): void {
  b.status = b.status === 'RUNNING' ? 'STOPPED' : 'RUNNING';
  logTrail(b.id, b.status === 'RUNNING' ? '启用机器人' : '停用机器人', b.name);
  if (detail.bot?.id === b.id) detail.bot = b;
  toastOk(b.status === 'RUNNING' ? '机器人已启用（演示内存态）' : '机器人已停用（演示内存态）');
}

function exportCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出机器人');
    return;
  }
  const n = downloadCsv(
    `RPA机器人台账-${new Date().toISOString().slice(0, 10)}.csv`,
    ['编号', '名称', '所属业务', '运行频率', '最近运行', '成功率(%)', '状态', '责任人', '单位'],
    list.map(b => [
      b.id,
      b.name,
      b.business,
      b.frequency,
      b.lastRun,
      b.successRate,
      STATUS_MAP[b.status],
      b.owner,
      b.org
    ])
  );
  toastOk(`已导出 ${n} 台机器人（CSV，基于当前筛选全量）`);
}

const botColumns = [
  { title: '编号', key: 'id', width: 110, render: (b: RpaBot) => h('span', { class: 'mono' }, b.id) },
  {
    title: '机器人名称',
    key: 'name',
    minWidth: 180,
    render: (b: RpaBot) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', onClick: () => openLogs(b) }, () => b.name),
        h('div', { class: 'sub-text' }, `${b.org} · ${b.owner}`)
      ])
  },
  { title: '所属业务', key: 'business', width: 120 },
  { title: '运行频率', key: 'frequency', width: 110 },
  { title: '最近运行', key: 'lastRun', width: 140, render: (b: RpaBot) => h('span', { class: 'sub-text' }, b.lastRun) },
  {
    title: '成功率',
    key: 'successRate',
    width: 170,
    render: (b: RpaBot) =>
      h('div', { class: 'ratio' }, [
        h('div', { class: 'ratio-track' }, [h('div', { class: 'ratio-fill', style: { width: `${b.successRate}%` } })]),
        h('span', { class: 'num' }, `${b.successRate}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (b: RpaBot) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[b.status] }, () => STATUS_MAP[b.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    fixed: 'right' as const,
    render: (b: RpaBot) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openLogs(b) }, () => '日志'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(b) }, () => '编辑'),
        h(
          NButton,
          {
            text: true,
            type: b.status === 'RUNNING' ? 'warning' : 'success',
            size: 'tiny',
            onClick: () => toggleStatus(b)
          },
          () => (b.status === 'RUNNING' ? '停用' : '启用')
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => runOne(b) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'success',
                  size: 'tiny',
                  disabled: b.status === 'ERROR'
                },
                () => '运行'
              ),
            default: () => `确认立即手动运行机器人「${b.name}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeBot(b) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除机器人「${b.name}」？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="RPA 机器人" desc="自动化机器人台账：运行频率、最近执行与成功率跟踪，异常机器人纳入整改">
    <PageAiAdvice page-key="automation/rpa" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="
            (
              [
                ['RUNNING', '运行中'],
                ['STOPPED', '已停用'],
                ['ERROR', '异常']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.business"
          size="small"
          placeholder="所属业务"
          clearable
          :options="businessOptions"
          style="width: 160px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="名称 / 单位"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" secondary :disabled="!filtered.length" @click="exportCsv">导出台账</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建机器人</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">机器人总数</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.running }}</span>
        <span class="kpi-label">运行中</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.error }}</span>
        <span class="kpi-label">异常</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.avg }}%</span>
        <span class="kpi-label">平均成功率</span>
      </div>
    </div>

    <PanelCard title="机器人列表" :extra="`共 ${filtered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="botColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(b: RpaBot) => b.id"
        >
          <template #empty>
            <NEmpty description="暂无机器人，可点击右上角新建" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">新建机器人</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load)">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load)">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.bot" :title="detail.bot.name" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.bot.status]">
            {{ STATUS_MAP[detail.bot.status] }}
          </NTag>
          <span>{{ detail.bot.id }}</span>
          <span>{{ detail.bot.business }}</span>
          <span>{{ detail.bot.frequency }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>责任人</label>
            {{ detail.bot.owner }}
          </div>
          <div>
            <label>所属单位</label>
            {{ detail.bot.org }}
          </div>
          <div>
            <label>最近运行</label>
            {{ detail.bot.lastRun }}
          </div>
        </div>
        <div class="d-block">
          <label>运行日志</label>
          <div class="log-list">
            <div v-for="(l, i) in detail.logs" :key="i" class="log-row">
              <div class="log-head">
                <span class="log-time">{{ l.time }}</span>
                <NTag
                  size="tiny"
                  :bordered="false"
                  :type="l.status === '成功' ? 'success' : l.status === '失败' ? 'error' : 'default'"
                >
                  {{ l.status }}
                </NTag>
                <span class="log-stage">{{ l.stage }}</span>
              </div>
              <p class="log-msg">{{ l.message }}</p>
            </div>
            <NEmpty v-if="!detail.logs.length" description="暂无运行日志" size="small" />
          </div>
        </div>
        <div class="d-block">
          <label>维护留痕</label>
          <DepthTrailTimeline :items="trailMap.get(detail.bot.id) || []" />
        </div>
        <template #footer>
          <div class="drawer-footer">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.bot)">编辑</NButton>
            <NButton size="small" type="warning" ghost @click="toggleStatus(detail.bot)">
              {{ detail.bot.status === 'RUNNING' ? '停用' : '启用' }}
            </NButton>
            <NPopconfirm @positive-click="removeBot(detail.bot)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该机器人？仅作用于当前演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="editModal.show"
      title="编辑机器人"
      :fields="editFields"
      :model="editModal.model"
      :saving="editModal.saving"
      @submit="submitEdit"
    />

    <NModal v-model:show="modal.show" preset="card" :width="520" title="新建机器人" closable>
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            机器人名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" placeholder="如：采购发票核验机器人" />
        </div>
        <div class="f-row">
          <label>
            所属业务
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.business" size="small" :options="businessOptions" placeholder="选择业务" />
        </div>
        <div class="f-row">
          <label>
            运行频率
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.frequency" size="small" placeholder="如：每日 08:30" />
        </div>
        <div class="f-row">
          <label>
            责任人
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.owner" size="small" placeholder="责任人姓名" />
        </div>
        <div class="f-row">
          <label>所属单位</label>
          <NInput v-model:value="modal.form.org" size="small" placeholder="部门 / 中心" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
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
  margin-bottom: 12px;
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
}
.dt :deep(.ratio) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.ratio-track) {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.ratio-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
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
.log-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.log-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.log-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}
.log-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-muted);
}
.log-stage {
  color: var(--pv-text);
  font-weight: 600;
}
.log-msg {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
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
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
