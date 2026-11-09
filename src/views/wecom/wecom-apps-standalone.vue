<script setup lang="ts">
/**
 * 企业微信「应用」独立页（无左侧导航）
 * 20261109-chenweihua：
 * /wecom/apps 复用 view.wecom 外壳，页面里必定渲染 div.wecom-side-nav；
 * 本页只把「应用」内容（components/wecom-apps.vue）单独挂出来，
 * 不引入外壳组件，因此侧栏不会出现，原 /wecom 与 /wecom/apps 均不受影响。
 */
import WecomApps from './components/wecom-apps.vue';

defineOptions({
  name: 'WecomAppsStandalonePage'
});
</script>

<template>
  <!-- 画布留白 12px，与 /wecom 外壳内容区一致；白色卡片由 WecomApps 自身绘制 -->
  <div class="wecom-apps-standalone">
    <!-- 20261109-chenweihua：独立页改用 /app-admin 同源数据，新建的分类与应用直接呈现；壳内 /wecom/apps 不受影响 -->
    <!-- 点击应用由 wecom-apps 内部按【设置链接】直接新窗口打开，与 /app-admin「查看」一致，无需再转发事件 -->
    <WecomApps use-app-admin-source />
  </div>
</template>

<style scoped>
.wecom-apps-standalone {
  /* 20261109-chenweihua：与外壳 --wecom-canvas 同值，两个入口的底色不跳变 */
  --wecom-canvas: #f1f3f7;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 12px;
  box-sizing: border-box;
  overflow: hidden;
  background: var(--wecom-canvas);
}

/* 暗色下画布比卡片深一档，沿用外壳的暗色取值 */
html.dark .wecom-apps-standalone {
  --wecom-canvas: #151517;
}

/* 应用内容吃掉画布内剩余高度，滚动仍交给组件内部的 .apps-body */
.wecom-apps-standalone :deep(.wecom-apps) {
  flex: 1;
  min-height: 0;
}
</style>
