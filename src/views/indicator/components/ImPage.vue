<script setup lang="ts">
/**
 * 指标在线动态监测 — 页面外壳
 * 依赖：ImToolbar.vue、../store
 * 被依赖：模块全部路由页面
 * 约束：不自设背景色，表面与文字全部走宿主主题令牌；
 *       宿主 .page-host 会把页面根节点变成 flex 列，横向区块需显式 row。
 */
import { computed } from 'vue';
import ImToolbar from '@/views/indicator/components/ImToolbar.vue';
import { useIndicatorStore } from '../store';

defineProps<{ title: string; subtitle?: string }>();

const store = useIndicatorStore();

const showFallback = computed(() => store.dsMode === 'api' && store.fallback);

function retryApi() {
  store.setDsMode('api');
}

function useDemo() {
  store.setDsMode('demo');
}
</script>

<template>
  <div class="im-page">
    <div class="im-page__head">
      <div class="im-page__heading">
        <h2 class="im-page__title">{{ title }}</h2>
        <p v-if="subtitle" class="im-page__subtitle">{{ subtitle }}</p>
      </div>
      <ImToolbar />
    </div>

    <NAlert v-if="showFallback" type="warning" :bordered="false" class="im-page__fallback">
      <div class="im-page__fallback-row">
        <span>后台接口不可用，当前展示演示数据。</span>
        <NButton size="tiny" @click="retryApi">重试接口</NButton>
        <NButton size="tiny" @click="useDemo">改用演示数据</NButton>
      </div>
    </NAlert>

    <div class="im-page__body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.im-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
}

.im-page__head {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.im-page__heading {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
}

.im-page__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}

.im-page__subtitle {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-page__fallback-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.im-page__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

/* 20261115-chenweihua：指标模块内所有 line 类型页签去掉导航区下边线，
   选中态下划线由默认的 -1px 收回 0，避免没有边线时仍向下悬空 1px。
   选择器刻意与 Naive 的层级保持一致（.n-tabs .n-tabs-nav），否则权重不够压不过内置样式 */
.im-page :deep(.n-tabs.n-tabs--line-type .n-tabs-nav.n-tabs-nav--line-type.n-tabs-nav--top .n-tabs-nav-scroll-content) {
  border-bottom: none;
}

.im-page :deep(.n-tabs.n-tabs--line-type .n-tabs-nav.n-tabs-nav--line-type.n-tabs-nav--top .n-tabs-bar) {
  bottom: 0;
}
</style>
