<script setup lang="ts">
/**
 * 项目管理面板容器组件
 * 提供统一的面板包装，包含标题、刷新、折叠等功能
 */
import { computed } from 'vue';
import { NButton, NIcon, NSpin, NTag } from 'naive-ui';
import { ChevronDownOutline, ChevronUpOutline, CloseOutline, RefreshOutline } from '@vicons/ionicons5';

interface Props {
  title?: string;
  icon?: string;
  loading?: boolean;
  collapsed?: boolean;
  showClose?: boolean;
  extra?: string;
  bodyStyle?: Record<string, string>;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  icon: '',
  loading: false,
  collapsed: false,
  showClose: false,
  extra: '',
  bodyStyle: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'collapse'): void;
  (e: 'close'): void;
}>();

const bodyStyleStr = computed(() => {
  const style = { padding: '16px', ...props.bodyStyle };
  return Object.entries(style)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');
});
</script>

<template>
  <div class="project-panel" :class="{ 'is-collapsed': collapsed }">
    <!-- 面板头部 -->
    <div class="panel-header">
      <div class="panel-title">
        <span v-if="icon" class="panel-icon" :class="icon"></span>
        <span class="panel-title-text">{{ title }}</span>
        <slot name="header-extra"></slot>
      </div>
      <div class="panel-actions">
        <slot name="header-actions"></slot>
        <NButton v-if="showClose" quaternary circle size="tiny" @click="emit('close')">
          <template #icon>
            <NIcon :component="CloseOutline" aria-hidden="true" />
          </template>
        </NButton>
        <NButton quaternary circle size="tiny" @click="emit('collapse')">
          <template #icon>
            <NIcon :component="collapsed ? ChevronDownOutline : ChevronUpOutline" aria-hidden="true" />
          </template>
        </NButton>
        <NButton quaternary circle size="tiny" @click="emit('refresh')">
          <template #icon>
            <NIcon :component="RefreshOutline" :class="{ 'is-loading': loading }" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </div>

    <!-- 面板内容 -->
    <div v-show="!collapsed" class="panel-body" :style="bodyStyleStr">
      <div v-if="loading && !$slots.default" class="panel-loading">
        <NSpin size="medium" />
      </div>
      <slot v-else></slot>
    </div>
  </div>
</template>

<style scoped>
.project-panel {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  overflow: hidden;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.project-panel.is-collapsed {
  .panel-body {
    display: none;
  }
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.panel-icon {
  font-size: 18px;
  color: rgb(var(--primary-color));
}

.panel-title-text {
  line-height: 1;
}

.panel-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.panel-body {
  min-height: 100px;
}

.panel-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100px;
  color: var(--text-3);
}

.is-loading {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
