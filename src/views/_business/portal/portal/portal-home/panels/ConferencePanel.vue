<script setup lang="ts">
/**
 * 会议面板组件
 * 展示会议信息
 */
import { computed, h, onMounted, ref } from 'vue';
import { NBadge, NButton, NDataTable, NEmpty, NIcon, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import { EllipsisHorizontalOutline, LocationOutline, TimeOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const activeTab = ref('all');

// 统计数据
const countList = ref({
  all: 4,
  未开始: 1,
  即将开始: 1,
  进行中: 1,
  已完成: 1
});

// 会议状态列表
const mStatuList = [
  { label: '未开始', value: '未开始' },
  { label: '即将开始', value: '即将开始' },
  { label: '进行中', value: '进行中' },
  { label: '已完成', value: '已完成' }
];

// 会议数据
const dataList = ref([
  {
    id: '1',
    title: '项目进度会议',
    room: { name: '会议室A' },
    status: '未开始',
    beginDate: '2026-04-07 10:00',
    deadline: '2026-04-06 18:00'
  },
  {
    id: '2',
    title: '技术方案评审',
    room: { name: '会议室B' },
    status: '即将开始',
    beginDate: '2026-04-06 15:00',
    deadline: '2026-04-06 10:00'
  },
  {
    id: '3',
    title: '周例会',
    room: { name: '会议室C' },
    status: '进行中',
    beginDate: '2026-04-06 14:00',
    deadline: '2026-04-06 12:00'
  },
  {
    id: '4',
    title: '培训会议',
    room: { name: '会议室A' },
    status: '已完成',
    beginDate: '2026-04-05 09:00',
    deadline: '2026-04-04 18:00'
  }
]);

// 表格列
const columns = [
  { title: '会议主题', key: 'title', ellipsis: { tooltip: true } },
  { title: '会议室', key: 'room.name', width: 100 },
  { title: '状态', key: 'status', width: 100 },
  { title: '开始时间', key: 'beginDate', width: 160 }
];

// 方法
function handleTabChange(key: string) {
  activeTab.value = key;
  if (key === 'all') {
    loadData();
  } else {
    dataList.value = dataList.value.filter(item => item.status === key);
  }
}

function loadData() {
  // 加载全部会议数据
}

function getStatusClass(status: string) {
  switch (status) {
    case '未开始':
      return 'status-a';
    case '即将开始':
      return 'status-b';
    case '进行中':
      return 'status-c';
    case '已完成':
      return 'status-d';
    default:
      return '';
  }
}

function getStatusType(status: string): 'default' | 'warning' | 'info' | 'success' {
  switch (status) {
    case '未开始':
      return 'default';
    case '即将开始':
      return 'warning';
    case '进行中':
      return 'info';
    case '已完成':
      return 'success';
    default:
      return 'default';
  }
}

function goToMeeting() {
  window.open('/meeting', '_blank');
}

function viewMeeting(row: any) {
  window.open(`/meeting/meetingDetails?id=${row.id}`, '_blank');
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

onMounted(() => {
  // 加载会议数据
});
</script>

<template>
  <PanelContainer title="会议面板" icon="i-carbon-events" :loading="loading" @refresh="handleRefresh">
    <div class="conference-panel">
      <!-- 顶部Tab -->
      <div class="panel-header">
        <NTabs type="line" :value="activeTab" size="small" @update:value="handleTabChange">
          <NTabPane
            name="all"
            :tab="() => h('span', {}, [
            '全部会议',
            h(NBadge, { count: countList.all, overflowCount: 999, offset: [6, -4] })
            "
          />
          <NTabPane
            v-for="ms in mStatuList"
            :key="ms.value"
            :name="ms.value"
            :tab="
              () =>
                h('span', {}, [
                  ms.label,
                  h(NBadge, { count: countList[ms.label] || 0, overflowCount: 999, offset: [6, -4] })
                ])
            "
          />
        </NTabs>

        <NButton text class="more-btn" @click="goToMeeting">
          <template #icon>
            <NIcon :component="EllipsisHorizontalOutline" :size="20" aria-hidden="true" />
          </template>
        </NButton>
      </div>

      <!-- 会议列表 -->
      <div class="meeting-list">
        <NEmpty v-if="dataList.length === 0" description="暂无会议数据" size="small" />

        <div
          v-for="item in dataList"
          v-else
          :key="item.id"
          class="meeting-item"
          role="button"
          tabindex="0"
          @click="viewMeeting(item)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="meeting-info">
            <div class="meeting-title">{{ item.title }}</div>
            <div class="meeting-meta">
              <span class="meeting-room">
                <NIcon :component="LocationOutline" :size="14" aria-hidden="true" />
                {{ item.room.name }}
              </span>
              <span class="meeting-time">
                <NIcon :component="TimeOutline" :size="14" aria-hidden="true" />
                {{ item.beginDate }}
              </span>
            </div>
          </div>
          <NTag :type="getStatusType(item.status)" size="small">
            {{ item.status }}
          </NTag>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.conference-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-header {
  position: relative;
  display: flex;
  align-items: flex-start;
}

.panel-header :deep(.n-tabs) {
  flex: 1;
}

.more-btn {
  position: absolute;
  right: 0;
  top: 0;
  color: #ccc;
}

.more-btn:hover {
  color: #0088fe;
}

.meeting-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.meeting-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.meeting-item:hover {
  background: #f0f7ff;
  box-shadow: 0 2px 8px rgba(0, 136, 254, 0.1);
}

.meeting-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meeting-title {
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.meeting-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: #999;
}

.meeting-room,
.meeting-time {
  display: flex;
  align-items: center;
  gap: 4px;
}

.status-a {
  color: #8c8c8c;
}

.status-b {
  color: #ff685e;
}

.status-c {
  color: #108de9;
}

.status-d {
  color: #17d117;
}
</style>
