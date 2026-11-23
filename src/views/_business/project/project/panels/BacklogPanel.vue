<script setup lang="ts">
/**
 * 待办数据面板组件
 * j前端参考: backlog.vue, dataBacklog.vue
 *
 * 功能说明：
 * 1. 待办/已办/待阅 快捷入口卡片（对齐j前端BusinessPanel样式）
 * 2. 统计数据展示
 * 3. 点击跳转到相应列表
 *
 * 待办数据统计：
 * - doNum: 待办数量
 * - dealNum: 已办数量
 * - ccMyNum: 待阅数量（抄送我）
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NCol, NEmpty, NIcon, NRow, NSpin, NStatistic, NTooltip, useMessage } from 'naive-ui';
import { ArrowForwardOutline, CheckmarkCircleOutline, ClipboardOutline, EyeOutline } from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';
import { fetchTableCountMock } from './mock-data';

const router = useRouter();
const message = useMessage();

const loading = ref(false);

interface BacklogStats {
  doNum: number;
  dealNum: number;
  ccMyNum: number;
}

const stats = ref<BacklogStats>({
  doNum: 0,
  dealNum: 0,
  ccMyNum: 0
});

// 卡片配置
const cardConfig = [
  {
    key: 'do',
    label: '待办事项',
    icon: ClipboardOutline,
    iconBg: 'linear-gradient(135deg, #ff9a44, #ff6b35)',
    countField: 'doNum' as keyof BacklogStats,
    type: 'do',
    color: '#ff6b35'
  },
  {
    key: 'deal',
    label: '已办事项',
    icon: CheckmarkCircleOutline,
    iconBg: 'linear-gradient(135deg, #00c4b4, #00a060)',
    countField: 'dealNum' as keyof BacklogStats,
    type: 'deal',
    color: '#00a060'
  },
  {
    key: 'cc',
    label: '待阅事项',
    icon: EyeOutline,
    iconBg: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    countField: 'ccMyNum' as keyof BacklogStats,
    type: 'cc',
    color: '#6c5ce7'
  }
];

/**
 * 跳转业务列表
 */
function goToBusiness(card: (typeof cardConfig)[0]) {
  // 根据卡片类型跳转到不同的业务页面
  const routeMap: Record<string, string> = {
    do: '/workflow/task?key=do',
    deal: '/workflow/task?key=deal',
    cc: '/workflow/task?key=cc'
  };
  window.open(routeMap[card.key], '_blank');
}

/**
 * 获取统计数据
 */
async function loadStats() {
  loading.value = true;

  try {
    // 使用Mock数据
    const res = await fetchTableCountMock({});
    if (res?.data) {
      stats.value = {
        doNum: res.data.doNum || 0,
        dealNum: res.data.dealNum || 0,
        ccMyNum: res.data.ccMyNum || 0
      };
    }
  } catch (error) {
    console.error('加载待办统计数据失败:', error);
    message.error('加载待办统计数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadStats();
}

/**
 * 获取卡片统计数据
 */
function getCardStats(card: (typeof cardConfig)[0]): number {
  return stats.value[card.countField] || 0;
}

onMounted(() => {
  loadStats();
});
</script>

<template>
  <div class="backlog-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">待办已办抄送</span>
          <NButton text type="primary" size="small" class="refresh-btn" @click="handleRefresh">
            <template #icon>
              <NIcon aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
                  <path
                    d="M480 256c0 115-93 208-208 208S64 371 64 256 157 48 272 48c65 0 124 30 166 78l-60-8c-36-5-69 22-69 59 0 33 27 60 60 60l0-2c-17 0-32-10-40-25l-53-7c-15 32-48 54-87 54-54 0-97-43-97-97s43-97 97-97c27 0 52 11 71 29l80-42c-22-25-52-43-85-53v67c0 38 31 68 69 68 39 0 70-31 70-69 0-33-23-61-54-67v-2l0 0c31-5 54-31 54-63 0-35-29-64-64-64s-64 29-64 64c0 20 9 37 23 48l-62 33 34 14 29-16-18-8 0 0 0 0c0 0 0 0 0 0l63-33c0 0 0 0 0 0l0 0c5-3 10-6 14-9l-50-20-31 13 20 8 0 0 0 0 0 0c0 0 0 0 0 0l-21 9 45 18c-8 8-12 17-12 28 0 24 20 43 43 43 24 0 43-20 43-43 0-14-7-27-18-36l44 18c5 2 10 4 16 5v82c-31-8-54-38-54-73 0-42 34-75 75-75 42 0 75 34 75 75 0 42-34 75-75 75-17 0-34-6-48-16l-4 64c0 6 5 10 10 10h95c6 0 10-4 10-10V290c0-6-5-10-10-10h-51l-3 49c24 17 52 27 82 27 67 0 122-55 122-122z"
                  />
                </svg>
              </NIcon>
            </template>
          </NButton>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="backlog-cards">
          <!-- 待办事项卡片 -->
          <div
            v-for="card in cardConfig"
            :key="card.key"
            class="backlog-card backlog-card-hover"
            role="button"
            tabindex="0"
            @click="goToBusiness(card)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="card-icon" :style="{ background: card.iconBg }">
              <span class="icon-text">{{ card.label.charAt(0) }}</span>
              <div class="icon-overlay">
                <NIcon :component="card.icon" :size="20" color="#fff" aria-hidden="true" />
              </div>
            </div>
            <div class="card-content">
              <div class="card-value" :style="{ color: card.color }">
                {{ getCardStats(card) }}
              </div>
              <div class="card-label">{{ card.label }}</div>
            </div>
            <div class="card-arrow">
              <NIcon :component="ArrowForwardOutline" :size="16" aria-hidden="true" />
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <NEmpty
          v-if="!loading && stats.doNum === 0 && stats.dealNum === 0 && stats.ccMyNum === 0"
          description="暂无待办数据"
          class="empty-state"
        />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.backlog-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.refresh-btn {
  font-size: 14px;
  opacity: 0.7;
}

.refresh-btn:hover {
  opacity: 1;
}

.backlog-cards {
  display: flex;
  gap: 12px;
  padding: 16px;
}

.backlog-card {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 12px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    background-color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    border-color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  overflow: hidden;
}

.backlog-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0));
  pointer-events: none;
}

.backlog-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}

.backlog-card:active {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.card-icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.icon-text {
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  position: absolute;
  z-index: 1;
}

.icon-overlay {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  opacity: 0;
  transition: opacity 0.3s;
}

.card-icon:hover .icon-overlay {
  opacity: 1;
}

.card-content {
  flex: 1;
  min-width: 0;
}

.card-value {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
  transition: color 0.3s;
}

.card-label {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
  white-space: nowrap;
}

.card-arrow {
  color: var(--text-4);
  opacity: 0;
  transform: translateX(-8px);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.backlog-card:hover .card-arrow {
  opacity: 1;
  transform: translateX(0);
  color: var(--text-3);
}

.empty-state {
  padding: 40px 0;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-empty) {
  padding: 20px;
}
</style>
