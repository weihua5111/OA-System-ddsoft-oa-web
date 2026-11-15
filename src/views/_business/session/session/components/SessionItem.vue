<script setup lang="ts">
/**
 * 会话项组件
 * 显示单个会话的详细信息
 */
import { computed } from 'vue';
import { NButton, NTag, NTooltip } from 'naive-ui';
import type { Session } from '@/service/api/session';

interface Props {
  session: Session;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  kickOut: [session: Session];
}>();

const deviceIcon = computed(() => {
  switch (props.session.deviceType) {
    case 'pc':
      return 'i-tabler:device-desktop';
    case 'mobile':
      return 'i-tabler:device-mobile';
    case 'tablet':
      return 'i-tabler:device-tablet';
    default:
      return 'i-tabler:devices';
  }
});

const deviceName = computed(() => {
  if (props.session.deviceName) {
    return props.session.deviceName;
  }
  switch (props.session.deviceType) {
    case 'pc':
      return 'Windows/Mac 电脑';
    case 'mobile':
      return '手机';
    case 'tablet':
      return '平板设备';
    default:
      return '未知设备';
  }
});

const browserInfo = computed(() => {
  return props.session.browser || '未知浏览器';
});

const osInfo = computed(() => {
  return props.session.os || '未知系统';
});

const locationInfo = computed(() => {
  return props.session.loginLocation || props.session.ipaddr || '未知位置';
});

const loginTime = computed(() => {
  if (props.session.loginTime) {
    return formatDateTime(props.session.loginTime);
  }
  return '-';
});

const lastAccessTime = computed(() => {
  if (props.session.lastAccessTime) {
    return formatDateTime(props.session.lastAccessTime);
  }
  return '-';
});

function formatDateTime(dateStr: string): string {
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function handleKickOut() {
  emit('kickOut', props.session);
}
</script>

<template>
  <div class="session-item" :class="{ 'is-current': session.isCurrent }">
    <div class="session-icon">
      <i :class="deviceIcon" />
    </div>

    <div class="session-info">
      <div class="info-header">
        <span class="device-name">{{ deviceName }}</span>
        <NTag v-if="session.isCurrent" type="success" size="small">当前设备</NTag>
      </div>

      <div class="info-details">
        <div class="detail-row">
          <i class="i-tabler:world" />
          <span>{{ locationInfo }}</span>
        </div>
        <div class="detail-row">
          <i class="i-tabler:browser" />
          <span>{{ browserInfo }} / {{ osInfo }}</span>
        </div>
        <div class="detail-row">
          <i class="i-tabler:login" />
          <span>登录时间: {{ loginTime }}</span>
        </div>
        <div class="detail-row">
          <i class="i-tabler:clock" />
          <span>最后访问: {{ lastAccessTime }}</span>
        </div>
      </div>
    </div>

    <div class="session-actions">
      <NTooltip v-if="session.isCurrent" trigger="hover">
        <template #trigger>
          <NTag type="info" size="small">当前会话</NTag>
        </template>
        这是您当前登录的设备
      </NTooltip>
      <NButton v-else type="error" size="small" ghost @click="handleKickOut">
        <template #icon>
          <i class="i-tabler:logout" />
        </template>
        强制下线
      </NButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
.session-item {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;

  &:hover {
    background: var(--surface-bg-color);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  }

  &.is-current {
    border-color: #52c41a;
    background: #f6ffed;
  }
}

.session-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 12px;
  flex-shrink: 0;

  i {
    font-size: 24px;
    color: rgb(var(--primary-color));
  }
}

.session-info {
  flex: 1;
  min-width: 0;
}

.info-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;

  .device-name {
    font-size: 15px;
    font-weight: 600;
    color: #34365f;
  }
}

.info-details {
  .detail-row {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--text-2);
    margin-bottom: 4px;

    i {
      color: var(--text-3);
      width: 16px;
    }
  }
}

.session-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
</style>
