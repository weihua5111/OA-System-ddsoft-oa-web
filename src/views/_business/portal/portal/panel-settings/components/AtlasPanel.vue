<script setup lang="ts">
/**
 * 图册面板配置组件
 * 图片相册展示面板
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NFormItem, NGi, NGrid, NInput, NSelect, NSwitch, useMessage } from 'naive-ui';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({})
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
}>();

// 模拟图册列表
const atlasList = computed(() => [
  { id: 'a1', name: $t('portal.atlas.enterpriseAlbum') },
  { id: 'a2', name: $t('portal.atlas.productImages') },
  { id: 'a3', name: $t('portal.atlas.activityPhotos') },
  { id: 'a4', name: $t('portal.atlas.teamPhotos') }
]);

interface Props {
  modelValue?: Record<string, any>;
}

const message = useMessage();

// 状态
const formData = ref({
  showAtlas: true,
  atlasId: '',
  style: '1', // 1: 左右轮播 2: 上下轮播 3: 宫格
  showTitle: true
});

// 样式选项
const styleOptions = computed(() => [
  { label: $t('portal.atlas.style.horizontalCarousel'), value: '1' },
  { label: $t('portal.atlas.style.verticalCarousel'), value: '2' },
  { label: $t('portal.atlas.style.grid'), value: '3' }
]);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
  }
});
</script>

<template>
  <div class="atlas-panel-config">
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <!-- 图册选择 -->
      <NGi>
        <NFormItem :label="$t('portal.atlas.selectAtlas')">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.showAtlas" />
            <NSelect
              v-model:value="formData.atlasId"
              :options="atlasList.map(a => ({ label: a.name, value: a.id }))"
              :disabled="!formData.showAtlas"
              :placeholder="$t('portal.atlas.selectAtlasPlaceholder')"
              style="margin-left: 8px; flex: 1"
              filterable
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 样式选择 -->
      <NGi>
        <NFormItem :label="$t('portal.atlas.selectStyle')">
          <NSelect
            v-model:value="formData.style"
            :options="styleOptions"
            :placeholder="$t('portal.atlas.selectStylePlaceholder')"
          />
        </NFormItem>
      </NGi>

      <!-- 显示标题 -->
      <NGi>
        <NFormItem :label="$t('portal.atlas.showTitle')">
          <NSwitch v-model:value="formData.showTitle" />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 样式预览提示 -->
    <div class="style-preview">
      <div class="preview-label">{{ $t('portal.atlas.stylePreview') }}</div>
      <div class="preview-items">
        <div
          v-for="opt in styleOptions"
          :key="opt.value"
          class="preview-item"
          :class="{ active: formData.style === opt.value }"
          role="button"
          tabindex="0"
          @click="formData.style = opt.value"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="preview-icon">
            <template v-if="opt.value === '1'">
              <svg width="40" height="24" viewBox="0 0 40 24">
                <rect x="0" y="0" width="12" height="24" fill="#e0e0e0" rx="2" />
                <rect x="14" y="0" width="12" height="24" fill="#bdbdbd" rx="2" />
                <rect x="28" y="0" width="12" height="24" fill="#9e9e9e" rx="2" />
              </svg>
            </template>
            <template v-else-if="opt.value === '2'">
              <svg width="40" height="24" viewBox="0 0 40 24">
                <rect x="0" y="0" width="40" height="6" fill="#e0e0e0" rx="2" />
                <rect x="0" y="9" width="40" height="6" fill="#bdbdbd" rx="2" />
                <rect x="0" y="18" width="40" height="6" fill="#9e9e9e" rx="2" />
              </svg>
            </template>
            <template v-else>
              <svg width="40" height="24" viewBox="0 0 40 24">
                <rect x="0" y="0" width="12" height="10" fill="#e0e0e0" rx="2" />
                <rect x="14" y="0" width="12" height="10" fill="#bdbdbd" rx="2" />
                <rect x="28" y="0" width="12" height="10" fill="#9e9e9e" rx="2" />
                <rect x="0" y="14" width="12" height="10" fill="#e0e0e0" rx="2" />
                <rect x="14" y="14" width="12" height="10" fill="#bdbdbd" rx="2" />
                <rect x="28" y="14" width="12" height="10" fill="#9e9e9e" rx="2" />
              </svg>
            </template>
          </div>
          <span class="preview-text">{{ opt.label }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.atlas-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.input-with-switch {
  display: flex;
  align-items: center;
  gap: 8px;
}

.style-preview {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.preview-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
}

.preview-items {
  display: flex;
  gap: 12px;
}

.preview-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  border: 2px solid transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.preview-item:hover {
  border-color: #e0e0e0;
}

.preview-item.active {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.preview-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-text {
  font-size: 12px;
  color: var(--text-2);
}

.preview-item.active .preview-text {
  color: rgb(var(--primary-color));
}
</style>
