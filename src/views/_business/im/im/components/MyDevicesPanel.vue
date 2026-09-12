<script setup lang="ts">
/**
 * 我的在线设备 + 状态切换（P1-1）
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NSelect, useMessage } from 'naive-ui';
import {
  detectImDeviceType,
  getImUserStatus,
  kickImDevice,
  listImDevices,
  updateImStatus
} from '@/service/api/im-status';
import { getOrCreateImTabInstanceId } from '@/utils/websocket';
import { isOk } from '@/utils/response';
import { getCurrentUserId } from '../utils/user-cache';

const message = useMessage();
const loading = ref(false);
const kickingId = ref('');
const devices = ref<any[]>([]);
const myStatus = ref('online');
const currentDeviceId = getOrCreateImTabInstanceId();

const statusOptions = [
  { label: '在线', value: 'online' },
  { label: '忙碌', value: 'busy' },
  { label: '离开', value: 'away' },
  { label: '隐身/离线', value: 'offline' }
];

const deviceTypeLabel = (t: string) => {
  const map: Record<string, string> = {
    WEB: '网页端',
    PC: '电脑端',
    MOBILE: '手机端',
    TABLET: '平板端'
  };
  return map[String(t || '').toUpperCase()] || t || '未知';
};

const sortedDevices = computed(() => {
  return [...devices.value].sort((a, b) => Number(b.lastActive || 0) - Number(a.lastActive || 0));
});

async function refreshDevices() {
  loading.value = true;
  try {
    const res = await listImDevices();
    if (isOk(res) || res?.success) {
      const data = res?.data || res;
      devices.value = Array.isArray(data?.devices) ? data.devices : Array.isArray(data) ? data : [];
    }
  } catch (e: any) {
    message.error(e?.message || '加载设备列表失败');
  } finally {
    loading.value = false;
  }
}

async function onStatusChange(val: string) {
  myStatus.value = val;
  try {
    const res = await updateImStatus(val);
    if (isOk(res) || res?.success !== false) {
      message.success('状态已更新');
    } else {
      message.error(res?.error || '状态更新失败');
    }
  } catch (e: any) {
    message.error(e?.message || '状态更新失败');
  }
}

async function onKick(deviceId: string) {
  if (!deviceId || deviceId === currentDeviceId) {
    message.warning('不能踢出当前设备');
    return;
  }
  kickingId.value = deviceId;
  try {
    const res = await kickImDevice(deviceId, currentDeviceId);
    if (isOk(res) || res?.success) {
      message.success('已踢出该设备');
      await refreshDevices();
    } else {
      message.error(res?.error || '踢出失败');
    }
  } catch (e: any) {
    message.error(e?.message || '踢出失败');
  } finally {
    kickingId.value = '';
  }
}

function formatTime(ts: number) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

async function refreshMyStatus() {
  const uid = getCurrentUserId();
  if (!uid) return;
  try {
    const res = await getImUserStatus(String(uid));
    const data = res?.data || res;
    if (data?.status) {
      myStatus.value = String(data.status);
    }
  } catch {
    // 忽略：保留默认 online，不阻断设备列表
  }
}

onMounted(() => {
  refreshDevices();
  refreshMyStatus();
});
</script>

<template>
  <div class="my-devices-panel">
    <div class="panel-row status-row">
      <span class="label">我的状态</span>
      <NSelect
        v-model:value="myStatus"
        :options="statusOptions"
        size="small"
        style="width: 140px"
        @update:value="onStatusChange"
      />
    </div>

    <div class="panel-head">
      <span class="title">在线设备</span>
      <NButton size="tiny" quaternary :loading="loading" @click="refreshDevices">刷新</NButton>
    </div>

    <div v-if="sortedDevices.length === 0" class="empty">暂无在线设备</div>
    <div v-for="d in sortedDevices" :key="d.deviceId" class="device-item">
      <div class="device-main">
        <div class="device-name">
          {{ d.deviceName || deviceTypeLabel(d.deviceType) }}
          <span v-if="d.deviceId === currentDeviceId" class="current-tag">本机</span>
        </div>
        <div class="device-meta">
          {{ deviceTypeLabel(d.deviceType) }}
          <template v-if="d.lastActive">· {{ formatTime(Number(d.lastActive)) }}</template>
        </div>
      </div>
      <NButton
        v-if="d.deviceId !== currentDeviceId"
        size="tiny"
        type="error"
        secondary
        :loading="kickingId === d.deviceId"
        @click="onKick(d.deviceId)"
      >
        踢出
      </NButton>
    </div>

    <div class="hint">本机类型：{{ deviceTypeLabel(detectImDeviceType()) }}</div>
  </div>
</template>

<style scoped>
.my-devices-panel {
  padding: 12px 14px;
  border-top: 1px solid var(--line-color, #eee);
}
.panel-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.label {
  font-size: 13px;
  color: var(--text-2, #666);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.title {
  font-size: 13px;
  font-weight: 600;
}
.empty {
  font-size: 12px;
  color: var(--text-3, #999);
  padding: 8px 0;
}
.device-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color, #f0f0f0);
}
.device-name {
  font-size: 13px;
  color: var(--text-1, #333);
}
.current-tag {
  margin-left: 6px;
  font-size: 11px;
  color: #1890ff;
}
.device-meta {
  font-size: 11px;
  color: var(--text-3, #999);
  margin-top: 2px;
}
.hint {
  margin-top: 8px;
  font-size: 11px;
  color: var(--text-3, #999);
}
</style>
