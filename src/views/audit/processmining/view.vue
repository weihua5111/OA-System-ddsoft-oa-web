<script setup lang="ts">
// 20261225-chenweihua：FE-W17-01 流程挖掘视图。
// 流程 / 单位 / 时间范围筛选；变体列表（案例数、占比、平均耗时、异常标记）；纯 CSS 流程节点链（频次 / 耗时 / 瓶颈红色标）；
// 瓶颈与偏差分析卡；变体详情抽屉（节点路径与整改建议）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import { procCoreApi } from '../api/proc-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { FlowOption, ProcDeviation, ProcNode, ProcVariant } from '../demo/ext/proc-core';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, uid, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProcMiningView' });

const loading = ref(false);
const err = ref('');
const flowOptions = ref<FlowOption[]>([]);
const variants = ref<ProcVariant[]>([]);
const deviations = ref<ProcDeviation[]>([]);
const nodes = ref<ProcNode[]>([]);

const query = reactive({
  flowCode: null as string | null,
  org: null as string | null,
  startDate: null as string | null,
  endDate: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return variants.value.filter(v => {
    if (query.flowCode && v.flowCode !== query.flowCode) return false;
    if (query.org && v.ownerOrg !== query.org) return false;
    if (query.startDate && v.eventDate < query.startDate) return false;
    if (query.endDate && v.eventDate > query.endDate) return false;
    if (text && !v.variantName.toLowerCase().includes(text) && !v.ownerOrg.toLowerCase().includes(text)) return false;
    return true;
  });
});

const total = computed(() => filtered.value.length);
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const orgOptions = computed(() => [...new Set(variants.value.map(v => v.ownerOrg))].map(o => ({ label: o, value: o })));

const stats = computed(() => {
  const cases = variants.value.reduce((s, v) => s + v.caseCount, 0);
  const abnormal = variants.value.filter(v => v.abnormal).length;
  const bottlenecks = nodes.value.filter(n => n.bottleneck).length;
  return { cases, variants: variants.value.length, abnormal, bottlenecks };
});

function flowName(code: string): string {
  return flowOptions.value.find(f => f.code === code)?.name || code;
}

async function loadNodes(): Promise<void> {
  const code = (query.flowCode || 'PURCHASE') as FlowOption['code'];
  nodes.value = await procCoreApi.mining.nodes(code);
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [v, d] = await Promise.all([
      procCoreApi.mining.variants({
        flowCode: query.flowCode,
        org: query.org,
        keyword: query.keyword.trim(),
        startDate: query.startDate || undefined,
        endDate: query.endDate || undefined
      }),
      procCoreApi.mining.deviations(query.flowCode)
    ]);
    variants.value = v;
    deviations.value = d;
    await loadNodes();
  } catch (e) {
    err.value = errText(e);
    variants.value = [];
    deviations.value = [];
    nodes.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadFlows(): Promise<void> {
  flowOptions.value = await procCoreApi.mining.flowOptions();
}

onMounted(async () => {
  await loadFlows();
  await load();
});

function search(): void {
  if (query.startDate && query.endDate && query.startDate > query.endDate) {
    toastError('开始日期不能晚于结束日期');
    return;
  }
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.flowCode = null;
  query.org = null;
  query.startDate = null;
  query.endDate = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

async function switchFlow(): Promise<void> {
  query.pageNum = 1;
  await load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as ProcVariant | null });

function openDetail(v: ProcVariant): void {
  detail.item = v;
  detail.show = true;
}

function detailDeviations(v: ProcVariant): ProcDeviation[] {
  return deviations.value.filter(d => d.flowCode === v.flowCode);
}

const { trailMap, log: logTrail } = useDepthTrail();

// ---------------- 变体视图配置维护（页面演示内存态，刷新复位） ----------------

const variantModal = reactive({
  show: false,
  saving: false,
  editId: '',
  model: {
    variantName: '',
    flowCode: 'PURCHASE' as ProcVariant['flowCode'],
    ownerOrg: '',
    caseCount: 0,
    ratio: 0,
    avgDurationMin: 0,
    abnormal: false,
    anomalyTag: '正常',
    eventDate: '',
    note: ''
  }
});
const variantFields = computed(() => [
  { key: 'variantName', label: '变体名称', required: true },
  {
    key: 'flowCode',
    label: '所属流程',
    type: 'select' as const,
    required: true,
    options: flowOptions.value.map(f => ({ label: f.name, value: f.code }))
  },
  { key: 'ownerOrg', label: '所属单位', required: true },
  { key: 'caseCount', label: '案例数', type: 'number' as const, min: 0 },
  { key: 'ratio', label: '占比(%)', type: 'number' as const, min: 0, max: 100 },
  { key: 'avgDurationMin', label: '平均耗时(分钟)', type: 'number' as const, min: 0 },
  { key: 'anomalyTag', label: '异常标记' },
  { key: 'eventDate', label: '事件日期', required: true, placeholder: '2027-01-22' },
  { key: 'abnormal', label: '标记为异常变体', type: 'switch' as const },
  { key: 'note', label: '变体说明', type: 'textarea' as const }
]);

function openVariantCreate(): void {
  variantModal.editId = '';
  variantModal.model = {
    variantName: '',
    flowCode: (query.flowCode || 'PURCHASE') as ProcVariant['flowCode'],
    ownerOrg: '',
    caseCount: 0,
    ratio: 0,
    avgDurationMin: 0,
    abnormal: false,
    anomalyTag: '正常',
    eventDate: new Date().toISOString().slice(0, 10),
    note: ''
  };
  variantModal.show = true;
}

function openVariantEdit(v: ProcVariant): void {
  variantModal.editId = v.id;
  variantModal.model = { ...v };
  variantModal.show = true;
}

function submitVariant(): void {
  const m = variantModal.model;
  if (!m.variantName.trim() || !m.ownerOrg.trim() || !m.eventDate) {
    toastError('变体名称、所属单位与事件日期必填');
    return;
  }
  if (variantModal.editId) {
    const target = variants.value.find(x => x.id === variantModal.editId);
    if (target) Object.assign(target, { ...m, variantName: m.variantName.trim() });
    logTrail(variantModal.editId, '编辑变体配置', m.variantName);
    toastOk('变体配置已更新（演示内存态）');
  } else {
    const item: ProcVariant = { id: uid('VAR'), ...m, variantName: m.variantName.trim() };
    variants.value.unshift(item);
    logTrail(item.id, '新增流程变体', item.variantName);
    toastOk('变体已新增（演示内存态，刷新复位）');
  }
  variantModal.show = false;
}

function removeVariant(v: ProcVariant): void {
  variants.value = variants.value.filter(x => x.id !== v.id);
  logTrail(v.id, '删除变体', v.variantName);
  if (detail.item?.id === v.id) detail.show = false;
  toastOk('变体已删除（演示内存态）');
}

function exportVariantsCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出变体');
    return;
  }
  const n = downloadCsv(
    `流程挖掘变体-${new Date().toISOString().slice(0, 10)}.csv`,
    ['变体名称', '流程', '所属单位', '案例数', '占比(%)', '平均耗时(分钟)', '异常标记', '事件日期', '说明'],
    list.map(v => [
      v.variantName,
      flowName(v.flowCode),
      v.ownerOrg,
      v.caseCount,
      v.ratio,
      v.avgDurationMin,
      v.anomalyTag,
      v.eventDate,
      v.note
    ])
  );
  toastOk(`已导出 ${n} 条变体（CSV，基于当前筛选全量）`);
}

// ---------------- 节点配置维护 ----------------

const nodeModal = reactive({
  show: false,
  saving: false,
  editName: '',
  model: { name: '', frequency: 0, avgDurationMin: 0, bottleneck: false, note: '' }
});
const nodeFields = [
  { key: 'name', label: '节点名称', required: true },
  { key: 'frequency', label: '发生频次', type: 'number' as const, min: 0 },
  { key: 'avgDurationMin', label: '平均耗时(分钟)', type: 'number' as const, min: 0 },
  { key: 'bottleneck', label: '标记为瓶颈节点', type: 'switch' as const },
  { key: 'note', label: '节点说明', type: 'textarea' as const }
];

function openNodeCreate(): void {
  nodeModal.editName = '';
  nodeModal.model = { name: '', frequency: 0, avgDurationMin: 0, bottleneck: false, note: '' };
  nodeModal.show = true;
}

function openNodeEdit(n: ProcNode): void {
  nodeModal.editName = n.name;
  nodeModal.model = { ...n };
  nodeModal.show = true;
}

function submitNode(): void {
  const m = nodeModal.model;
  if (!m.name.trim()) {
    toastError('节点名称必填');
    return;
  }
  if (nodeModal.editName) {
    const target = nodes.value.find(x => x.name === nodeModal.editName);
    if (target) Object.assign(target, { ...m, name: m.name.trim() });
    logTrail(`node:${m.name}`, '编辑节点配置', m.name);
    toastOk('节点配置已更新（演示内存态）');
  } else {
    if (nodes.value.some(x => x.name === m.name.trim())) {
      toastError('同名节点已存在');
      return;
    }
    nodes.value.push({ ...m, name: m.name.trim() });
    logTrail(`node:${m.name}`, '新增节点', m.name);
    toastOk('节点已新增（演示内存态）');
  }
  nodeModal.show = false;
}

function removeNode(n: ProcNode): void {
  nodes.value = nodes.value.filter(x => x.name !== n.name);
  toastOk('节点已删除（演示内存态）');
}

// ---------------- 偏差整改确认 ----------------

const confirmedDeviations = ref<Set<string>>(new Set());

function confirmDeviation(d: ProcDeviation): void {
  confirmedDeviations.value.add(d.id);
  logTrail(d.id, '确认偏差整改', d.title);
  toastOk(`已确认偏差「${d.title}」纳入整改跟踪（演示内存态）`);
}

function exportDeviationsCsv(): void {
  if (!deviations.value.length) {
    toastError('暂无偏差记录可导出');
    return;
  }
  const n = downloadCsv(
    `流程偏差分析-${new Date().toISOString().slice(0, 10)}.csv`,
    ['流程', '类型', '风险等级', '标题', '涉及例数', '描述', '整改建议', '整改确认'],
    deviations.value.map(d => [
      flowName(d.flowCode),
      d.kind,
      d.severity,
      d.title,
      d.count,
      d.desc,
      d.suggestion,
      confirmedDeviations.value.has(d.id) ? '已确认' : '待确认'
    ])
  );
  toastOk(`已导出 ${n} 项偏差分析（CSV）`);
}

const variantColumns = [
  {
    title: '变体路径',
    key: 'variantName',
    minWidth: 220,
    render: (v: ProcVariant) =>
      h('div', [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(v) }, () => v.variantName),
        h('div', { class: 'sub-text' }, `${flowName(v.flowCode)} · ${v.eventDate}`)
      ])
  },
  {
    title: '案例数',
    key: 'caseCount',
    width: 90,
    render: (v: ProcVariant) => h('span', { class: 'num' }, v.caseCount)
  },
  {
    title: '占比',
    key: 'ratio',
    width: 180,
    render: (v: ProcVariant) =>
      h('div', { class: 'ratio' }, [
        h('div', { class: 'ratio-track' }, [h('div', { class: 'ratio-fill', style: { width: `${v.ratio}%` } })]),
        h('span', { class: 'num' }, `${v.ratio}%`)
      ])
  },
  {
    title: '平均耗时',
    key: 'avgDurationMin',
    width: 100,
    render: (v: ProcVariant) => h('span', { class: 'num' }, `${v.avgDurationMin} 分钟`)
  },
  {
    title: '异常标记',
    key: 'abnormal',
    width: 110,
    render: (v: ProcVariant) =>
      h(NTag, { size: 'small', bordered: false, type: v.abnormal ? 'error' : 'info' }, () => v.anomalyTag)
  },
  { title: '所属单位', key: 'ownerOrg', width: 150 },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (v: ProcVariant) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(v) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openVariantEdit(v) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeVariant(v) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除变体「${v.variantName}」？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="流程挖掘视图"
    desc="基于流程日志还原采购 / 报销 / 合同 / 付款链路：变体占比、耗时分布与瓶颈偏差识别"
  >
    <PageAiAdvice page-key="processmining/view" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.flowCode"
          size="small"
          placeholder="流程"
          clearable
          :options="flowOptions.map(f => ({ label: f.name, value: f.code }))"
          style="width: 160px"
          @update:value="switchFlow"
        />
        <NSelect
          v-model:value="query.org"
          size="small"
          placeholder="所属单位"
          clearable
          :options="orgOptions"
          style="width: 180px"
          @update:value="search"
        />
        <NDatePicker
          v-model:formatted-value="query.startDate"
          size="small"
          value-format="yyyy-MM-dd"
          placeholder="开始日期"
          style="width: 150px"
          @update:formatted-value="search"
        />
        <NDatePicker
          v-model:formatted-value="query.endDate"
          size="small"
          value-format="yyyy-MM-dd"
          placeholder="结束日期"
          style="width: 150px"
          @update:formatted-value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="变体 / 单位"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" secondary :disabled="!filtered.length" @click="exportVariantsCsv">导出变体 CSV</NButton>
      <NButton size="small" type="primary" @click="openVariantCreate">新增变体配置</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.cases }}</span>
        <span class="kpi-label">覆盖案例数</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.variants }}</span>
        <span class="kpi-label">流程变体</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.abnormal }}</span>
        <span class="kpi-label">异常变体</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.bottlenecks }}</span>
        <span class="kpi-label">瓶颈节点</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="流程节点链（按当前流程）" :extra="`共 ${nodes.length} 个节点，红色为瓶颈`">
      <template #extra>
        <NButton size="tiny" type="primary" ghost @click="openNodeCreate">新增节点</NButton>
      </template>
      <NSpin :show="loading">
        <div v-if="nodes.length" class="node-chain">
          <div v-for="(n, i) in nodes" :key="n.name" class="node-step">
            <div class="node-box" :class="{ hot: n.bottleneck }">
              <div class="node-name">
                {{ n.name }}
                <span class="node-ops">
                  <NButton text type="primary" size="tiny" @click="openNodeEdit(n)">配置</NButton>
                  <NPopconfirm @positive-click="removeNode(n)">
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除节点「{{ n.name }}」？仅作用于当前演示内存态。
                  </NPopconfirm>
                </span>
              </div>
              <div class="node-meta">
                <span>频次 {{ n.frequency }}</span>
                <span>均耗 {{ n.avgDurationMin }} 分钟</span>
              </div>
              <div class="node-note">{{ n.note }}</div>
            </div>
            <div v-if="i < nodes.length - 1" class="node-arrow">→</div>
          </div>
        </div>
        <NEmpty v-else description="暂无节点数据，可点击右上角新增" size="small">
          <NButton size="tiny" type="primary" @click="openNodeCreate">新增节点</NButton>
        </NEmpty>
      </NSpin>
    </PanelCard>

    <PanelCard title="流程变体列表" :extra="`共 ${total} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="variantColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(v: ProcVariant) => v.id"
        >
          <template #empty>
            <NEmpty description="暂无流程变体，可点击右上角新增配置" size="small">
              <NButton size="tiny" type="primary" @click="openVariantCreate">新增变体配置</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ total }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <PanelCard title="瓶颈与偏差分析" :extra="`按当前流程归集 ${deviations.length} 项`">
      <template #extra>
        <NButton size="tiny" secondary :disabled="!deviations.length" @click="exportDeviationsCsv">
          导出偏差 CSV
        </NButton>
      </template>
      <NSpin :show="loading">
        <div v-if="deviations.length" class="dev-list">
          <div v-for="d in deviations" :key="d.id" class="dev-row">
            <div class="dev-head">
              <NTag
                size="small"
                :bordered="false"
                :type="d.severity === '高' ? 'error' : d.severity === '中' ? 'warning' : 'info'"
              >
                {{ d.severity }}风险
              </NTag>
              <span class="dev-kind">{{ d.kind }}</span>
              <span class="dev-title">{{ d.title }}</span>
              <span class="dev-count">涉及 {{ d.count }} 例</span>
              <NTag v-if="confirmedDeviations.has(d.id)" size="small" type="success" :bordered="false">已确认整改</NTag>
              <NPopconfirm v-else @positive-click="confirmDeviation(d)">
                <template #trigger>
                  <NButton size="tiny" type="primary" ghost>确认纳入整改</NButton>
                </template>
                确认将该偏差纳入整改跟踪？确认状态仅保存在当前演示内存态。
              </NPopconfirm>
            </div>
            <p class="dev-desc">{{ d.desc }}</p>
            <p class="dev-suggest">整改建议：{{ d.suggestion }}</p>
          </div>
        </div>
        <NEmpty v-else description="暂无偏差分析" size="small" />
      </NSpin>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="detail.item.variantName" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="detail.item.abnormal ? 'error' : 'info'">
            {{ detail.item.anomalyTag }}
          </NTag>
          <span>{{ flowName(detail.item.flowCode) }}</span>
          <span>{{ detail.item.ownerOrg }}</span>
          <span>{{ detail.item.eventDate }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>案例数</label>
            {{ detail.item.caseCount }}
          </div>
          <div>
            <label>占比</label>
            {{ detail.item.ratio }}%
          </div>
          <div>
            <label>平均耗时</label>
            {{ detail.item.avgDurationMin }} 分钟
          </div>
        </div>
        <div class="d-block">
          <label>变体说明</label>
          <p>{{ detail.item.note }}</p>
        </div>
        <div class="d-block">
          <label>流程节点</label>
          <div class="d-nodes">
            <div v-for="n in nodes" :key="n.name" class="d-node" :class="{ hot: n.bottleneck }">
              <span>{{ n.name }}</span>
              <span class="num">{{ n.avgDurationMin }} 分钟</span>
            </div>
          </div>
        </div>
        <div class="d-block">
          <label>对应偏差与建议</label>
          <div v-for="d in detailDeviations(detail.item)" :key="d.id" class="dev-item">
            <span class="dev-title">{{ d.title }}</span>
            <p>{{ d.suggestion }}</p>
          </div>
          <div v-if="!detailDeviations(detail.item).length"><NEmpty description="暂无偏差记录" size="small" /></div>
        </div>
        <div class="d-block">
          <label>维护留痕</label>
          <DepthTrailTimeline :items="trailMap.get(detail.item.id) || []" />
        </div>
        <template #footer>
          <div class="drawer-footer">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openVariantEdit(detail.item)">编辑变体</NButton>
            <NPopconfirm @positive-click="removeVariant(detail.item)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该变体？仅作用于当前演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="variantModal.show"
      :title="variantModal.editId ? '编辑流程变体' : '新增流程变体配置'"
      :fields="variantFields"
      :model="variantModal.model"
      :saving="variantModal.saving"
      @submit="submitVariant"
    />
    <DepthFormDrawer
      v-model:show="nodeModal.show"
      :title="nodeModal.editName ? '编辑流程节点' : '新增流程节点'"
      :fields="nodeFields"
      :model="nodeModal.model"
      :saving="nodeModal.saving"
      @submit="submitNode"
    />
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
}
.node-chain {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 8px;
}
.node-step {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.node-box {
  width: 168px;
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  min-width: 0;
}
.node-box.hot {
  border-color: rgb(var(--pv-error-color) / 0.55);
  background: rgb(var(--pv-error-color) / 0.08);
}
.node-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.node-edit {
  flex: none;
}
.node-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.node-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.node-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.node-arrow {
  color: var(--pv-muted);
  font-size: 14px;
}
.num {
  font-variant-numeric: tabular-nums;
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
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
  white-space: nowrap;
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
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
.dev-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dev-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.dev-row:last-child {
  border-bottom: 0;
}
.dev-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.dev-kind {
  color: var(--pv-muted);
}
.dev-title {
  color: var(--pv-text);
  font-weight: 600;
}
.dev-count {
  margin-left: auto;
  color: var(--pv-muted);
}
.dev-desc {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.dev-suggest {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text);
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.d-nodes {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.d-node {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  color: var(--pv-text-2);
}
.d-node.hot {
  border-color: rgb(var(--pv-error-color) / 0.55);
  color: var(--pv-error);
}
.dev-item {
  margin-bottom: 8px;
}
.dev-item p {
  margin: 2px 0 0;
  color: var(--pv-text-2);
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
