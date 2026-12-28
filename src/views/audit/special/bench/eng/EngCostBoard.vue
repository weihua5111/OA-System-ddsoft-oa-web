<script setup lang="ts">
// 20261227：L1 工程审计标杆 —— 造价穿透看板。
// 概算—合同—变更—送审—核减—审定瀑布（纯 SVG）、四算对比表、量价偏差 Top、造价指标库、超概预警。
// 全部数字来自 eng-data.ts 演示数据；金额口径：四算汇总为项目涉及金额，核减为结算审核口径。
import { computed, ref } from 'vue';
import { NSelect } from 'naive-ui';
import AuditGlyph from '../../../components/AuditGlyph.vue';
import {
  ENG_COST_INDICATORS,
  ENG_PROJECTS,
  ENG_QP_DEVIATIONS,
  type EngCostIndicator,
  type EngProjectCost,
  fmtWan,
  indicatorVerdict,
  pctText,
  rateOf,
  sumCost
} from './eng-data';

defineOptions({ name: 'EngCostBoard' });

const totals = computed(() => sumCost(ENG_PROJECTS));
const selectedId = ref(ENG_PROJECTS[0]?.id ?? '');
const selected = computed<EngProjectCost>(() => ENG_PROJECTS.find(p => p.id === selectedId.value) ?? ENG_PROJECTS[0]);

const projectOptions = ENG_PROJECTS.map(p => ({ label: `${p.code} ${p.name}`, value: p.id }));

const overRows = computed(() => ENG_PROJECTS.filter(p => rateOf(p.approvedWan, p.estimateWan) > 110));

const qpRows = computed(() => [...ENG_QP_DEVIATIONS].sort((a, b) => b.amountWan - a.amountWan));
const qpMax = computed(() => Math.max(...qpRows.value.map(r => r.amountWan)));

const indicatorRows = ENG_COST_INDICATORS;

function verdictMeta(i: EngCostIndicator): { text: string; cls: string } {
  const v = indicatorVerdict(i);
  if (v === 'HIGH') return { text: '高于基准上限', cls: 'engb-tag-high' };
  if (v === 'LOW') return { text: '低于基准下限', cls: 'engb-tag-low' };
  return { text: '处于区间', cls: 'engb-tag-ok' };
}

/** 指标基准区间条：定义域向两端外扩 10%，展示基准带与实际值标记 */
function rangeStyle(i: EngCostIndicator): {
  bandLeft: string;
  bandWidth: string;
  markerLeft: string;
  markerCls: string;
} {
  const domainLow = i.benchLow * 0.9;
  const domainHigh = i.benchHigh * 1.1;
  const span = domainHigh - domainLow || 1;
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - domainLow) / span) * 100));
  const verdict = indicatorVerdict(i);
  let markerCls = '';
  if (verdict === 'HIGH') markerCls = 'engb-marker-high';
  else if (verdict === 'LOW') markerCls = 'engb-marker-low';
  return {
    bandLeft: `${pos(i.benchLow)}%`,
    bandWidth: `${pos(i.benchHigh) - pos(i.benchLow)}%`,
    markerLeft: `${pos(i.value)}%`,
    markerCls
  };
}

/* ---------------- SVG 瀑布图 ---------------- */

interface WfBar {
  key: string;
  label: string;
  valueText: string;
  deltaText: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  textY: number;
  deltaY: number;
}

const WF_W = 600;
const WF_H = 280;
const WF_PAD_L = 52;
const WF_PAD_R = 14;
const WF_PAD_T = 26;
const WF_PAD_B = 46;
const PLOT_W = WF_W - WF_PAD_L - WF_PAD_R;
const PLOT_H = WF_H - WF_PAD_T - WF_PAD_B;

const waterfall = computed<{ bars: WfBar[]; maxV: number }>(() => {
  const p = selected.value;
  if (!p) return { bars: [], maxV: 1 };
  const otherAdjust = p.submittedWan - (p.contractWan + p.changeWan);
  const reduction = p.submittedWan - p.approvedWan;
  const steps: Array<{
    key: string;
    label: string;
    base: number;
    value: number;
    kind: 'total' | 'pos' | 'neg';
    delta: number;
  }> = [
    { key: 'est', label: '概算批复', base: 0, value: p.estimateWan, kind: 'total', delta: 0 },
    {
      key: 'contract',
      label: '签约合同',
      base: p.contractWan,
      value: p.estimateWan,
      kind: 'neg',
      delta: p.contractWan - p.estimateWan
    },
    {
      key: 'change',
      label: '变更签证',
      base: p.contractWan,
      value: p.contractWan + p.changeWan,
      kind: 'pos',
      delta: p.changeWan
    },
    {
      key: 'other',
      label: '其他送审调整',
      base: p.contractWan + p.changeWan,
      value: p.submittedWan,
      kind: 'pos',
      delta: otherAdjust
    },
    { key: 'reduce', label: '结算核减', base: p.approvedWan, value: p.submittedWan, kind: 'neg', delta: -reduction },
    { key: 'approved', label: '审定结算', base: 0, value: p.approvedWan, kind: 'total', delta: 0 }
  ];
  const maxV = Math.max(p.estimateWan, p.submittedWan) * 1.06;
  const yOf = (v: number) => WF_PAD_T + PLOT_H - (v / maxV) * PLOT_H;
  const slot = PLOT_W / steps.length;
  const barW = Math.min(58, slot * 0.56);
  const primary = 'var(--pv-primary)';
  const success = 'var(--pv-success)';
  const error = 'var(--pv-error)';
  const bars: WfBar[] = steps.map((s, idx) => {
    const x = WF_PAD_L + idx * slot + (slot - barW) / 2;
    const top = yOf(Math.max(s.base, s.value));
    const bottom = yOf(Math.min(s.base, s.value));
    const h = Math.max(2, bottom - top);
    let fill = primary;
    if (s.kind === 'pos') fill = success;
    else if (s.kind === 'neg') fill = error;
    const deltaText = s.delta === 0 ? '' : `${s.delta > 0 ? '+' : ''}${fmtWan(s.delta)}`;
    return {
      key: s.key,
      label: s.label,
      valueText: fmtWan(s.value),
      deltaText,
      x,
      y: top,
      w: barW,
      h,
      fill,
      textY: top - 6,
      deltaY: top + h / 2 + 4
    };
  });
  return { bars, maxV };
});

function execTone(p: EngProjectCost): string {
  const r = rateOf(p.approvedWan, p.estimateWan);
  if (r > 110) return 'engb-bar-error';
  if (r > 100) return 'engb-bar-warning';
  return 'engb-bar-success';
}

function execTag(p: EngProjectCost): { text: string; cls: string } {
  const r = rateOf(p.approvedWan, p.estimateWan);
  if (r > 110) return { text: `超概 ${pctText(r - 100)}`, cls: 'engb-tag-high' };
  if (r > 100) return { text: `超概 ${pctText(r - 100)}`, cls: 'engb-tag-mid' };
  return { text: `执行率 ${pctText(r)}`, cls: 'engb-tag-ok' };
}
</script>

<template>
  <section id="engb-cost" class="engb-card">
    <header class="engb-sec-head">
      <div>
        <h2 class="engb-sec-title">造价穿透看板 · 四算对比与量价偏差</h2>
        <p class="engb-sec-sub">
          概算—合同—变更—送审—审定全链路穿透；金额单位万元。四算汇总为
          <b>项目涉及金额口径</b>
          ，核减额为
          <b>结算审核口径</b>
          ，二者不混用。
        </p>
      </div>
      <div class="engb-sec-extra">
        <NSelect v-model:value="selectedId" class="engb-inl-15" size="small" :options="projectOptions" />
      </div>
    </header>

    <div class="engb-grid engb-grid-4 engb-inl-16">
      <div class="engb-kpi">
        <span class="engb-kpi-num">{{ fmtWan(totals.estimateWan) }}</span>
        <span class="engb-kpi-label">概算批复合计（万元）</span>
        <span class="engb-kpi-sub">6 个演示项目</span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num">{{ fmtWan(totals.contractWan) }}</span>
        <span class="engb-kpi-label">签约合同价合计（万元）</span>
        <span class="engb-kpi-sub">招标下浮 {{ fmtWan(totals.estimateWan - totals.contractWan) }} 万元</span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num engb-num-warning">{{ fmtWan(totals.changeWan) }}</span>
        <span class="engb-kpi-label">变更签证累计（万元）</span>
        <span class="engb-kpi-sub">占合同价 {{ pctText(rateOf(totals.changeWan, totals.contractWan)) }}</span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num engb-num-success">{{ fmtWan(totals.approvedWan) }}</span>
        <span class="engb-kpi-label">审定结算合计（万元）</span>
        <span class="engb-kpi-sub">
          送审 {{ fmtWan(totals.submittedWan) }} · 核减 {{ fmtWan(totals.reductionWan) }}
        </span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num engb-num-error">{{ pctText(totals.reductionRate) }}</span>
        <span class="engb-kpi-label">综合结算核减率</span>
        <span class="engb-kpi-sub">核减 {{ fmtWan(totals.reductionWan) }} 万元（审核口径）</span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num engb-num-error">{{ overRows.length }}</span>
        <span class="engb-kpi-label">超概算 10% 以上项目</span>
        <span class="engb-kpi-sub">需核查调概审批程序</span>
      </div>
    </div>

    <div class="engb-grid engb-grid-2 engb-inl-1">
      <div>
        <div class="engb-block engb-inl-17">
          <label>{{ selected.name }} · 四算瀑布（万元）</label>
        </div>
        <div class="engb-waterfall-wrap">
          <svg class="engb-waterfall" :viewBox="`0 0 ${WF_W} ${WF_H}`" role="img" aria-label="四算对比瀑布图">
            <line
              :x1="WF_PAD_L"
              :x2="WF_W - WF_PAD_R"
              :y1="WF_PAD_T + PLOT_H"
              :y2="WF_PAD_T + PLOT_H"
              stroke="var(--pv-border-soft)"
            />
            <g v-for="bar in waterfall.bars" :key="bar.key">
              <rect :x="bar.x" :y="bar.y" :width="bar.w" :height="bar.h" :fill="bar.fill" rx="3" class="engb-wf-bar" />
              <text :x="bar.x + bar.w / 2" :y="bar.textY" text-anchor="middle" class="engb-wf-value">
                {{ bar.valueText }}
              </text>
              <text
                v-if="bar.deltaText"
                :x="bar.x + bar.w / 2"
                :y="bar.deltaY"
                text-anchor="middle"
                class="engb-wf-delta"
                :fill="bar.fill"
              >
                {{ bar.deltaText }}
              </text>
              <text :x="bar.x + bar.w / 2" :y="WF_H - 24" text-anchor="middle" class="engb-wf-label">
                {{ bar.label }}
              </text>
            </g>
          </svg>
        </div>
        <p class="engb-sec-sub engb-inl-14">
          说明：瀑布依次展示概算、合同下浮、变更增加、其他送审调整、结算核减与审定结果；柱内数字为相对前一节点的增减额。
        </p>
      </div>

      <div class="engb-block">
        <label>概算执行率与超概预警（审定结算 / 概算批复）</label>
        <div class="engb-table-wrap">
          <table class="engb-table">
            <thead>
              <tr>
                <th>项目</th>
                <th class="engb-num">概算</th>
                <th class="engb-num">审定</th>
                <th class="engb-inl-18">执行率</th>
                <th>预警</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in ENG_PROJECTS" :key="p.id">
                <td>
                  <span class="engb-cell-main">{{ p.name }}</span>
                  <span class="engb-cell-sub engb-mono">{{ p.code }} · {{ p.category }}</span>
                </td>
                <td class="engb-num">{{ fmtWan(p.estimateWan) }}</td>
                <td class="engb-num">{{ fmtWan(p.approvedWan) }}</td>
                <td>
                  <div class="engb-bar">
                    <i
                      :class="execTone(p)"
                      :style="{ width: `${Math.min(100, rateOf(p.approvedWan, p.estimateWan) / 1.2)}%` }"
                    />
                  </div>
                  <span class="engb-cell-sub engb-num">{{ pctText(rateOf(p.approvedWan, p.estimateWan)) }}</span>
                </td>
                <td>
                  <span class="engb-tag" :class="execTag(p).cls">{{ execTag(p).text }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="overRows.length" class="engb-disclosure engb-inl-8">
          <AuditGlyph name="warn" :size="15" />
          <span>
            <b>超概预警：</b>
            <template v-for="(p, idx) in overRows" :key="p.id">
              {{ p.name }}（{{ pctText(rateOf(p.approvedWan, p.estimateWan) - 100) }}）
              <template v-if="idx < overRows.length - 1">；</template>
            </template>
            均超过 10% 红线，需核查概算调整批复与变更审批程序。
          </span>
        </div>
      </div>
    </div>

    <div class="engb-grid engb-grid-2">
      <div class="engb-block">
        <label>量价偏差 Top（按偏差金额绝对值，万元）</label>
        <div class="engb-table-wrap">
          <table class="engb-table engb-table-wide">
            <thead>
              <tr>
                <th>清单子目</th>
                <th>所属项目</th>
                <th class="engb-num">量差</th>
                <th class="engb-num">价差</th>
                <th class="engb-num">偏差金额</th>
                <th class="engb-inl-19">偏离条</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="q in qpRows" :key="q.id">
                <td>
                  <span class="engb-cell-main">{{ q.item }}</span>
                  <span class="engb-cell-sub">{{ q.unit }} · {{ q.reason }}</span>
                </td>
                <td>{{ q.projectName }}</td>
                <td class="engb-num" :style="{ color: q.qtyDiffPct > 0 ? 'var(--pv-error)' : 'var(--pv-success)' }">
                  {{ q.qtyDiffPct > 0 ? '+' : '' }}{{ q.qtyDiffPct }}%
                </td>
                <td class="engb-num" :style="{ color: q.priceDiffPct > 0 ? 'var(--pv-error)' : 'var(--pv-success)' }">
                  {{ q.priceDiffPct > 0 ? '+' : '' }}{{ q.priceDiffPct }}%
                </td>
                <td class="engb-num engb-strong">{{ fmtWan(q.amountWan) }}</td>
                <td>
                  <div class="engb-bar">
                    <i
                      :class="q.direction === 'UP' ? 'engb-bar-error' : 'engb-bar-success'"
                      :style="{ width: `${(q.amountWan / qpMax) * 100}%` }"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="engb-block">
        <label>工程造价指标库（本页演示值 vs 行业基准区间）</label>
        <div class="engb-table-wrap">
          <table class="engb-table engb-table-wide">
            <thead>
              <tr>
                <th>指标</th>
                <th class="engb-num">本页值</th>
                <th class="engb-inl-18">基准区间</th>
                <th>评价</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="i in indicatorRows" :key="i.id">
                <td>
                  <span class="engb-cell-main">{{ i.name }}</span>
                  <span class="engb-cell-sub">{{ i.scope }} · 单位 {{ i.unit }} · 基准均值 {{ i.benchAvg }}</span>
                  <span class="engb-cell-sub">{{ i.note }}</span>
                </td>
                <td class="engb-num engb-strong">{{ i.value }} {{ i.unit }}</td>
                <td>
                  <div class="engb-range-track">
                    <span
                      class="engb-range-band"
                      :style="{ left: rangeStyle(i).bandLeft, width: rangeStyle(i).bandWidth }"
                    />
                    <span
                      class="engb-range-marker"
                      :class="rangeStyle(i).markerCls"
                      :style="{ left: rangeStyle(i).markerLeft }"
                    />
                  </div>
                  <span class="engb-cell-sub engb-num">{{ i.benchLow }}–{{ i.benchHigh }}</span>
                </td>
                <td>
                  <span class="engb-tag" :class="verdictMeta(i).cls">{{ verdictMeta(i).text }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="engb-sec-sub engb-inl-20">
          基准区间为演示用行业参考值（房屋建筑 / 市政 / 装修 / 安装 /
          信息化口径不同，不可跨专业直接比较），正式审计应以造价信息价与企业历史库为准。
        </p>
      </div>
    </div>

    <div class="engb-disclosure engb-disclosure-info engb-inl-21">
      <span>ℹ</span>
      <span>
        本看板为前端演示数据（ID 前缀
        <b>engb-</b>
        ），纯 CSS/SVG 渲染，不请求后端；项目台账以既有工程审计页为准，本模块仅作差异化穿透分析。
      </span>
    </div>
  </section>
</template>
