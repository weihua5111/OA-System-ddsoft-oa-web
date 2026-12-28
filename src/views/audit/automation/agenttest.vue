<script setup lang="ts">
// 20261225-chenweihua：FE-W17-04 智能体测试。
// 测试集通过率卡片；测试用例列表（输入 / 期望 / 实际 / 结果 / 耗时）；智能体与结果筛选 + 分页；
// 执行测试内存操作；详情抽屉对比期望与实际输出及失败原因。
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
import { procAiApi } from '../api/proc-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AgentCase } from '../demo/ext/proc-ai';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, uid, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProcAgentTest' });

const RESULT_MAP: Record<string, string> = { PASS: '通过', FAIL: '失败' };
const RESULT_TAG: Record<string, 'success' | 'error'> = { PASS: 'success', FAIL: 'error' };

interface AgentSet {
  name: string;
  total: number;
  pass: number;
  fail: number;
  passRate: number;
}

const loading = ref(false);
const err = ref('');
const cases = ref<AgentCase[]>([]);
const sets = ref<AgentSet[]>([]);

const query = reactive({
  agentName: null as string | null,
  result: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return cases.value.filter(c => {
    if (query.agentName && c.agentName !== query.agentName) return false;
    if (query.result && c.result !== query.result) return false;
    if (text && !c.caseName.toLowerCase().includes(text) && !c.agentName.toLowerCase().includes(text)) return false;
    return true;
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const agentOptions = computed(() => sets.value.map(s => ({ label: s.name, value: s.name })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [c, s] = await Promise.all([
      procAiApi.agent.list({ agentName: query.agentName, result: query.result, keyword: query.keyword.trim() }),
      procAiApi.agent.agents()
    ]);
    cases.value = c;
    sets.value = s;
  } catch (e) {
    err.value = errText(e);
    cases.value = [];
    sets.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function pickAgent(name: string): void {
  query.agentName = query.agentName === name ? null : name;
  search();
}

const detail = reactive({ show: false, item: null as AgentCase | null });

async function runCase(c: AgentCase): Promise<void> {
  try {
    await procAiApi.agent.run(c.id);
    toastOk('用例已重新执行，结果已更新');
    await load();
    if (detail.show && detail.item && detail.item.id === c.id) {
      detail.item = cases.value.find(x => x.id === c.id) || detail.item;
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

function openDetail(c: AgentCase): void {
  detail.item = c;
  detail.show = true;
}

// ---------------- 用例维护（页面演示内存态，刷新复位） ----------------

const { trailMap, log: logTrail } = useDepthTrail();

const caseModal = reactive({
  show: false,
  saving: false,
  editId: '',
  model: {
    caseName: '',
    agentName: '',
    input: '',
    expected: '',
    actual: '',
    result: 'PASS' as AgentCase['result'],
    durationMs: 0,
    remark: ''
  }
});
const caseFields = [
  { key: 'caseName', label: '用例名称', required: true },
  { key: 'agentName', label: '所属智能体', required: true },
  { key: 'input', label: '输入', type: 'textarea' as const, required: true },
  { key: 'expected', label: '期望输出', type: 'textarea' as const, required: true },
  { key: 'actual', label: '实际结果', type: 'textarea' as const },
  {
    key: 'result',
    label: '执行结果',
    type: 'select' as const,
    options: [
      { label: '通过', value: 'PASS' },
      { label: '失败', value: 'FAIL' }
    ]
  },
  { key: 'durationMs', label: '耗时(ms)', type: 'number' as const, min: 0 },
  { key: 'remark', label: '备注 / 偏差原因', type: 'textarea' as const }
];

function openCaseCreate(): void {
  caseModal.editId = '';
  caseModal.model = {
    caseName: '',
    agentName: query.agentName || agentOptions.value[0]?.value || '',
    input: '',
    expected: '',
    actual: '',
    result: 'PASS',
    durationMs: 0,
    remark: ''
  };
  caseModal.show = true;
}

function openCaseEdit(c: AgentCase): void {
  caseModal.editId = c.id;
  caseModal.model = {
    caseName: c.caseName,
    agentName: c.agentName,
    input: c.input,
    expected: c.expected,
    actual: c.actual,
    result: c.result,
    durationMs: c.durationMs,
    remark: c.remark
  };
  caseModal.show = true;
}

function submitCase(): void {
  const m = caseModal.model;
  if (!m.caseName.trim() || !m.agentName.trim() || !m.input.trim() || !m.expected.trim()) {
    toastError('用例名称、智能体、输入与期望输出必填');
    return;
  }
  if (caseModal.editId) {
    const target = cases.value.find(x => x.id === caseModal.editId);
    if (target) Object.assign(target, { ...m, caseName: m.caseName.trim() });
    logTrail(caseModal.editId, '编辑测试用例', m.caseName);
    toastOk('用例已更新（演示内存态）');
  } else {
    const item: AgentCase = {
      id: uid('AGT-CASE'),
      ...m,
      caseName: m.caseName.trim(),
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' ')
    };
    cases.value.unshift(item);
    logTrail(item.id, '新增测试用例', item.caseName);
    toastOk('测试用例已新增（演示内存态，刷新复位）');
  }
  caseModal.show = false;
}

function removeCase(c: AgentCase): void {
  cases.value = cases.value.filter(x => x.id !== c.id);
  logTrail(c.id, '删除测试用例', c.caseName);
  if (detail.item?.id === c.id) detail.show = false;
  toastOk('用例已删除（演示内存态）');
}

function exportCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出用例');
    return;
  }
  const n = downloadCsv(
    `智能体测试用例-${new Date().toISOString().slice(0, 10)}.csv`,
    ['编号', '用例名称', '智能体', '输入', '期望输出', '实际结果', '结果', '耗时(ms)', '更新时间', '备注'],
    list.map(c => [
      c.id,
      c.caseName,
      c.agentName,
      c.input,
      c.expected,
      c.actual,
      RESULT_MAP[c.result],
      c.durationMs,
      c.updatedAt,
      c.remark
    ])
  );
  toastOk(`已导出 ${n} 条用例（CSV，基于当前筛选全量）`);
}

const caseColumns = [
  { title: '编号', key: 'id', width: 110, render: (c: AgentCase) => h('span', { class: 'mono' }, c.id) },
  {
    title: '用例名称',
    key: 'caseName',
    minWidth: 180,
    render: (c: AgentCase) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', onClick: () => openDetail(c) }, () => c.caseName),
        h('div', { class: 'sub-text' }, c.agentName)
      ])
  },
  { title: '输入摘要', key: 'input', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '期望输出', key: 'expected', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '实际结果', key: 'actual', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '结果',
    key: 'result',
    width: 90,
    render: (c: AgentCase) =>
      h(NTag, { size: 'small', bordered: false, type: RESULT_TAG[c.result] }, () => RESULT_MAP[c.result])
  },
  {
    title: '耗时',
    key: 'durationMs',
    width: 90,
    render: (c: AgentCase) => h('span', { class: 'num' }, `${c.durationMs} ms`)
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    fixed: 'right' as const,
    render: (c: AgentCase) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(c) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openCaseEdit(c) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => runCase(c) },
          {
            trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '执行'),
            default: () => `确认重新执行用例「${c.caseName}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCase(c) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除用例「${c.caseName}」？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="智能体测试" desc="按智能体归集测试集与通过率，用例期望 / 实际输出逐条比对，失败项回流规则优化">
    <PageAiAdvice page-key="automation/agenttest" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.agentName"
          size="small"
          placeholder="智能体"
          clearable
          :options="agentOptions"
          style="width: 220px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.result"
          size="small"
          placeholder="结果"
          clearable
          :options="
            (
              [
                ['PASS', '通过'],
                ['FAIL', '失败']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 100px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="用例 / 智能体"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" secondary :disabled="!filtered.length" @click="exportCsv">导出用例</NButton>
      <NButton size="small" type="primary" @click="openCaseCreate">新增用例</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="set-grid">
      <button
        v-for="s in sets"
        :key="s.name"
        class="set-card"
        :class="{ active: query.agentName === s.name }"
        @click="pickAgent(s.name)"
      >
        <div class="set-name">{{ s.name }}</div>
        <div class="set-rate">
          <span class="num">{{ s.passRate }}%</span>
          <span class="set-label">通过率</span>
        </div>
        <div class="set-meta">
          <span>用例 {{ s.total }}</span>
          <span class="ok">通过 {{ s.pass }}</span>
          <span class="bad">失败 {{ s.fail }}</span>
        </div>
      </button>
    </div>

    <PanelCard title="测试用例" :extra="`共 ${filtered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="caseColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(c: AgentCase) => c.id"
        >
          <template #empty>
            <NEmpty description="暂无测试用例，可点击右上角新增" size="small">
              <NButton size="tiny" type="primary" @click="openCaseCreate">新增用例</NButton>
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

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="detail.item.caseName" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="RESULT_TAG[detail.item.result]">
            {{ RESULT_MAP[detail.item.result] }}
          </NTag>
          <span>{{ detail.item.agentName }}</span>
          <span class="num">{{ detail.item.durationMs }} ms</span>
          <span>{{ detail.item.updatedAt }}</span>
        </div>
        <div class="compare">
          <div class="compare-col">
            <label>期望输出</label>
            <p>{{ detail.item.expected }}</p>
          </div>
          <div class="compare-col" :class="{ miss: detail.item.result === 'FAIL' }">
            <label>实际结果</label>
            <p>{{ detail.item.actual }}</p>
          </div>
        </div>
        <div class="d-block">
          <label>用例输入</label>
          <p>{{ detail.item.input }}</p>
        </div>
        <div class="d-block">
          <label>备注与偏差原因</label>
          <p>{{ detail.item.remark }}</p>
        </div>
        <div class="d-block">
          <label>维护留痕</label>
          <DepthTrailTimeline :items="trailMap.get(detail.item.id) || []" />
        </div>
        <template #footer>
          <div class="drawer-footer">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openCaseEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="runCase(detail.item)">
              <template #trigger>
                <NButton size="small" type="success" ghost>执行测试</NButton>
              </template>
              确认重新执行该用例？
            </NPopconfirm>
            <NPopconfirm @positive-click="removeCase(detail.item)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该用例？仅作用于当前演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="caseModal.show"
      :title="caseModal.editId ? '编辑测试用例' : '新增测试用例'"
      :fields="caseFields"
      :model="caseModal.model"
      :saving="caseModal.saving"
      @submit="submitCase"
    />
  </AuditPage>
</template>

<style scoped>
.set-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}
.set-card {
  padding: 16px 20px;
  text-align: left;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  cursor: pointer;
  min-width: 0;
}
.set-card.active {
  border-color: var(--pv-primary);
}
.set-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.set-rate {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 8px;
}
.set-rate .num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.set-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.set-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.set-meta .ok {
  color: var(--pv-success);
}
.set-meta .bad {
  color: var(--pv-error);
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
.num {
  font-variant-numeric: tabular-nums;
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
.compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
}
.compare-col {
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.compare-col.miss {
  border-color: rgb(var(--pv-error-color) / 0.55);
}
.compare-col label {
  display: block;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.compare-col p {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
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
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
