<script setup lang="ts">
/**
 * 催办按钮组件
 * 支持催办单个审批人和催办所有待审批人
 */
import { defineOptions } from 'vue';
import { ref, onMounted } from 'vue';
import {
  NButton,
  NDropdown,
  NIcon,
  NPopover,
  useMessage
} from 'naive-ui';
import {
  ChevronDownOutline,
  TimeOutline,
  ListOutline
} from '@vicons/ionicons5';;;
import {
  fetchUrgent,
  fetchUrgentAll,
  fetchUrgeStatus,
  type UrgeStatus
} from '@/service/api/workflow/tableFlowData';

defineOptions({ name: 'UrgeButton' });

// ==================== Props & Emits ====================

interface Props {
  /** 流程数据ID */
  dataId: string;
  /** 表单ID */
  formId: string;
  /** 是否显示催办所有人按钮 */
  showUrgeAll?: boolean;
  /** 是否显示催办历史入口 */
  showHistory?: boolean;
}

interface Emits {
  (e: 'success'): void;
  (e: 'history'): void;
  (e: 'error', message: string): void;
}

const props = withDefaults(defineProps<Props>(), {
  showUrgeAll: false,
  showHistory: true
});
const emit = defineEmits<Emits>();

// ==================== 状态 ====================

const message = useMessage();

/** 催办按钮加载状态 */
const urgingSingle = ref(false);
const urgingAll = ref(false);

/** 催办状态 */
const urgeStatus = ref<UrgeStatus | null>(null);
const loadingStatus = ref(false);

/** 催办下拉菜单选项 */
const urgeOptions = [
  {
    label: '催办所有人',
    key: 'all',
    icon: () => h(NIcon, null, { default: () => h(NotiOutline) })
  }
];

// ==================== 方法 ====================

/** 加载催办状态 */
async function loadUrgeStatus() {
  if (!props.dataId) return;

  loadingStatus.value = true;
  try {
    const res = await fetchUrgeStatus(props.dataId);
    urgeStatus.value = res;
  } catch {
    console.error('加载催办状态失败');
  } finally {
    loadingStatus.value = false;
  }
}

/** 催办单个审批人 */
async function handleUrgeSingle() {
  if (!props.dataId || !props.formId) {
    message.warning('参数错误');
    return;
  }

  if (urgeStatus.value && !urgeStatus.value.canUrge) {
    message.warning(urgeStatus.value.remainTimeText || '催办频率限制中，请稍后再试');
    return;
  }

  urgingSingle.value = true;
  try {
    await fetchUrgent(props.dataId, props.formId);
    message.success('催办成功');
    emit('success');
    await loadUrgeStatus();
  } catch {
    message.error('催办失败');
    emit('error', '催办失败');
  } finally {
    urgingSingle.value = false;
  }
}

/** 催办所有待审批人 */
async function handleUrgeAll() {
  if (!props.dataId || !props.formId) {
    message.warning('参数错误');
    return;
  }

  if (urgeStatus.value && !urgeStatus.value.canUrge) {
    message.warning(urgeStatus.value.remainTimeText || '催办频率限制中，请稍后再试');
    return;
  }

  urgingAll.value = true;
  try {
    await fetchUrgentAll(props.dataId, props.formId);
    message.success('催办成功，已通知所有待审批人');
    emit('success');
    await loadUrgeStatus();
  } catch {
    message.error('催办失败');
    emit('error', '催办失败');
  } finally {
    urgingAll.value = false;
  }
}

/** 下拉菜单选择 */
function handleDropdownSelect(key: string) {
  if (key === 'all') {
    handleUrgeAll();
  }
}

/** 格式化剩余时间 */
function formatRemainTime(seconds: number): string {
  if (seconds <= 0) return '';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}小时${minutes}分钟后可再次催办`;
  }
  return `${minutes}分钟后可再次催办`;
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadUrgeStatus();
});
</script>

<template>
  <div class="urge-button-container">
    <!-- 催办状态提示 -->
    <NPopover
      v-if="urgeStatus && !urgeStatus.canUrge && urgeStatus.remainTime > 0"
      trigger="hover"
      placement="top"
    >
      <template #trigger>
        <span class="urge-timer">
          <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          {{ formatRemainTime(urgeStatus.remainTime) }}
        </span>
      </template>
      <span>催办过于频繁，请稍后再试</span>
    </NPopover>

    <!-- 催办下拉按钮组 -->
    <NSpace :size="8">
      <!-- 催办所有人按钮 -->
      <NButton
        v-if="showUrgeAll"
        type="warning"
        size="small"
        :loading="urgingAll"
        :disabled="loadingStatus || (urgeStatus && !urgeStatus.canUrge)"
        @click="handleUrgeAll"
      >
        <template #icon>
          <Icon icon="ion:-noti-outline" aria-hidden="true" />
        </template>
        催办所有人
      </NButton>

      <!-- 催办单个按钮（默认） -->
      <NDropdown
        v-if="!showUrgeAll"
        :options="urgeOptions"
        trigger="click"
        @select="handleDropdownSelect"
      >
        <NButton
          type="warning"
          size="small"
          :loading="urgingSingle"
          :disabled="loadingStatus || (urgeStatus && !urgeStatus.canUrge)"
        >
          <template #icon>
            <Icon icon="ion:-noti-outline" aria-hidden="true" />
          </template>
          催办
          <template #arrow>
            <NIcon aria-hidden="true"><ChevronDownOutline /></NIcon>
          </template>
        </NButton>
      </NDropdown>

      <!-- 催办历史按钮 -->
      <NButton
        v-if="showHistory"
        size="small"
        quaternary
        @click="emit('history')"
      >
        <template #icon>
          <NIcon aria-hidden="true"><ListOutline /></NIcon>
        </template>
        历史
      </NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.urge-button-container {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.urge-timer {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
  cursor: help;
}
</style>
