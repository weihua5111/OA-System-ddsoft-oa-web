<script setup lang="ts">
/**
 * 自由流程入口页面
 * @description 作为自由流程模块的主入口页面，提供导航到各个子页面
 */
import { defineOptions } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NGrid, NGi, NButton, NText, NIcon, NSpace, NEmpty } from 'naive-ui';

import { $t } from '@/locales';

defineOptions({ name: 'FreeFlowIndex' });

const router = useRouter();

// ==================== 功能菜单定义 ====================
interface MenuItem {
  title: string;
  icon: string;
  path: string;
  desc: string;
  color: string;
}

const menuItems: MenuItem[] = [
  {
    title: '应用中心',
    icon: 'material-symbols:apps',
    path: '/workflow/freeflow/app-page',
    desc: '浏览和管理应用分类、应用卡片、快捷应用入口',
    color: '#1890ff'
  },
  {
    title: '全部申请',
    icon: 'material-symbols:list-alt',
    path: '/workflow/freeflow/all-list',
    desc: '查看待我审批、我的申请、抄送我的、我已办理的申请',
    color: '#52c41a'
  },
  {
    title: '发起申请',
    icon: 'material-symbols:add-circle',
    path: '/workflow/freeflow/apply',
    desc: '选择自由流程模板，发起新的流程申请',
    color: '#faad14'
  },
  {
    title: '应用分配',
    icon: 'material-symbols:assignment-ind',
    path: '/workflow/freeflow/allocation',
    desc: '管理快捷应用的分配，设置不同用户群体可见的应用',
    color: '#f5222d'
  }
];

// ==================== 方法 ====================

/**
 * 跳转到指定页面
 */
function navigateTo(path: string) {
  router.push(path);
}
</script>

<template>
  <div class="freeflow-index h-full p-4">
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center">
          <NIcon size="24" class="mr-2" aria-hidden="true">
            <span class="material-symbols:apps"></span>
          </NIcon>
          <span class="text-lg font-bold">自由流程</span>
        </div>
      </template>
      <NText depth="3">
        自由流程模块提供灵活的应用管理和流程发起功能，包括应用中心、全部申请、应用分配等功能。
      </NText>
    </NCard>

    <!-- 功能卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16">
      <NGi v-for="(item, index) in menuItems" :key="index">
        <NCard
          :bordered="false"
          class="menu-card"
          hoverable
          @click="navigateTo(item.path)"
        >
          <div class="card-content">
            <div
              class="icon-wrapper"
              :style="{ backgroundColor: item.color + '15', color: item.color }"
            >
              <NIcon size="32" aria-hidden="true">
                <span :class="item.icon"></span>
              </NIcon>
            </div>
            <div class="text-content">
              <NText strong class="menu-title">{{ item.title }}</NText>
              <NText depth="3" class="menu-desc">{{ item.desc }}</NText>
            </div>
          </div>
          <template #footer>
            <div class="card-footer">
              <NButton text type="primary">
                进入
                <template #icon>
                  <NIcon aria-hidden="true">
                    <span class="material-symbols:arrow-forward"></span>
                  </NIcon>
                </template>
              </NButton>
            </div>
          </template>
        </NCard>
      </NGi>
    </NGrid>

    <NEmpty v-if="menuItems.length === 0" description="暂无功能菜单" class="mt-8" />
  </div>
</template>

<style scoped>
.freeflow-index {
}

.mb-4 {
  margin-bottom: 16px;
}

.mr-2 {
  margin-right: 8px;
}

.menu-card {
  height: 100%;
  transition: transform 0.3s ease, opacity 0.3s ease, background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;
  cursor: pointer;
}

.menu-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-content {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.icon-wrapper {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.text-content {
  flex: 1;
  min-width: 0;
}

.menu-title {
  font-size: 16px;
  display: block;
  margin-bottom: 4px;
}

.menu-desc {
  font-size: 12px;
  display: block;
  line-height: 1.5;
}

.card-footer {
  margin-top: 16px;
}

.mt-8 {
  margin-top: 32px;
}
</style>
