<script setup lang="ts">
// 20261227-chenweihua：AUDIT-TOP-TIER 3.0 L1「境外审计」差异化标杆工作台主组件。
// 挂载位置：special/overseas.vue 的 <PageAiAdvice page-key="special/overseas" /> 之后（最小插入）。
// 与 SpecialDeepWorkbench 的 7 页签模板不同：本页为“专属驾驶舱 + 锚点长卷”，
// 依次覆盖分布画像 / 跨境合规 / 汇率测算 / 税务 / 资产资金 / 人员外派 / 程序 checklist / 本地 AI 研判。
// 数据全部为 ovsb- 前缀前端演示内存态，刷新复位；不改动既有 demo ID，不调用后端。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import { SPECIAL_PRIORITY_MAP } from '../../../demo/ext/special-expansion-types';
import { toastOk } from '../../../feedback';
import { OVS_COMPLIANCE, OVS_ENTITIES, OVS_FX_EXPOSURES, fmtWan, fxUnhedgedCny } from './overseas-bench-data';
import { catalogNumbers, exportOvsWordReport } from './overseas-bench-actions';
import OvsProfile from './OvsProfile.vue';
import OvsCompliance from './OvsCompliance.vue';
import OvsFx from './OvsFx.vue';
import OvsTax from './OvsTax.vue';
import OvsAssets from './OvsAssets.vue';
import OvsExpat from './OvsExpat.vue';
import OvsPrograms from './OvsPrograms.vue';
import OvsAiCard from './OvsAiCard.vue';

defineOptions({ name: 'OverseasBench' });

// W6：传统标杆页 → AI 原生工作台入口（非侵入式跳转，不改动本页既有功能与演示数据）
const router = useRouter();
const WORKSPACE_PROMPT = '汇总境外审计汇率敞口和未套保金额，生成报告草稿';

function openInWorkspace(): void {
  router.push({ path: '/audit/workspace', query: { prompt: WORKSPACE_PROMPT } });
}

const spec = getSpecialType('special/overseas');
const catalog = computed(() => catalogNumbers(spec));

const countryCount = new Set(OVS_ENTITIES.map(e => e.country)).size;
const beltCount = OVS_ENTITIES.filter(e => e.beltRoad).length;
const highEntities = OVS_ENTITIES.filter(e => e.riskScore >= 80).length;
const hitCount = OVS_COMPLIANCE.filter(c => c.result === 'HIT').length;
const hitHighCount = OVS_COMPLIANCE.filter(c => c.result === 'HIT' && c.level === 'HIGH').length;
const unhedgedFx = OVS_FX_EXPOSURES.reduce((s, r) => s + fxUnhedgedCny(r), 0);

const anchors = [
  { id: 'ovsb-sec-profile', label: '1 分布画像' },
  { id: 'ovsb-sec-compliance', label: '2 跨境合规' },
  { id: 'ovsb-sec-fx', label: '3 汇率测算' },
  { id: 'ovsb-sec-tax', label: '4 税务风险' },
  { id: 'ovsb-sec-assets', label: '5 资产资金' },
  { id: 'ovsb-sec-expat', label: '6 人员外派' },
  { id: 'ovsb-sec-programs', label: '7 程序清单' },
  { id: 'ovsb-sec-ai', label: '8 AI 研判' }
];

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function onExportWord(): void {
  exportOvsWordReport();
  toastOk('境外审计报告草稿已导出（.doc，真实 Blob 下载，含全部模块附表）');
}
</script>

<template>
  <div class="ovsb-wrap">
    <div class="ovsb-banner">
      <div class="ovsb-banner-top">
        <div class="ovsb-u8efe161f">
          <h2 class="ovsb-title">
            境外审计 · 差异化标杆工作台
            <NTag size="small" type="warning" :bordered="false">AUDIT-TOP-TIER 3.0 · L1</NTag>
            <NTag size="small" type="info" :bordered="false">{{ spec?.code || 'ZX-GLB-01' }}</NTag>
            <NTag size="small" :bordered="false">{{ spec ? SPECIAL_PRIORITY_MAP[spec.priority] : '核心必审' }}</NTag>
          </h2>
          <p class="ovsb-sub">
            {{ spec?.name || '境外审计' }}｜{{ spec?.tagline || '境外机构财务合规与资产安全审计' }}。
            {{ spec?.summary || '' }}
          </p>
        </div>
        <div class="ovsb-actions">
          <NButton
            size="small"
            type="primary"
            class="bench-ai-entry"
            data-testid="bench-open-workspace"
            @click="openInWorkspace"
          >
            在智能工作台分析
          </NButton>
          <NButton size="small" type="primary" @click="onExportWord">导出 Word 报告草稿</NButton>
        </div>
      </div>
      <div class="ovsb-chips">
        <span class="ovsb-chip primary">
          目录依据
          <b>{{ catalog.basisCount }}</b>
          项
        </span>
        <span class="ovsb-chip primary">
          审计程序
          <b>{{ catalog.programCount }}</b>
          项（P-01—P-10）
        </span>
        <span class="ovsb-chip primary">
          评价指标
          <b>{{ catalog.indicatorCount }}</b>
          项
        </span>
        <span class="ovsb-chip">
          覆盖国家/地区
          <b>{{ countryCount }}</b>
          个
        </span>
        <span class="ovsb-chip">
          机构/项目
          <b>{{ OVS_ENTITIES.length }}</b>
          个（一带一路 {{ beltCount }}）
        </span>
        <span class="ovsb-chip">
          项目涉及金额（专项项目台账口径）
          <b>{{ fmtWan(catalog.projectAmountWan) }}</b>
          万元 / {{ catalog.projectCount }} 个项目
        </span>
        <span class="ovsb-chip danger">
          问题金额（专项问题台账口径）
          <b>{{ fmtWan(catalog.findingAmountWan) }}</b>
          万元 / {{ catalog.findingCount }} 项问题
        </span>
      </div>
      <div class="ovsb-disclaimer">
        <span>
          演示内存态声明：本工作台全部机构、合规、汇率、税务、资产、资金、人员与 checklist 数据均为
          <b>ovsb-</b>
          前缀前端演示种子，仅存于当前页面内存，
          <b>刷新页面后复位</b>
          ；不调用后端、不重启服务、不修改既有台账与 demo ID。金额按口径分列：项目涉及金额与问题金额来自 special-catalog
          专项台账实时求和，其余模块金额均为各自穿透口径并显式标注，不得混用。AI
          研判为确定性本地规则，只给建议、不修改业务事实。
        </span>
      </div>
    </div>

    <nav class="ovsb-anchor-nav" aria-label="境外审计标杆模块锚点">
      <button v-for="a in anchors" :key="a.id" type="button" @click="scrollTo(a.id)">{{ a.label }}</button>
    </nav>

    <div class="ovsb-kpi-grid">
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num">{{ countryCount }}</span>
        <span class="ovsb-kpi-label">覆盖国家/地区（个）</span>
        <span class="ovsb-kpi-sub">一带一路沿线机构 {{ beltCount }} 个</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num primary">{{ OVS_ENTITIES.length }}</span>
        <span class="ovsb-kpi-label">境外机构 / 项目部（个）</span>
        <span class="ovsb-kpi-sub">子公司 / 分公司 / 代表处 / 项目部 / 合资</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num danger">{{ highEntities }}</span>
        <span class="ovsb-kpi-label">高风险热度机构（评分 ≥80）</span>
        <span class="ovsb-kpi-sub">印尼 / 巴基斯坦 / 尼日利亚 / 刚果（金）</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num warn">{{ hitCount }}</span>
        <span class="ovsb-kpi-label">跨境合规命中项（高风险 {{ hitHighCount }}）</span>
        <span class="ovsb-kpi-sub">FCPA / 制裁 / 当地法 / 数据 / 劳工 / 环保</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num warn">{{ fmtWan(unhedgedFx) }}</span>
        <span class="ovsb-kpi-label">外币未套保敞口（万元，折算口径）</span>
        <span class="ovsb-kpi-sub">8 个币种，敏感性见模块 3</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num danger">{{ fmtWan(catalog.findingAmountWan) }}</span>
        <span class="ovsb-kpi-label">问题金额（专项问题台账，万元）</span>
        <span class="ovsb-kpi-sub">项目涉及金额 {{ fmtWan(catalog.projectAmountWan) }} 万元（另一口径）</span>
      </div>
    </div>

    <OvsProfile />
    <OvsCompliance />
    <OvsFx />
    <OvsTax />
    <OvsAssets />
    <OvsExpat />
    <OvsPrograms />
    <OvsAiCard />

    <p class="ovsb-note ovsb-u8218599d">
      境外审计标杆工作台（AUDIT-TOP-TIER 3.0 L1）· 数据为前端演示内存态，刷新复位 · 导出为真实 Blob 下载（CSV 带 BOM /
      Word 兼容 .doc / Markdown）· 本页不替代既有境外机构台账、资料收集与 SpecialMethodPanel
      方法库，原页面功能保持不变。
    </p>
  </div>
</template>

<style src="./ovs-bench.css"></style>
