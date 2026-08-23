<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { $t } from '@/locales';

defineOptions({
  name: 'ConferencePanel'
});

interface MeetingItem {
  id: number;
  title: string;
  room: string;
  status: string;
  beginDate: string;
  deadline: string;
}

const router = useRouter();
const activeTab = ref('all');
const loading = ref(false);
const meetingList = ref<MeetingItem[]>([]);

const statusCount = ref({
  all: 5,
  notStart: 2,
  starting: 1,
  inProgress: 1,
  completed: 1
});

const columns = [
  { title: $t('page.home.meetingTopic'), key: 'title', ellipsis: true },
  { title: $t('page.home.meetingRoom'), key: 'room', width: 100 },
  { title: $t('page.home.meetingStatus'), key: 'status', width: 90 },
  { title: $t('page.home.startTime'), key: 'beginDate', width: 120 }
];

const mockMeetings: MeetingItem[] = [
  { id: 1, title: '产品需求评审会议', room: '第一会议室', status: '未开始', beginDate: '2026-04-07 09:00', deadline: '2026-04-06 18:00' },
  { id: 2, title: '技术方案研讨', room: '第二会议室', status: '即将开始', beginDate: '2026-04-07 14:00', deadline: '2026-04-07 10:00' },
  { id: 3, title: '项目进度汇报', room: '第三会议室', status: '进行中', beginDate: '2026-04-07 10:00', deadline: '2026-04-07 08:00' },
  { id: 4, title: '周例会', room: '第一会议室', status: '已完成', beginDate: '2026-04-06 15:00', deadline: '2026-04-06 12:00' },
  { id: 5, title: '客户沟通会议', room: 'VIP会议室', status: '未开始', beginDate: '2026-04-08 10:00', deadline: '2026-04-07 18:00' }
];

onMounted(() => {
  loadMeetings();
  loadStatusCount();
});

function loadMeetings() {
  loading.value = true;
  setTimeout(() => {
    meetingList.value = mockMeetings;
    loading.value = false;
  }, 300);
}

function loadStatusCount() {
  statusCount.value = {
    all: 5,
    notStart: 2,
    starting: 1,
    inProgress: 1,
    completed: 1
  };
}

function handleTabChange(key: string) {
  activeTab.value = key;
  if (key === 'all') {
    meetingList.value = mockMeetings;
  } else {
    meetingList.value = mockMeetings.filter(m => {
      if (key === 'notStart') return m.status === '未开始';
      if (key === 'starting') return m.status === '即将开始';
      if (key === 'inProgress') return m.status === '进行中';
      if (key === 'completed') return m.status === '已完成';
      return true;
    });
  }
}

function getStatusType(status: string): 'default' | 'warning' | 'processing' | 'success' | 'error' {
  switch (status) {
    case '未开始':
      return 'default';
    case '即将开始':
      return 'warning';
    case '进行中':
      return 'processing';
    case '已完成':
      return 'success';
    default:
      return 'default';
  }
}

function openMeeting(id: number) {
  const routeData = router.resolve({ path: `/meeting/meetingDetails?id=${id}` });
  window.open(routeData.href, '_blank');
}

function goToList() {
  const routeData = router.resolve({ path: '/meeting/meetingList' });
  window.open(routeData.href, '_blank');
}
</script>

<template>
  <NCard :bordered="false" class="card-wrapper" size="small">
    <template #header>
      <div class="card-header">
        <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
          <NTab name="all">
            <NBadge :value="statusCount.all" :max="99">
              <span class="tab-label">{{ $t('page.home.allMeetings') }}</span>
            </NBadge>
          </NTab>
          <NTab name="notStart">
            <NBadge :value="statusCount.notStart" :max="99">
              <span class="tab-label">未开始</span>
            </NBadge>
          </NTab>
          <NTab name="inProgress">
            <NBadge :value="statusCount.inProgress" :max="99">
              <span class="tab-label">进行中</span>
            </NBadge>
          </NTab>
        </NTabs>
        <div class="more-btn" @click="goToList">
          <SvgIcon icon="ant-design:ellipsis-outlined" class="text-20px" />
        </div>
      </div>
    </template>

    <NDataTable
      :columns="columns"
      :data="meetingList"
      :loading="loading"
      :pagination="false"
      :row-key="(row: MeetingItem) => row.id"
      size="small"
      @row-click="(row: MeetingItem) => openMeeting(row.id)"
    >
      <template #title="{ row }">
        <span class="meeting-title">{{ row.title }}</span>
      </template>
      <template #room="{ row }">
        <NTag size="small" :bordered="false">{{ row.room }}</NTag>
      </template>
      <template #status="{ row }">
        <NTag :type="getStatusType(row.status)" size="small">
          {{ row.status }}
        </NTag>
      </template>
    </NDataTable>
  </NCard>
</template>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tab-label {
  margin-right: 8px;
}

.more-btn {
  cursor: pointer;
  color: #ccc;
  padding: 4px;
  transition: color 0.3s;
}

.more-btn:hover {
  color: #18a058;
}

.meeting-title {
  cursor: pointer;
  transition: color 0.2s;
}

.meeting-title:hover {
  color: #18a058;
}
</style>
