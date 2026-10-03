<script setup lang="ts">
import { computed } from 'vue';
import { useMessage } from 'naive-ui';
import { deleteMyApp, saveMyApp } from '@/service/api/onlineform/application';
import type { FormApplication } from '@/service/api/onlineform/application-types';

interface Props {
  app: FormApplication;
  badgeCount?: number;
  showActions?: boolean;
  isInMyApps?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  badgeCount: 0,
  showActions: false,
  isInMyApps: false
});

const emit = defineEmits<{
  (e: 'click', app: FormApplication): void;
  (e: 'edit', app: FormApplication): void;
}>();

const message = useMessage();

function handleClick() {
  emit('click', props.app);
}

function handleEdit() {
  emit('edit', props.app);
}

async function handleAddToMyApps() {
  try {
    await saveMyApp(props.app.id!);
    message.success('已添加到我的应用');
  } catch {
    message.error('添加失败');
  }
}

async function handleRemoveFromMyApps() {
  try {
    await deleteMyApp(props.app.id!);
    message.success('已从我的应用移除');
  } catch {
    message.error('移除失败');
  }
}
</script>

<template>
  <div class="app-card-wrapper">
    <NCard hoverable class="app-card" @click="handleClick">
      <div class="card-header">
        <div class="app-icon">
          <img v-if="app.icon" :src="app.icon" :alt="app.appName" />
          <NIcon v-else size="32" aria-hidden="true"><Apps /></NIcon>
        </div>
        <NBadge v-if="badgeCount && badgeCount > 0" :value="badgeCount" :max="99" class="badge" />
      </div>
      <div class="card-body">
        <NText strong class="app-name" :ellipsis="{ tooltip: true }">{{ app.appName }}</NText>
        <NText depth="3" class="app-desc" :ellipsis="{ tooltip: true }">{{ app.description || '暂无描述' }}</NText>
      </div>
      <div class="card-footer">
        <NSpace v-if="showActions" size="small">
          <NButton size="tiny" quaternary @click.stop="handleEdit">编辑</NButton>
          <NButton v-if="isInMyApps" size="tiny" quaternary type="warning" @click.stop="handleRemoveFromMyApps">
            移除
          </NButton>
          <NButton v-else size="tiny" quaternary type="primary" @click.stop="handleAddToMyApps">收藏</NButton>
        </NSpace>
        <NText v-else depth="3" style="font-size: 12px">{{ app.useCount || 0 }} 次使用</NText>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.app-card-wrapper {
  height: 100%;
}

.app-card {
  height: 100%;
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}

.app-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.card-header {
  position: relative;
  display: flex;
  justify-content: center;
  margin-bottom: 12px;
}

.app-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  overflow: hidden;
}

.app-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.badge {
  position: absolute;
  top: -4px;
  right: -4px;
}

.card-body {
  text-align: center;
  margin-bottom: 8px;
}

.app-name {
  display: block;
  font-size: 14px;
  margin-bottom: 4px;
}

.app-desc {
  display: block;
  font-size: 12px;
  max-height: 32px;
  overflow: hidden;
}

.card-footer {
  text-align: center;
}
</style>
