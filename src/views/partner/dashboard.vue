<script setup lang="ts">
// 20261113-chenweihua：伙伴管理工作台（演示首页，决策 D4 临时演示层）。
// 20261115-chenweihua：KPI 卡区与列表区已各自抽成组件，本页只留页头、图表区与编排。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { db, stats } from './demo/store';
import { gradeLabel, palette, roleLabel } from './demo/theme';
import PvChart from './components/PvChart.vue';
import PvDashboardKpis from './components/PvDashboardKpis.vue';
import PvDashboardLists from './components/PvDashboardLists.vue';

// 20261114-chenweihua：文件名 dashboard.vue 只有单个词，组件名须多词（vue/multi-word-component-names）；
// 与 dashboard/index.vue 的 PartnerDashboard 区分开，避免同名组件混淆。
defineOptions({ name: 'PartnerDashboardHome' });

const router = useRouter();
const s = stats;

const roleDist = computed(() => {
  const keys = ['supplier', 'dealer', 'service', 'agent', 'isv', 'outsourcer', 'strategic'];
  return keys
    .map(k => ({ label: roleLabel[k], value: db.partners.filter(p => p.roles.some(r => r.type === k)).length }))
    .filter(d => d.value > 0);
});
const gradeDist = computed(() => {
  const keys = ['A', 'B', 'C', 'D', 'E'];
  const colors = ['#C8912A', palette.teal, palette.blue, palette.amber, palette.red];
  return keys.map((k, i) => ({
    label: gradeLabel[k],
    value: db.partners.flatMap(p => p.roles).filter(r => r.grade === k).length,
    color: colors[i]
  }));
});
const funnel = computed(() => {
  const a = db.admissions;
  return [
    { label: '申请提交', value: a.length },
    { label: '资质初审', value: a.filter(x => x.status !== 'draft').length },
    { label: '审核通过', value: a.filter(x => x.status === 'approved').length },
    { label: '正式建档', value: db.partners.filter(p => p.status === 'qualified').length }
  ];
});
const trend = computed(() =>
  [6, 9, 7, 12, 10, 15, 13, 18, 16, 21, 19, s.value.total].map((v, i) => ({ label: `${i + 1}月`, value: v }))
);
</script>

<template>
  <div class="dash">
    <div class="page-head">
      <div class="page-head-text">
        <h2>工作台</h2>
        <span class="page-date">
          今天是
          {{
            new Date().toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long'
            })
          }}
        </span>
      </div>
      <div class="page-actions">
        <button class="btn" @click="router.push('/partner/admission')">准入审核 ({{ s.pending }})</button>
        <button class="btn btn-primary" @click="router.push('/partner/list')">伙伴档案</button>
      </div>
    </div>

    <!-- 20261115-chenweihua：KPI 卡区已抽成组件。 -->
    <PvDashboardKpis />

    <section class="chart-grid">
      <div class="panel panel-wide">
        <div class="panel-head">
          <h3>伙伴增长趋势</h3>
          <span class="panel-extra">累计建档 {{ s.total }} 家</span>
        </div>
        <PvChart type="line" :data="trend" :height="220" />
      </div>
      <div class="panel">
        <div class="panel-head"><h3>角色结构</h3></div>
        <PvChart type="donut" :data="roleDist" :height="220" unit="家" />
      </div>
    </section>

    <section class="chart-grid-2">
      <div class="panel">
        <div class="panel-head"><h3>分级分布</h3></div>
        <PvChart type="bars" :data="gradeDist" :height="180" unit="" />
      </div>
      <div class="panel">
        <div class="panel-head"><h3>准入漏斗</h3></div>
        <PvChart type="funnel" :data="funnel" :height="180" />
      </div>
    </section>

    <!-- 20261115-chenweihua：列表区（资质预警 / 待办准入 / 高风险 / 最近动态）已抽成组件。 -->
    <PvDashboardLists />
  </div>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ===== 页面头部 ===== */
.page-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
/*
  20261113-chenweihua：标题与日期并到一行（h2 默认块级会把日期挤到次行），
  与各子页 PvPage 的单行页头一致，省出一行首屏高度。
*/
.page-head-text {
  display: flex;
  gap: 10px;
  align-items: baseline;
  min-width: 0;
}
.page-head-text h2 {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.page-date {
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.page-actions {
  display: flex;
  gap: 8px;
}

.btn {
  background: var(--pv-surface);
  color: var(--pv-text);
  border: 1px solid var(--pv-border);
  padding: 6px 16px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;
}
.btn:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.btn-primary {
  background: var(--pv-primary);
  color: #fff;
  border-color: var(--pv-primary);
}
.btn-primary:hover {
  opacity: 0.9;
  color: #fff;
}

/* ===== 图表区 ===== */
.chart-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
}
.chart-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.list-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 6px;
  padding: 20px;
  transition: box-shadow 0.2s;
}
.panel:hover {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
