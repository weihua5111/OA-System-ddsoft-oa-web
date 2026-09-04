<script setup lang="ts">
/**
 * FlowEngine IM 安全设置组件
 * 端到端加密 + 云同步设置界面
 * @author chenweihua
 */
import { ref, computed, onMounted } from 'vue';
import { NSwitch, NButton, NCard, NSpace, NText, NSpin, NTag, NTooltip } from 'naive-ui';

import { useImSecurity } from '@/composables/useImSecurity';
import { getLocale } from '@/utils/format';

const {
  state,
  encryptionEnabled,
  encryptionInitialized,
  syncEnabled,
  syncStatus,
  lastSyncTime,
  enableEncryption,
  disableEncryption,
  enableCloudSync,
  disableCloudSync,
  triggerSync,
  initialize,
} = useImSecurity();

// 加载状态
const loading = ref(true);
const syncing = ref(false);

const lastSyncTimeText = computed(() => {
  if (!lastSyncTime.value) return '从未同步';
  const date = new Date(lastSyncTime.value);
  return date.toLocaleString(getLocale());
});

const encryptionStatusText = computed(() => {
  if (!encryptionInitialized.value) return '未初始化';
  return encryptionEnabled.value ? '已启用' : '已禁用';
});

const encryptionStatusType = computed(() => {
  if (!encryptionInitialized.value) return 'warning';
  return encryptionEnabled.value ? 'success' : 'default';
});

const syncStatusText = computed(() => {
  switch (syncStatus.value) {
    case 'idle':
      return '空闲';
    case 'syncing':
      return '同步中...';
    case 'success':
      return '同步成功';
    case 'error':
      return '同步失败';
    default:
      return '未知';
  }
});

async function handleEncryptionChange(value: boolean) {
  if (value) {
    await enableEncryption();
  } else {
    disableEncryption();
  }
}

async function handleSyncChange(value: boolean) {
  if (value) {
    enableCloudSync();
  } else {
    disableCloudSync();
  }
}

async function handleManualSync() {
  syncing.value = true;
  try {
    await triggerSync();
  } finally {
    syncing.value = false;
  }
}

onMounted(async () => {
  loading.value = true;
  try {
    await initialize();
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="im-security-settings">
    <NCard title="安全设置" size="small">
      <NSpin :show="loading">
        <!-- 端到端加密设置 -->
        <div class="setting-item">
          <div class="setting-info">
            <div class="setting-title">
              <span>端到端加密</span>
              <NTag :type="encryptionStatusType as any" size="small">
                {{ encryptionStatusText }}
              </NTag>
            </div>
            <div class="setting-desc">
              启用后，消息将在发送端加密，只有接收端才能解密。
              服务器无法查看您的消息内容。
            </div>
            <div v-if="encryptionEnabled && state.publicKey" class="setting-hint">
              您的公钥已生成并上传
            </div>
          </div>
          <div class="setting-control">
            <NSwitch
              :value="encryptionEnabled"
              :disabled="!encryptionInitialized"
              @update:value="handleEncryptionChange"
            />
          </div>
        </div>

        <NDivider />

        <!-- 云同步设置 -->
        <div class="setting-item">
          <div class="setting-info">
            <div class="setting-title">
              <span>消息云同步</span>
              <NTag :type="syncEnabled ? 'success' : 'default'" size="small">
                {{ syncEnabled ? '已启用' : '已禁用' }}
              </NTag>
            </div>
            <div class="setting-desc">
              启用后，您的消息将在云端同步，换设备也能查看历史消息。
              未同步的消息会保存在本地。
            </div>
            <div class="setting-hint">
              设备ID: {{ state.deviceId || '未生成' }}
            </div>
          </div>
          <div class="setting-control">
            <NSwitch
              :value="syncEnabled"
              @update:value="handleSyncChange"
            />
          </div>
        </div>

        <NDivider />

        <!-- 同步状态 -->
        <div v-if="syncEnabled" class="sync-status">
          <div class="status-row">
            <NText depth="3">同步状态:</NText>
            <NText>{{ syncStatusText }}</NText>
          </div>
          <div class="status-row">
            <NText depth="3">最后同步:</NText>
            <NText>{{ lastSyncTimeText }}</NText>
          </div>
          <div class="status-row">
            <NButton
              size="small"
              :loading="syncing"
              :disabled="syncStatus === 'syncing'"
              @click="handleManualSync"
            >
              立即同步
            </NButton>
          </div>
        </div>

        <!-- 安全提示 -->
        <div class="security-tips">
          <div class="tips-title">
            <i class="i-carbon-information" />
            安全提示
          </div>
          <ul class="tips-list">
            <li>端到端加密确保只有通信双方能读取消息内容</li>
            <li>加密密钥仅存储在您的设备上，请勿泄露</li>
            <li>云同步仅同步消息数据，不同步加密密钥</li>
            <li>如需更换设备，需要重新启用加密并交换密钥</li>
          </ul>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.im-security-settings {
  padding: 16px;
}

.setting-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 12px 0;
}

.setting-info {
  flex: 1;
  margin-right: 16px;
}

.setting-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 500;
  margin-bottom: 6px;
}

.setting-desc {
  font-size: 13px;
  color: var(--n-text-color-3, var(--text-3));
  line-height: 1.5;
  margin-bottom: 4px;
}

.setting-hint {
  font-size: 12px;
  color: var(--n-text-color-2, var(--text-2));
  margin-top: 4px;
}

.setting-control {
  flex-shrink: 0;
}

.sync-status {
  padding: 12px;
  background: var(--fill-2);
  border-radius: 8px;
  margin-bottom: 16px;
}

.status-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.status-row:last-child {
  margin-bottom: 0;
}

.security-tips {
  background: #fff7e6;
  border: 1px solid #ffe7b3;
  border-radius: 8px;
  padding: 12px 16px;
  margin-top: 16px;
}

.tips-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #ad6800;
  margin-bottom: 8px;
}

.tips-list {
  margin: 0;
  padding-left: 20px;
  font-size: 12px;
  color: #7c6a4f;
  line-height: 1.8;
}

.tips-list li {
  list-style-type: disc;
}
</style>
