<script setup lang="ts">
import { computed } from 'vue';
import { Cube, Heart, HeartOutline } from '@vicons/ionicons5';
import type { DesignTemplate } from '../api/designTemplate';

const props = defineProps<{
  template: DesignTemplate;
}>();

const emit = defineEmits<{
  (e: 'click', template: DesignTemplate): void;
  (e: 'collect', template: DesignTemplate): void;
  (e: 'preview', template: DesignTemplate): void;
  (e: 'use', template: DesignTemplate): void;
}>();

const coverImage = computed(() => {
  if (props.template.previewImages) {
    try {
      const images = JSON.parse(props.template.previewImages);
      return images[0] || null;
    } catch {
      return null;
    }
  }
  return null;
});

const handleClick = () => {
  emit('click', props.template);
};

const handleCollect = () => {
  emit('collect', props.template);
};

const handlePreview = () => {
  emit('preview', props.template);
};

const handleUse = () => {
  emit('use', props.template);
};
</script>

<template>
  <div
    class="template-card"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <NCard hoverable class="card-inner">
      <!-- 封面图 -->
      <div class="cover-wrapper">
        <img v-if="coverImage" :src="coverImage" class="cover-image" alt="" />
        <div v-else class="cover-placeholder">
          <NIcon size="48" aria-hidden="true"><TemplateIcon /></NIcon>
        </div>
        <div v-if="template.isSystem === '1'" class="system-badge">系统</div>
      </div>

      <!-- 模板信息 -->
      <div class="info-section">
        <NText strong class="template-name">{{ template.templateName }}</NText>
        <NText depth="3" class="template-desc" :ellipsis="{ rows: 2 }">
          {{ template.description || '暂无描述' }}
        </NText>

        <!-- 分类标签 -->
        <div class="category-row">
          <NTag v-if="template.categoryName" size="small" type="info">
            {{ template.categoryName }}
          </NTag>
        </div>

        <!-- 统计数据 -->
        <div class="stats-row">
          <span class="stat-item">
            <NIcon aria-hidden="true"><Eye /></NIcon>
            {{ template.useCount || 0 }}
          </span>
          <span class="stat-item">
            <NIcon aria-hidden="true"><Star /></NIcon>
            {{ template.collectCount || 0 }}
          </span>
          <NRate v-model:value="template.score" :count="1" size="small" readonly />
        </div>
      </div>

      <!-- 操作按钮 -->
      <template #footer>
        <NSpace justify="space-between" align="center">
          <NSpace>
            <NButton size="tiny" quaternary type="warning" @click.stop="handleCollect">
              <template #icon>
                <NIcon aria-hidden="true">
                  <component :is="template.collected ? 'heart' : 'heart-outline'" />
                </NIcon>
              </template>
            </NButton>
          </NSpace>
          <NSpace>
            <NButton size="tiny" @click.stop="handlePreview">预览</NButton>
            <NButton size="tiny" type="primary" @click.stop="handleUse">使用</NButton>
          </NSpace>
        </NSpace>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.template-card {
  cursor: pointer;
}

.card-inner {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.cover-wrapper {
  position: relative;
  width: 100%;
  height: 140px;
  overflow: hidden;
  border-radius: 8px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.cover-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  opacity: 0.5;
}

.system-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 2px 8px;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  font-size: 12px;
  border-radius: 4px;
}

.info-section {
  flex: 1;
  padding: 12px 0;
}

.template-name {
  display: block;
  font-size: 16px;
  margin-bottom: 8px;
}

.template-desc {
  display: block;
  font-size: 12px;
  margin-bottom: 8px;
  min-height: 36px;
}

.category-row {
  margin-bottom: 8px;
}

.stats-row {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #999;
  font-size: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
