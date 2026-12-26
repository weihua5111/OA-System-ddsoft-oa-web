<script setup lang="ts">
/**
 * 产品管理 - 主页面
 * @author chenweihua
 * @description 产品管理主入口页面，包含产品列表、产品项管理、分类管理等模块
 */
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NCard, NGi, NGrid, NIcon, NStatistic, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import {
  FolderOpenOutline as CategoryIcon,
  AlbumsOutline as ItemIcon,
  CubeOutline as ProductIcon
} from '@vicons/ionicons5';
import { $t } from '@/locales';
import List from './List.vue';
import Item from './Item.vue';

defineOptions({
  name: 'ProductManagement'
});

const router = useRouter();
const route = useRoute();
const message = useMessage();

// 当前激活的标签
const activeTab = ref((route.query.tab as string) || 'product');

// Tab 配置
const tabs = [
  { name: 'product', label: '产品管理', icon: ProductIcon },
  { name: 'item', label: '产品项管理', icon: ItemIcon },
  { name: 'category', label: '产品分类', icon: CategoryIcon }
];

// 切换 Tab
function handleTabChange(tabName: string) {
  activeTab.value = tabName;
  router.replace({ query: { ...route.query, tab: tabName } });
}
</script>

<template>
  <div class="product-management-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h2 class="page-title">
        <NIcon size="28" color="#18a058" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
        </NIcon>
        {{ $t('page.product.title') }}
      </h2>
      <NTag type="success" round>
        <template #icon>
          <NIcon aria-hidden="true"><CubeIcon /></NIcon>
        </template>
        {{ $t('page.product.subtitle') }}
      </NTag>
    </div>

    <!-- 功能标签页 -->
    <NCard class="main-card">
      <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
        <!-- 产品管理 Tab -->
        <NTabPane name="product">
          <template #tab>
            <NSpace align="center" :size="8">
              <NIcon aria-hidden="true"><ProductIcon /></NIcon>
              <span>{{ $t('page.product.productManagement') }}</span>
            </NSpace>
          </template>
          <List />
        </NTabPane>

        <!-- 产品项管理 Tab -->
        <NTabPane name="item">
          <template #tab>
            <NSpace align="center" :size="8">
              <NIcon aria-hidden="true"><ItemIcon /></NIcon>
              <span>{{ $t('page.product.itemManagement') }}</span>
            </NSpace>
          </template>
          <Item />
        </NTabPane>

        <!-- 产品分类 Tab -->
        <NTabPane name="category">
          <template #tab>
            <NSpace align="center" :size="8">
              <NIcon aria-hidden="true"><CategoryIcon /></NIcon>
              <span>{{ $t('page.product.categoryManagement') }}</span>
            </NSpace>
          </template>
          <List />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.product-management-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding: 16px 20px;
  background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
  border-radius: 12px;
  border: 1px solid #bae6fd;
}

.page-title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #1e3a5f;
}

.main-card {
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

:deep(.n-tabs-nav) {
  padding: 0 16px;
}

:deep(.n-tab-pane) {
  padding: 16px 0 0 0;
}

:deep(.n-tab-pane > div) {
  padding: 0;
}
</style>
