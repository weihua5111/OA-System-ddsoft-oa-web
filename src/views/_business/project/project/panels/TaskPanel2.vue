<script setup lang="ts">
/**
 * 任务面板变体2 - 卡片风格
 * j前端参考: taskList.vue
 * 
 * 功能说明：
 * 1. 任务卡片展示
 * 2. 多种筛选条件（任务参与、优先级、任务名称）
 * 3. 任务状态Tab切换（全部、待分配、未开始、进行中、已超时、已暂停、已完成）
 * 4. 角标数量显示
 * 5. 优先级星级显示
 * 6. 点击查看详情
 */
import { ref, onMounted, computed } from 'vue';
import { 
  NCard, NButton, NIcon, NTag, NAvatar, NSelect, NInput, NRate,
  NEmpty, NSpin, NBadge, useMessage 
} from 'naive-ui';
;
import PanelContainer from '../components/PanelContainer.vue';
import { fetchTaskList, fetchTaskCount } from '@/service/api/project';
import type { Task, TaskQuery } from '@/types/api/project';

const message = useMessage();

const loading = ref(false);
const tasks = ref<Task[]>([]);
const countList = ref({
  countAll: 0,
  countUnAssign: 0,
  countUnstarted: 0,
  countOngoing: 0,
  countTimeOut: 0,
  countPause: 0,
  countFinished: 0
});

// 筛选条件
const activeTab = ref('0');
const joinType = ref<number | null>(null);
const priority = ref<number | null>(null);
const searchText = ref('');

const joinTypeOptions = [
  { label: '任务参与', value: null },
  { label: '我参与', value: 1 },
  { label: '我分配', value: 2 },
  { label: '抄送我', value: 3 },
  { label: '我负责', value: 4 }
];

const statusTabs = [
  { key: '0', label: '全部', field: 'countAll' },
  { key: '1', label: '待分配', field: 'countUnAssign' },
  { key: '2', label: '未开始', field: 'countUnstarted' },
  { key: '3', label: '进行中', field: 'countOngoing' },
  { key: '4', label: '已超时', field: 'countTimeOut' },
  { key: '9', label: '已暂停', field: 'countPause' },
  { key: '5', label: '已完成', field: 'countFinished' }
];

/**
 * 获取角标数量
 */
function getBadgeCount(tab: typeof statusTabs[0]): number {
  return countList.value[tab.field as keyof typeof countList.value] || 0;
}

/**
 * 获取Tab颜色
 */
function getTabColor(key: string): string {
  switch (key) {
    case '1':
    case '2':
      return '#ff9933';
    case '3':
      return '#108de9';
    case '4':
    case '9':
      return '#f5212d';
    case '5':
      return '#17d117';
    default:
      return 'rgba(0, 0, 0, 0.65)';
  }
}

/**
 * 获取状态文本
 */
function getStatusText(status: number | string): string {
  const map: Record<string, string> = {
    '0': '待分配',
    '1': '未开始',
    '2': '未开始',
    '3': '进行中',
    '4': '已超时',
    '5': '已完成',
    '9': '已暂停'
  };
  return map[status?.toString()] || '未知';
}

/**
 * 获取状态颜色
 */
function getStatusColor(status: number | string): string {
  const map: Record<string, string> = {
    '0': '#ff9933',
    '1': '#ff9933',
    '2': '#ff9933',
    '3': '#108de9',
    '4': '#f5212d',
    '5': '#17d117',
    '9': '#f5212d'
  };
  return map[status?.toString()] || '#999';
}

/**
 * 获取优先级星级
 */
function getPriorityLevel(priority: number | string | undefined): number {
  if (!priority) return 0;
  const p = typeof priority === 'string' ? parseInt(priority) : priority;
  return Math.min(5, Math.max(1, p));
}

/**
 * 跳转任务详情
 */
function goToTaskDetail(task: Task) {
  const taskId = task.id || task.taskId;
  if (taskId) {
    window.open(`/task/taskDetails?taskId=${taskId}`, '_blank');
  }
}

/**
 * Tab切换
 */
async function handleTabChange(key: string) {
  activeTab.value = key;
  await loadTasks();
}

/**
 * 筛选条件变化
 */
async function handleFilterChange() {
  await loadTasks();
}

/**
 * 加载任务列表
 */
async function loadTasks() {
  loading.value = true;
  
  try {
    const params: TaskQuery = {
      pageSize: 12
    };
    
    // 状态筛选
    if (activeTab.value !== '0') {
      params.status = activeTab.value;
    }
    
    // 优先级筛选
    if (priority.value) {
      params.priority = priority.value.toString();
    }
    
    // 任务名称搜索
    if (searchText.value) {
      params.title = searchText.value;
    }
    
    const res = await fetchTaskList(params);
    if (res?.data) {
      tasks.value = res.data;
    }
  } catch (error) {
    console.error('加载任务列表失败:', error);
    message.error('加载任务列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载任务统计
 */
async function loadTaskCount() {
  try {
    const res = await fetchTaskCount();
    if (res?.data) {
      countList.value = {
        countAll: res.data.countAll || res.data.total || 0,
        countUnAssign: res.data.countUnAssign || 0,
        countUnstarted: res.data.countUnstarted || 0,
        countOngoing: res.data.countOngoing || 0,
        countTimeOut: res.data.countTimeOut || 0,
        countPause: res.data.countPause || 0,
        countFinished: res.data.countFinished || 0
      };
    }
  } catch (error) {
    console.error('加载任务统计失败:', error);
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadTasks();
  loadTaskCount();
}

onMounted(() => {
  loadTasks();
  loadTaskCount();
});
</script>

<template>
  <div class="task-panel2">
    <NCard 
      :bordered="false" 
      :body-style="{ padding: '0' }" 
      style="border-radius: 8px;"
    >
      <template #header>
        <div class="panel-header">
          <div class="filter-bar">
            <NSelect
              v-model:value="joinType"
              :options="joinTypeOptions"
              placeholder="任务参与"
              size="small"
              style="width: 100px"
              clearable
              @update:value="handleFilterChange"
            />
            
            <NSelect
              v-model:value="priority"
              placeholder="优先级"
              size="small"
              style="width: 90px"
              clearable
              @update:value="handleFilterChange"
            >
              <NSelectOption :value="1">1级</NSelectOption>
              <NSelectOption :value="2">2级</NSelectOption>
              <NSelectOption :value="3">3级</NSelectOption>
              <NSelectOption :value="4">4级</NSelectOption>
              <NSelectOption :value="5">5级</NSelectOption>
            </NSelect>
            
            <NInput
              v-model:value="searchText"
              placeholder="搜索任务名称"
              size="small"
              style="width: 160px"
              clearable
              @update:value="handleFilterChange"
            />
          </div>
          
          <NButton 
            text 
            type="primary" 
            @click="() => { window.open('/project/index', '_blank') }"
          >
            <template #icon>
              <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
            </template>
            更多
          </NButton>
        </div>
      </template>

      <div class="tab-bar">
        <div 
          v-for="tab in statusTabs" 
          :key="tab.key"
          :class="['tab-item', { active: activeTab === tab.key }]"
          @click="handleTabChange(tab.key)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <span :style="{ color: getTabColor(tab.key) }">{{ tab.label }}</span>
          <NBadge
            v-if="getBadgeCount(tab) > 0"
            :value="getBadgeCount(tab)"
            :max="999"
            :color="getTabColor(tab.key)"
          />
        </div>
      </div>

      <NSpin :show="loading">
        <div class="task-grid">
          <NEmpty v-if="!loading && tasks.length === 0" description="暂无任务" />
          
          <div 
            v-else
            v-for="task in tasks" 
            :key="task.id || task.taskId"
            class="task-card"
            @click="goToTaskDetail(task)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <div class="card-header">
              <span 
                class="card-title" 
                :style="{ color: task.color || '#333' }"
              >
                {{ task.title }}
              </span>
              <NTag
                size="tiny"
                :color="{ color: getStatusColor(task.status) + '20', textColor: getStatusColor(task.status) }"
                round
              >
                {{ getStatusText(task.status) }}
              </NTag>
            </div>
            
            <div v-if="task.description" class="card-desc">
              {{ task.description }}
            </div>
            
            <div class="card-footer">
              <div class="footer-left">
                <div v-if="task.deadline" class="meta-item">
                  <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                  <span>{{ task.deadline }}</span>
                </div>
              </div>
              
              <div class="footer-right">
                <div v-if="task.responsibleUser" class="meta-item">
                  <NAvatar
                    :size="18"
                    :src="task.responsibleUser.photo"
                    round
                  />
                  <span>{{ task.responsibleUser.name }}</span>
                </div>
                
                <NRate
                  v-if="task.priority"
                  :value="getPriorityLevel(task.priority)"
                  :count="5"
                  readonly
                  size="small"
                />
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.task-panel2 {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-bar {
  display: flex;
  align-items: center;
  padding: 0 16px;
  border-bottom: 1px solid #f0f0f0;
  overflow-x: auto;
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  cursor: pointer;
  font-size: 14px;
  white-space: nowrap;
  border-bottom: 2px solid transparent;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.tab-item:hover {
  color: #108de9;
}

.tab-item.active {
  border-bottom-color: #108de9;
  color: #108de9;
}

.task-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  padding: 16px;
  max-height: 500px;
  overflow-y: auto;
}

.task-card {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  border: 1px solid transparent;
}

.task-card:hover {
  background: #f0f0f0;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.card-title {
  font-size: 14px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.card-desc {
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.footer-left,
.footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-rate) {
  font-size: 12px;
}
</style>
