<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { type DesignTemplate, getTemplateDetail, toggleCollect, useTemplate } from '../api/designTemplate';

const props = defineProps<{
  show: boolean;
  templateId?: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'use', template: DesignTemplate): void;
}>();

const message = useMessage();
const loading = ref(false);

const showModal = computed({
  get: () => props.show,
  set: val => emit('update:show', val)
});

const template = ref<DesignTemplate | null>(null);

const coverImage = computed(() => {
  if (template.value?.previewImages) {
    try {
      const images = JSON.parse(template.value.previewImages);
      return images[0] || null;
    } catch {
      return null;
    }
  }
  return null;
});

const fields = computed(() => {
  if (!template.value?.templateData) return [];
  try {
    const data = JSON.parse(template.value.templateData);
    return data.fields || [];
  } catch {
    return [];
  }
});

const loadTemplate = async () => {
  if (!props.templateId) return;
  loading.value = true;
  try {
    const res = await getTemplateDetail(props.templateId);
    template.value = res;
  } catch (error) {
    message.error('加载模板详情失败');
  } finally {
    loading.value = false;
  }
};

const handleClose = () => {
  showModal.value = false;
};

const handleCollect = async () => {
  if (!template.value) return;
  try {
    await toggleCollect(template.value.id!, !template.value.collected);
    template.value.collected = !template.value.collected;
    message.success(template.value.collected ? '收藏成功' : '取消收藏成功');
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
};

const handleUse = async () => {
  if (!template.value) return;
  try {
    const res = await useTemplate(template.value.id!);
    emit('use', res);
    handleClose();
  } catch (error: any) {
    message.error(error.message || '使用模板失败');
  }
};

watch(
  () => props.show,
  val => {
    if (val) {
      loadTemplate();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    v-model:show="showModal"
    preset="card"
    :title="template?.templateName || '模板详情'"
    :style="{ width: '800px' }"
    @update:show="handleClose"
  >
    <NSpin :show="loading">
      <div v-if="template" class="detail-container">
        <!-- 预览图 -->
        <div class="preview-section">
          <img v-if="coverImage" :src="coverImage" class="preview-image" alt="" />
          <div v-else class="preview-placeholder">
            <NIcon size="80" aria-hidden="true"><Cube /></NIcon>
            <NText>暂无预览图</NText>
          </div>
        </div>

        <!-- 模板信息 -->
        <NDescriptions label-placement="left" :column="2">
          <NDescriptionsItem label="模板名称">
            {{ template.templateName }}
          </NDescriptionsItem>
          <NDescriptionsItem label="分类">
            <NTag v-if="template.categoryName" size="small">
              {{ template.categoryName }}
            </NTag>
            <span v-else>未分类</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="使用次数">
            {{ template.useCount || 0 }}
          </NDescriptionsItem>
          <NDescriptionsItem label="收藏次数">
            {{ template.collectCount || 0 }}
          </NDescriptionsItem>
          <NDescriptionsItem label="评分">
            <NRate :value="template.score || 5" readonly size="small" />
          </NDescriptionsItem>
          <NDescriptionsItem label="状态">
            {{ template.status === 'enabled' ? '启用' : '禁用' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="是否公开">
            {{ template.isPublic === '1' ? '公开' : '私有' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="创建时间">
            {{ template.createTime }}
          </NDescriptionsItem>
        </NDescriptions>

        <!-- 描述 -->
        <NCard v-if="template.description" :bordered="false" size="small">
          <template #header>
            <NText strong>模板描述</NText>
          </template>
          <NText>{{ template.description }}</NText>
        </NCard>

        <!-- 字段列表 -->
        <NCard v-if="fields.length > 0" :bordered="false" size="small">
          <template #header>
            <NText strong>包含字段</NText>
          </template>
          <NTag
            v-for="field in fields"
            :key="field.field"
            size="small"
            type="info"
            style="margin-right: 8px; margin-bottom: 8px"
          >
            {{ field.label || field.field }}
          </NTag>
        </NCard>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
        <NButton type="warning" @click="handleCollect">
          {{ template?.collected ? '取消收藏' : '收藏' }}
        </NButton>
        <NButton type="primary" @click="handleUse">使用模板</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.detail-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.preview-section {
  width: 100%;
  height: 300px;
  border-radius: 8px;
  overflow: hidden;
  background: #f5f5f5;
}

.preview-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.preview-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
  gap: 12px;
}
</style>
