<template>
  <div @click.stop="cancelElement" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
    <el-row class="layout-search">
      <el-input
        v-model="keywords"
        :prefix-icon="Search"
        :placeholder="$t('message.searchLayer')"
      ></el-input>
    </el-row>
    <LayerDraggableSelf :elements="layerObjects" :index="0" />
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, unref } from "vue";
import { Search } from "@element-plus/icons-vue";
import { storeToRefs } from "pinia";
import { useTemplatesStore } from "@/views/design/store";
import { ElementNames } from "@/views/design/types/elements";
import { WorkSpaceCommonType } from "@/views/design/configs/canvas";
import LayerDraggableSelf from "./components/LayerDraggableSelf.vue";
import useHandleElement from "@/views/design/hooks/useHandleElement";

// 搜索关键词
const keywords = ref('')

const templatesStore = useTemplatesStore();
const { currentTemplate } = storeToRefs(templatesStore);
const { cancelElement } = useHandleElement();
const layerObjects = computed(() => {
  const _keywords = unref(keywords)
  // 20260810-修复：currentTemplate 可能为 null（如模板刚切换/未初始化），加保护避免 Cannot read properties of null
  if (!currentTemplate.value || !currentTemplate.value.objects) return []
  if(!_keywords) return currentTemplate.value.objects.filter(
    (item) => !WorkSpaceCommonType.includes(item.id) && item.type.toLowerCase() !== ElementNames.REFERENCELINE
  ).reverse()
  return currentTemplate.value.objects.filter(
    (item) => !WorkSpaceCommonType.includes(item.id) && item.type.toLowerCase() !== ElementNames.REFERENCELINE && item.type.toLowerCase().includes(_keywords)
  ).reverse()
});
</script>

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
</style>