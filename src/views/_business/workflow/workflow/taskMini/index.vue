<script setup lang="ts">
/**
 * TaskMini 待办任务主页
 * 对应j前端 taskMini/index.vue
 *
 * 功能:
 * 1. 左侧分类导航（全部待办、我管理的、@与分享、查看视图）
 * 2. 右侧内容区（任务列表、周视图、日历视图）
 * 3. 统计数量显示
 * 4. 动态切换子组件
 */
import { defineOptions } from 'vue';
import { onMounted, onUnmounted } from 'vue';
import { NBadge, NCard, NDivider, NScrollbar, NSpace } from 'naive-ui';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import { $t } from '@/locales';
import TaskMiniMain from './main.vue';
import TaskMiniViewWeek from './viewWeek.vue';
import TaskMiniViewCalendar from './viewCalendar.vue';

defineOptions({ name: 'TaskMiniIndex' });

const taskMiniStore = useTaskMiniStore();

/** 轮询定时器 */
let statsPollTimer: ReturnType<typeof setInterval> | null = null;

/** 刷新统计并更新侧栏 */
async function refreshStatsAndSider() {
  await taskMiniStore.refreshAllStats();
  taskMiniStore.updateSiderStats();
}

/** 启动轮询 */
function startStatsPolling() {
  stopStatsPolling();
  // 30秒轮询一次，避免过高请求压力
  statsPollTimer = setInterval(() => {
    refreshStatsAndSider();
  }, 30000);
}

/** 停止轮询 */
function stopStatsPolling() {
  if (statsPollTimer) {
    clearInterval(statsPollTimer);
    statsPollTimer = null;
  }
}

// 初始化
onMounted(async () => {
  await taskMiniStore.loadConfig();
  await refreshStatsAndSider();
  startStatsPolling();
});

onUnmounted(() => {
  stopStatsPolling();
});

// 选择侧边栏项
function handleSelectSider(item: { key: string; value: string; title: string }) {
  // 模板侧栏项仅含 key/value/title，store 类型还要求 num/unread（运行时选择只使用 key/value），局部断言
  taskMiniStore.selectSider(item as unknown as Parameters<typeof taskMiniStore.selectSider>[0]);
  // 存储当前选中的项到sessionStorage
  sessionStorage.setItem('taskMiniActive', JSON.stringify(item));
}

// 获取组件名称
function getComponentName() {
  switch (taskMiniStore.activeComponent) {
    case 'main':
      return TaskMiniMain;
    case 'viewWeek':
      return TaskMiniViewWeek;
    case 'viewCalendar':
      return TaskMiniViewCalendar;
    default:
      return TaskMiniMain;
  }
}
</script>

<template>
  <div class="taskmini-container">
    <!-- 侧边栏 -->
    <div class="taskmini-sider">
      <NScrollbar>
        <div class="sider-content">
          <template v-for="group in taskMiniStore.siderList" :key="group.title">
            <div class="sider-group">
              <div class="sider-title">{{ group.title }}</div>
              <div class="sider-items">
                <div
                  v-for="item in group.children"
                  :key="item.key"
                  class="sider-item"
                  :class="[{ active: taskMiniStore.siderActive === item.key }]"
                  role="button"
                  tabindex="0"
                  @click="handleSelectSider({ key: item.key, value: item.value, title: group.title })"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="sider-item-text">
                    {{ item.value }}
                    <span v-if="item.num && item.num !== '0'" class="sider-item-num">({{ item.num }})</span>
                  </span>
                  <NBadge
                    v-if="item.unread && item.unread !== '0'"
                    :value="Number(item.unread)"
                    :max="99"
                    type="error"
                  />
                </div>
              </div>
            </div>
            <NDivider />
          </template>
        </div>
      </NScrollbar>
    </div>

    <!-- 主内容区 -->
    <div class="taskmini-content">
      <component :is="getComponentName()" />
    </div>
  </div>
</template>

<style scoped>
.taskmini-container {
  display: flex;
  height: 100%;
  gap: 16px;
  padding: 16px;
}

.taskmini-sider {
  width: 210px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  overflow: hidden;
}

.sider-content {
  padding: 16px;
}

.sider-group {
  margin-bottom: 8px;
}

.sider-title {
  color: #0065ff;
  font-weight: bold;
  font-size: 14px;
  margin-bottom: 12px;
}

.sider-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sider-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  color: var(--text-2);
  font-size: 14px;
}

.sider-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.sider-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  font-weight: 500;
}

.sider-item-text {
  flex: 1;
}

.sider-item-num {
  color: var(--text-3);
  font-size: 12px;
}

.sider-item.active .sider-item-num {
  color: rgb(var(--primary-color));
}

.taskmini-content {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
</style>
