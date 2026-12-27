<script setup lang="ts">
// 20261225-chenweihua：FE-W25-02 模型详情。
// 基本信息、版本历史、评测结果、调用量与成本、风险与合规检查项、近 12 个月调用趋势、启停操作；未找到记录显示空态并返回列表。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { mgApi } from '../api/mg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AiModel, ModelStatus } from '../demo/ext/mg-core';

defineOptions({ name: 'CopilotModelsDetail' });

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const model = ref<AiModel | null>(null);

const STATUS_MAP: Record<ModelStatus, string> = { IN_USE: '在用', GRAY: '灰度', DISABLED: '已停用' };
const RISK_MAP = { HIGH: '高', MEDIUM: '中', LOW: '低' } as const;
const CHECK_MAP = { PASS: '通过', PARTIAL: '部分通过', FAIL: '不通过', NA: '待评测' } as const;

const STATUS_TAG_TYPE: Record<ModelStatus, 'success' | 'warning' | 'default'> = {
  IN_USE: 'success',
  GRAY: 'warning',
  DISABLED: 'default'
};
const RISK_TAG_TYPE: Record<AiModel['riskLevel'], 'error' | 'warning' | 'success'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'success'
};
function statusTagType(s: ModelStatus): 'success' | 'warning' | 'default' {
  return STATUS_TAG_TYPE[s];
}
function riskTagType(r: AiModel['riskLevel']): 'error' | 'warning' | 'success' {
  return RISK_TAG_TYPE[r];
}

// 演示态状态流转轨迹（模块级响应式，会话内保留；mg-core 演示库不在本次改动范围）
type StatusTrail = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, StatusTrail[]>>({});
function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function ensureTrail(m: AiModel): StatusTrail[] {
  if (!trailMap[m.code]) {
    trailMap[m.code] = [
      {
        at: m.registeredAt,
        action: '模型登记入库',
        operator: m.owner || '模型管理员',
        note: `${m.vendor} · ${m.version}`
      },
      { at: m.updatedAt, action: `当前状态：${STATUS_MAP[m.status]}`, operator: '模型管理员（演示初始状态）' }
    ];
  }
  return trailMap[m.code];
}

const SVG_W = 640;
const SVG_H = 200;
const PAD_L = 40;
const PAD_R = 16;
const PAD_T = 16;
const PAD_B = 28;

const trendPoints = computed(() => {
  const data = model.value?.trend || [];
  if (!data.length) return '';
  const max = Math.max(...data, 1);
  const h = SVG_H - PAD_T - PAD_B;
  return data
    .map((v, idx) => {
      const x =
        data.length === 1
          ? PAD_L + (SVG_W - PAD_L - PAD_R) / 2
          : PAD_L + ((SVG_W - PAD_L - PAD_R) * idx) / (data.length - 1);
      const y = PAD_T + h - (v / max) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
});

const trendMax = computed(() => Math.max(...(model.value?.trend || [1]), 1));

async function load(): Promise<void> {
  const id = String(route.params.id || '');
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    model.value = await mgApi.model.detail(id);
    if (model.value) ensureTrail(model.value);
  } catch (e) {
    model.value = null;
    notFound.value = true;
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function changeStatus(status: ModelStatus): Promise<void> {
  if (!model.value) return;
  const code = model.value.code;
  const prev = STATUS_MAP[model.value.status];
  try {
    await mgApi.model.status(code, status);
    trailMap[code] ||= [];
    trailMap[code].unshift({
      at: nowText(),
      action: `状态流转：${prev} → ${STATUS_MAP[status]}`,
      operator: '模型管理员（演示）',
      note: status === 'DISABLED' ? '停用后相关场景同步下线' : '准入评估须已通过'
    });
    toastOk(status === 'DISABLED' ? '模型已停用，流转已留痕' : `模型状态已置为${STATUS_MAP[status]}，流转已留痕`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function back(): void {
  router.push('/audit/copilot/models');
}

function metricBar(value: number): { width: string; label: string } {
  return { width: `${Math.min(100, Math.max(0, value))}%`, label: `${value.toFixed(1)}%` };
}
</script>

<template>
  <AuditPage title="模型详情" desc="模型版本、评测结果、调用成本与合规检查留痕">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="back">返回注册中心</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="notFound && !loading" class="empty-panel">
        <NEmpty description="未找到对应记录" />
        <NButton size="small" type="primary" @click="back">返回模型注册中心</NButton>
      </div>

      <template v-else-if="model">
        <div class="head">
          <div class="head-main">
            <div class="head-name">{{ model.name }}</div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" :type="statusTagType(model.status)">
                {{ STATUS_MAP[model.status] }}
              </NTag>
              <NTag size="small" :bordered="false" :type="riskTagType(model.riskLevel)">
                {{ RISK_MAP[model.riskLevel] }}风险
              </NTag>
              <span class="mono">{{ model.code }}</span>
              <span>{{ model.vendor }} · {{ model.version }}</span>
            </div>
          </div>
          <div class="head-ops">
            <NPopconfirm v-if="model.status !== 'IN_USE'" @positive-click="changeStatus('IN_USE')">
              <template #trigger>
                <NButton size="small" type="success">启用模型</NButton>
              </template>
              确认将模型置为在用？准入评估须已通过。
            </NPopconfirm>
            <NPopconfirm v-if="model.status === 'IN_USE'" @positive-click="changeStatus('GRAY')">
              <template #trigger>
                <NButton size="small" type="warning">退回灰度</NButton>
              </template>
              确认将在用模型退回灰度范围？
            </NPopconfirm>
            <NPopconfirm v-if="model.status !== 'DISABLED'" @positive-click="changeStatus('DISABLED')">
              <template #trigger>
                <NButton size="small" type="error">停用模型</NButton>
              </template>
              确认停用模型？停用后相关场景同步下线。
            </NPopconfirm>
          </div>
        </div>

        <div class="info-grid">
          <div class="info">
            <label>用途</label>
            <span>{{ model.purpose }}</span>
          </div>
          <div class="info">
            <label>归属部门</label>
            <span>{{ model.dept }}</span>
          </div>
          <div class="info">
            <label>负责人</label>
            <span>{{ model.owner }}</span>
          </div>
          <div class="info">
            <label>登记日期</label>
            <span>{{ model.registeredAt }}</span>
          </div>
          <div class="info">
            <label>最近更新</label>
            <span>{{ model.updatedAt }}</span>
          </div>
          <div class="info">
            <label>评测得分</label>
            <span class="num">{{ model.evalScore.toFixed(1) }}</span>
          </div>
        </div>

        <div class="layout">
          <div class="panel">
            <div class="panel-title">用途说明</div>
            <p class="desc">{{ model.desc }}</p>

            <div class="panel-title mt">评测指标</div>
            <div
              v-for="m in [
                { label: '准确率', value: model.metrics.accuracy },
                { label: '满意度', value: model.metrics.satisfaction },
                { label: '人工接管率', value: model.metrics.takeover }
              ]"
              :key="m.label"
              class="metric-row"
            >
              <span class="metric-label">{{ m.label }}</span>
              <div class="metric-track">
                <div class="metric-fill" :style="metricBar(m.value)"></div>
              </div>
              <span class="metric-num">{{ m.value.toFixed(1) }}%</span>
            </div>

            <div class="panel-title mt">版本历史</div>
            <div v-for="v in model.versionHistory" :key="v.version" class="version-row">
              <div class="version-head">
                <span class="mono">{{ v.version }}</span>
                <span class="version-date">{{ v.date }}</span>
                <span>{{ v.author }}</span>
              </div>
              <div class="version-note">{{ v.note }}</div>
            </div>
          </div>

          <div class="side">
            <div class="panel">
              <div class="panel-title">调用量与成本</div>
              <div class="stat-grid">
                <div class="stat">
                  <label>累计调用量</label>
                  <span class="num">{{ model.callVolume.toLocaleString() }}</span>
                </div>
                <div class="stat">
                  <label>累计成本（万元）</label>
                  <span class="num">{{ model.costWan.toFixed(1) }}</span>
                </div>
              </div>
              <div class="trend-head">近 12 个月调用量趋势</div>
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

            <div class="panel">
              <div class="panel-title">风险与合规检查项</div>
              <div v-for="c in model.checks" :key="c.item" class="check-row">
                <div class="check-head">
                  <span>{{ c.item }}</span>
                  <NTag
                    size="tiny"
                    :bordered="false"
                    :type="
                      c.status === 'PASS'
                        ? 'success'
                        : c.status === 'FAIL'
                          ? 'error'
                          : c.status === 'PARTIAL'
                            ? 'warning'
                            : 'default'
                    "
                  >
                    {{ CHECK_MAP[c.status] }}
                  </NTag>
                </div>
                <div class="check-note">{{ c.note }}</div>
              </div>
            </div>

            <div class="panel">
              <div class="panel-title">状态流转记录（{{ trailMap[model.code]?.length || 0 }}）</div>
              <ul v-if="trailMap[model.code]?.length" class="trail-list">
                <li v-for="(t, i) in trailMap[model.code]" :key="i" class="trail-item">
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
          </div>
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
.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.info {
  min-width: 0;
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
.num {
  font-variant-numeric: tabular-nums;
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
.mt {
  margin-top: 16px;
}
.desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.metric-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr) 56px;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  font-size: 12px;
}
.metric-label {
  color: var(--pv-text-2);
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
.metric-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.version-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.version-row:last-child {
  border-bottom: 0;
}
.version-head {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text);
}
.version-date {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.version-note {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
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
.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 12px;
}
.stat label {
  display: block;
  margin-bottom: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.stat span {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
}
.trend-head {
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--pv-text-2);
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
.check-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.check-row:last-child {
  border-bottom: 0;
}
.check-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text);
}
.check-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
