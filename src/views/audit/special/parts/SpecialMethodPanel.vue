<script setup lang="ts">
// 20261227：专项审计 2.0 既有页「专业方法库」只读面板。
// 挂载于既有专项审计页 </AuditPage> 之前，仅经 special-catalog 读取方法链，不调 api、不做任何写操作。
import { computed, defineOptions } from 'vue';
import { NTabPane, NTabs, NTag } from 'naive-ui';
import { getSpecialType } from '../../demo/ext/special-catalog';
import {
  type RiskLevelLite,
  SPECIAL_PRIORITY_MAP,
  SPECIAL_RISK_LEVEL_MAP,
  type SpecialTrendDir
} from '../../demo/ext/special-expansion-types';

const props = defineProps<{ typeKey: string }>();

defineOptions({ name: 'SpecialMethodPanel' });

const def = computed(() => getSpecialType(props.typeKey));

const stats = computed(() => {
  const d = def.value;
  if (!d) return [];
  return [
    { label: '审计依据', value: d.basis.length },
    { label: '重点风险', value: d.risks.length },
    { label: '审计程序', value: d.programs.length },
    { label: '评价指标', value: d.indicators.length },
    { label: '定性库', value: d.questions.length },
    { label: '数据模型', value: d.models.length },
    { label: '底稿模板', value: d.templates.length }
  ];
});

function riskTagType(level: RiskLevelLite): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function gradeType(grade: string): 'error' | 'warning' | 'info' | 'success' {
  if (grade === 'A') return 'success';
  if (grade === 'B') return 'info';
  if (grade === 'C') return 'warning';
  return 'error';
}

function trendText(trend: SpecialTrendDir): string {
  if (trend === 'UP') return '↑ 上升';
  if (trend === 'DOWN') return '↓ 下降';
  return '→ 持平';
}

function fmtWan(n: number): string {
  return (Number(n) || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}
</script>

<template>
  <section v-if="def" class="card method-panel">
    <header class="mp-head">
      <div class="mp-title-wrap">
        <h2 class="mp-title">
          专业方法库 · {{ def.name }}
          <span class="mono mp-code">{{ def.code }}</span>
        </h2>
        <p class="mp-sub">{{ def.tagline }}</p>
      </div>
      <div class="mp-head-right">
        <NTag size="small" :bordered="false" type="info">{{ SPECIAL_PRIORITY_MAP[def.priority] }}</NTag>
        <div class="mp-stats">
          <span v-for="s in stats" :key="s.label" class="mp-stat">
            <b class="num">{{ s.value }}</b>
            {{ s.label }}
          </span>
        </div>
      </div>
    </header>

    <NTabs type="line" size="small" display-directive="show">
      <!-- 审计依据 -->
      <NTabPane name="basis" :tab="`审计依据（${def.basis.length}）`">
        <div class="table-wrap">
          <table class="mp-table">
            <thead>
              <tr>
                <th style="width: 220px">名称</th>
                <th style="width: 240px">条款</th>
                <th>适用场景</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(b, i) in def.basis" :key="i">
                <td class="cell-main">{{ b.name }}</td>
                <td class="mono">{{ b.clause }}</td>
                <td class="muted">{{ b.usage }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </NTabPane>

      <!-- 重点风险 -->
      <NTabPane name="risks" :tab="`重点风险（${def.risks.length}）`">
        <div class="table-wrap">
          <table class="mp-table">
            <thead>
              <tr>
                <th style="width: 120px">风险领域</th>
                <th>风险描述</th>
                <th style="width: 64px">等级</th>
                <th>异常信号</th>
                <th style="width: 104px">程序代码</th>
                <th style="width: 86px">预警</th>
                <th style="width: 70px">命中</th>
                <th style="width: 100px">金额(万)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in def.risks" :key="i">
                <td class="cell-main">{{ r.area }}</td>
                <td>{{ r.risk }}</td>
                <td>
                  <NTag size="small" :bordered="false" :type="riskTagType(r.level)">
                    {{ SPECIAL_RISK_LEVEL_MAP[r.level] }}
                  </NTag>
                </td>
                <td class="muted">{{ r.signal }}</td>
                <td>
                  <span class="mono">{{ r.programCode }}</span>
                </td>
                <td>
                  <NTag size="small" :bordered="false" :type="r.alert ? 'error' : 'success'">
                    {{ r.alert ? '已预警' : '正常' }}
                  </NTag>
                </td>
                <td class="num">{{ r.hits }}</td>
                <td class="num">{{ fmtWan(r.amountWan) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </NTabPane>

      <!-- 审计程序模板 -->
      <NTabPane name="programs" :tab="`程序模板（${def.programs.length}）`">
        <div class="table-wrap">
          <table class="mp-table">
            <thead>
              <tr>
                <th style="width: 96px">代码</th>
                <th style="width: 170px">程序名称</th>
                <th style="width: 160px">应对风险</th>
                <th>执行方法</th>
                <th style="width: 150px">数据来源</th>
                <th style="width: 170px">抽样口径</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(p, i) in def.programs" :key="i">
                <td>
                  <span class="mono">{{ p.code }}</span>
                </td>
                <td class="cell-main">{{ p.name }}</td>
                <td class="muted">{{ p.risk }}</td>
                <td>{{ p.method }}</td>
                <td class="muted">{{ p.dataSource }}</td>
                <td class="muted">{{ p.sample }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </NTabPane>

      <!-- 评价指标 -->
      <NTabPane name="indicators" :tab="`评价指标（${def.indicators.length}）`">
        <div class="table-wrap">
          <table class="mp-table">
            <thead>
              <tr>
                <th style="width: 92px">代码</th>
                <th style="width: 150px">指标</th>
                <th>口径 / 公式</th>
                <th style="width: 110px">目标值</th>
                <th style="width: 110px">本期实际</th>
                <th style="width: 56px">单位</th>
                <th style="width: 60px">权重</th>
                <th style="width: 56px">得分</th>
                <th style="width: 56px">等级</th>
                <th style="width: 80px">趋势</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(it, i) in def.indicators" :key="i">
                <td>
                  <span class="mono">{{ it.code }}</span>
                </td>
                <td class="cell-main">{{ it.name }}</td>
                <td class="muted">{{ it.formula }}</td>
                <td>{{ it.target }}</td>
                <td>{{ it.actual }}</td>
                <td>{{ it.unit }}</td>
                <td class="num">{{ it.weight }}%</td>
                <td class="num strong">{{ it.score }}</td>
                <td>
                  <NTag size="small" :bordered="false" :type="gradeType(it.level)">{{ it.level }}</NTag>
                </td>
                <td class="muted">{{ trendText(it.trend) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </NTabPane>

      <!-- 常见问题定性 -->
      <NTabPane name="questions" :tab="`问题定性（${def.questions.length}）`">
        <div class="table-wrap">
          <table class="mp-table">
            <thead>
              <tr>
                <th style="width: 140px">问题类型</th>
                <th>常见表现</th>
                <th style="width: 210px">定性依据</th>
                <th style="width: 210px">处理口径</th>
                <th style="width: 72px">严重度</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(q, i) in def.questions" :key="i">
                <td class="cell-main">{{ q.type }}</td>
                <td>{{ q.symptom }}</td>
                <td class="muted">{{ q.basis }}</td>
                <td class="muted">{{ q.handling }}</td>
                <td>
                  <NTag size="small" :bordered="false" :type="riskTagType(q.severity)">
                    {{ SPECIAL_RISK_LEVEL_MAP[q.severity] }}
                  </NTag>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </NTabPane>

      <!-- 数据模型 -->
      <NTabPane name="models" :tab="`数据模型（${def.models.length}）`">
        <div class="table-wrap">
          <table class="mp-table">
            <thead>
              <tr>
                <th style="width: 170px">模型名称</th>
                <th>规则逻辑</th>
                <th style="width: 170px">数据源</th>
                <th style="width: 80px">命中数</th>
                <th style="width: 110px">金额(万)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(m, i) in def.models" :key="i">
                <td class="cell-main">{{ m.name }}</td>
                <td>{{ m.logic }}</td>
                <td class="muted">{{ m.source }}</td>
                <td class="num">{{ m.hits }}</td>
                <td class="num">{{ fmtWan(m.amountWan) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </NTabPane>

      <!-- 底稿模板 -->
      <NTabPane name="templates" :tab="`底稿模板（${def.templates.length}）`">
        <div class="table-wrap">
          <table class="mp-table">
            <thead>
              <tr>
                <th>模板名称</th>
                <th style="width: 180px">所属阶段</th>
                <th style="width: 100px">是否必做</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(t, i) in def.templates" :key="i">
                <td class="cell-main">{{ t.name }}</td>
                <td>{{ t.phase }}</td>
                <td>
                  <NTag size="small" :bordered="false" :type="t.required ? 'error' : 'default'">
                    {{ t.required ? '必做' : '选做' }}
                  </NTag>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </NTabPane>
    </NTabs>
  </section>
</template>

<style scoped>
.method-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 14px 16px 10px;
  min-width: 0;
}
.mp-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.mp-title-wrap {
  min-width: 0;
}
.mp-title {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.mp-code {
  font-size: 11px;
  font-weight: 400;
  color: var(--pv-muted);
}
.mp-sub {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.mp-head-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.mp-stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}
.mp-stat {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 3px 9px;
  font-size: 11px;
  color: var(--pv-muted);
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  white-space: nowrap;
}
.mp-stat b {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  margin-bottom: 10px;
}
.mp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  min-width: 720px;
}
.mp-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
  border-bottom: 1px solid var(--pv-border-soft);
}
.mp-table td {
  padding: 8px 10px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: top;
  line-height: 1.6;
}
.mp-table tbody tr:last-child td {
  border-bottom: 0;
}
.mp-table .cell-main {
  color: var(--pv-text);
  font-weight: 500;
}
.mp-table .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.mp-table .num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.mp-table .strong {
  font-weight: 600;
  color: var(--pv-text);
}
.mp-table .muted {
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .mp-head-right {
    align-items: flex-start;
  }
  .mp-stats {
    justify-content: flex-start;
  }
}
</style>
