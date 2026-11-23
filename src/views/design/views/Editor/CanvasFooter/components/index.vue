<script lang="ts" setup>
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import type { ExportTypes } from '@/views/design/types/common';

const props = defineProps({
  visible: {
    type: Boolean,
    required: true
  }
});
const emit = defineEmits<{
  (event: 'close'): void;
}>();
// 20260810-陈伟华-性能优化：5 个 Export 弹窗改为 defineAsyncComponent。
// 原因：这些组件只在用户点"导出"按钮时才需要渲染，
// 静态 import 会把 psd.js / pdf.js / svg 序列化 等大体积依赖打进主 chunk。
const ExportImage = defineAsyncComponent(() => import('./ExportImage.vue'));
const ExportSVG = defineAsyncComponent(() => import('./ExportSVG.vue'));
const ExportPDF = defineAsyncComponent(() => import('./ExportPDF.vue'));
const ExportPSD = defineAsyncComponent(() => import('./ExportPSD.vue'));
const ExportJSON = defineAsyncComponent(() => import('./ExportJSON.vue'));

const mainStore = useMainStore();
const { exportType } = storeToRefs(mainStore);
const dialogVisible = ref(false);
const setExportType = mainStore.setExportType;

watch(
  () => props.visible,
  val => {
    dialogVisible.value = val;
  }
);

interface TabItem {
  key: ExportTypes;
  label: string;
}

const tabs: TabItem[] = [
  { key: 'image', label: '导出图片' },
  { key: 'svg', label: '导出SVG' },
  { key: 'pdf', label: '导出PDF' },
  // { key: 'psd', label: '导出PSD' },
  { key: 'json', label: '导出JSON' }
];

const currentDialogComponent = computed(() => {
  const dialogMap = {
    image: ExportImage,
    svg: ExportSVG,
    pdf: ExportPDF,
    psd: ExportPSD,
    json: ExportJSON,
    '': ''
  };
  return dialogMap[exportType.value] || null;
});

const closeExport = () => {
  emit('close');
};
</script>

<template>
  <ElDialog v-model="dialogVisible" width="35%" class="export-dialog" :before-close="closeExport">
    <div class="export-dialog">
      <div class="tabs">
        <div
          v-for="tab in tabs"
          :key="tab.key"
          class="tab"
          :class="{ active: tab.key === exportType }"
          role="button"
          tabindex="0"
          @click="setExportType(tab.key)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ tab.label }}
        </div>
      </div>
      <div class="content">
        <component :is="currentDialogComponent" @close="closeExport"></component>
      </div>
    </div>
  </ElDialog>
</template>

<style lang="scss" scoped>
.tabs {
  height: 50px;
  font-size: 12px;
  flex-shrink: 0;
  display: flex;
  user-select: none;
  border-top-left-radius: $borderRadius;
  border-top-right-radius: $borderRadius;
  overflow: hidden;
}
.tab {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: $lightGray;
  border-bottom: 1px solid $borderColor;
  cursor: pointer;

  &.active {
    background-color: #fff;
    border-bottom-color: #fff;
  }

  & + .tab {
    border-left: 1px solid $borderColor;
  }
}
.content {
  height: 400px;
  padding: 12px;
  font-size: 13px;

  @include overflow-overlay();
}
</style>

<style>
.export-dialog .el-dialog__body {
  padding: 0;
}

.export-dialog .el-dialog__header {
  padding: 0;
}

.export-dialog .el-dialog__headerbtn {
  display: none;
}
</style>
