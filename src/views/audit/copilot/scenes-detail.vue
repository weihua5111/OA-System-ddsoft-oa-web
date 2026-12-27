<script setup lang="ts">
// 20261225-chenweihua：FE-W25-04 场景详情。
// 场景配置、绑定模型、提示词模板、评测指标、使用趋势（纯 SVG）、调用日志摘要、启停操作；未找到记录显示空态并返回列表。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { mgApi } from '../api/mg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AiScene, SceneStatus } from '../demo/ext/mg-core';

defineOptions({ name: 'CopilotScenesDetail' });

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const scene = ref<AiScene | null>(null);

const STATUS_MAP: Record<SceneStatus, string> = { ACTIVE: '启用', PAUSED: '停用', DRAFT: '草稿' };

const STATUS_TAG_TYPE: Record<SceneStatus, 'success' | 'error' | 'default'> = {
  ACTIVE: 'success',
  PAUSED: 'error',
  DRAFT: 'default'
};
function statusTagType(s: SceneStatus): 'success' | 'error' | 'default' {
  return STATUS_TAG_TYPE[s];
}

// 演示态启停流转轨迹（模块级响应式，会话内保留；mg-core 演示库不在本次改动范围）
type StatusTrail = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, StatusTrail[]>>({});
function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function ensureTrail(s: AiScene): StatusTrail[] {
  if (!trailMap[s.code]) {
    trailMap[s.code] = [
      { at: s.createdAt, action: '场景创建', operator: s.dept || '场景管理员', note: s.name },
      { at: s.createdAt, action: `当前状态：${STATUS_MAP[s.status]}`, operator: '场景管理员（演示初始状态）' }
    ];
  }
  return trailMap[s.code];
}

const SVG_W = 640;
const SVG_H = 200;
const PAD_L = 40;
const PAD_R = 16;
const PAD_T = 16;
const PAD_B = 28;

const trendPoints = computed(() => {
  const data = scene.value?.trend || [];
  if (!data.length) return '';
  const max = Math.max(...data, 1);
  const plotH = SVG_H - PAD_T - PAD_B;
  return data
    .map((v, idx) => {
      const x =
        data.length === 1
          ? PAD_L + (SVG_W - PAD_L - PAD_R) / 2
          : PAD_L + ((SVG_W - PAD_L - PAD_R) * idx) / (data.length - 1);
      const y = PAD_T + plotH - (v / max) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
});

const trendMax = computed(() => Math.max(...(scene.value?.trend || [1]), 1));

async function load(): Promise<void> {
  const code = String(route.params.code || '');
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    scene.value = await mgApi.scene.detail(code);
    if (scene.value) ensureTrail(scene.value);
  } catch (e) {
    scene.value = null;
    notFound.value = true;
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function changeStatus(status: SceneStatus): Promise<void> {
  if (!scene.value) return;
  const code = scene.value.code;
  const prev = STATUS_MAP[scene.value.status];
  try {
    await mgApi.scene.status(code, status);
    trailMap[code] ||= [];
    trailMap[code].unshift({
      at: nowText(),
      action: `状态流转：${prev} → ${STATUS_MAP[status]}`,
      operator: '场景管理员（演示）',
      note: status === 'PAUSED' ? '停用后用户不可再发起调用' : '启用前评测指标须达到准入要求'
    });
    toastOk(`场景状态已置为${STATUS_MAP[status]}，流转已留痕`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function back(): void {
  router.push('/audit/copilot/scenes');
}

function goModel(): void {
  if (scene.value) router.push(`/audit/copilot/models/${scene.value.modelCode}`);
}

function bar(value: number): { width: string } {
  return { width: `${Math.min(100, Math.max(0, value))}%` };
}

const logColumns = [
  {
    title: '时间',
    key: 'time',
    width: 150,
    render: (r: AiScene['logs'][number]) => h('span', { class: 'num' }, r.time)
  },
  { title: '操作人', key: 'user', width: 100 },
  { title: '部门', key: 'dept', width: 130 },
  { title: '操作内容', key: 'action', minWidth: 200 },
  { title: '处理结果', key: 'result', width: 120 }
];
</script>

<template>
  <AuditPage title="场景详情" desc="场景配置、绑定模型、提示词模板、评测指标与调用日志留痕">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="back">返回场景管理</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="notFound && !loading" class="empty-panel">
        <NEmpty description="未找到对应记录" size="small" />
        <NButton size="small" type="primary" @click="back">返回场景管理</NButton>
      </div>

      <template v-else-if="scene">
        <div class="head">
          <div class="head-main">
            <div class="head-name">{{ scene.name }}</div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" :type="statusTagType(scene.status)">
                {{ STATUS_MAP[scene.status] }}
              </NTag>
              <span class="mono">{{ scene.code }}</span>
              <span>{{ scene.dept }}</span>
              <span>创建于 {{ scene.createdAt }}</span>
            </div>
          </div>
          <div class="head-ops">
            <NPopconfirm v-if="scene.status !== 'ACTIVE'" @positive-click="changeStatus('ACTIVE')">
              <template #trigger>
                <NButton size="small" type="success">启用场景</NButton>
              </template>
              确认启用场景？启用前评测指标须达到准入要求。
            </NPopconfirm>
            <NPopconfirm v-if="scene.status === 'ACTIVE'" @positive-click="changeStatus('PAUSED')">
              <template #trigger>
                <NButton size="small" type="warning">停用场景</NButton>
              </template>
              确认停用场景？停用后用户不可再发起调用。
            </NPopconfirm>
          </div>
        </div>

        <div class="layout">
          <div class="panel">
            <div class="panel-title">场景配置</div>
            <div class="info-grid">
              <div class="info">
                <label>应用部门</label>
                <span>{{ scene.dept }}</span>
              </div>
              <div class="info">
                <label>累计调用量</label>
                <span class="num">{{ scene.usage.toLocaleString() }}</span>
              </div>
              <div class="info">
                <label>创建日期</label>
                <span>{{ scene.createdAt }}</span>
              </div>
            </div>
            <div class="d-block">
              <label>场景说明</label>
              <p>{{ scene.desc }}</p>
            </div>
            <div class="d-block">
              <label>绑定模型</label>
              <div class="model-link">
                <span>{{ scene.modelName }}</span>
                <span class="mono">{{ scene.modelCode }}</span>
                <NButton text type="primary" size="tiny" @click="goModel">查看模型</NButton>
              </div>
            </div>
            <div class="d-block">
              <label>提示词模板</label>
              <div class="prompt-box">{{ scene.promptTemplate }}</div>
            </div>
          </div>

          <div class="side">
            <div class="panel">
              <div class="panel-title">评测指标</div>
              <div class="metric-row">
                <span>准确率</span>
                <div class="metric-track"><div class="metric-fill" :style="bar(scene.metrics.accuracy)"></div></div>
                <span class="metric-num">{{ scene.metrics.accuracy.toFixed(1) }}%</span>
              </div>
              <div class="metric-row">
                <span>满意度</span>
                <div class="metric-track"><div class="metric-fill" :style="bar(scene.metrics.satisfaction)"></div></div>
                <span class="metric-num">{{ scene.metrics.satisfaction.toFixed(1) }}%</span>
              </div>
              <div class="metric-row">
                <span>人工接管率</span>
                <div class="metric-track">
                  <div class="metric-fill warn" :style="bar(scene.metrics.takeover)"></div>
                </div>
                <span class="metric-num">{{ scene.metrics.takeover.toFixed(1) }}%</span>
              </div>
            </div>

            <div class="panel">
              <div class="panel-title">使用趋势（近 12 个月）</div>
              <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="trend-svg">
                <line :x1="PAD_L" :x2="SVG_W - PAD_R" :y1="PAD_T" :y2="PAD_T" class="grid-line" />
                <line :x1="PAD_L" :x2="SVG_W - PAD_R" :y1="SVG_H - PAD_B" :y2="SVG_H - PAD_B" class="grid-line" />
                <polyline :points="trendPoints" class="trend-line" />
              </svg>
              <div class="trend-scale">
                <span>0</span>
                <span>峰值 {{ trendMax.toLocaleString() }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-title">状态流转记录（{{ trailMap[scene.code]?.length || 0 }}）</div>
          <ul v-if="trailMap[scene.code]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[scene.code]" :key="i" class="trail-item">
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
          <NEmpty v-else description="暂无流转记录" size="small" />
        </div>

        <div class="panel">
          <div class="panel-title">调用日志摘要</div>
          <NDataTable
            class="dt"
            :columns="logColumns"
            :data="scene.logs"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="r => r.time"
          >
            <template #empty>
              <NEmpty description="暂无调用日志记录" size="small" />
            </template>
          </NDataTable>
        </div>
      </template>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.empty-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 32px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.head-main {
  min-width: 0;
}
.head-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.head-ops {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.panel {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 12px;
}
.info label {
  display: block;
  margin-bottom: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.info span {
  font-size: 13px;
  color: var(--pv-text);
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.model-link {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  color: var(--pv-text);
  font-size: 12px;
}
.prompt-box {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  white-space: pre-wrap;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side > .panel {
  flex: 1 1 0;
}
.metric-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) 56px;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
  font-size: 12px;
}
.metric-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.metric-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.metric-fill.warn {
  background: var(--pv-warning);
}
.metric-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.trend-svg {
  width: 100%;
  height: auto;
  display: block;
}
.grid-line {
  stroke: rgb(var(--base-text-color) / 0.1);
  stroke-width: 1;
}
.trend-line {
  fill: none;
  stroke: var(--pv-primary);
  stroke-width: 2;
}
.trend-scale {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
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
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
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
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
