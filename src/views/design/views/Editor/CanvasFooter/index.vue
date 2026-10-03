<script lang="ts" setup>
import { ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useHandleElement from '@/views/design/hooks/useHandleElement';
import useI18n from '@/views/design/hooks/useI18n';
import { useFabricStore, useTemplatesStore } from '@/views/design/store';

const fabricStore = useFabricStore();
const { isChecked } = storeToRefs(fabricStore);
const { t } = useI18n();
const exportFileDialog = ref(false);

const exportFileHide = () => {
  exportFileDialog.value = false;
};

const exportFileHandle = () => {
  exportFileDialog.value = false;
};

const exportFile = () => {
  exportFileDialog.value = true;
};

const loadFile = (files: FileList) => {
  const jsonFile = files[0];
  if (!jsonFile) return;
  const reader = new FileReader();
  const [canvas] = useCanvas();
  reader.onload = event => {
    const jsonContent = event.target?.result?.toString();
    if (!jsonContent) return;
    const jsonData = JSON.parse(jsonContent);
    canvas.setViewportTransform(jsonData.viewportTransform);
    canvas.setZoom(jsonData.zoom);
  };
  reader.readAsText(jsonFile);
};
</script>

<template>
  <div>
    <ElRow class="content-center">
      <ElCol :span="6" class="center-col">
        <ElButton text>切换画板</ElButton>
      </ElCol>
      <ElCol :span="6" class="center-col">
        <ElButton text>切换文字</ElButton>
      </ElCol>
      <ElCol :span="6" class="center-col">
        <ElButton text>切换图集</ElButton>
      </ElCol>
      <ElCol :span="6" class="center-col">
        <ElButton text>添加</ElButton>
      </ElCol>
    </ElRow>
  </div>
</template>

<style lang="scss" scoped>
.content-center {
  .center-col {
    display: flex;
    justify-content: center;
  }
}
</style>
