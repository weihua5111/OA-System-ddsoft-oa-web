<script lang="ts" setup>
/**
 * 2026-09-15 chenweihua：下载面板；图/SVG/PDF 默认隐藏，JSON 导出+导入始终可用
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useMainStore } from '@/views/design/store';
import type { ExportTypes } from '@/views/design/types/common';
import { isPosterAssetsEnabled } from '@/views/design/configs/designFeatureFlags';
import ExportImage from './ExportImage.vue';
import ExportSVG from './ExportSVG.vue';
import ExportPDF from './ExportPDF.vue';
import ExportPSD from './ExportPSD.vue';
import ExportJSON from './ExportJSON.vue';
import ImportJSON from './ImportJSON.vue';

const props = defineProps({
  visible: {
    type: Boolean,
    required: true
  }
});
const emit = defineEmits<{
  (event: 'close'): void;
}>();
let mainStore: ReturnType<typeof useMainStore>;
const exportType = ref<ExportTypes>('json');
const dialogVisible = ref(false);

onMounted(() => {
  mainStore = useMainStore();
  const t = mainStore.exportType as ExportTypes;
  exportType.value = t || 'json';
  if (!isPosterAssetsEnabled() && ['image', 'svg', 'pdf', 'psd'].includes(exportType.value)) {
    exportType.value = 'json';
    mainStore.setExportType('json');
  }
});

watch(
  () => props.visible,
  val => {
    dialogVisible.value = val;
    if (val && !isPosterAssetsEnabled() && ['image', 'svg', 'pdf', 'psd'].includes(exportType.value)) {
      exportType.value = 'json';
      mainStore?.setExportType('json');
    }
  }
);

interface TabItem {
  key: ExportTypes;
  label: string;
  posterOnly?: boolean;
}

const allTabs: TabItem[] = [
  { key: 'image', label: '导出图片', posterOnly: true },
  { key: 'svg', label: '导出SVG', posterOnly: true },
  { key: 'pdf', label: '导出PDF', posterOnly: true },
  { key: 'json', label: '导出JSON' },
  { key: 'importJson', label: '导入JSON' }
];

const visibleTabs = computed(() => {
  const posterOn = isPosterAssetsEnabled();
  return allTabs.filter(t => !t.posterOnly || posterOn);
});

const setExportType = (key: ExportTypes) => {
  exportType.value = key;
  if (mainStore && key !== 'importJson') {
    mainStore.setExportType(key);
  }
};

const currentDialogComponent = computed(() => {
  const dialogMap: Record<string, unknown> = {
    image: ExportImage,
    svg: ExportSVG,
    pdf: ExportPDF,
    psd: ExportPSD,
    json: ExportJSON,
    importJson: ImportJSON
  };
  return dialogMap[exportType.value] || ExportJSON;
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
          v-for="tab in visibleTabs"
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
.export-dialog {
  padding: 0;
}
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
