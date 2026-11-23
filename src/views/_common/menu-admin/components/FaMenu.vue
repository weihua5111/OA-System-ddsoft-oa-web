/** * FA菜单组件 * 用于FA（快捷应用）菜单展示 * 参考前端 /menuAdmin/components/FaMenu.vue 实现 */
<script setup lang="ts">
import { computed } from 'vue';
// 20260830-陈伟华-智能图标组件，支持三种图标类型统一渲染
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';

const props = defineProps<{
  /** FA菜单数据 */
  data?: any[];
  /** 是否显示标签 */
  showBadge?: boolean;
}>();

const emit = defineEmits<{
  (e: 'click', item: any): void;
  (e: 'add'): void;
}>();

defineOptions({
  name: 'FaMenu'
});

/**
 * 获取图标URL
 */
function getIconUrl(iconPath: string): string {
  if (!iconPath) return '';
  if (iconPath.startsWith('http')) return iconPath;
  const normalizedPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;
  if (normalizedPath.startsWith('/api/upload/')) {
    return normalizedPath.replace('/api', '');
  }
  if (normalizedPath.startsWith('/api/userfiles/')) {
    return normalizedPath.replace('/api', '');
  }
  return normalizedPath;
}

/**
 * 处理点击
 */
function handleClick(item: any) {
  emit('click', item);
}
</script>

<template>
  <div class="fa-menu">
    <div class="fa-menu-list">
      <div
        v-for="item in data"
        :key="item.id"
        class="fa-menu-item"
        role="button"
        tabindex="0"
        @click="handleClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="fa-menu-icon">
          <SmartIcon :icon="item.icon || item.structureValue" :size="48" :fallback="item.name?.charAt(0) || '?'" />
        </div>
        <div class="fa-menu-label">{{ item.name }}</div>
        <div v-if="showBadge && item.badge" class="fa-menu-badge">
          {{ item.badge }}
        </div>
      </div>

      <!-- 添加按钮 -->
      <div
        class="fa-menu-item fa-menu-add"
        role="button"
        tabindex="0"
        @click="emit('add')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="fa-menu-icon">
          <span class="i-ant-design-plus-outlined" />
        </div>
        <div class="fa-menu-label">添加</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fa-menu {
  width: 100%;
}

.fa-menu-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.fa-menu-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 80px;
  padding: 12px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.fa-menu-item:hover {
  background: var(--hover-bg-color);
}

.fa-menu-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-size: 24px;
}

.fa-menu-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.fa-menu-icon-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: bold;
  color: #fff;
}

.fa-menu-label {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-1);
  text-align: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fa-menu-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 18px;
  height: 18px;
  border-radius: 9px;
  background: #ff4d4f;
  color: #fff;
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
}

.fa-menu-add {
  border: 2px dashed var(--line-color);
  background: transparent;
}

.fa-menu-add:hover {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.fa-menu-add .fa-menu-icon {
  background: transparent;
  color: var(--text-3);
}

.fa-menu-add:hover .fa-menu-icon {
  color: rgb(var(--primary-color));
}
</style>
