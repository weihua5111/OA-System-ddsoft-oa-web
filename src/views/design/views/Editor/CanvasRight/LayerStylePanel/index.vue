<script lang="ts" setup>
import { computed, ref, unref } from 'vue';
import { storeToRefs } from 'pinia';
import { Search } from '@element-plus/icons-vue';
import { useTemplatesStore } from '@/views/design/store';
import { ElementNames } from '@/views/design/types/elements';
import { WorkSpaceCommonType } from '@/views/design/configs/canvas';
import { isPersistedGridLine } from '@/views/design/utils/gridLineFilter';
import useHandleElement from '@/views/design/hooks/useHandleElement';
import LayerDraggableSelf from './components/LayerDraggableSelf.vue';

// 搜索关键词
const keywords = ref('');

const templatesStore = useTemplatesStore();
const { currentTemplate } = storeToRefs(templatesStore);
const { cancelElement } = useHandleElement();
const isLayerListItem = (item: any) =>
  !WorkSpaceCommonType.includes(item.id) &&
  item.type.toLowerCase() !== ElementNames.REFERENCELINE &&
  !isPersistedGridLine(item);

const layerObjects = computed(() => {
  const _keywords = unref(keywords);
  // 20260810-修复：currentTemplate 可能为 null（如模板刚切换/未初始化），加保护避免 Cannot read properties of null
  if (!currentTemplate.value || !currentTemplate.value.objects) return [];
  if (!_keywords) return currentTemplate.value.objects.filter(isLayerListItem).reverse();
  return currentTemplate.value.objects
    .filter(item => isLayerListItem(item) && item.type.toLowerCase().includes(_keywords))
    .reverse();
});
</script>

<template>
  <div
    role="button"
    tabindex="0"
    @click.stop="cancelElement"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <ElRow class="layout-search">
      <ElInput v-model="keywords" :prefix-icon="Search" :placeholder="$t('message.searchLayer')"></ElInput>
    </ElRow>
    <LayerDraggableSelf :elements="layerObjects" :index="0" />
  </div>
</template>

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
</style>
