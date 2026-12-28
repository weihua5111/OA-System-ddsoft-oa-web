<script setup lang="ts">
// 20261227：L1 工程审计标杆 —— 竣工结算审核。
// 送审—审定—核减台账（按筛选导出 CSV）、核减率排行、审减原因分类、争议事项、委外协审质量评价与复核抽检。
import { computed, ref } from 'vue';
import { NButton, NSelect } from 'naive-ui';
import { toastOk } from '../../../feedback';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import {
  ENG_DISPUTES,
  ENG_RECHECK_SAMPLES,
  ENG_REDUCTION_REASONS,
  ENG_REVIEWER_QUALITY,
  type EngDispute,
  type EngSettleRow,
  buildSettleRows,
  fmtWan,
  pctText,
  sumCost
} from './eng-data';

defineOptions({ name: 'EngSettlement' });

const allRows = buildSettleRows();
const totals = computed(() => sumCost(allRows));

const keyword = ref('');
const orgFilter = ref<string>('ALL');

const orgOptions = [
  { label: '全部审价机构', value: 'ALL' },
  ...Array.from(new Set(allRows.map(r => r.reviewerOrg))).map(o => ({ label: o, value: o }))
];

const filteredRows = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  return allRows.filter(r => {
    if (orgFilter.value !== 'ALL' && r.reviewerOrg !== orgFilter.value) return false;
    if (text && ![r.name, r.code, r.reviewerOrg, r.category].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const rateRank = computed(() => [...allRows].sort((a, b) => b.reductionRate - a.reductionRate));
const rankMax = computed(() => Math.max(...rateRank.value.map(r => r.reductionRate)));
const reasonMax = computed(() => Math.max(...ENG_REDUCTION_REASONS.map(r => r.amountWan)));
const reasonTotal = computed(() => ENG_REDUCTION_REASONS.reduce((s, r) => s + r.amountWan, 0));

function disputeMeta(status: EngDispute['status']): { text: string; cls: string } {
  if (status === 'SETTLED') return { text: '已达成', cls: 'engb-tag-ok' };
  if (status === 'NEGOTIATING') return { text: '协商中', cls: 'engb-tag-mid' };
  if (status === 'HOLD') return { text: '暂缓', cls: 'engb-tag-muted' };
  return { text: '待核查', cls: 'engb-tag-high' };
}

function gradeCls(grade: string): string {
  if (grade === 'A') return 'engb-tag-ok';
  if (grade === 'B') return 'engb-tag-primary';
  return 'engb-tag-high';
}

function rateBarCls(rate: number): string {
  if (rate >= 6.5) return 'engb-bar-error';
  if (rate >= 4.5) return 'engb-bar-warning';
  return 'engb-bar-success';
}

function exportLedgerCsv(): void {
  if (!filteredRows.value.length) {
    toastOk('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `工程结算审核台账-${fileStamp()}.csv`,
    [
      { title: '项目编号', key: 'code' },
      { title: '项目名称', key: 'name' },
      { title: '工程类别', key: 'category' },
      { title: '送审金额(万元)', key: 'submittedWan' },
      { title: '审定金额(万元)', key: 'approvedWan' },
      { title: '核减金额(万元)', key: 'reductionWan' },
      { title: '核减率(%)', render: (r: EngSettleRow) => r.reductionRate },
      { title: '审价机构', key: 'reviewerOrg' },
      { title: '审价模式', render: (r: EngSettleRow) => (r.reviewMode === 'OUT' ? '委外' : '自审') },
      { title: '初审审定(万元)', key: 'initialApprovedWan' },
      { title: '复核差异(万元)', key: 'recheckDiffWan' },
      { title: '质量评分', key: 'qualityScore' },
      { title: '复核抽检', render: (r: EngSettleRow) => (r.recheckSampled ? '是' : '否') }
    ],
    filteredRows.value
  );
  toastOk(`已按当前筛选导出 ${filteredRows.value.length} 个项目结算台账（CSV）`);
}
</script>

<template>
  <section id="engb-settle" class="engb-card">
    <header class="engb-sec-head">
      <div>
        <h2 class="engb-sec-title">竣工结算审核 · 送审—审定—核减台账</h2>
        <p class="engb-sec-sub">
          核减金额 = 送审结算 − 审定结算（结算审核口径）；委外初审与审计复核差异单独列示，支撑外协质量评价。
        </p>
      </div>
      <div class="engb-sec-extra">
        <NButton size="small" type="primary" @click="exportLedgerCsv">导出台账 CSV（按筛选全量）</NButton>
      </div>
    </header>

    <div class="engb-grid engb-grid-4 engb-inl-16">
      <div class="engb-kpi">
        <span class="engb-kpi-num">{{ fmtWan(totals.submittedWan) }}</span>
        <span class="engb-kpi-label">送审结算合计（万元）</span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num engb-num-success">{{ fmtWan(totals.approvedWan) }}</span>
        <span class="engb-kpi-label">审定结算合计（万元）</span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num engb-num-error">{{ fmtWan(totals.reductionWan) }}</span>
        <span class="engb-kpi-label">累计核减（万元）</span>
        <span class="engb-kpi-sub">结算审核口径</span>
      </div>
      <div class="engb-kpi">
        <span class="engb-kpi-num engb-num-warning">{{ pctText(totals.reductionRate) }}</span>
        <span class="engb-kpi-label">综合核减率</span>
        <span class="engb-kpi-sub">核减率区间 2.68%–7.02%</span>
      </div>
    </div>

    <div class="engb-grid engb-grid-2 engb-inl-1">
      <div class="engb-block">
        <label>项目核减率排行（%）</label>
        <div class="engb-table-wrap">
          <table class="engb-table">
            <tbody>
              <tr v-for="r in rateRank" :key="r.id">
                <td class="engb-inl-22">
                  <span class="engb-cell-main">{{ r.name }}</span>
                  <span class="engb-cell-sub engb-mono">{{ r.code }}</span>
                </td>
                <td>
                  <div class="engb-bar">
                    <i
                      :class="rateBarCls(r.reductionRate)"
                      :style="{ width: `${(r.reductionRate / rankMax) * 100}%` }"
                    />
                  </div>
                </td>
                <td class="engb-num engb-strong engb-inl-23">{{ pctText(r.reductionRate) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="engb-block">
        <label>审减原因分类（合计 {{ fmtWan(reasonTotal) }} 万元 / 105 项）</label>
        <div class="engb-table-wrap">
          <table class="engb-table">
            <tbody>
              <tr v-for="r in ENG_REDUCTION_REASONS" :key="r.id">
                <td class="engb-inl-24">
                  <span class="engb-cell-main">{{ r.category }}</span>
                  <span class="engb-cell-sub">{{ r.count }} 项</span>
                </td>
                <td>
                  <div class="engb-bar">
                    <i class="engb-bar-warning" :style="{ width: `${(r.amountWan / reasonMax) * 100}%` }" />
                  </div>
                  <span class="engb-cell-sub">{{ r.note }}</span>
                </td>
                <td class="engb-num engb-strong engb-inl-25">{{ fmtWan(r.amountWan) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="engb-toolbar">
      <NSelect v-model:value="orgFilter" class="engb-inl-26" size="small" :options="orgOptions" />
      <input
        v-model="keyword"
        class="engb-filter-input engb-inl-27"
        type="text"
        placeholder="项目名称 / 编号 / 机构 / 类别"
      />
      <span class="engb-toolbar-spacer" />
      <span class="engb-chip">
        筛选结果
        <b>{{ filteredRows.length }}</b>
        个项目
      </span>
    </div>

    <div class="engb-table-wrap engb-inl-28">
      <table class="engb-table engb-table-wide">
        <thead>
          <tr>
            <th>项目</th>
            <th class="engb-num">送审</th>
            <th class="engb-num">审定</th>
            <th class="engb-num">核减</th>
            <th class="engb-inl-29">核减率</th>
            <th>审价机构 / 模式</th>
            <th class="engb-num">初审审定</th>
            <th class="engb-num">复核差异</th>
            <th class="engb-num">质量分</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in filteredRows" :key="r.id">
            <td>
              <span class="engb-cell-main">{{ r.name }}</span>
              <span class="engb-cell-sub engb-mono">{{ r.code }} · {{ r.category }}</span>
            </td>
            <td class="engb-num">{{ fmtWan(r.submittedWan) }}</td>
            <td class="engb-num">{{ fmtWan(r.approvedWan) }}</td>
            <td class="engb-num engb-strong engb-inl-30">{{ fmtWan(r.reductionWan) }}</td>
            <td>
              <div class="engb-bar">
                <i :class="rateBarCls(r.reductionRate)" :style="{ width: `${(r.reductionRate / rankMax) * 100}%` }" />
              </div>
              <span class="engb-cell-sub engb-num">{{ pctText(r.reductionRate) }}</span>
            </td>
            <td>
              <span class="engb-cell-main">{{ r.reviewerOrg }}</span>
              <span class="engb-cell-sub">
                {{ r.reviewMode === 'OUT' ? '委外审' : '审计部自审' }}{{ r.recheckSampled ? ' · 已复核抽检' : '' }}
              </span>
            </td>
            <td class="engb-num">{{ fmtWan(r.initialApprovedWan) }}</td>
            <td class="engb-num">{{ fmtWan(r.recheckDiffWan) }}</td>
            <td class="engb-num">
              <span
                class="engb-tag"
                :class="
                  r.qualityScore >= 85 ? 'engb-tag-ok' : r.qualityScore >= 78 ? 'engb-tag-primary' : 'engb-tag-high'
                "
              >
                {{ r.qualityScore }}
              </span>
            </td>
          </tr>
          <tr v-if="!filteredRows.length">
            <td colspan="9" class="engb-empty">当前筛选条件下无结算台账记录。</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="engb-grid engb-grid-2 engb-inl-28">
      <div class="engb-block">
        <label>争议事项台账（{{ ENG_DISPUTES.length }} 项）</label>
        <div class="engb-table-wrap">
          <table class="engb-table engb-table-wide">
            <thead>
              <tr>
                <th>项目 / 事项</th>
                <th class="engb-num">主张金额</th>
                <th>审计初步意见</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in ENG_DISPUTES" :key="d.id">
                <td>
                  <span class="engb-cell-main">{{ d.matter }}</span>
                  <span class="engb-cell-sub">{{ d.projectName }}</span>
                  <span class="engb-cell-sub">依据：{{ d.basis }}</span>
                </td>
                <td class="engb-num engb-strong">{{ fmtWan(d.claimWan) }}</td>
                <td>{{ d.auditOpinion }}</td>
                <td>
                  <span class="engb-tag" :class="disputeMeta(d.status).cls">{{ disputeMeta(d.status).text }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="engb-block">
        <label>委外协审机构质量评价</label>
        <div class="engb-table-wrap">
          <table class="engb-table engb-table-wide">
            <thead>
              <tr>
                <th>机构</th>
                <th class="engb-num">送审</th>
                <th class="engb-num">初审率</th>
                <th class="engb-num">复审差异</th>
                <th class="engb-num">评分</th>
                <th>等级</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="q in ENG_REVIEWER_QUALITY" :key="q.id">
                <td>
                  <span class="engb-cell-main">{{ q.org }}</span>
                  <span class="engb-cell-sub">
                    {{ q.mode === 'OUT' ? '委外' : '自审' }} · {{ q.projectCount }} 个项目 · 抽检 {{ q.sampleRate }}%
                  </span>
                  <span class="engb-cell-sub">{{ q.issue }}</span>
                </td>
                <td class="engb-num">{{ fmtWan(q.submittedWan) }}</td>
                <td class="engb-num">{{ q.initialReductionRate }}%</td>
                <td class="engb-num" :style="{ color: q.recheckDiffRate >= 1.5 ? 'var(--pv-error)' : 'inherit' }">
                  {{ q.recheckDiffRate }}%
                </td>
                <td class="engb-num engb-strong">{{ q.score }}</td>
                <td>
                  <span class="engb-tag" :class="gradeCls(q.grade)">{{ q.grade }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="engb-block">
      <label>委外审复核抽检记录（审计组复审）</label>
      <div class="engb-table-wrap">
        <table class="engb-table engb-table-wide">
          <thead>
            <tr>
              <th>抽检编号</th>
              <th>审价机构</th>
              <th>项目</th>
              <th class="engb-num">初审审定</th>
              <th class="engb-num">复核审定</th>
              <th class="engb-num">复核差异</th>
              <th>复核结论</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in ENG_RECHECK_SAMPLES" :key="s.id">
              <td class="engb-mono">{{ s.id }}</td>
              <td>{{ s.org }}</td>
              <td>{{ s.projectName }}</td>
              <td class="engb-num">{{ fmtWan(s.initialWan) }}</td>
              <td class="engb-num">{{ fmtWan(s.recheckWan) }}</td>
              <td class="engb-num" :style="{ color: s.diffWan > 0 ? 'var(--pv-error)' : 'inherit' }">
                {{ fmtWan(s.diffWan) }}
              </td>
              <td>{{ s.conclusion }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="engb-disclosure engb-disclosure-info engb-inl-21">
      <span>ℹ</span>
      <span>
        本模块为前端演示数据；核减率、复审差异率均由本页数据实时计算（rateOf），正式审计以结算书、审核底稿与复审记录为准。
        筛选仅作用于台账 CSV 导出与表内展示，不修改任何业务数据。
      </span>
    </div>
  </section>
</template>
