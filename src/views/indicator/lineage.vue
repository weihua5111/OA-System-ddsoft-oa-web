<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标血缘与影响面（FE-P0-05 / A5·A6）
 * 依赖：data/service 的 indicators / indicatorLineage / lineageImpact
 * 被依赖：路由 /indicator/lineage（路由注册由使用方完成）
 * 约束：三类关系固定语义色，中性色走宿主 CSS 变量；不新增依赖。
 */
import { computed, h, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorRow, LineageGraph, LineageImpact, LineageRel } from '@/types/api/indicator';
import ImPage from '@/views/indicator/components/ImPage.vue';
import ImState from '@/views/indicator/components/ImState.vue';
import { LINEAGE_COLOR, RISK_COLOR } from './constants';
import { DS } from './data/service';
import { errText } from './utils';

defineOptions({ name: 'IndicatorLineage' });

/** 血缘配色统一取自 constants.ts（语义色唯一来源，不在页面里另写一份调色板） */
const REL_COLOR: Record<LineageRel, string> = {
  来源: LINEAGE_COLOR.来源,
  衍生: LINEAGE_COLOR.衍生,
  消费: LINEAGE_COLOR.消费
};
const RISK_COLOR_MAP: Record<LineageImpact['risk'], string> = {
  高: RISK_COLOR.高,
  中: RISK_COLOR.中,
  低: RISK_COLOR.低
};
const SOURCE_KINDS = ['系统', '表', '字段'];
const CONSUMER_KINDS = ['看板', '订阅', '报告', 'API'];
const INDICATOR_PAGE_SIZE = 50;

interface RelationRow {
  id: string;
  from: string;
  rel: LineageRel;
  to: string;
  label: string;
}

const indicatorList = ref<IndicatorRow[]>([]);
const currentId = ref<string | null>(null);
const graph = ref<LineageGraph>({ nodes: [], edges: [] });
const impact = ref<LineageImpact | null>(null);
const loading = ref(false);
const impactLoading = ref(false);
const showImpact = ref(false);
/** 取数错误：接口失败与「确实没有血缘」必须区分 */
const error = ref('');
/** 血缘图请求序号 */
let reqSeq = 0;

const options = computed(() =>
  indicatorList.value.map(row => ({ label: `${row.name}（${row.code}）`, value: row.id }))
);
const current = computed(() => indicatorList.value.find(row => row.id === currentId.value) ?? null);
const nodeMap = computed(() => new Map(graph.value.nodes.map(node => [node.id, node])));
const sourceNodes = computed(() =>
  graph.value.nodes.filter(n => SOURCE_KINDS.includes(n.kind)).sort((a, b) => a.level - b.level)
);
const indicatorNodes = computed(() => graph.value.nodes.filter(n => n.kind === '指标'));
const consumerNodes = computed(() =>
  graph.value.nodes.filter(n => CONSUMER_KINDS.includes(n.kind)).sort((a, b) => a.level - b.level)
);
const currentNode = computed(() => {
  if (!currentId.value) return null;
  const nodes = graph.value.nodes;
  return (
    nodes.find(n => n.id === `IND-${currentId.value}`) ??
    nodes.find(n => n.kind === '指标' && n.name === current.value?.name) ??
    nodes.find(n => n.kind === '指标') ??
    null
  );
});

function nodeName(id: string) {
  return nodeMap.value.get(id)?.name ?? id;
}
function inEdges(id: string) {
  return graph.value.edges.filter(edge => edge.to === id);
}
function outEdges(id: string) {
  return graph.value.edges.filter(edge => edge.from === id);
}
/** 链条节点下方的关系小字：关系 · 说明 */
function chainEdgeText(id: string) {
  const edge = inEdges(id)[0];
  return edge ? `${edge.rel} · ${edge.label}` : '';
}

const relationRows = computed<RelationRow[]>(() =>
  graph.value.edges.map((edge, index) => ({
    id: `${edge.from}-${edge.to}-${index}`,
    from: nodeName(edge.from),
    rel: edge.rel,
    to: nodeName(edge.to),
    label: edge.label
  }))
);
const relationColumns = computed<DataTableColumns<RelationRow>>(() => [
  { title: '来源节点', key: 'from', minWidth: 160 },
  {
    title: '关系',
    key: 'rel',
    width: 90,
    align: 'center',
    render: row =>
      h(
        'span',
        { class: 'im-lineage__tag', style: { color: REL_COLOR[row.rel], borderColor: REL_COLOR[row.rel] } },
        row.rel
      )
  },
  { title: '目标节点', key: 'to', minWidth: 160 },
  { title: '说明', key: 'label', minWidth: 140 }
]);
const impactIndicatorColumns: DataTableColumns<{ id: string; name: string }> = [
  { title: '受影响衍生指标', key: 'name', minWidth: 160 }
];
const impactConsumerColumns: DataTableColumns<LineageImpact['consumers'][number]> = [
  { title: '消费端', key: 'name', minWidth: 150 },
  { title: '类型', key: 'kind', width: 90 },
  { title: '责任方', key: 'owner', width: 110 }
];

async function loadOptions() {
  try {
    const res = await DS.get('indicators', { page: 1, pageSize: INDICATOR_PAGE_SIZE, status: '启用' });
    indicatorList.value = res.list;
  } catch {
    indicatorList.value = [];
  }
}

async function loadGraph(id: string) {
  loading.value = true;
  error.value = '';
  // 请求序号：快速切换指标时只认最后一次，避免旧图覆盖新图
  reqSeq += 1;
  const seq = reqSeq;
  try {
    const data = await DS.get('indicatorLineage', { id });
    if (seq !== reqSeq) return;
    graph.value = data;
  } catch (err) {
    if (seq !== reqSeq) return;
    // 接口失败不能伪装成「没有血缘」：错误态与空态必须分开
    error.value = errText(err);
    graph.value = { nodes: [], edges: [] };
  } finally {
    if (seq === reqSeq) loading.value = false;
  }
}

function onSelect(value: string | number | null) {
  const id = value === null ? null : String(value);
  currentId.value = id;
  impact.value = null;
  graph.value = { nodes: [], edges: [] };
  if (id) loadGraph(id);
}

async function openImpact() {
  if (!currentId.value) return;
  showImpact.value = true;
  impactLoading.value = true;
  impact.value = null;
  try {
    impact.value = await DS.get('lineageImpact', { id: currentId.value });
  } catch {
    impact.value = null;
  } finally {
    impactLoading.value = false;
  }
}

function setImpactShow(value: boolean) {
  showImpact.value = value;
}

onMounted(loadOptions);
</script>

<template>
  <ImPage title="指标血缘" subtitle="来源 / 衍生 / 消费 三类关系，变更前先看影响面">
    <div class="im-lineage">
      <NCard size="small" :bordered="false">
        <div class="im-lineage__toolbar">
          <NSelect
            :value="currentId"
            :options="options"
            placeholder="选择指标"
            clearable
            filterable
            class="im-lineage__select"
            @update:value="onSelect"
          />
          <NButton type="primary" size="small" :disabled="!currentId" @click="openImpact">查看影响面</NButton>
          <span class="im-lineage__spacer" />
          <span v-if="current" class="im-lineage__current">
            {{ current.name }}
            <span class="im-lineage__code">{{ current.code }}</span>
          </span>
        </div>
      </NCard>

      <NSpin :show="loading">
        <NCard v-if="!currentId" size="small" :bordered="false">
          <ImState
            status="empty"
            text="请选择指标查看血缘"
            hint="在上方搜索并选择任一指标，即可查看其来源、衍生与消费链路"
          />
        </NCard>
        <NCard v-else-if="error" size="small" :bordered="false">
          <ImState
            status="error"
            text="血缘数据加载失败"
            :hint="`${error}。可稍后重试，或确认该指标是否已在指标关系中登记。`"
          />
        </NCard>
        <NCard v-else-if="!graph.nodes.length" size="small" :bordered="false">
          <ImState status="empty" text="该指标暂无血缘记录" hint="可在指标字典的「指标关系」页签补充上下游关系" />
        </NCard>
        <div v-else class="im-lineage__grid">
          <NCard size="small" :bordered="false" title="来源链">
            <ul class="im-lineage__chain">
              <li v-for="node in sourceNodes" :key="node.id" class="im-lineage__chain-item">
                <span class="im-lineage__dot" />
                <div class="im-lineage__node">
                  <span class="im-lineage__node-name">{{ node.name }}</span>
                  <span class="im-lineage__node-kind">{{ node.kind }}</span>
                </div>
                <p v-if="chainEdgeText(node.id)" class="im-lineage__edge">{{ chainEdgeText(node.id) }}</p>
              </li>
            </ul>
          </NCard>

          <NCard size="small" :bordered="false" title="当前指标">
            <div
              v-for="node in indicatorNodes"
              :key="node.id"
              class="im-lineage__mid-item"
              :class="{ 'im-lineage__mid-item--active': node.id === currentNode?.id }"
            >
              <div class="im-lineage__node">
                <span class="im-lineage__node-name">{{ node.name }}</span>
                <span class="im-lineage__node-kind">{{ node.kind }}</span>
              </div>
              <ul class="im-lineage__edge-list">
                <li v-for="edge in outEdges(node.id)" :key="edge.from + edge.to" class="im-lineage__edge">
                  <span class="im-lineage__rel" :style="{ color: REL_COLOR[edge.rel] }">{{ edge.rel }}</span>
                  <span class="im-lineage__edge-label">{{ edge.label }}</span>
                  <span class="im-lineage__edge-target">{{ nodeName(edge.to) }}</span>
                </li>
              </ul>
            </div>
            <ImState
              v-if="!indicatorNodes.length"
              status="empty"
              text="该指标暂无衍生关系"
              hint="可在上方关系明细中查看已登记的关系"
            />
          </NCard>

          <NCard size="small" :bordered="false" title="消费端">
            <ul class="im-lineage__chain">
              <li v-for="node in consumerNodes" :key="node.id" class="im-lineage__chain-item">
                <span class="im-lineage__dot im-lineage__dot--consumer" />
                <div class="im-lineage__node">
                  <span class="im-lineage__node-name">{{ node.name }}</span>
                  <span class="im-lineage__node-kind">{{ node.kind }}</span>
                </div>
                <p v-if="chainEdgeText(node.id)" class="im-lineage__edge">{{ chainEdgeText(node.id) }}</p>
              </li>
            </ul>
            <ImState v-if="!consumerNodes.length" status="empty" text="暂无消费端" hint="该指标尚未被看板或报表引用" />
          </NCard>
        </div>
      </NSpin>

      <NCard v-if="currentId && relationRows.length" size="small" :bordered="false" title="关系明细">
        <NDataTable
          :columns="relationColumns"
          :data="relationRows"
          :bordered="false"
          size="small"
          :row-key="row => row.id"
        />
      </NCard>

      <NDrawer :show="showImpact" :width="560" @update:show="setImpactShow">
        <NDrawerContent :title="`变更影响面${current ? ` · ${current.name}` : ''}`" closable>
          <NSpin :show="impactLoading">
            <div v-if="impact" class="im-lineage__impact">
              <span
                class="im-lineage__risk"
                :style="{ color: RISK_COLOR_MAP[impact.risk], borderColor: RISK_COLOR_MAP[impact.risk] }"
              >
                风险等级 · {{ impact.risk }}
              </span>
              <p class="im-lineage__note">{{ impact.note }}</p>

              <h4 class="im-lineage__section">受影响衍生指标（{{ impact.indicators.length }}）</h4>
              <NDataTable
                v-if="impact.indicators.length"
                :columns="impactIndicatorColumns"
                :data="impact.indicators"
                :bordered="false"
                size="small"
              />
              <ImState v-else status="empty" text="无衍生指标受影响" hint="本次变更只影响自身与消费端" />

              <h4 class="im-lineage__section">受影响消费端（{{ impact.consumers.length }}）</h4>
              <NDataTable :columns="impactConsumerColumns" :data="impact.consumers" :bordered="false" size="small" />

              <p class="im-lineage__warn">口径或状态变更前请先确认下游消费方的使用方式</p>
            </div>
          </NSpin>
        </NDrawerContent>
      </NDrawer>
    </div>
  </ImPage>
</template>

<style scoped>
.im-lineage {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.im-lineage :deep(.n-card) {
  border-radius: 6px;
}
.im-lineage__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.im-lineage__select {
  width: 320px;
}
.im-lineage__spacer {
  flex: 1 1 auto;
}
.im-lineage__current {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}
.im-lineage__code {
  margin-left: 8px;
  font-size: 12px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.45);
}
.im-lineage__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.im-lineage__chain {
  margin: 0;
  padding: 0 0 0 16px;
  list-style: none;
}
.im-lineage__chain-item {
  position: relative;
  padding: 0 0 14px;
}
.im-lineage__chain-item::before {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -16px;
  width: 1px;
  background: rgb(var(--base-text-color) / 0.16);
  content: '';
}
.im-lineage__chain-item:last-child::before {
  bottom: 50%;
}
.im-lineage__dot {
  position: absolute;
  top: 5px;
  left: -20px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2f6bff;
}
.im-lineage__dot--consumer {
  background: #2fa36b;
}
.im-lineage__node {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
}
.im-lineage__node-name {
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}
.im-lineage__node-kind {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}
.im-lineage__edge {
  margin: 2px 0 0;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}
.im-lineage__edge-list {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.im-lineage__rel {
  margin-right: 6px;
  font-size: 12px;
  font-weight: 600;
}
.im-lineage__edge-label {
  margin-right: 6px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}
.im-lineage__edge-target {
  font-size: 12px;
  color: rgb(var(--base-text-color));
}
.im-lineage__mid-item {
  padding: 8px 0;
  border-bottom: 1px solid rgb(var(--base-text-color) / 0.08);
}
.im-lineage__mid-item--active .im-lineage__node-name {
  color: rgb(var(--primary-color));
}
:deep(.im-lineage__tag) {
  display: inline-block;
  padding: 0 6px;
  border: 1px solid;
  border-radius: 6px;
  font-size: 12px;
  line-height: 20px;
}
.im-lineage__risk {
  display: inline-block;
  padding: 0 8px;
  border: 1px solid;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  line-height: 24px;
}
.im-lineage__note {
  margin: 12px 0 0;
  font-size: 13px;
  color: rgb(var(--base-text-color) / 0.55);
}
.im-lineage__section {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}
.im-lineage__warn {
  margin: 16px 0 0;
  font-size: 12px;
  color: #e5484d;
}
@media (width <= 1100px) {
  .im-lineage__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
