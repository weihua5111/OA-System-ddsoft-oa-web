<script setup lang="ts">
/**
 * 面板容器组件
 * 统一的面板卡片包装组件
 * 提供统一的标题栏、刷新、折叠等功能
 */
import { computed, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NSpin, NTooltip } from 'naive-ui';
import { CloseOutline, ContractOutline, ExpandOutline, RefreshOutline } from '@vicons/ionicons5';

interface Props {
  title?: string;
  icon?: string;
  loading?: boolean;
  collapsed?: boolean;
  showRefresh?: boolean;
  showCollapse?: boolean;
  showClose?: boolean;
  bodyStyle?: Record<string, string>;
  hoverable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  icon: '',
  loading: false,
  collapsed: false,
  showRefresh: true,
  showCollapse: true,
  showClose: false,
  bodyStyle: () => ({}),
  hoverable: true
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'collapse'): void;
  (e: 'close'): void;
}>();

const localCollapsed = ref(props.collapsed);

const actualCollapsed = computed(() => {
  return props.collapsed || localCollapsed.value;
});

const defaultBodyStyle = computed(() => {
  if (actualCollapsed.value) {
    return { padding: '0' };
  }
  return props.bodyStyle;
});

function handleRefresh() {
  emit('refresh');
}

function handleCollapse() {
  localCollapsed.value = !localCollapsed.value;
  emit('collapse');
}

function handleClose() {
  emit('close');
}
</script>

<template>
  <NCard :bordered="false" :hoverable="hoverable" class="panel-card" :class="{ 'panel-collapsed': actualCollapsed }">
    <template v-if="title || $slots.header" #header>
      <div class="panel-header">
        <div class="panel-header-left">
          <slot name="header">
            <NIcon v-if="icon" :size="18" class="panel-icon" aria-hidden="true">
              <span :class="icon" />
            </NIcon>
            <span class="panel-title">{{ title }}</span>
          </slot>
        </div>
        <div class="panel-header-right">
          <slot name="actions" />
          <NTooltip v-if="showRefresh" trigger="hover">
            <template #trigger>
              <NButton text :loading="loading" size="small" @click="handleRefresh">
                <template #icon>
                  <NIcon :component="RefreshOutline" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            刷新
          </NTooltip>
          <NTooltip v-if="showCollapse" trigger="hover">
            <template #trigger>
              <NButton text size="small" @click="handleCollapse">
                <template #icon>
                  <NIcon :component="localCollapsed ? ExpandOutline : ContractOutline" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            {{ localCollapsed ? '展开' : '折叠' }}
          </NTooltip>
          <NTooltip v-if="showClose" trigger="hover">
            <template #trigger>
              <NButton text size="small" @click="handleClose">
                <template #icon>
                  <NIcon :component="CloseOutline" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            移除
          </NTooltip>
        </div>
      </div>
    </template>

    <NSpin :show="loading">
      <div v-if="!actualCollapsed" class="panel-content" :style="bodyStyle">
        <slot />
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.panel-card {
  /* 圆角跟随主题设置，避免各页硬编码 8px/12px */
  border-radius: var(--app-radius);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.panel-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.panel-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-icon {
  color: var(--primary-color, #18a058);
}

.panel-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
}

.panel-header-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.panel-content {
  min-height: 50px;
}

.panel-collapsed :deep(.n-card__content) {
  padding: 0;
}
</style>
