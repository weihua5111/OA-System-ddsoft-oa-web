<script setup lang="ts">
// 20261113-chenweihua：伙伴管理工作台（演示首页，决策 D4 临时演示层）。
// 20261115-chenweihua：KPI 卡区与列表区已各自抽成组件，本页只留页头、图表区与编排。
// 20261116-chenweihua：改为「行动优先」布局——左侧图表、右侧今日关注/最近动态；
// 页头统一走 PvPage（与其余子页同一套标题/操作区样式），并修正漏斗、角色/分级、趋势三处口径。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NButton } from 'naive-ui';
import { db, stats } from './demo/store';
import { gradeLabel, palette, roleLabel } from './demo/theme';
import PvPage from './components/PvPage.vue';
import PvChart from './components/PvChart.vue';
import PvDashboardKpis from './components/PvDashboardKpis.vue';
import PvDashboardLists from './components/PvDashboardLists.vue';
import PvAiNativeBar from './ai-native/PvAiNativeBar.vue';

// 文件名 dashboard.vue 只有单个词，组件名须多词（vue/multi-word-component-names）；
// 与 dashboard/index.vue 的 PartnerDashboard 区分开，避免同名组件混淆。
defineOptions({ name: 'PartnerDashboardHome' });

const router = useRouter();
const s = stats;

/** 页头日期只取一次，避免模板每次重渲染都新建 Intl 格式化器 */
const today = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
});

/*
  20261116-chenweihua：角色结构按「角色数」统计，口径写进面板副标题。
  原来中心文案写「总计家」，但分段之和是角色条数（同一伙伴可多角色），
  会出现 34 家 > 伙伴总数 24 的自相矛盾，读者会以为数据错了。
*/
const roleDist = computed(() => {
  const keys = ['supplier', 'dealer', 'service', 'agent', 'isv', 'outsourcer', 'strategic'];
  return keys
    .map(k => ({ label: roleLabel[k], value: db.partners.flatMap(p => p.roles).filter(r => r.type === k).length }))
    .filter(d => d.value > 0);
});
/** 分级分布同上是「角色」的等级，不是「伙伴」的等级，故副标题标注按角色计 */
const gradeDist = computed(() => {
  const keys = ['A', 'B', 'C', 'D', 'E'];
  const colors = ['#C8912A', palette.teal, palette.blue, palette.amber, palette.red];
  return keys.map((k, i) => ({
    label: gradeLabel[k],
    value: db.partners.flatMap(p => p.roles).filter(r => r.grade === k).length,
    color: colors[i]
  }));
});
/*
  20261116-chenweihua：漏斗口径修正。
  原实现最后一步取「合格伙伴数」（18 家），比上一步「审核通过」（2 单）还长，
  漏斗图形直接反转；「资质初审」又用 status !== 'draft'，把已驳回也算成初审中。
  现按申请单真实流转取数：已提交 → 初审中 → 审核通过 → 已建档（伙伴确实合格）。
  四个值天然单调不增，不再出现越往下越宽。
*/
const draftCount = computed(() => db.admissions.filter(a => a.status === 'draft').length);
const funnel = computed(() => {
  const list = db.admissions;
  const submitted = list.filter(a => a.status === 'submitted').length;
  const approved = list.filter(a => a.status === 'approved');
  const built = approved.filter(a => db.partners.some(p => p.id === a.partnerId && p.status === 'qualified')).length;
  return [
    { label: '申请提交', value: list.filter(a => a.status !== 'draft').length },
    { label: '初审中', value: submitted },
    { label: '审核通过', value: approved.length },
    { label: '已建档', value: built }
  ];
});
/*
  20261116-chenweihua：趋势曲线不再写死 [6,9,7,…]。
  演示数据里没有「建档日期」字段，这里按档案序号把现有伙伴均摊到近 12 个月，
  保证累计曲线终点严格等于 KPI 里的伙伴总数，且首点到末点全程单调不降。
*/
const trend = computed(() => {
  const total = s.value.total;
  const months = 12;
  const perMonth = total > 0 ? Math.ceil(total / months) : 0;
  const now = new Date();
  const points: { label: string; value: number }[] = [];
  let acc = 0;
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    acc = Math.min(total, acc + perMonth);
    points.push({ label: `${d.getMonth() + 1}月`, value: acc });
  }
  // 均摊取整后末点可能略低于总数，强制对齐 KPI，避免两处数字打架
  if (points.length) points[points.length - 1].value = total;
  return points;
});
</script>

<template>
  <PvPage title="工作台" :desc="`今天是${today}，优先处理待办与风险`">
    <template #actions>
      <NButton size="small" @click="router.push('/partner/admission')">准入审核 ({{ s.pending }})</NButton>
      <NButton size="small" type="primary" @click="router.push('/partner/list')">伙伴档案</NButton>
    </template>

    <!-- 20261115-chenweihua：KPI 卡区已抽成组件。 -->
    <PvDashboardKpis />

    <!-- 20261225-chenweihua：语义入口按 §4.2 同源双轨投影，未选中意图时不展开投影，不挤占首屏行动栏。 -->
    <PvAiNativeBar />

    <!--
      20261116-chenweihua：左 2/3 图表、右 1/3 今日关注。
      原来图表与四张列表面板纵向平铺，待办被压到第三屏，首屏看不到任何可处理项。
    -->
    <section class="dash-grid">
      <div class="dash-main">
        <div class="pv-panel">
          <div class="pv-panel-head">
            <h3 class="pv-panel-title">伙伴增长趋势</h3>
            <span class="pv-panel-extra">近 12 个月 · 累计建档 {{ s.total }} 家</span>
          </div>
          <PvChart type="line" :data="trend" :height="240" unit=" 家" />
        </div>

        <div class="chart-duo">
          <div class="pv-panel">
            <div class="pv-panel-head">
              <h3 class="pv-panel-title">角色结构</h3>
              <span class="pv-panel-extra">按角色数计</span>
            </div>
            <PvChart type="donut" :data="roleDist" :height="200" unit="个" />
          </div>
          <div class="pv-panel">
            <div class="pv-panel-head">
              <h3 class="pv-panel-title">分级分布</h3>
              <span class="pv-panel-extra">按角色数计</span>
            </div>
            <PvChart type="bars" :data="gradeDist" :height="200" />
          </div>
        </div>

        <div class="pv-panel">
          <div class="pv-panel-head">
            <h3 class="pv-panel-title">准入漏斗</h3>
            <span class="pv-panel-extra">草稿 {{ draftCount }} 份未提交</span>
          </div>
          <PvChart type="funnel" :data="funnel" :height="180" unit=" 份" />
        </div>
      </div>

      <!-- 20261115-chenweihua：列表区（今日关注 / 最近动态）抽成组件，现位于右侧行动栏。 -->
      <PvDashboardLists />
    </section>
  </PvPage>
</template>

<style scoped>
.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.dash-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.chart-duo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
/* 窄屏：行动栏下移，图表仍保持两列；超窄屏再把双图并成单列 */
@media (max-width: 1280px) {
  .dash-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 820px) {
  .chart-duo {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
