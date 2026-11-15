<script setup lang="ts">
// 20261115-mavis：对外采购网站首页（布局对齐参考门户：Hero 标语+搜索+tab 面板、三列公告+服务面板、
// 六类公告表格、底部资讯/法规/帮助+业务数据图+联系我们）。
// 20261115-chenweihua：公告区按需求减为两列（通知公告已在 Hero tab），联系我们迁入页脚，布局以现状为准。
// 依赖：components/PqSiteShell.vue（对外站外壳）+ site/home/ 四个分区组件（各自读数据层）。
// 被依赖：路由 /procurement。
// 约束：视觉语言沿用 --pv-* 体系与 Naive UI；对外只暴露公开字段与计数；配色不硬编码。
import PqSiteShell from '../components/PqSiteShell.vue';
import PqHeroPanel from './home/PqHeroPanel.vue';
import PqNoticeColumns from './home/PqNoticeColumns.vue';
import PqNoticeTable from './home/PqNoticeTable.vue';
import PqInfoBottom from './home/PqInfoBottom.vue';

// 文件名由路由约定固定为 home.vue（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PqSiteHome' });
</script>

<template>
  <PqSiteShell>
    <div class="home">
      <PqHeroPanel />
      <PqNoticeColumns />
      <PqNoticeTable />
      <PqInfoBottom />
    </div>
  </PqSiteShell>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
