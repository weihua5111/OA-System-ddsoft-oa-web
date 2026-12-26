<script setup lang="ts">
/**
 * 我的在线设备 + 踢出（P1-1）
 *
 * 20261022-chenweihua：移除「我的状态」下拉框（及 updateImStatus 调用）。
 * 在线/离线由 IM 长连接的真实状态决定，前端不提供手动切换入口，避免
 * 本地下拉值与服务端真实状态不一致（切了不生效 / 刷新后被打回）。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, useMessage } from 'naive-ui';
import { detectImDeviceType, kickImDevice, listImDevices } from '@/service/api/im-status';
import { getOrCreateImTabInstanceId } from '@/utils/websocket';
import { isOk } from '@/utils/response';

const message = useMessage();
const loading = ref(false);
const kickingId = ref('');
const devices = ref<any[]>([]);
const currentDeviceId = getOrCreateImTabInstanceId();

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
    const legacySuccess = (res as { success?: boolean } | null)?.success;
    if (isOk(res) || legacySuccess) {
      const data = res?.data || res;
      devices.value = Array.isArray(data?.devices) ? data.devices : Array.isArray(data) ? data : [];
    }
  } catch (e: any) {
    message.error(e?.message || '加载设备列表失败');
  } finally {
    loading.value = false;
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
    const legacySuccess = (res as { success?: boolean } | null)?.success;
    if (isOk(res) || legacySuccess) {
      message.success('已踢出该设备');
      await refreshDevices();
    } else {
      message.error(res.error?.message || '踢出失败');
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

onMounted(() => {
  refreshDevices();
});
</script>

<template>
  <div class="my-devices-panel">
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
/*
 * 20261022：本组件不再常驻在会话信息侧栏里，只在「实时状态与设备」弹框中渲染，
 * 所以去掉原先用来分隔侧栏区块的 border-top / 内边距（外边距由弹框卡片负责），
 * 只保留一条高度上限 + 内部滚动，设备很多时也不会把弹框撑出屏幕。
 */
.my-devices-panel {
  max-height: 56vh;
  overflow-y: auto;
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
  color: rgb(var(--primary-color));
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
