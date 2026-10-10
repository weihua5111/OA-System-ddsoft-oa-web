<!--
  20261009-chenweihua
  BusinessContainerConfigBlock — 业务容器「设置」

  对齐 design/editor BusinessContainer/SettingsContent.vue：
  1. 界面一致：左侧内容类型列表（页面/菜单/轮播图/应用/文件夹/文章列表/搜索，选中项前置勾选框）
     + 右侧对应配置区，与旧设计器布局 1:1。
  2. 数据一致：具体参数按内容类型分桶保存（pageConfig / menuConfig / ...），
     与旧设计器 businessConfig 同构，迁移数据可直接回显。
  3. 零重复：右侧直接复用各类型已有的 ConfigBlock，不复制一份容器专属实现。
-->
<script setup lang="ts">
import { computed } from 'vue';
import { NCheckbox } from 'naive-ui';
import type { BusinessComponentConfig, BusinessContainerContentType } from '../../../types/business';
import { BUSINESS_CONTAINER_CONFIG_KEYS, BUSINESS_CONTAINER_CONTENT_TYPES } from '../../../types/business';
import PageConfigBlock from './PageConfigBlock.vue';
import MenuConfigBlock from './MenuConfigBlock.vue';
import CarouselConfigBlock from './CarouselConfigBlock.vue';
import AppConfigBlock from './AppConfigBlock.vue';
import FolderConfigBlock from './FolderConfigBlock.vue';
import ArticleListConfigBlock from './ArticleListConfigBlock.vue';
import SearchConfigBlock from './SearchConfigBlock.vue';
import './config-block.css';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/** 当前内容类型：缺失/非法值一律回退 page（design 缺省同为 page） */
const contentType = computed<BusinessContainerContentType>(() => {
  const raw = (props.config as { contentType?: string }).contentType;
  return BUSINESS_CONTAINER_CONTENT_TYPES.some(item => item.value === raw)
    ? (raw as BusinessContainerContentType)
    : 'page';
});

/** 子配置键 */
const subKey = computed(() => BUSINESS_CONTAINER_CONFIG_KEYS[contentType.value]);

/** 取出当前类型的子配置桶（缺字段时为空对象，交给子块自身默认值兜底） */
function readBucket(): Record<string, unknown> {
  const raw = (props.config as Record<string, unknown>)[subKey.value];
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

/**
 * 传给子配置块的 config：把桶里的内容摊平成子块期望的「整体 config」形状，
 * 因此子块无需感知自己是挂在容器下面。
 */
const subConfig = computed<BusinessComponentConfig>(() => {
  return { type: contentType.value, ...readBucket() } as BusinessComponentConfig;
});

function selectType(value: BusinessContainerContentType) {
  if (value === contentType.value) return;
  emit('commit', { contentType: value });
}

/** 子块提交：写回对应子配置桶，不污染容器顶层字段 */
function onSubCommit(patch: Record<string, unknown>) {
  emit('commit', { [subKey.value]: { ...readBucket(), ...patch } });
}
</script>

<template>
  <div class="bcfg-bc">
    <div class="bcfg-bc__types">
      <div
        v-for="item in BUSINESS_CONTAINER_CONTENT_TYPES"
        :key="item.value"
        class="bcfg-bc__type"
        :class="{ 'is-active': contentType === item.value }"
        role="button"
        tabindex="0"
        :aria-pressed="contentType === item.value"
        @click="selectType(item.value)"
        @keydown.enter.prevent="selectType(item.value)"
        @keydown.space.prevent="selectType(item.value)"
      >
        <NCheckbox :checked="contentType === item.value" disabled />
        <span>{{ item.label }}</span>
      </div>
    </div>
    <!-- 分隔线由 .bcfg-bc__types 的 border-right 提供（config-block.css），不在此画 -->
    <div class="bcfg-bc__config">
      <PageConfigBlock v-if="contentType === 'page'" :config="subConfig" @commit="onSubCommit" />
      <MenuConfigBlock v-else-if="contentType === 'menu'" :config="subConfig" @commit="onSubCommit" />
      <CarouselConfigBlock v-else-if="contentType === 'carousel'" :config="subConfig" @commit="onSubCommit" />
      <AppConfigBlock v-else-if="contentType === 'app'" :config="subConfig" @commit="onSubCommit" />
      <FolderConfigBlock v-else-if="contentType === 'folder'" :config="subConfig" @commit="onSubCommit" />
      <ArticleListConfigBlock v-else-if="contentType === 'articleList'" :config="subConfig" @commit="onSubCommit" />
      <SearchConfigBlock v-else-if="contentType === 'search'" :config="subConfig" @commit="onSubCommit" />
    </div>
  </div>
</template>

<style scoped>
/* 2026-10-10 chenweihua
 * .bcfg-bc* 的两栏骨架统一在 biz-configs/config-block.css 里定义（唯一真源）。
 * 组件 scoped 里再定义同名类会生成 [data-v-x] 属性选择器、优先级天然高于全局，
 * 会静默打散分栏且「改全局毫无反应」——铁律见 config-block.css 文首。
 * 这里刻意留空。
 */
</style>
