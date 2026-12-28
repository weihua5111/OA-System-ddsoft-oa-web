<script setup lang="ts">
// 20261227：AUDIT-TOP-TIER 3.0 L1 —— 工程审计差异化标杆主组件（special/bench/eng）。
// 挂载于既有 special/eng.vue 的 <PageAiAdvice /> 之后；自包含演示数据与子组件，
// 不改动既有 1000+ 行台账逻辑、种子与 SpecialMethodPanel。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NButton } from 'naive-ui';
import { toastOk } from '../../../feedback';
import { downloadWord, exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import {
  ENG_BENCH_KEY,
  ENG_PROJECTS,
  type EngProjectCost,
  buildEngReportBodyHtml,
  changeRateOf,
  execRateOf,
  fmtWan,
  rateOf,
  sumCost
} from './eng-data';
import EngCostBoard from './EngCostBoard.vue';
import EngVisaModel from './EngVisaModel.vue';
import EngSettlement from './EngSettlement.vue';
import EngProgramChecklist from './EngProgramChecklist.vue';
import EngAiPanel from './EngAiPanel.vue';
import './eng-bench.css';

defineOptions({ name: 'EngBench' });

// W6：传统标杆页 → AI 原生工作台入口（非侵入式跳转，不改动本页既有功能与演示数据）
const router = useRouter();
const WORKSPACE_PROMPT = '分析工程审计超概项目，检查签证和结算核减，生成底稿提纲';

function openInWorkspace(): void {
  router.push({ path: '/audit/workspace', query: { prompt: WORKSPACE_PROMPT } });
}

const catalog = computed(() => getSpecialType(ENG_BENCH_KEY));
const totals = computed(() => sumCost(ENG_PROJECTS));

const NAV_ITEMS = [
  { id: 'engb-cost', label: '造价穿透看板' },
  { id: 'engb-visa', label: '变更签证模型' },
  { id: 'engb-settle', label: '结算审核' },
  { id: 'engb-checklist', label: '程序 Checklist' },
  { id: 'engb-ai', label: '本地 AI 研判' },
  { id: 'engb-catalog', label: '全平台目录口径' }
];

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exportCostCsv(): void {
  exportTableCsv(
    `工程审计四算对比台账-${fileStamp()}.csv`,
    [
      { title: '项目编号', key: 'code' },
      { title: '项目名称', key: 'name' },
      { title: '建设单位', key: 'org' },
      { title: '工程类别', key: 'category' },
      { title: '形象进度(%)', key: 'progress' },
      { title: '概算(万元)', key: 'estimateWan' },
      { title: '合同价(万元)', key: 'contractWan' },
      { title: '变更签证(万元)', key: 'changeWan' },
      { title: '送审结算(万元)', key: 'submittedWan' },
      { title: '审定结算(万元)', key: 'approvedWan' },
      { title: '概算执行率(%)', render: (r: EngProjectCost) => execRateOf(r) },
      { title: '变更占合同价(%)', render: (r: EngProjectCost) => changeRateOf(r) },
      { title: '结算核减率(%)', render: (r: EngProjectCost) => rateOf(r.submittedWan - r.approvedWan, r.submittedWan) }
    ],
    ENG_PROJECTS
  );
  toastOk(`已导出 ${ENG_PROJECTS.length} 个项目四算对比台账（CSV BOM）`);
}

function exportReportWord(): void {
  downloadWord(
    `工程审计结算复核暨专项审计报告草稿-${fileStamp()}.doc`,
    `${catalog.value?.name ?? '工程审计'}结算复核暨专项审计报告（AI 草稿）`,
    buildEngReportBodyHtml()
  );
  toastOk('已导出结算复核 / 审计报告草稿（Word .doc，真实 Blob 下载）');
}

function gradeCls(grade: string): string {
  if (grade === 'A') return 'engb-tag-ok';
  if (grade === 'B') return 'engb-tag-primary';
  return 'engb-tag-high';
}
</script>

<template>
  <div class="engb-wrap">
    <!-- 标杆头部：目录口径 + 金额口径声明 + 全局导出 -->
    <section class="engb-card engb-hero">
      <div class="engb-hero-top">
        <div class="engb-title-wrap">
          <div class="engb-badge-row">
            <span class="engb-badge">AUDIT-TOP-TIER 3.0 · L1 差异化标杆</span>
            <span class="engb-badge engb-badge-plain">工程审计 · 造价穿透 / 签证模型 / 结算复核</span>
            <span v-if="catalog" class="engb-code">
              {{ catalog.code }} · {{ catalog.priority === 'CORE' ? '核心必审' : '常规专项' }}
            </span>
          </div>
          <h2 class="engb-h1">{{ catalog?.name ?? '工程审计' }}标杆工作台</h2>
          <p class="engb-summary">{{ catalog?.summary ?? '工程全过程造价与建设管理监督。' }}</p>
        </div>
        <div class="engb-sec-extra">
          <NButton
            size="small"
            type="primary"
            class="bench-ai-entry"
            data-testid="bench-open-workspace"
            @click="openInWorkspace"
          >
            在智能工作台分析
          </NButton>
          <NButton size="small" @click="exportCostCsv">导出四算台账 CSV</NButton>
          <NButton size="small" type="primary" @click="exportReportWord">导出审计报告 Word</NButton>
        </div>
      </div>

      <div class="engb-chip-row">
        <span class="engb-chip">
          审计依据
          <b>{{ catalog?.basis.length ?? 0 }}</b>
          项
        </span>
        <span class="engb-chip">
          审计程序
          <b>{{ catalog?.programs.length ?? 0 }}</b>
          项
        </span>
        <span class="engb-chip">
          评价指标
          <b>{{ catalog?.indicators.length ?? 0 }}</b>
          项
        </span>
        <span class="engb-chip">
          重点风险
          <b>{{ catalog?.risks.length ?? 0 }}</b>
          项
        </span>
        <span class="engb-chip">
          数据模型
          <b>{{ catalog?.models.length ?? 0 }}</b>
          个
        </span>
        <span class="engb-chip">
          四算项目涉及金额
          <b>{{ fmtWan(totals.estimateWan) }}</b>
          万元（概算口径）
        </span>
        <span class="engb-chip">
          结算核减
          <b>{{ fmtWan(totals.reductionWan) }}</b>
          万元（审核口径）
        </span>
      </div>

      <div class="engb-disclosure">
        <span>演示态</span>
        <span>
          本标杆模块全部为前端演示数据（新 ID 统一
          <b>engb-</b>
          前缀，不改动既有演示 ID），所有勾选、核查标记与导出记录均为
          <b>浏览器内存态、刷新复位</b>
          ，不写后端、不重启服务；导出为真实 Blob 下载。金额口径严格分离：
          <b>项目涉及金额</b>
          （四算台账）、
          <b>签证扫描命中涉及金额</b>
          （跨规则可能重叠）、
          <b>初步风险敞口</b>
          （演示测算）、
          <b>结算核减金额</b>
          （送审−审定）不得混用或直接相加。
        </span>
      </div>

      <nav class="engb-nav" aria-label="工程审计标杆模块导航">
        <button v-for="n in NAV_ITEMS" :key="n.id" type="button" @click="scrollTo(n.id)">{{ n.label }}</button>
      </nav>
    </section>

    <EngCostBoard />
    <EngVisaModel />
    <EngSettlement />
    <EngProgramChecklist />
    <EngAiPanel />

    <!-- 全平台目录口径（只读，来自 special-catalog，保持与专项中心 / 方法库一致） -->
    <section id="engb-catalog" class="engb-card engb-catalog">
      <header class="engb-sec-head">
        <div>
          <h2 class="engb-sec-title">全平台专项目录口径 · {{ catalog?.name ?? '工程审计' }}</h2>
          <p class="engb-sec-sub">
            本区块只读展示
            <span class="engb-mono">getSpecialType('special/eng')</span>
            的名称、依据、程序与指标， 与专项中心、SpecialMethodPanel 同源；标杆分析数据放在 bench/eng 自有目录。
          </p>
        </div>
      </header>

      <details>
        <summary>审计依据（{{ catalog?.basis.length ?? 0 }} 项，点击展开）</summary>
        <div class="engb-catalog-body">
          <div v-for="(b, i) in catalog?.basis ?? []" :key="i" class="engb-evidence-item">
            <span class="engb-evidence-dot ready" />
            <span>
              <b>{{ b.name }}</b>
              <br />
              {{ b.clause }}
              <br />
              <span class="engb-cell-sub">用途：{{ b.usage }}</span>
            </span>
          </div>
        </div>
      </details>

      <details>
        <summary>审计程序（{{ catalog?.programs.length ?? 0 }} 项，点击展开）</summary>
        <div class="engb-table-wrap engb-inl-8">
          <table class="engb-table engb-table-wide">
            <thead>
              <tr>
                <th>编码</th>
                <th>程序名称</th>
                <th>方法</th>
                <th>数据来源</th>
                <th>样本要求</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in catalog?.programs ?? []" :key="p.code">
                <td class="engb-mono">{{ p.code }}</td>
                <td class="engb-cell-main">{{ p.name }}</td>
                <td>{{ p.method }}</td>
                <td>{{ p.dataSource }}</td>
                <td>{{ p.sample }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <details open>
        <summary>评价指标（{{ catalog?.indicators.length ?? 0 }} 项，点击折叠）</summary>
        <div class="engb-table-wrap engb-inl-8">
          <table class="engb-table engb-table-wide">
            <thead>
              <tr>
                <th>编码</th>
                <th>指标</th>
                <th>计算公式</th>
                <th>目标值</th>
                <th class="engb-num">实际值</th>
                <th class="engb-num">权重</th>
                <th class="engb-num">得分</th>
                <th>等级</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ind in catalog?.indicators ?? []" :key="ind.code">
                <td class="engb-mono">{{ ind.code }}</td>
                <td class="engb-cell-main">{{ ind.name }}</td>
                <td>{{ ind.formula }}</td>
                <td>{{ ind.target }}</td>
                <td class="engb-num engb-strong">{{ ind.actual }}{{ ind.unit }}</td>
                <td class="engb-num">{{ ind.weight }}</td>
                <td class="engb-num">{{ ind.score }}</td>
                <td>
                  <span class="engb-tag" :class="gradeCls(ind.level)">{{ ind.level }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <p class="engb-sec-sub engb-inl-8">
        口径提示：目录指标为专项审计年度评价口径；本标杆看板中的单方造价、钢筋含量等为工程造价指标库演示值，二者来源与用途不同，不互相替代。
      </p>
    </section>
  </div>
</template>
