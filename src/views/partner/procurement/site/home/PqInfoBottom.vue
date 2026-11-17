<script setup lang="ts">
// 20261115-mavis：首页底部区（左：行业动态/法律法规/帮助中心三列；右：采购业务数据总览图）。
// 20261115-chenweihua：联系我们面板按需求移除，联系信息统一收口到页脚 PqSiteFooter 的联系我们列。
// 20261117-chenweihua：行业动态/法律法规/帮助中心三列改由「招采首页栏目配置」驱动（procurementHomeStore），
// 展示所选信息栏目最新文章；「采购业务数据总览」图表与统计保持固定不配置。
// 依赖：procurementHomeStore（配置 + 文章）、demo/procurement-home（统计/品类分布）、components/PvChart.vue（纯 SVG 图表）。
// 被依赖：site/home.vue。
// 约束：图表只用 PvChart；统计只暴露计数；配色走 --pv-*。
import { computed, onMounted } from 'vue';
import { categoryDistribution, portalStats } from '../../../demo/procurement-home';
import PvChart from '../../../components/PvChart.vue';
import { articlesFor, loadProcurementHomeData, procurementConfig } from './procurementHomeStore';

defineOptions({ name: 'PqInfoBottom' });

/** 文章 → 列表行（标题 + 发布日期），链接统一落到信息文章详情 */
function toItems(articles: { id: string; articleTitle?: string; createTime?: string }[], limit: number) {
  return articles.slice(0, limit).map(a => ({
    id: a.id,
    title: a.articleTitle || '',
    date: (a.createTime || '').slice(0, 10)
  }));
}

/** 行业动态/法律法规/帮助中心三列：由「招采首页栏目配置」驱动，未配置返回空数组走空态 */
const columns = computed(() => [
  {
    key: 'news',
    title: '行业动态',
    more: '/procurement/news',
    items: toItems(articlesFor(procurementConfig.value.newsColumns), 6)
  },
  {
    key: 'rules',
    title: '法律法规',
    more: '/procurement/rules',
    items: toItems(articlesFor(procurementConfig.value.rulesColumns), 6)
  },
  {
    key: 'help',
    title: '帮助中心',
    more: '/procurement/rules',
    items: toItems(articlesFor(procurementConfig.value.helpColumns), 6)
  }
]);

onMounted(loadProcurementHomeData);

const chartData = computed(() => categoryDistribution());
const stats = computed(() => portalStats());
</script>

<template>
  <section class="bottom">
    <div class="bottom-cols">
      <div v-for="col in columns" :key="col.key" class="panel info-col">
        <div class="info-head">
          <h2>{{ col.title }}</h2>
          <RouterLink :to="col.more" class="more">更多</RouterLink>
        </div>
        <div v-if="col.items.length" class="info-list">
          <RouterLink v-for="n in col.items" :key="n.id" :to="`/info/news/detail/${n.id}`" class="info-row">
            <span class="info-title">{{ n.title }}</span>
            <span class="info-date">{{ n.date }}</span>
          </RouterLink>
        </div>
        <NEmpty v-else description="该栏目暂无已发布内容" class="col-empty" />
      </div>
    </div>

    <aside class="bottom-side">
      <div class="panel data-panel">
        <div class="info-head">
          <h2>采购业务数据总览</h2>
          <span class="data-total">累计发布公告 {{ stats.publishedNotices }} 条</span>
        </div>
        <PvChart type="donut" :data="chartData" :height="170" unit="个" />
        <div class="data-foot">
          <span>结果公示 {{ stats.awards }} 项</span>
          <span>报名 {{ stats.registrations }} 次</span>
          <RouterLink to="/procurement/dashboard" class="more">数据看板</RouterLink>
        </div>
      </div>
    </aside>
  </section>
</template>

<style scoped>
/* 20261115-chenweihua：右列数据总览与左列三栏等高（stretch 拉伸），不再顶部对齐 */
.bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: stretch;
}
.bottom-cols {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.panel {
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.info-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.info-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.more {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-primary);
  text-decoration: none;
}
.info-list {
  display: flex;
  flex-direction: column;
}
.info-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  text-decoration: none;
  transition: background-color 0.15s;
}
.info-row:last-child {
  border-bottom: 0;
}
.info-row:hover {
  background: var(--pv-fill);
}
.info-title {
  font-size: 13px;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.info-row:hover .info-title {
  color: var(--pv-primary);
}
.info-date {
  font-size: 11px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.col-empty {
  padding: 24px 0;
}
.bottom-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：数据面板撑满右列高度；图表居中、底部统计贴底，避免拉伸后留白堆在底部。
   .pv-chart 是 PvChart 组件根节点，父级 scoped 样式可直接命中，无需 :deep */
.bottom-side .data-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.bottom-side .data-panel .pv-chart {
  margin: auto 0;
}
.data-total {
  font-size: 11px;
  color: var(--pv-faint);
}
.data-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.data-foot .more {
  margin-left: auto;
}
@media (max-width: 1100px) {
  .bottom {
    grid-template-columns: 1fr;
  }
  .bottom-side {
    flex-direction: row;
    flex-wrap: wrap;
  }
  .bottom-side .panel {
    flex: 1 1 280px;
  }
}
@media (max-width: 900px) {
  .bottom-cols {
    grid-template-columns: 1fr;
  }
}
</style>
