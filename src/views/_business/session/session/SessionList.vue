<script setup lang="ts">
/**
 * 会话列表组件
 * 功能：
 * - 显示当前用户的所有登录会话
 * - 支持按设备类型筛选（PC端、移动端）
 * - 一键强制下线功能
 */
import { ref, shallowRef, computed, onMounted } from 'vue';
import {
  NButton,
  NSelect,
  NEmpty,
  NSpin,
  NStatistic,
  NGrid,
  NGridItem,
  useMessage
} from 'naive-ui';
import { useI18n } from 'vue-i18n';
import { fetchSessionList, fetchKickoutSession, type Session } from '@/service/api/session';
import SessionItem from './components/SessionItem.vue';
import KickOutModal from './components/KickOutModal.vue';

defineOptions({ name: 'SessionList' });

const { t } = useI18n();
const message = useMessage();

const loading = ref(false);
const sessionList = shallowRef<Session[]>([]);
const selectedDeviceType = ref<string | null>(null);
const kickOutModalVisible = ref(false);
const currentSession = ref<Session | null>(null);

const deviceTypeOptions = [
  { label: '全部设备', value: null },
  { label: 'PC端', value: 'pc' },
  { label: '移动端', value: 'mobile' },
  { label: '平板', value: 'tablet' }
];

const filteredSessions = computed(() => {
  if (!selectedDeviceType.value) {
    return sessionList.value;
  }
  return sessionList.value.filter(
    session => session.deviceType === selectedDeviceType.value
  );
});

const sessionStats = computed(() => {
  const total = sessionList.value.length;
  const pcCount = sessionList.value.filter(s => s.deviceType === 'pc').length;
  const mobileCount = sessionList.value.filter(s => s.deviceType === 'mobile').length;
  return { total, pcCount, mobileCount };
});

async function loadSessionList() {
  loading.value = true;
  try {
    const { error, data } = await fetchSessionList();
    if (error) return;
    if (data) {
      const list = data.list || [];
      sessionList.value = list;
    }
  } catch (err) {
    console.error('加载会话列表失败', err);
    message.error('加载会话列表失败');
  } finally {
    loading.value = false;
  }
}

function handleKickOut(session: Session) {
  currentSession.value = session;
  kickOutModalVisible.value = true;
}

async function confirmKickOut() {
  if (!currentSession.value) return;
  try {
    const { error } = await fetchKickoutSession(currentSession.value.sessionId);
    if (error) return;
    message.success('强制下线成功');
    kickOutModalVisible.value = false;
    loadSessionList();
  } catch (err) {
    console.error('强制下线失败', err);
    message.error('强制下线失败');
  }
}

function handleKickOutCancel() {
  kickOutModalVisible.value = false;
  currentSession.value = null;
}

function getDeviceIcon(deviceType: string) {
  switch (deviceType) {
    case 'pc':
      return 'i-tabler:device-desktop';
    case 'mobile':
      return 'i-tabler:device-mobile';
    case 'tablet':
      return 'i-tabler:device-tablet';
    default:
      return 'i-tabler:devices';
  }
}

onMounted(() => {
  loadSessionList();
});
</script>

<template>
  <div class="session-list-container">
    <div class="list-header">
      <div class="header-left">
        <NSelect
          v-model:value="selectedDeviceType"
          :options="deviceTypeOptions"
          placeholder="筛选设备类型"
          clearable
          style="width: 160px"
        />
      </div>
      <div class="header-right">
        <NButton @click="loadSessionList">
          <template #icon>
            <i class="i-tabler:refresh" />
          </template>
          {{ t('common.refresh') || '刷新' }}
        </NButton>
      </div>
    </div>

    <div class="session-stats">
      <NGrid :cols="3" :x-gap="16">
        <NGridItem>
          <NStatistic label="总会话数" :value="sessionStats.total">
            <template #prefix>
              <i class="i-tabler:list text-blue-500" />
            </template>
          </NStatistic>
        </NGridItem>
        <NGridItem>
          <NStatistic label="PC端" :value="sessionStats.pcCount">
            <template #prefix>
              <i class="i-tabler:device-desktop text-green-500" />
            </template>
          </NStatistic>
        </NGridItem>
        <NGridItem>
          <NStatistic label="移动端" :value="sessionStats.mobileCount">
            <template #prefix>
              <i class="i-tabler:device-mobile text-orange-500" />
            </template>
          </NStatistic>
        </NGridItem>
      </NGrid>
    </div>

    <NSpin :show="loading" class="session-list-content">
      <div v-if="filteredSessions.length > 0" class="session-items">
        <SessionItem
          v-for="session in filteredSessions"
          :key="session.sessionId"
          :session="session"
          @kick-out="handleKickOut"
        />
      </div>
      <NEmpty v-else-if="!loading" description="暂无会话记录" size="large">
        <template #icon>
          <i class="i-tabler:devices text-4xl text-gray-300" />
        </template>
      </NEmpty>
    </NSpin>

    <KickOutModal
      v-model:visible="kickOutModalVisible"
      :session="currentSession"
      @confirm="confirmKickOut"
      @cancel="handleKickOutCancel"
    />
  </div>
</template>

<style scoped lang="scss">
.session-list-container {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  margin-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.session-stats {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 16px;

  :deep(.n-statistic) {
    .n-statistic__label {
      font-size: 13px;
      color: #666;
    }
    .n-statistic__value {
      font-size: 24px;
      font-weight: 600;
    }
  }
}

.session-list-content {
  flex: 1;
  overflow: auto;
}

.session-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
