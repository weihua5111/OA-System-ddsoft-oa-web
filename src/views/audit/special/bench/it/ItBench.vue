<script setup lang="ts">
// 20261227-chenweihua：AUDIT-TOP-TIER 3.0 L1 —— /audit 专项审计「IT 审计」差异化标杆主组件。
// 与 SpecialDeepWorkbench 的 7 页签模板不同：本页为「标杆头 + 专属驾驶舱 + ITGC 矩阵 + 系统分级 +
// 账号权限比对模型 + 变更运维闭环 + checklist + 本地 AI 研判」的穿透式单页，全部为前端演示内存态。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NModal, NPopconfirm, NTag } from 'naive-ui';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import { SPECIAL_PRIORITY_MAP } from '../../../demo/ext/special-expansion-types';
import { toastOk } from '../../../feedback';
import ItgcMatrix from './ItgcMatrix.vue';
import ItSystems from './ItSystems.vue';
import ItAccountHits from './ItAccountHits.vue';
import ItOpsChecks from './ItOpsChecks.vue';
import ItChecklist from './ItChecklist.vue';
import ItAiJudge from './ItAiJudge.vue';
import { downloadItFindingsWord, downloadItgcWord } from './it-bench-export';
import {
  ITB_HIT_CATEGORY_MAP,
  ITB_HIT_CATEGORY_ORDER,
  ITB_LEVEL_MAP,
  type ItbHitCategory,
  type ItbLevel,
  itbOverview,
  itbStore,
  resetItbDemo
} from './it-bench-data';

defineOptions({ name: 'ItBench' });

// W6：传统标杆页 → AI 原生工作台入口（非侵入式跳转，不改动本页既有功能与演示数据）
const router = useRouter();
const WORKSPACE_PROMPT = '列出 IT 审计 ITGC 例外控制，给我证据核验清单';

function openInWorkspace(): void {
  router.push({ path: '/audit/workspace', query: { prompt: WORKSPACE_PROMPT } });
}

const cat = getSpecialType('special/it');
const ov = computed(() => itbOverview(itbStore));

const projectAmountWan = computed(() => (cat?.projects || []).reduce((sum, p) => sum + (Number(p.amountWan) || 0), 0));
const findingAmountWan = computed(() => (cat?.findings || []).reduce((sum, f) => sum + (Number(f.amountWan) || 0), 0));

const showCatalog = ref(false);
const hitPanel = ref<{ drillToCategory: (c: ItbHitCategory) => void } | null>(null);

const anchors = [
  { id: 'itb-sec-gc', label: 'ITGC 测试矩阵' },
  { id: 'itb-sec-sys', label: '系统清单分级' },
  { id: 'itb-sec-hit', label: '账号比对模型' },
  { id: 'itb-sec-ops', label: '变更运维检查' },
  { id: 'itb-sec-cl', label: '程序 Checklist' },
  { id: 'itb-sec-ai', label: '本地 AI 研判' }
];

function navigate(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function onDrillHits(category: ItbHitCategory): void {
  hitPanel.value?.drillToCategory(category);
  navigate('itb-sec-hit');
}

function onReset(): void {
  resetItbDemo();
  toastOk('IT 标杆演示数据已全部恢复初始状态（刷新页面同样复位）');
}

function exportFindings(): void {
  downloadItFindingsWord(itbStore, cat);
}

function exportItgc(): void {
  downloadItgcWord(itbStore, cat);
}

// ---------------- 驾驶舱图表数据（纯 CSS/SVG，无第三方图表库） ----------------

const LEVEL_COLOR: Record<ItbLevel, string> = {
  LEVEL3: 'var(--pv-error)',
  LEVEL2: 'var(--pv-warning, #f0a020)',
  LEVEL1: 'var(--pv-primary)',
  UNRATED: 'var(--pv-muted)'
};

const donutStyle = computed(() => {
  const total = ov.value.systemTotal || 1;
  let acc = 0;
  const segs = (Object.keys(ITB_LEVEL_MAP) as ItbLevel[]).map(level => {
    const count = ov.value.levelCounts[level];
    const start = (acc / total) * 360;
    acc += count;
    const end = (acc / total) * 360;
    return `${LEVEL_COLOR[level]} ${start.toFixed(2)}deg ${end.toFixed(2)}deg`;
  });
  return { background: `conic-gradient(${segs.join(', ')})` };
});

const conclusionStack = computed(() => {
  const total = ov.value.controlTotal || 1;
  return [
    { key: 'EFFECTIVE', label: '运行有效', count: ov.value.effectiveCount, color: 'var(--pv-success, #18a058)' },
    { key: 'EXCEPTION', label: '存在例外', count: ov.value.exceptionCount, color: 'var(--pv-error)' },
    { key: 'NA', label: '不适用', count: ov.value.naCount, color: 'var(--pv-muted)' }
  ].map(x => ({ ...x, pct: Math.round((x.count / total) * 1000) / 10 }));
});

const hitBars = computed(() => {
  const max = Math.max(1, ...ITB_HIT_CATEGORY_ORDER.map(c => ov.value.hitByCategory[c]));
  return ITB_HIT_CATEGORY_ORDER.map(c => ({
    key: c,
    label: ITB_HIT_CATEGORY_MAP[c],
    count: ov.value.hitByCategory[c],
    pct: Math.round((ov.value.hitByCategory[c] / max) * 100)
  }));
});

const catalogIndicators = computed(() =>
  (cat?.indicators || []).filter(i => ['I-02', 'I-04', 'I-07', 'I-08', 'I-09'].includes(i.code))
);

const kpis = computed(() => [
  {
    label: '在用信息系统',
    value: String(ov.value.systemTotal),
    unit: '套',
    sub: `关键系统 ${ov.value.criticalTotal} 套 · 等保三级 ${ov.value.levelCounts.LEVEL3} 套`,
    tone: ''
  },
  {
    label: '覆盖用户 / 接口',
    value: ov.value.userTotal.toLocaleString('zh-CN'),
    unit: '人',
    sub: `接口资产 ${ov.value.interfaceTotal} 个 · ${ov.value.orgCount} 个组织单位`,
    tone: ''
  },
  {
    label: 'ITGC 样本有效率',
    value: String(ov.value.testedRate),
    unit: '%',
    sub: `有效 ${ov.value.effectiveCount} · 例外 ${ov.value.exceptionCount} · 不适用 ${ov.value.naCount}`,
    tone: 'is-success'
  },
  {
    label: '账号命中明细',
    value: String(ov.value.hitTotal),
    unit: '条',
    sub: `高风险 ${ov.value.hitHigh} · 未闭环 ${ov.value.hitOpen}`,
    tone: 'is-danger'
  },
  {
    label: '运维检查异常',
    value: String(ov.value.opsException),
    unit: '项',
    sub: `未闭环 ${ov.value.opsOpen} 项（共 ${ov.value.opsTotal} 项）`,
    tone: 'is-warning'
  },
  {
    label: '缺陷闭环率',
    value: String(ov.value.closureRate),
    unit: '%',
    sub: `已闭环 ${ov.value.defectClosed}/${ov.value.defectTotal} 项`,
    tone: 'is-success'
  },
  {
    label: 'Checklist 完成率',
    value: String(ov.value.checkRate),
    unit: '%',
    sub: `完成 ${ov.value.checkDone}/${ov.value.checkTotal} · 例外 ${ov.value.checkException}`,
    tone: ''
  },
  {
    label: '专项目录口径',
    value: String(cat?.programs.length || 0),
    unit: '项程序',
    sub: `依据 ${cat?.basis.length || 0} 项 · 指标 ${cat?.indicators.length || 0} 项`,
    tone: ''
  }
]);
</script>

<template>
  <div class="itb-bench">
    <!-- 标杆头：定位 + 双金额口径 + 全局导出/复位 -->
    <section class="itb-hero">
      <div class="itb-hero-main">
        <div class="itb-badge-row">
          <span class="itb-badge">AUDIT-TOP-TIER 3.0 · L1 差异化标杆</span>
          <NTag size="small" type="info" :bordered="false">{{ cat?.code || 'ZX-DIG-01' }}</NTag>
          <NTag size="small" :bordered="false">{{ cat ? SPECIAL_PRIORITY_MAP[cat.priority] : '核心必审' }}</NTag>
          <span class="itb-badge">ITGC × 账号权限 × 灾备运维穿透</span>
        </div>
        <h2 class="itb-hero-title">IT 审计 · ITGC 控制测试与账号权限快照比对标杆</h2>
        <p class="itb-hero-desc">
          {{
            cat?.summary ||
            '围绕信息系统清单、ITGC/ITAC 控制、账号权限、变更发布、运维灾备开展审计，验证财务与业务数据的完整性、准确性与可用性。'
          }}
        </p>
        <div class="itb-actions">
          <NButton
            size="small"
            type="primary"
            class="bench-ai-entry"
            data-testid="bench-open-workspace"
            @click="openInWorkspace"
          >
            在智能工作台分析
          </NButton>
          <NButton size="small" @click="showCatalog = true">查看专项目录口径（依据 / 程序 / 指标）</NButton>
          <NButton size="small" type="primary" @click="exportFindings">导出 IT 审计发现草稿 Word</NButton>
          <NButton size="small" ghost type="primary" @click="exportItgc">导出 ITGC 测试结论 Word</NButton>
          <NPopconfirm positive-text="确认复位" negative-text="取消" @positive-click="onReset">
            <template #trigger>
              <NButton size="small" type="warning" ghost>复位演示数据</NButton>
            </template>
            将恢复本标杆全部演示数据（含勾选、闭环推进），是否继续？
          </NPopconfirm>
        </div>
      </div>
      <div class="itb-amount-row">
        <div class="itb-amount-card">
          <span class="itb-amount-label">项目涉及金额（项目台账口径）</span>
          <span class="itb-amount-value">
            {{ projectAmountWan.toLocaleString('zh-CN') }}
            <small>万元</small>
          </span>
          <span class="itb-amount-note">专项项目台账 amountWan 合计，含项目整体涉及规模</span>
        </div>
        <div class="itb-amount-card">
          <span class="itb-amount-label">问题金额（问题台账口径）</span>
          <span class="itb-amount-value itb-text-error">
            {{ findingAmountWan.toLocaleString('zh-CN') }}
            <small>万元</small>
          </span>
          <span class="itb-amount-note">审计问题台账 amountWan 合计；与项目涉及金额口径不同，不混用</span>
        </div>
      </div>
    </section>

    <div class="itb-disclaimer">
      <span>演示内存态：</span>
      <span>
        本标杆全部数据为前端演示数据（新 ID 统一
        <b>itb-</b>
        前缀，不改动既有演示 ID 与台账），勾选、闭环推进等写操作仅保存在页面内存，
        <b>刷新页面即复位</b>
        ；不连接后端、不重启服务。导出均为浏览器真实 Blob 下载（CSV 带 BOM、Word 为 .doc 兼容 HTML）。本地 AI
        仅依据本页确定性规则给建议，
        <b>不修改业务事实</b>
        ，关闭 AI 不影响业务功能。
      </span>
    </div>

    <!-- 专属分析驾驶舱 -->
    <section class="itb-kpi-grid">
      <div v-for="k in kpis" :key="k.label" class="itb-kpi">
        <span class="itb-kpi-label">{{ k.label }}</span>
        <span class="itb-kpi-value" :class="k.tone">
          {{ k.value }}
          <span class="itb-kpi-unit">{{ k.unit }}</span>
        </span>
        <span class="itb-kpi-sub">{{ k.sub }}</span>
      </div>
    </section>

    <section class="itb-chart-grid">
      <div class="itb-chart-card">
        <h4 class="itb-chart-title">系统等保分级分布（{{ ov.systemTotal }} 套）</h4>
        <div class="itb-donut-row">
          <div class="itb-donut" :style="donutStyle">
            <div class="itb-donut-center">
              <b>{{ ov.systemTotal }}</b>
              <span>系统总数</span>
            </div>
          </div>
          <div class="itb-legend">
            <div v-for="level in Object.keys(ITB_LEVEL_MAP) as ItbLevel[]" :key="level" class="itb-legend-item">
              <span class="itb-legend-dot" :style="{ background: LEVEL_COLOR[level] }" />
              {{ ITB_LEVEL_MAP[level] }}
              <b>{{ ov.levelCounts[level] }}</b>
            </div>
          </div>
        </div>
      </div>

      <div class="itb-chart-card">
        <h4 class="itb-chart-title">ITGC 控制测试结论分布（{{ ov.controlTotal }} 项）</h4>
        <div class="itb-stack">
          <span
            v-for="x in conclusionStack"
            :key="x.key"
            :style="{ width: `${x.pct}%`, background: x.color }"
            :title="`${x.label} ${x.count}`"
          />
        </div>
        <div v-for="x in conclusionStack" :key="x.key" class="itb-legend-item itb-mb-6">
          <span class="itb-legend-dot" :style="{ background: x.color }" />
          {{ x.label }}
          <b>{{ x.count }} 项 · {{ x.pct }}%</b>
        </div>
        <div class="itb-sub itb-mt-6">
          样本有效率（剔除不适用）{{ ov.testedRate }}%；平台 I-08 指标为含 ITAC 全量加权口径。
        </div>
      </div>

      <div class="itb-chart-card">
        <h4 class="itb-chart-title">账号权限命中模型分布（{{ ov.hitTotal }} 条）</h4>
        <div v-for="b in hitBars" :key="b.key" class="itb-bar-row">
          <span class="itb-bar-label" :title="b.label">{{ b.label }}</span>
          <div class="itb-bar-track">
            <div class="itb-bar-fill itb-bar-fill--error" :style="{ width: `${b.pct}%` }" />
          </div>
          <span class="itb-bar-value">{{ b.count }}</span>
        </div>
      </div>

      <div class="itb-chart-card">
        <h4 class="itb-chart-title">闭环进度与目录评价指标对照</h4>
        <div class="itb-progress-line">
          <div class="itb-progress-head">
            <span>缺陷闭环率（{{ ov.defectClosed }}/{{ ov.defectTotal }}）</span>
            <b>{{ ov.closureRate }}%</b>
          </div>
          <div class="itb-bar-track">
            <div class="itb-bar-fill itb-bar-fill--success" :style="{ width: `${ov.closureRate}%` }" />
          </div>
        </div>
        <div class="itb-progress-line">
          <div class="itb-progress-head">
            <span>Checklist 完成率（{{ ov.checkDone }}/{{ ov.checkTotal }}）</span>
            <b>{{ ov.checkRate }}%</b>
          </div>
          <div class="itb-bar-track">
            <div class="itb-bar-fill" :style="{ width: `${ov.checkRate}%` }" />
          </div>
        </div>
        <div v-for="ind in catalogIndicators" :key="ind.code" class="itb-org-row">
          <span>{{ ind.code }} {{ ind.name }}（目标 {{ ind.target }}）</span>
          <b>{{ ind.actual }}</b>
        </div>
      </div>
    </section>

    <!-- 锚点导航（区别于 7 页签模板） -->
    <nav class="itb-anchor-nav">
      <button v-for="a in anchors" :key="a.id" type="button" class="itb-anchor-btn" @click="navigate(a.id)">
        {{ a.label }}
      </button>
    </nav>

    <ItgcMatrix :cat="cat" @navigate="navigate" @drill-hits="onDrillHits" />
    <ItSystems />
    <ItAccountHits ref="hitPanel" />
    <ItOpsChecks />
    <ItChecklist />
    <ItAiJudge :cat="cat" />

    <!-- 专项目录口径弹窗：名称/依据/程序/指标与全平台一致 -->
    <NModal
      v-model:show="showCatalog"
      preset="card"
      title="专项目录口径（getSpecialType('special/it') 只读）"
      class="itb-modal-width"
    >
      <div class="itb-cat-modal">
        <div class="itb-cat-section">
          <h4>{{ cat?.name }}（{{ cat?.code }}）· {{ cat?.tagline }}</h4>
          <p class="itb-sub itb-m-0">{{ cat?.summary }}</p>
          <p class="itb-sub itb-mt-6">
            <b>审计范围：</b>
            {{ cat?.scope }}
          </p>
        </div>
        <div class="itb-cat-section">
          <h4>审计依据（{{ cat?.basis.length || 0 }}）</h4>
          <div class="itb-cat-basis">
            <div v-for="b in cat?.basis || []" :key="b.name" class="itb-cat-basis-item">
              <b>{{ b.name }}</b>
              <br />
              {{ b.clause }}
              <br />
              <span class="itb-sub">用途：{{ b.usage }}</span>
            </div>
          </div>
        </div>
        <div class="itb-cat-section">
          <h4>审计程序（{{ cat?.programs.length || 0 }}）</h4>
          <div class="itb-table-wrap">
            <table class="itb-table">
              <thead>
                <tr>
                  <th>编号</th>
                  <th>程序</th>
                  <th>方法</th>
                  <th>样本</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in cat?.programs || []" :key="p.code">
                  <td class="itb-num">{{ p.code }}</td>
                  <td class="itb-cell-main">{{ p.name }}</td>
                  <td>{{ p.method }}</td>
                  <td class="itb-cell-sub">{{ p.sample }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="itb-cat-section">
          <h4>评价指标（{{ cat?.indicators.length || 0 }}）</h4>
          <div class="itb-table-wrap">
            <table class="itb-table">
              <thead>
                <tr>
                  <th>编号</th>
                  <th>指标</th>
                  <th>公式</th>
                  <th>目标</th>
                  <th>实际</th>
                  <th>得分</th>
                  <th>等级</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="i in cat?.indicators || []" :key="i.code">
                  <td class="itb-num">{{ i.code }}</td>
                  <td>{{ i.name }}</td>
                  <td class="itb-cell-sub">{{ i.formula }}</td>
                  <td class="itb-num">{{ i.target }}</td>
                  <td class="itb-num">
                    <b>{{ i.actual }}{{ i.unit }}</b>
                  </td>
                  <td class="itb-num">{{ i.score }}</td>
                  <td>
                    <NTag
                      size="small"
                      :bordered="false"
                      :type="i.level === 'A' ? 'success' : i.level === 'B' ? 'info' : 'warning'"
                    >
                      {{ i.level }}
                    </NTag>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped src="./it-bench.css"></style>
