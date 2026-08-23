<script setup lang="ts">
/**
 * 待办面板组件 - Backlog Panel
 *
 * 功能：
 * 1. 首页待办面板
 * 2. 显示"待办"、"已办"、"待阅"统计
 * 3. 与工作流任务相关
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NStatistic,
  NTag,
  NButton,
  NList,
  NListItem,
  NSpace,
  NAvatar,
  NIcon,
  NEmpty,
  NSpin,
  useMessage
} from 'naive-ui';
import {
  PersonOutline,
  EyeOutline,
  DocumentTextOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  ArrowForwardOutline
} from '@vicons/ionicons5';;
import { getBacklogStatistics, getBacklogList } from '@/service/api/home';
import type { BacklogStatistics, BacklogItem } from '@/service/model/home';

defineOptions({ name: 'BacklogPanel' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const activeTab = ref('todo');
const statistics = ref<BacklogStatistics>({
  todo: 0,
  done: 0,
  pendingRead: 0
});

const todoList = ref<BacklogItem[]>([]);
const doneList = ref<BacklogItem[]>([]);
const pendingReadList = ref<BacklogItem[]>([]);

// 当前显示的列表
const currentList = computed(() => {
  switch (activeTab.value) {
    case 'done':
      return doneList.value;
    case 'pendingRead':
      return pendingReadList.value;
    default:
      return todoList.value;
  }
});

// ==================== 方法 ====================

/** 加载待办数据 */
async function loadBacklogData() {
  loading.value = true;
  try {
    const [statisticsRes, todoRes, doneRes, pendingRes] = await Promise.allSettled([
      getBacklogStatistics(),
      getBacklogList('todo'),
      getBacklogList('done'),
      getBacklogList('pendingRead')
    ]);

    if (statisticsRes.status === 'fulfilled' && statisticsRes.value) {
      statistics.value = statisticsRes.value as BacklogStatistics;
    } else {
      useMockStatistics();
    }

    if (todoRes.status === 'fulfilled' && todoRes.value) {
      todoList.value = Array.isArray(todoRes.value) ? todoRes.value : [];
    } else {
      useMockLists();
    }

    if (doneRes.status === 'fulfilled' && doneRes.value) {
      doneList.value = Array.isArray(doneRes.value) ? doneRes.value : [];
    }

    if (pendingRes.status === 'fulfilled' && pendingRes.value) {
      pendingReadList.value = Array.isArray(pendingRes.value) ? pendingRes.value : [];
    }
  } catch (error) {
    console.error('加载待办数据失败:', error);
    useMockStatistics();
    useMockLists();
  } finally {
    loading.value = false;
  }
}

/** 使用模拟统计数据 */
function useMockStatistics() {
  statistics.value = {
    todo: 8,
    done: 25,
    pendingRead: 3
  };
}

/** 使用模拟列表数据 */
function useMockLists() {
  todoList.value = [
    {
      id: '1',
      title: '合同审批：销售合同-2024001',
      type: 'contract',
      createTime: new Date(Date.now() - 3600000).toISOString(),
      creator: '张三',
      priority: 'high'
    },
    {
      id: '2',
      title: '请假申请：王明的年假申请',
      type: 'leave',
      createTime: new Date(Date.now() - 7200000).toISOString(),
      creator: '王明',
      priority: 'medium'
    },
    {
      id: '3',
      title: '费用报销：办公用品采购',
      type: 'expense',
      createTime: new Date(Date.now() - 10800000).toISOString(),
      creator: '李四',
      priority: 'low'
    }
  ];

  doneList.value = [
    {
      id: '4',
      title: '合同审批：采购合同-2023156',
      type: 'contract',
      createTime: new Date(Date.now() - 86400000).toISOString(),
      creator: '张三',
      priority: 'medium',
      completeTime: new Date(Date.now() - 43200000).toISOString()
    },
    {
      id: '5',
      title: '会议纪要：季度总结会议',
      type: 'meeting',
      createTime: new Date(Date.now() - 172800000).toISOString(),
      creator: '李四',
      priority: 'low',
      completeTime: new Date(Date.now() - 86400000).toISOString()
    }
  ];

  pendingReadList.value = [
    {
      id: '6',
      title: '系统公告：清明节放假通知',
      type: 'notice',
      createTime: new Date(Date.now() - 1800000).toISOString(),
      creator: '系统管理员',
      priority: 'low'
    },
    {
      id: '7',
      title: '新功能上线通知',
      type: 'notice',
      createTime: new Date(Date.now() - 7200000).toISOString(),
      creator: '技术部',
      priority: 'medium'
    }
  ];
}

/** 查看详情 */
function handleView(item: BacklogItem) {
  message.info(`查看: ${item.title}`);
  // TODO: 跳转到详情页
}

/** 获取类型标签 */
function getTypeLabel(type: string): string {
  const typeMap: Record<string, string> = {
    contract: '合同',
    leave: '请假',
    expense: '报销',
    meeting: '会议',
    notice: '公告'
  };
  return typeMap[type] || '其他';
}

/** 获取类型颜色 */
function getTypeColor(type: string): 'success' | 'warning' | 'info' | 'error' | 'default' {
  const colorMap: Record<string, 'success' | 'warning' | 'info' | 'error' | 'default'> = {
    contract: 'warning',
    leave: 'info',
    expense: 'error',
    meeting: 'success',
    notice: 'default'
  };
  return colorMap[type] || 'default';
}

/** 格式化时间 */
function formatTime(time: string): string {
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  return date.toLocaleDateString();
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadBacklogData();
});
</script>

<template>
  <NCard title="待办事项" size="small">
    <template #header-extra>
      <NButton size="tiny" type="primary" text @click="loadBacklogData">
        刷新
      </NButton>
    </template>

    <NSpin :show="loading">
      <!-- 统计卡片 -->
      <NGrid :cols="3" :x-gap="12" :y-gap="12" class="mb-4">
        <NGi>
          <div
            class="stat-card"
            :class="{ active: activeTab === 'todo' }"
            @click="activeTab = 'todo'"
          >
            <div class="stat-icon todo">
              <NIcon><DocumentTextOutline /></NIcon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ statistics.todo }}</div>
              <div class="stat-label">待办</div>
            </div>
          </div>
        </NGi>
        <NGi>
          <div
            class="stat-card"
            :class="{ active: activeTab === 'done' }"
            @click="activeTab = 'done'"
          >
            <div class="stat-icon done">
              <NIcon><CheckmarkCircleOutline /></NIcon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ statistics.done }}</div>
              <div class="stat-label">已办</div>
            </div>
          </div>
        </NGi>
        <NGi>
          <div
            class="stat-card"
            :class="{ active: activeTab === 'pendingRead' }"
            @click="activeTab = 'pendingRead'"
          >
            <div class="stat-icon pending">
              <NIcon><EyeOutline /></NIcon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ statistics.pendingRead }}</div>
              <div class="stat-label">待阅</div>
            </div>
          </div>
        </NGi>
      </NGrid>

      <!-- 待办列表 -->
      <NList v-if="currentList.length > 0" hoverable clickable>
        <NListItem v-for="item in currentList" :key="item.id" @click="handleView(item)">
          <template #prefix>
            <NSpace align="center" :size="8">
              <NTag :type="getTypeColor(item.type)" size="small">
                {{ getTypeLabel(item.type) }}
              </NTag>
              <NTag
                v-if="item.priority === 'high'"
                type="error"
                size="small"
              >
                紧急
              </NTag>
            </NSpace>
          </template>

          <NGrid :cols="24" :x-gap="12">
            <NGi :span="18">
              <div class="item-title">{{ item.title }}</div>
              <NSpace :size="12" class="item-meta">
                <span>
                  <NIcon><PersonOutline /></NIcon>
                  {{ item.creator }}
                </span>
                <span>
                  <NIcon><TimeOutline /></NIcon>
                  {{ formatTime(item.createTime) }}
                </span>
              </NSpace>
            </NGi>
            <NGi :span="6" class="text-right">
              <NButton size="tiny" type="primary" text>
                查看
                <template #icon>
                  <NIcon><ArrowForwardOutline /></NIcon>
                </template>
              </NButton>
            </NGi>
          </NGrid>
        </NListItem>
      </NList>

      <!-- 空状态 -->
      <NEmpty v-else :description="activeTab === 'todo' ? '暂无待办事项' : activeTab === 'done' ? '暂无已办事项' : '暂无待阅事项'">
        <template #icon>
          <NIcon><DocumentTextOutline /></NIcon>
        </template>
      </NEmpty>
    </NSpin>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #fafafa;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
  border: 2px solid transparent;
}

.stat-card:hover {
  background: #f0f0f0;
}

.stat-card.active {
  background: #e6f7ff;
  border-color: #1890ff;
}

.stat-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #fff;
}

.stat-icon.todo {
  background: linear-gradient(135deg, #1890ff 0%, #52c41a 100%);
}

.stat-icon.done {
  background: linear-gradient(135deg, #52c41a 0%, #13c2c2 100%);
}

.stat-icon.pending {
  background: linear-gradient(135deg, #faad14 0%, #f5222d 100%);
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: #333;
}

.stat-label {
  font-size: 12px;
  color: #666;
}

.item-title {
  font-size: 13px;
  color: #333;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-meta {
  font-size: 12px;
  color: #999;
}

.text-right {
  text-align: right;
}
</style>
