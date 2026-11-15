<script setup lang="ts">
/**
 * 合同签署入口Tab组件
 *
 * 功能说明：
 * 1. 签署状态卡片 - 显示当前签署状态
 * 2. 发起签署 - 发起签署流程入口
 * 3. 签署进度 - 签署流程进度展示
 */
import { computed, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NResult,
  NSpace,
  NSpin,
  NTag
} from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  CloudUploadOutline,
  CreateOutline,
  DocumentTextOutline,
  PersonOutline,
  TimeOutline
} from '@vicons/ionicons5';

// ==================== 类型定义 ====================

/** 签署状态枚举 */
type SignStatus = 'unsigned' | 'pending' | 'signed' | 'rejected' | 'expired';

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  contractName: ''
});

/** 签署状态配置 */
const SIGN_STATUS_MAP: Record<SignStatus, { label: string; color: string; bgColor: string; description: string }> = {
  unsigned: {
    label: '未发起',
    color: '#909399',
    bgColor: '#f4f4f5',
    description: '尚未发起签署流程'
  },
  pending: {
    label: '签署中',
    color: '#0088fe',
    bgColor: '#e6f7ff',
    description: '等待各方签署'
  },
  signed: {
    label: '已签署',
    color: '#67c23a',
    bgColor: '#f0f9eb',
    description: '所有签署方已完成签署'
  },
  rejected: {
    label: '已拒绝',
    color: '#f56c6c',
    bgColor: '#fef0f0',
    description: '签署被拒绝'
  },
  expired: {
    label: '已过期',
    color: '#e6a23c',
    bgColor: '#fdf6ec',
    description: '签署链接已过期'
  }
};

/** 签署方信息 */
interface SignerInfo {
  id: string;
  name: string;
  avatar?: string;
  organization?: string;
  status: 'waiting' | 'signed' | 'rejected';
  signTime?: string;
  order: number;
}

/** 签署进度项 */
interface SignProgressItem {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  operator?: string;
  operateTime?: string;
  note?: string;
}

// ==================== Props 定义 ====================

interface Props {
  /** 合同ID */
  contractId: string;
  /** 合同名称 */
  contractName?: string;
}

// ==================== 组件状态 ====================

const loading = ref(false);
const signStatus = ref<SignStatus>('unsigned');
const signers = ref<SignerInfo[]>([]);
const signProgress = ref<SignProgressItem[]>([]);

// ==================== 计算属性 ====================

const statusConfig = computed(() => SIGN_STATUS_MAP[signStatus.value]);

const canInitiateSign = computed(() => {
  return signStatus.value === 'unsigned' || signStatus.value === 'rejected';
});

const isSigning = computed(() => signStatus.value === 'pending');

const signedCount = computed(() => {
  return signers.value.filter(s => s.status === 'signed').length;
});

const totalSigners = computed(() => signers.value.length);

const signProgressPercentage = computed(() => {
  if (totalSigners.value === 0) return 0;
  return Math.round((signedCount.value / totalSigners.value) * 100);
});

// ==================== 方法 ====================

/** 发起签署 */
async function handleInitiateSign() {
  loading.value = true;
  try {
    // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
    // TODO: 调用后端API发起签署
  } finally {
    loading.value = false;
  }
}

/** 查看签署详情 */
function handleViewSignDetail() {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // TODO: 跳转到签署详情页
}

/** 催签 */
function handleRemindSign() {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // TODO: 调用后端API发送催签提醒
}
</script>

<template>
  <div class="contract-sign-entry">
    <!-- 签署状态卡片 -->
    <NCard title="签署状态" :bordered="false" class="sign-status-card">
      <NGrid :cols="3" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
        <!-- 状态标签 -->
        <NGi>
          <div class="status-section">
            <NTag
              :color="{ color: statusConfig.bgColor, textColor: statusConfig.color, borderColor: statusConfig.color }"
              round
              size="large"
            >
              <template #icon>
                <NIcon
                  :component="
                    signStatus === 'signed'
                      ? CheckmarkCircleOutline
                      : signStatus === 'pending'
                        ? TimeOutline
                        : AlertCircleOutline
                  "
                  aria-hidden="true"
                />
              </template>
              {{ statusConfig.label }}
            </NTag>
            <p class="status-description">{{ statusConfig.description }}</p>
          </div>
        </NGi>

        <!-- 签署进度 -->
        <NGi :span="2">
          <div class="progress-section">
            <div class="progress-header">
              <span class="progress-label">签署进度</span>
              <span class="progress-value">{{ signedCount }} / {{ totalSigners }}</span>
            </div>
            <NProgress
              type="line"
              :percentage="signProgressPercentage"
              :color="statusConfig.color"
              rail-color="#f0f0f0"
              :height="8"
              :border-radius="4"
              :fill-border-radius="4"
            />
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 发起签署按钮区域 -->
    <NCard title="签署操作" :bordered="false" class="sign-action-card">
      <NSpin :show="loading">
        <div class="action-content">
          <!-- 未发起或被拒绝状态 -->
          <template v-if="canInitiateSign">
            <NResult status="info" title="尚未发起签署" description="请确认合同内容无误后发起签署流程">
              <template #icon>
                <NIcon :component="DocumentTextOutline" :size="64" color="#0088fe" aria-hidden="true" />
              </template>
              <template #footer>
                <NSpace justify="center">
                  <NButton type="primary" size="large" @click="handleInitiateSign">
                    <template #icon>
                      <NIcon :component="CreateOutline" aria-hidden="true" />
                    </template>
                    发起签署
                  </NButton>
                  <NButton size="large" @click="handleViewSignDetail">查看合同内容</NButton>
                </NSpace>
              </template>
            </NResult>
          </template>

          <!-- 签署中状态 -->
          <template v-else-if="isSigning">
            <NAlert type="info" title="签署流程进行中" class="sign-alert">
              <template #icon>
                <NIcon :component="TimeOutline" aria-hidden="true" />
              </template>
              等待各签署方完成签署操作，您可以通过下方签署方列表查看详情。
            </NAlert>

            <!-- 签署方列表 -->
            <NDivider>签署方</NDivider>
            <div class="signers-list">
              <div v-for="signer in signers" :key="signer.id" class="signer-item">
                <div class="signer-info">
                  <NIcon :component="PersonOutline" :size="20" aria-hidden="true" />
                  <div class="signer-details">
                    <span class="signer-name">{{ signer.name }}</span>
                    <span class="signer-org">{{ signer.organization }}</span>
                  </div>
                </div>
                <NTag
                  :type="signer.status === 'signed' ? 'success' : signer.status === 'rejected' ? 'error' : 'default'"
                  size="small"
                >
                  {{ signer.status === 'signed' ? '已签署' : signer.status === 'rejected' ? '已拒绝' : '待签署' }}
                </NTag>
              </div>
              <NEmpty v-if="signers.length === 0" description="暂无签署方信息" />
            </div>

            <!-- 操作按钮 -->
            <div class="action-buttons">
              <NButton @click="handleRemindSign">催签</NButton>
              <NButton @click="handleViewSignDetail">查看详情</NButton>
            </div>
          </template>

          <!-- 已签署状态 -->
          <template v-else-if="signStatus === 'signed'">
            <NResult status="success" title="签署已完成" description="所有签署方已完成签署操作">
              <template #icon>
                <NIcon :component="CheckmarkCircleOutline" :size="64" color="#67c23a" aria-hidden="true" />
              </template>
              <template #footer>
                <NSpace justify="center">
                  <NButton type="primary" @click="handleViewSignDetail">
                    <template #icon>
                      <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                    </template>
                    下载签署文件
                  </NButton>
                  <NButton @click="handleViewSignDetail">查看签署详情</NButton>
                </NSpace>
              </template>
            </NResult>
          </template>

          <!-- 已过期状态 -->
          <template v-else-if="signStatus === 'expired'">
            <NResult status="warning" title="签署链接已过期" description="请重新发起签署流程">
              <template #icon>
                <NIcon :component="AlertCircleOutline" :size="64" color="#e6a23c" aria-hidden="true" />
              </template>
              <template #footer>
                <NSpace justify="center">
                  <NButton type="primary" @click="handleInitiateSign">重新发起签署</NButton>
                </NSpace>
              </template>
            </NResult>
          </template>
        </div>
      </NSpin>
    </NCard>

    <!-- 签署进度占位 -->
    <NCard title="签署进度" :bordered="false" class="sign-progress-card">
      <template #header-extra>
        <NButton text type="primary" @click="handleViewSignDetail">查看全部</NButton>
      </template>
      <NEmpty description="暂无签署进度记录">
        <template #icon>
          <NIcon :component="TimeOutline" :size="48" color="#c0c4cc" aria-hidden="true" />
        </template>
      </NEmpty>
    </NCard>

    <!-- 签署信息描述 -->
    <NCard title="签署信息" :bordered="false" class="sign-info-card">
      <NDescriptions label-placement="left" :column="2">
        <NDescriptionsItem label="签署方式">
          <!-- TODO: 接入实际签署方式 -->
          平台签署
        </NDescriptionsItem>
        <NDescriptionsItem label="签署类型">
          <!-- TODO: 接入实际签署类型 -->
          全文签署
        </NDescriptionsItem>
        <NDescriptionsItem label="发起时间">
          <!-- TODO: 接入实际发起时间 -->
          -
        </NDescriptionsItem>
        <NDescriptionsItem label="签署截止时间">
          <!-- TODO: 接入实际截止时间 -->
          -
        </NDescriptionsItem>
      </NDescriptions>
    </NCard>
  </div>
</template>

<style scoped>
.contract-sign-entry {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

/* 签署状态卡片 */
.sign-status-card {
  border-radius: 8px;
}

.status-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 0;
}

.status-description {
  margin: 0;
  font-size: 14px;
  color: var(--text-2);
}

.progress-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 0;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.progress-label {
  font-size: 14px;
  color: var(--text-2);
}

.progress-value {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

/* 签署操作卡片 */
.sign-action-card {
  border-radius: 8px;
}

.action-content {
  min-height: 200px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.sign-alert {
  margin-bottom: 16px;
  width: 100%;
}

.signers-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 500px;
}

.signer-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.signer-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.signer-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.signer-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.signer-org {
  font-size: 12px;
  color: var(--text-3);
}

.action-buttons {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}

/* 签署进度卡片 */
.sign-progress-card {
  border-radius: 8px;
}

/* 签署信息卡片 */
.sign-info-card {
  border-radius: 8px;
}
</style>
