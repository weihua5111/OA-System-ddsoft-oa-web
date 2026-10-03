<script lang="ts" setup>
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import useI18n from '@/views/design/hooks/useI18n';
import useCanvasExport from '@/views/design/hooks/useCanvasExport';
const emit = defineEmits<{
  (event: 'close'): void;
}>();
// import { useSlidesStore } from '@/views/design/store'
// import { print } from '@/views/design/utils/print'

// import ThumbnailSlide from '@/views/components/ThumbnailSlide/index.vue'

const { exportPDF } = useCanvasExport();
const { t } = useI18n();
// const { slides, currentSlide, viewportRatio } = storeToRefs(useSlidesStore())

const rangeType = ref<'all' | 'current'>('all');
const count = ref(1);
const padding = ref(false);

const expPDF = () => {
  exportPDF();
  // if (!pdfThumbnailsRef.value) return
  // const pageSize = {
  //   width: 1600,
  //   height: rangeType.value === 'all' ? 1600 * viewportRatio.value * count.value : 1600 * viewportRatio.value,
  //   margin: padding.value ? 50 : 0,
  // }
  // print(pdfThumbnailsRef.value, pageSize)
};
</script>

<template>
  <div class="export-pdf-dialog">
    <div class="configs">
      <div class="row">
        <div class="title">{{ t('message.exportRange') }}</div>
        <ElRadioGroup v-model="rangeType" class="config-item">
          <ElRadioButton style="width: 50%" value="all">{{ t('message.allPages') }}</ElRadioButton>
          <ElRadioButton style="width: 50%" value="current">{{ t('message.currentPage') }}</ElRadioButton>
        </ElRadioGroup>
      </div>
      <div class="row">
        <div class="title">{{ t('message.quantityPerPage') }}</div>
        <ElSelect v-model:value="count" class="config-item">
          <ElOption :value="1">1</ElOption>
          <ElOption :value="2">2</ElOption>
          <ElOption :value="3">3</ElOption>
        </ElSelect>
      </div>
      <div class="row">
        <div class="title">{{ t('message.blankEdges') }}</div>
        <div class="config-item">
          <ElSwitch v-model:checked="padding" />
        </div>
      </div>
    </div>

    <div class="btns">
      <ElButton class="btn export" type="primary" @click="expPDF()">{{ t('message.exportPDF') }}</ElButton>
      <ElButton class="btn close" @click="emit('close')">{{ t('message.close') }}</ElButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.export-pdf-dialog {
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.thumbnails-view {
  @include absolute-0();

  &::after {
    content: '';
    background-color: #fff;
    @include absolute-0();
  }
}
.thumbnail {
  &.break-page {
    break-after: page;
  }
}
.configs {
  width: 300px;
  height: calc(100% - 100px);
  display: flex;
  flex-direction: column;
  justify-content: center;
  z-index: 1;

  .row {
    display: flex;
    justify-content: center;
    align-items: center;
    margin-bottom: 25px;
  }

  .title {
    width: 120px;
  }
  .config-item {
    flex: 1;
  }

  .tip {
    font-size: 12px;
    color: #aaa;
    line-height: 1.8;
    margin-top: 25px;
  }
}
.btns {
  width: 300px;
  height: 100px;
  display: flex;
  justify-content: center;
  align-items: center;

  .export {
    flex: 1;
  }
  .close {
    width: 100px;
    margin-left: 10px;
  }
}
</style>
