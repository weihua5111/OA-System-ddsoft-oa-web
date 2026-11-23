<script setup lang="ts">
/**
 * 流程应用顶部卡片组件
 * 功能：
 * - 背景图片
 * - 标题和描述
 * - 快捷按钮
 * - 统计数据卡片
 * - 月份选择器
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import { NCard, NDatePicker, NGi, NGrid, useMessage } from 'naive-ui';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import Icon from '@/components/common/Icon.vue';

const props = withDefaults(defineProps<Props>(), {
  backgroundPicture: '',
  title: '流程应用',
  content: '欢迎使用企业流程管理系统',
  headButtons: () => [
    { id: '1', title: '发起流程', icon: 'material-symbols:add', action: 'start' },
    { id: '2', title: '我的申请', icon: 'material-symbols:description-outline', action: 'myApply' },
    { id: '3', title: '待办任务', icon: 'material-symbols:task-outline', action: 'todo' }
  ],
  stats: () => [
    { value: 12, label: '本月发起(件)', icon: 'material-symbols:send-outline' },
    { value: 25, label: '本月经办(件)', icon: 'material-symbols:edit-outline' },
    { value: 8, label: '本月阅读(件)', icon: 'material-symbols:visibility-outline' },
    { value: 2, label: '本月退回(件)', icon: 'material-symbols:undo-outline' }
  ]
});

const emit = defineEmits<{
  (e: 'month-change', value: number | null): void;
  (e: 'button-click', action: string): void;
}>();

defineOptions({ name: 'ProcessAppTopCard' });

interface StatItem {
  value: number;
  label: string;
  icon: string;
}

interface HeadButton {
  id: string;
  title: string;
  icon?: string;
  action?: string;
}

interface Props {
  /** 背景图片URL */
  backgroundPicture?: string;
  /** 标题 */
  title?: string;
  /** 描述内容 */
  content?: string;
  /** 快捷按钮列表 */
  headButtons?: HeadButton[];
  /** 统计数据 */
  stats?: StatItem[];
}

const message = useMessage();
const selectedMonth = ref<number | null>(null);

// 计算背景样式
const backgroundStyle = computed(() => {
  if (props.backgroundPicture) {
    return {
      backgroundImage: `url('${props.backgroundPicture}')`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    };
  }
  return {
    background: 'linear-gradient(135deg, #3186fb 0%, #5a9ff8 50%, #7eb5ff 100%)'
  };
});

// 快捷按钮点击
function handleButtonClick(action: string) {
  emit('button-click', action);
}

// 月份选择变化
function handleMonthChange(value: number | null) {
  selectedMonth.value = value;
  emit('month-change', value);
}

// 获取当前月份的时间戳
function getCurrentMonthTimestamp(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
}
</script>

<template>
  <div class="top-card" :style="backgroundStyle">
    <div class="top-card-content">
      <!-- 左侧：标题和快捷按钮 -->
      <div class="top-left">
        <h1 class="top-title">{{ title }}</h1>
        <p class="top-description" v-html="sanitizeRichTextHtml(content)"></p>
        <div class="top-buttons">
          <div
            v-for="btn in headButtons"
            :key="btn.id"
            class="top-btn"
            role="button"
            tabindex="0"
            @click="handleButtonClick(btn.action || '')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <Icon :icon="btn.icon || 'material-symbols:circle'" class="btn-icon" aria-hidden="true" />
            <span>{{ btn.title }}</span>
          </div>
        </div>
      </div>

      <!-- 右侧：月份选择和统计卡片 -->
      <div class="top-right">
        <div class="month-picker">
          <NDatePicker
            v-model:value="selectedMonth"
            type="month"
            :default-value="getCurrentMonthTimestamp()"
            placeholder="选择月份"
            @update:value="handleMonthChange"
          />
        </div>

        <div class="stats-grid">
          <div v-for="stat in stats" :key="stat.label" class="stat-item">
            <div class="stat-icon-wrapper">
              <Icon :icon="stat.icon" class="stat-icon" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ stat.value }}</span>
              <span class="stat-label">{{ stat.label }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.top-card {
  height: 280px;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.top-card-content {
  width: 100%;
  height: 100%;
  padding: 32px 48px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  box-sizing: border-box;
}

.top-left {
  flex: 1;
  max-width: 600px;
}

.top-title {
  font-size: 32px;
  font-weight: 600;
  color: #ffffff;
  margin: 0 0 16px 0;
  letter-spacing: 1px;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.top-description {
  font-size: 16px;
  color: rgba(255, 255, 255, 0.9);
  margin: 0 0 28px 0;
  line-height: 1.6;
  max-width: 500px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.top-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.top-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;

  &:hover {
    background: rgb(var(--container-bg-color));
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }

  .btn-icon {
    font-size: 18px;
    color: rgb(var(--primary-color));
  }

  span {
    font-size: 14px;
    color: var(--text-1);
    font-weight: 500;
  }
}

.top-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 16px;
}

.month-picker {
  :deep(.n-date-picker) {
    .n-input {
      background: rgba(255, 255, 255, 0.2) !important;
      border: 1px solid rgba(255, 255, 255, 0.3);

      .n-input__input-el {
        color: #ffffff !important;
      }

      .n-input__placeholder {
        color: rgba(255, 255, 255, 0.7) !important;
      }

      .n-base-icon {
        color: #ffffff !important;
      }
    }
  }
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  width: 320px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 10px;
  backdrop-filter: blur(10px);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.25);
    transform: scale(1.02);
  }
}

.stat-icon-wrapper {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);

  .stat-icon {
    font-size: 20px;
    color: rgb(var(--primary-color));
  }
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.2;
}

.stat-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  white-space: nowrap;
}
</style>
