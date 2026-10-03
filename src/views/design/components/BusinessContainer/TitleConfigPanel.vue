<script lang="ts" setup>
import { ref, toRaw, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { BusinessContainer } from '@/views/design/extension/object/BusinessContainer';
import type { TitleConfig as TitleConfigType } from '@/views/design/types/businessContainer';
import { defaultTitleConfig } from '@/views/design/types/businessContainer';
import { useTemplatesStore } from '@/views/design/store';
import TitleConfig from './configs/TitleConfig.vue';

const props = defineProps<{
  container: BusinessContainer;
}>();

const emit = defineEmits<{
  (e: 'configChanged'): void;
}>();

const templatesStore = useTemplatesStore();
// 20260321-陈伟华-性能优化：使用 structuredClone 替换 JSON.parse(JSON.stringify())
const titleConfig = ref<TitleConfigType>(structuredClone(defaultTitleConfig));

// 从容器加载配置
// 20260321-陈伟华-性能优化：使用 toRaw + structuredClone 替换 JSON.parse(JSON.stringify())
// toRaw() 去掉 Vue reactive 代理，structuredClone 执行深拷贝
const loadFromContainer = () => {
  if (!props.container) return;
  const data = props.container.businessContainerData;
  titleConfig.value = structuredClone(toRaw(data.titleConfig));
};

// 配置更新时保存到容器
const onConfigUpdate = (newConfig: TitleConfigType) => {
  titleConfig.value = newConfig;

  if (!props.container) return;

  // 保存到容器 - 替换整个 titleConfig 对象
  props.container.businessContainerData.titleConfig = structuredClone(toRaw(newConfig));
  props.container.dirty = true;

  // 触发父组件刷新 overlay
  emit('configChanged');
};

// 监听容器变化
watch(() => props.container, loadFromContainer, { immediate: true });

// 暴露save方法供父组件调用
defineExpose({
  save: () => {
    // 数据已经在 onConfigUpdate 中实时保存，这里只需通知刷新
    if (props.container?.canvas) {
      props.container.canvas.requestRenderAll();
    }
  }
});
</script>

<template>
  <div class="title-config-panel">
    <TitleConfig :model-value="titleConfig" @update:modelValue="onConfigUpdate" />
  </div>
</template>

<style lang="scss" scoped>
.title-config-panel {
  padding: 8px 0;
}
</style>
