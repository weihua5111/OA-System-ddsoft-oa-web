<script setup lang="ts">
// 20261227：投资后评价 L1 —— 商誉与长期股权投资减值预警模型（规则命中明细 + 证据 + 建议程序）。
import { computed, ref } from 'vue';
import { NModal, NTag } from 'naive-ui';
import { INV_RISK_MAP, type InvImpairmentHit, type InvImpairmentRule, type InvProject } from '../inv-bench-data';

const props = defineProps<{
  hits: InvImpairmentHit[];
  rules: InvImpairmentRule[];
  projects: InvProject[];
}>();

const activeRule = ref<string>('ALL');
const selected = ref<InvImpairmentHit | null>(null);
const show = ref(false);

const projectMap = computed(() => new Map(props.projects.map(p => [p.id, p])));

const ruleStats = computed(() =>
  props.rules.map(r => ({
    rule: r,
    count: props.hits.filter(h => h.ruleCode === r.code).length,
    issueWan: props.hits.filter(h => h.ruleCode === r.code).reduce((s, h) => s + h.issueWan, 0)
  }))
);

const shownHits = computed(() =>
  activeRule.value === 'ALL' ? props.hits : props.hits.filter(h => h.ruleCode === activeRule.value)
);

function projectName(id: string): string {
  const p = projectMap.value.get(id);
  return p ? `${p.code} ${p.name}` : id;
}
function fmtWan(v: number): string {
  return v.toLocaleString('zh-CN');
}
function open(h: InvImpairmentHit): void {
  selected.value = h;
  show.value = true;
}
function levelType(level: string): 'error' | 'warning' {
  return level === 'HIGH' ? 'error' : 'warning';
}
</script>

<template>
  <section id="ib-impair" class="ib-card">
    <div class="ib-card-hd">
      <div>
        <h3 class="ib-card-title">⑤ 商誉与减值预警模型（专属风险识别）</h3>
        <div class="ib-card-sub">
          五类规则覆盖业绩承诺未达标、商誉/长投减值迹象、连续亏损、分红不达预期与效益低于基准；点击规则卡可筛选命中明细，点击行查看证据与建议程序。
          <b>金额口径：</b>
          「项目涉及金额」为投资成本/资产账面口径，「问题/减值金额」为规则测算口径，各规则可能重叠，不做简单加总。
        </div>
      </div>
    </div>

    <div class="ib-kpi-row ib-kpi-row-220">
      <button
        v-for="rs in ruleStats"
        :key="rs.rule.code"
        type="button"
        class="ib-kpi ib-kpi-rule-btn"
        :style="{ borderColor: activeRule === rs.rule.code ? 'var(--pv-primary, #2080f0)' : undefined }"
        @click="activeRule = activeRule === rs.rule.code ? 'ALL' : rs.rule.code"
      >
        <span class="ib-kpi-label">
          <span class="ib-tag ib-mr-6" :class="rs.rule.level === 'HIGH' ? 'ib-tag-error' : 'ib-tag-warning'">
            {{ rs.rule.code }}
          </span>
          {{ rs.rule.name }}
        </span>
        <span class="ib-kpi-num ib-fs-18">{{ rs.count }} 条命中</span>
        <span class="ib-kpi-sub">测算问题/减值 {{ fmtWan(rs.issueWan) }} 万元 · {{ INV_RISK_MAP[rs.rule.level] }}</span>
      </button>
    </div>

    <div class="ib-table-scroll">
      <table class="ib-table">
        <thead>
          <tr>
            <th>命中项目 / 事项</th>
            <th>规则</th>
            <th>级别</th>
            <th class="ib-num">项目涉及金额(万元)</th>
            <th class="ib-num">问题/减值金额(万元)</th>
            <th>命中日期</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="h in shownHits" :key="h.id" class="ib-row-click" @click="open(h)">
            <td class="ib-minw-260">
              <div class="ib-strong">{{ projectName(h.projectId) }}</div>
              <div class="ib-muted ib-mt-2">{{ h.title }}</div>
            </td>
            <td class="ib-nowrap">
              <span class="ib-tag ib-tag-info">{{ h.ruleCode }}</span>
              <div class="ib-muted ib-mt-3">{{ h.ruleName }}</div>
            </td>
            <td>
              <NTag size="small" :bordered="false" :type="levelType(h.level)">{{ INV_RISK_MAP[h.level] }}</NTag>
            </td>
            <td class="ib-num">{{ fmtWan(h.exposureWan) }}</td>
            <td class="ib-num" :class="h.issueWan > 0 ? 'ib-danger-text' : 'ib-muted'">
              {{ h.issueWan > 0 ? fmtWan(h.issueWan) : '—' }}
            </td>
            <td class="ib-num">{{ h.hitDate }}</td>
            <td><span class="ib-tag ib-tag-default">查看证据/程序</span></td>
          </tr>
          <tr v-if="!shownHits.length">
            <td colspan="7" class="ib-empty">当前规则筛选下暂无命中</td>
          </tr>
        </tbody>
      </table>
    </div>

    <NModal v-model:show="show" preset="card" title="预警命中详情与建议审计程序" class="ib-modal-w-680">
      <div v-if="selected" class="ib-modal-detail">
        <div class="ib-kv">
          <label>命中编号</label>
          <span>{{ selected.id }}</span>
          <label>项目</label>
          <span class="ib-strong">{{ projectName(selected.projectId) }}</span>
          <label>规则</label>
          <span>{{ selected.ruleCode }} {{ selected.ruleName }}（{{ INV_RISK_MAP[selected.level] }}）</span>
          <label>金额口径</label>
          <span>
            项目涉及金额 {{ fmtWan(selected.exposureWan) }} 万元；问题/减值金额
            {{ selected.issueWan > 0 ? `${fmtWan(selected.issueWan)} 万元` : '不适用（规则类预警）' }}
          </span>
          <label>命中事项</label>
          <span>{{ selected.title }}</span>
          <label>证据</label>
          <span>{{ selected.evidence }}</span>
          <label>建议程序</label>
          <span>{{ selected.suggestion }}</span>
          <label>命中日期</label>
          <span>{{ selected.hitDate }}</span>
        </div>
      </div>
    </NModal>
  </section>
</template>
