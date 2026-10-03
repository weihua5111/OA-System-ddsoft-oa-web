<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import useI18n from '@/views/design/hooks/useI18n';
import useCanvasExport from '@/views/design/hooks/useCanvasExport';

const emit = defineEmits<{
  (event: 'close'): void;
}>();
// 20260328-陈伟华-延迟到 onMounted，避免 Pinia 未就绪
const t = ref<(key: string) => string>((key: string) => key);
const exportPDF = ref<Function>(() => {});

onMounted(() => {
  t.value = useI18n().t;
  exportPDF.value = useCanvasExport().exportPDF;
});

const rangeType = ref<'all' | 'current'>('all');
const count = ref(1);
const padding = ref(false);

const changeCount = (val: number) => {
  count.value = val;
};
</script>

<template>
  <div class="export-pdf-dialog">
    <div class="configs">
      <div class="row">
        <div class="title">{{ t('message.exportRange') }}：</div>
        <ElRadioGroup v-model="rangeType" class="config-item">
          <ElRadioButton style="width: 50%" value="all">{{ t('message.allPages') }}</ElRadioButton>
          <ElRadioButton style="width: 50%" value="current">{{ t('message.currentPage') }}</ElRadioButton>
        </ElRadioGroup>
      </div>
      <div class="row">
        <div class="title">{{ t('message.quantityPerPage') }}：</div>
        <ElSelect v-model="count" class="config-item" @change="changeCount">
          <ElOption value="1" label="1"></ElOption>
          <ElOption value="2" label="2"></ElOption>
          <ElOption value="3" label="3"></ElOption>
        </ElSelect>
      </div>
      <div class="row">
        <div class="title">{{ t('message.blankEdges') }}：</div>
        <div class="config-item">
          <ElSwitch v-model="padding" />
        </div>
      </div>
    </div>

    <div class="btns">
      <ElButton class="btn export" type="primary" @click="exportPDF(rangeType)">{{ t('message.exportPDF') }}</ElButton>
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
