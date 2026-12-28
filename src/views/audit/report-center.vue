<script setup lang="ts">
// 报告中心统一汇总口径：数字来自演示态源记录台账，逐项列出可回溯模块与责任字段，
// 避免同一指标在不同报告中口径漂移或脱离责任主体。
import { defineAsyncComponent } from 'vue';
import AuditHubTabs, { type AuditHubTab } from './components/AuditHubTabs.vue';

const tabs: AuditHubTab[] = [
  {
    key: 'evaluation',
    label: '内控评价报告',
    component: defineAsyncComponent(() => import('./evaluation/report.vue'))
  },
  { key: 'risk', label: '全面风险报告', component: defineAsyncComponent(() => import('./erm/report.vue')) },
  { key: 'grc-risk', label: '风险专项报告', component: defineAsyncComponent(() => import('./grc/risk-report.vue')) },
  { key: 'grc', label: 'GRC 综合报告', component: defineAsyncComponent(() => import('./grc/report.vue')) },
  { key: 'audit', label: '审计报告', component: defineAsyncComponent(() => import('./report/list.vue')) },
  { key: 'warning', label: '预警报告', component: defineAsyncComponent(() => import('./warn/report.vue')) },
  { key: 'compliance', label: '合规报告', component: defineAsyncComponent(() => import('./compliance/report.vue')) },
  { key: 'assurance', label: '综合监督报告', component: defineAsyncComponent(() => import('./assurance/report.vue')) }
];

interface SourceSpec {
  tab: string;
  module: string;
  owner: string;
}

const sourceSpecs: SourceSpec[] = [
  {
    tab: '内控评价报告',
    module: '内控评价报告主档，缺陷台账 / 控制测试 / CSA 明细',
    owner: 'reviewer（复核人）、issuedBy（签发人）'
  },
  { tab: '全面风险报告', module: '全面风险管理报告台账', owner: 'compiler（编制人）' },
  { tab: '风险专项报告', module: '风险专项报告台账与重点风险清单', owner: '报告编号与期次记录，未单列责任人字段' },
  { tab: 'GRC 综合报告', module: 'GRC 综合评价报告台账（五域评分与摘要）', owner: '生成留痕 generatedAt，未单列责任人字段' },
  { tab: '审计报告', module: '审计报告与发现清单', owner: 'author（报告编制人）' },
  { tab: '预警报告', module: '预警报告与订阅台账', owner: 'publisher（发布人）' },
  { tab: '合规报告', module: '合规报告台账与关键指标', owner: 'dept（编制部门）' },
  { tab: '综合监督报告', module: '综合监督报告台账与数据块', owner: 'owner（责任人）、ownerDept（责任部门）' }
];
</script>

<template>
  <div class="report-center">
    <div class="trace-bar">
      <div class="tb-title">口径与溯源</div>
      <p class="tb-desc">
        各页签汇总数字均来自演示态源记录台账，可通过报告内「查看源记录」逐项回溯至明细与责任字段；筛选与分页变化时口径随源记录同步变化。
      </p>
      <ul class="tb-list">
        <li v-for="spec in sourceSpecs" :key="spec.tab" class="tb-item">
          <span class="tb-tab">{{ spec.tab }}</span>
          <span class="tb-module">源记录：{{ spec.module }}</span>
          <span class="tb-owner">责任口径：{{ spec.owner }}</span>
        </li>
      </ul>
    </div>
    <AuditHubTabs :tabs="tabs" default-tab="evaluation" />
  </div>
</template>

<style scoped>
.report-center {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.trace-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.tb-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tb-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.tb-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 4px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tb-item {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.tb-tab {
  color: var(--pv-text);
  font-weight: 600;
}
.tb-module,
.tb-owner {
  color: var(--pv-muted);
}
</style>
