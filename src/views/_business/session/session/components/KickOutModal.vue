<script setup lang="ts">
/**
 * 强制下线确认弹窗
 */
import { computed } from 'vue';
import { NAlert, NButton, NCard, NModal, NResult, NSpace } from 'naive-ui';
import type { Session } from '@/service/api/session';

interface Props {
  visible: boolean;
  session: Session | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:visible': [value: boolean];
  confirm: [];
  cancel: [];
}>();

const show = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const deviceName = computed(() => {
  if (!props.session) return '未知设备';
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

const deviceIcon = computed(() => {
  if (!props.session) return 'i-tabler:devices';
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

function handleConfirm() {
  emit('confirm');
}

function handleCancel() {
  emit('cancel');
}
</script>

<template>
  <NModal v-model:show="show" :mask-closable="false" preset="card" title="确认强制下线" style="width: 440px">
    <NCard v-if="session" :bordered="false" size="small">
      <NResult status="warning" title="确定要强制下线该设备吗？">
        <template #icon>
          <div class="device-icon-wrapper">
            <i :class="deviceIcon" />
          </div>
        </template>
        <template #footer>
          <div class="kickout-info">
            <div class="info-item">
              <span class="label">设备名称:</span>
              <span class="value">{{ deviceName }}</span>
            </div>
            <div v-if="session.browser || session.os" class="info-item">
              <span class="label">设备信息:</span>
              <span class="value">{{ session.browser }} / {{ session.os }}</span>
            </div>
            <div v-if="session.ipaddr || session.loginLocation" class="info-item">
              <span class="label">登录位置:</span>
              <span class="value">{{ session.loginLocation || session.ipaddr }}</span>
            </div>
            <div v-if="session.loginTime" class="info-item">
              <span class="label">登录时间:</span>
              <span class="value">{{ session.loginTime }}</span>
            </div>
          </div>

          <NAlert type="error" class="mt-4">
            <template #icon>
              <i class="i-tabler:alert-triangle" />
            </template>
            强制下线后，该设备将被立即登出，需要重新登录才能继续使用。
          </NAlert>
        </template>
      </NResult>
    </NCard>

    <template #action>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="error" @click="handleConfirm">
          <template #icon>
            <i class="i-tabler:logout" />
          </template>
          确认下线
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.device-icon-wrapper {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff7e6;
  border-radius: 50%;
  margin: 0 auto 16px;

  i {
    font-size: 32px;
    color: #fa8c16;
  }
}

.kickout-info {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 16px;
  text-align: left;

  .info-item {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
    font-size: 13px;

    &:last-child {
      margin-bottom: 0;
    }

    .label {
      color: var(--text-2);
      flex-shrink: 0;
    }

    .value {
      color: var(--text-1);
      word-break: break-all;
    }
  }
}
</style>
