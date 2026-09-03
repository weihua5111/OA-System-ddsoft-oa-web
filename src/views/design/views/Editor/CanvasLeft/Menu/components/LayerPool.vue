<!--
 * @Author: June
 * @Description: 图层搜索栏
 * @Date: 2024-03-27 20:18:17
 * @LastEditors: June
 * @LastEditTime: 2024-04-04 13:52:26
-->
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
import { WorkSpaceThumbType } from "@/views/design/configs/canvas";
import LayerDraggableSelf from "./LayerComponents/LayerDraggableSelf.vue";
import useHandleElement from "@/views/design/hooks/useHandleElement";

// 搜索关键词
const keywords = ref('')

const templatesStore = useTemplatesStore();
const { cancelElement } = useHandleElement();
const layerObjects = computed(() => {
  const _keywords = unref(keywords)
  // 20260810-修复：currentTemplate 可能为 null，加保护避免 Cannot read properties of null
  if (!currentTemplate.value || !currentTemplate.value.objects) return []
  if(!_keywords) return currentTemplate.value.objects.filter(
    (item) => !WorkSpaceThumbType.includes(item.id) && item.type.toLowerCase() !== ElementNames.REFERENCELINE
  )
  return currentTemplate.value.objects.filter(
    (item) => !WorkSpaceThumbType.includes(item.id) && item.type.toLowerCase() !== ElementNames.REFERENCELINE && item.type.toLowerCase().includes(_keywords)
  )
});
</script>

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
}
</style>
