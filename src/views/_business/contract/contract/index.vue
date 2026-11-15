<script setup lang="ts">
/**
 * 合同管理模块入口
 *
 * 合同模块主入口页面
 */
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NGi, NGrid, NIcon, NResult, NTag } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { AddOutline, CalendarOutline, DocumentTextOutline, ListOutline, StatsChartOutline } from '@vicons/ionicons5';

const route = useRoute();
const router = useRouter();

/** 快捷入口列表 */
const quickEntries = [
  {
    key: 'dashboard',
    title: '合同首页',
    description: '查看合同统计数据和仪表盘',
    icon: StatsChartOutline,
    color: '#0088fe',
    bgColor: '#e6f7ff',
    routeName: 'contract_contract_dashboard'
  },
  {
    key: 'list',
    title: '合同列表',
    description: '管理所有合同列表',
    icon: ListOutline,
    color: '#67c23a',
    bgColor: '#f0f9eb',
    routeName: 'contract_contract_list'
  },
  {
    key: 'add',
    title: '新建合同',
    description: '创建新的合同',
    icon: AddOutline,
    color: '#e6a23c',
    bgColor: '#fdf6ec',
    // 20261105-chenweihua：原值 'addcontract' 从未在路由表里存在过（点了没反应 + 控制台报
    // 「No match for named route」），统一指向 customRoutes 里已注册的 oa_contract_add。
    routeName: 'oa_contract_add'
  },
  {
    key: 'plan',
    title: '合同计划',
    description: '管理合同收付款计划',
    icon: CalendarOutline,
    color: '#722ed1',
    bgColor: '#f9f0ff',
    routeName: 'contract_contract_plan'
  }
];

/** 跳转到指定功能 */
function navigateTo(routeName: string) {
  router.push({ name: routeName });
}

/** 当前路由名称 */
const currentRouteName = computed(() => route.name as string);
</script>

<template>
  <div class="contract-home">
    <!-- 顶部标题 -->
    <div class="page-header">
      <div class="header-icon">
        <NIcon :component="DocumentTextOutline" :size="32" aria-hidden="true" />
      </div>
      <div class="header-content">
        <h1 class="header-title">合同管理</h1>
        <p class="header-desc">统一管理企业合同，追踪履约进度，控制风险</p>
      </div>
    </div>

    <!-- 功能模块卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16">
      <NGi v-for="item in quickEntries" :key="item.key">
        <NCard
          :bordered="false"
          hoverable
          class="entry-card"
          :class="{ active: currentRouteName === item.routeName }"
          @click="navigateTo(item.routeName)"
        >
          <div class="entry-content">
            <div class="entry-icon" :style="{ background: item.bgColor }">
              <NIcon :component="item.icon" :size="28" :color="item.color" aria-hidden="true" />
            </div>
            <div class="entry-info">
              <h3 class="entry-title">{{ item.title }}</h3>
              <p class="entry-desc">{{ item.description }}</p>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 合同状态说明 -->
    <NCard :bordered="false" class="status-guide" title="合同状态说明">
      <div class="status-list">
        <div class="status-item">
          <NTag type="default" size="small" round>草稿</NTag>
          <span class="status-desc">合同正在编辑，尚未正式创建</span>
        </div>
        <div class="status-item">
          <NTag type="info" size="small" round>履行中</NTag>
          <span class="status-desc">合同已生效，正在执行中</span>
        </div>
        <div class="status-item">
          <NTag type="error" size="small" round>已违约</NTag>
          <span class="status-desc">合同条款未按约定履行</span>
        </div>
        <div class="status-item">
          <NTag type="warning" size="small" round>已到期</NTag>
          <span class="status-desc">合同已超过约定期限</span>
        </div>
        <div class="status-item">
          <NTag type="success" size="small" round>已完成</NTag>
          <span class="status-desc">合同约定的义务已全部履行</span>
        </div>
        <div class="status-item">
          <NTag type="default" size="small" round>已归档</NTag>
          <span class="status-desc">历史合同已归档保存</span>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.contract-home {
  padding: 16px;
  min-height: 100%;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.header-icon {
  width: 60px;
  height: 60px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.header-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  color: #fff;
}

.header-desc {
  margin: 4px 0 0;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
}

.entry-card {
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.entry-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.entry-card.active {
  border: 2px solid rgb(var(--primary-color));
}

.entry-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 16px;
}

.entry-icon {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.entry-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.entry-desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-2);
}

.status-guide {
  margin-top: 16px;
  border-radius: 12px;
}

.status-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.status-desc {
  font-size: 13px;
  color: var(--text-2);
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-card-header) {
  font-weight: 600;
}
</style>
