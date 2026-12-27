<script setup lang="ts">
// 20261226：需求追溯 FE-W32-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：健康度阈值 + 外部风险情报中心（EXT-03 / W32-05 / W32-06，R1 p14–p15）。
// 依赖：api-grc.ts（/profile2/health-threshold、/intel/event）；被依赖：GRC 驾驶舱（待核实情报入口）。
// 约束：静态三参考（监管/预算/对标）+ 波动率 =（本期−上期）/上期×100% 的亮灯结论由数据源给出；
//      未核实情报禁止转预警（R-PROF-003），按钮禁用并列出口径原因。
import { computed, onMounted, ref } from 'vue';
import { NButton, NEmpty, NSpin } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastOk } from './feedback';
import type { AiAdviceData, IntelEvent, Light, Severity, ThresholdRow } from './types-grc';
import AuditFilterBar from './components/AuditFilterBar.vue';

const loading = ref(false);
const err = ref('');
const thresholds = ref<ThresholdRow[]>([]);
const events = ref<IntelEvent[]>([]);
const catFilter = ref('ALL');
const statusFilter = ref<'ALL' | IntelEvent['verifyStatus']>('ALL');
const busyId = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [t, e] = await Promise.all([grcApi.profile.thresholds(), grcApi.intel.events()]);
    thresholds.value = t;
    events.value = e;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const CATS: Array<IntelEvent['category']> = ['监管处罚', '法律诉讼', '对外担保', '债务违约', '股权交易', '公共危机'];

const filtered = computed(() =>
  events.value.filter(e => {
    if (catFilter.value !== 'ALL' && e.category !== catFilter.value) return false;
    if (statusFilter.value !== 'ALL' && e.verifyStatus !== statusFilter.value) return false;
    return true;
  })
);

const intelStats = computed(() => {
  const all = events.value;
  return {
    total: all.length,
    pending: all.filter(e => e.verifyStatus === 'PENDING').length,
    valid: all.filter(e => e.verifyStatus === 'VALID').length,
    high: all.filter(e => e.severity === 'HIGH' && e.verifyStatus === 'VALID').length,
    byCat: CATS.map(c => ({ cat: c, count: all.filter(e => e.category === c).length }))
  };
});

async function verify(row: IntelEvent, valid: boolean): Promise<void> {
  busyId.value = row.id;
  try {
    await grcApi.intel.verify(row.id, valid);
    row.verifyStatus = valid ? 'VALID' : 'INVALID';
    toastOk(valid ? '已核实有效，可转预警或提示函' : '已标记无效（不触发预警）');
  } catch (e) {
    err.value = errText(e, '核实失败');
  } finally {
    busyId.value = '';
  }
}

function toWarning(row: IntelEvent): void {
  // 20261225-chenweihua：转预警在后端由 /intel/event/{id}/to-warn 生成 W28-05 事件；演示态仅提示口径
  toastOk(`已提交转预警（${row.no}）→ 进入 W28-05 预警事件与人工复核队列`);
}

const LIGHT_TONE: Record<Light, 'red' | 'yellow' | 'green'> = { RED: 'red', YELLOW: 'yellow', GREEN: 'green' };
const LIGHT_TEXT: Record<Light, string> = { RED: '红灯', YELLOW: '黄灯', GREEN: '绿灯' };
const SEV_TONE: Record<Severity, 'red' | 'yellow' | 'neutral'> = { HIGH: 'red', MID: 'yellow', LOW: 'neutral' };
const SEV_TEXT: Record<Severity, string> = { HIGH: '高', MID: '中', LOW: '低' };
const VERIFY_TONE: Record<IntelEvent['verifyStatus'], 'green' | 'neutral' | 'red'> = {
  VALID: 'green',
  INVALID: 'red',
  PENDING: 'neutral'
};
const VERIFY_TEXT: Record<IntelEvent['verifyStatus'], string> = {
  VALID: '已核实',
  INVALID: '已标无效',
  PENDING: '待核实'
};
function lightTone(l: Light): 'red' | 'yellow' | 'green' {
  return LIGHT_TONE[l];
}
function lightText(l: Light): string {
  return LIGHT_TEXT[l];
}
function sevTone(s: Severity): 'red' | 'yellow' | 'neutral' {
  return SEV_TONE[s];
}
function sevText(s: Severity): string {
  return SEV_TEXT[s];
}
function statusTone(s: IntelEvent['verifyStatus']): 'green' | 'neutral' | 'red' {
  return VERIFY_TONE[s];
}
function statusText(s: IntelEvent['verifyStatus']): string {
  return VERIFY_TEXT[s];
}

const ADVICE_TEXT = computed<AiAdviceData>(() => {
  const s = intelStats.value;
  return {
    title: '情报与阈值解读',
    text:
      `当前 ${thresholds.value.length} 项健康度阈值中红灯 ${thresholds.value.filter(t => t.light === 'RED').length} 项；` +
      `外部情报 ${s.total} 条，其中待核实 ${s.pending} 条、已核实有效 ${s.valid} 条、高风险 ${s.high} 条。` +
      `建议先核实待核实情报（自媒体来源置信度低），再对已核实高风险事件发起预警与提示函（建议，需人工确认）。`,
    basis: [
      '亮灯：静态三参考 + 波动率规则（W32-05）计算，不在页面重算',
      `情报 6 类分布：${s.byCat.map(c => `${c.cat} ${c.count}`).join(' / ')}`,
      '转预警前必须人工核实（R-PROF-003）'
    ],
    confidence: 0.82,
    mode: '规则取数 + 模板生成 · 演示口径'
  };
});
</script>

<template>
  <AuditPage
    title="健康度阈值与外部风险情报"
    desc="静态三参考（监管/预算/对标）+ 动态波动率亮灯；外部情报 6 类登记、核实、转预警/提示函"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <button type="button" class="chip" :class="{ on: catFilter === 'ALL' }" @click="catFilter = 'ALL'">
          全部 {{ intelStats.total }}
        </button>
        <button
          v-for="c in intelStats.byCat"
          :key="c.cat"
          type="button"
          class="chip"
          :class="{ on: catFilter === c.cat }"
          @click="catFilter = c.cat"
        >
          {{ c.cat }} {{ c.count }}
        </button>
        <button
          v-for="st in ['PENDING', 'VALID', 'INVALID'] as const"
          :key="st"
          type="button"
          class="chip neutral"
          :class="{ on: statusFilter === st }"
          @click="statusFilter = statusFilter === st ? 'ALL' : st"
        >
          {{ statusText(st) }}
        </button>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !events.length">
      <PanelCard
        title="健康度阈值（静态三参考 + 波动率）"
        extra="公式：波动率 =（本期−上期）/ 上期 × 100%；静态取预算 > 监管 > 对标（可配）"
      >
        <div class="th-list">
          <div v-for="t in thresholds" :key="t.id" class="th">
            <div class="th-head">
              <b class="th-name">{{ t.indicator }}</b>
              <span class="th-val">{{ t.latest }} {{ t.unit }}</span>
              <LightTag :tone="lightTone(t.light)" :text="lightText(t.light)" />
              <span class="th-vol" :class="{ hot: Math.abs(t.volatilityPct) > t.volatilityLimit }">
                波动率 {{ t.volatilityPct }}%（限 {{ t.volatilityLimit }}%）
              </span>
              <span class="th-note">{{ t.note }}</span>
            </div>
            <div class="th-refs">
              <span v-for="r in t.refs" :key="r.type" class="ref">
                <i class="ref-k">{{ r.type }}</i>
                <b class="ref-v">{{ r.value }}{{ t.unit }}</b>
                <i class="ref-s">{{ r.source }} · 生效 {{ r.effectiveFrom }}</i>
              </span>
            </div>
          </div>
        </div>
      </PanelCard>

      <div class="layout">
        <PanelCard title="外部风险情报中心" :extra="`共 ${filtered.length} 条（来源按适配器登记，失败降级为手工导入）`">
          <div class="ev-list">
            <article v-for="e in filtered" :key="e.id" class="ev">
              <div class="ev-top">
                <span class="ev-cat">{{ e.category }}</span>
                <span class="ev-title">{{ e.title }}</span>
                <LightTag :tone="sevTone(e.severity)" :text="`${sevText(e.severity)}影响`" />
                <LightTag :tone="statusTone(e.verifyStatus)" :text="statusText(e.verifyStatus)" />
              </div>
              <div class="ev-meta">
                <span>{{ e.orgName }}</span>
                <span>·</span>
                <span>事件日 {{ e.eventDate }}</span>
                <span>·</span>
                <span>金额 {{ e.amount }}</span>
                <span>·</span>
                <span>影响分 {{ e.impactScore }}</span>
              </div>
              <p class="ev-content">{{ e.content }}</p>
              <div class="ev-ai">
                <span class="ev-ai-tag">AI 摘要 · 建议态</span>
                <span class="ev-ai-text">{{ e.aiSummary }}</span>
                <span class="ev-ai-conf">置信 {{ Math.round(e.aiConfidence * 100) }}%</span>
              </div>
              <div class="ev-foot">
                <span class="ev-src">来源：{{ e.source }} · 关联风险：{{ e.linkedRisk }}</span>
                <div class="ev-actions">
                  <template v-if="e.verifyStatus === 'PENDING'">
                    <NButton size="tiny" secondary :loading="busyId === e.id" @click="verify(e, true)">
                      核实有效
                    </NButton>
                    <NButton size="tiny" secondary :loading="busyId === e.id" @click="verify(e, false)">
                      标为无效
                    </NButton>
                  </template>
                  <NButton
                    size="tiny"
                    type="primary"
                    :disabled="e.verifyStatus !== 'VALID'"
                    :title="e.verifyStatus !== 'VALID' ? '未核实有效不得转预警（R-PROF-003）' : ''"
                    @click="toWarning(e)"
                  >
                    转预警
                  </NButton>
                </div>
              </div>
            </article>
            <div v-if="!filtered.length"><NEmpty description="当前筛选下暂无情报事件" size="small" /></div>
          </div>
        </PanelCard>

        <div class="side">
          <AiAdvice :advice="ADVICE_TEXT" />
        </div>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.th-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
  gap: 16px;
}
.th {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.th-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.th-name {
  font-size: 13px;
  color: var(--pv-text);
}
.th-val {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.th-vol {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.th-vol.hot {
  color: rgb(var(--error-color));
}
.th-note {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.th-refs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ref {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 4px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 12px;
}
.ref-k {
  font-style: normal;
  color: var(--pv-muted);
}
.ref-v {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.ref-s {
  font-style: normal;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内 AI 卡片撑满整列，避免底部留空 */
.side > .aa {
  flex: 1 1 0;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}
.chip:hover {
  background: var(--pv-fill);
}
.chip.on {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.ev-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ev {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.ev-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.ev-cat {
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.ev-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ev-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.ev-content {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.ev-ai {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 8px 12px;
  font-size: 12px;
  line-height: 1.6;
}
.ev-ai-tag {
  flex: 0 0 auto;
  color: rgb(var(--info-color));
  font-weight: 600;
}
.ev-ai-text {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--pv-text-2);
}
.ev-ai-conf {
  flex: 0 0 auto;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.ev-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.ev-src {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ev-actions {
  flex: 0 0 auto;
  display: flex;
  gap: 8px;
}
.empty {
  padding: 24px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .th-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
