<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import type { ImageFormat } from 'fabric';
import { useTemplatesStore } from '@/views/design/store';
import useI18n from '@/views/design/hooks/useI18n';
import useCanvasExport from '@/views/design/hooks/useCanvasExport';

const emit = defineEmits<{
  (event: 'close'): void;
}>();

// 20260328-延迟到onMounted 初始化，避免 Pinia 预加载时出错
const templates = ref<{ value: any[] }>({ value: [] });
const t = ref<(key: string) => string>((key: string) => key);
const isExporting = ref(false);
const exportImage = ref<Function>(() => {});

onMounted(() => {
  const templatesStore = useTemplatesStore();
  templates.value = storeToRefs(templatesStore).templates;
  t.value = useI18n().t;
  const ce = useCanvasExport();
  isExporting.value = ce.Exporting as unknown as boolean;
  exportImage.value = ce.exportImage;
});

const rangeType = ref<'all' | 'current' | 'custom'>('current');
const dpiType = ref<number>(300);
const range = ref<[number, number]>([1, 1]);
const format = ref<ImageFormat>('jpeg');
const quality = ref(1);
const ignoreWebfont = ref(false);
const ignoreClip = ref(true);

const downloaImage = () => {
  exportImage.value(format.value, quality.value, dpiType.value, ignoreClip.value);
};
</script>

<template>
  <div class="export-img-dialog">
    <div class="configs">
      <div class="row">
        <div class="title">{{ t('message.exportFormat') }}：</div>
        <ElRadioGroup v-model="format" class="config-item">
          <ElRadioButton style="width: 50%" value="jpeg">JPEG</ElRadioButton>
          <ElRadioButton style="width: 50%" value="png">PNG</ElRadioButton>
        </ElRadioGroup>
      </div>
      <div class="row">
        <div class="title">{{ t('exportRange') }}：</div>
        <ElRadioGroup v-model="rangeType" class="config-item">
          <ElRadioButton style="width: 50%" value="all">{{ t('message.allPages') }}</ElRadioButton>
          <ElRadioButton style="width: 50%" value="current">{{ t('message.currentPage') }}</ElRadioButton>
          <!-- <el-radio-button style="width: 33.33%;" value="custom" label="custom">自定义</el-radio-button> -->
        </ElRadioGroup>
      </div>
      <div v-if="rangeType === 'custom'" class="row">
        <div class="title" :data-range="`：${range[0]} ~ ${range[1]})`">{{ t('message.selfRange') }}：</div>
        <ElSlider v-model="range" class="config-item" range :min="1" :max="templates.length" :step="1" />
      </div>

      <div class="row">
        <div class="title">{{ t('message.imageQuality') }}：</div>
        <ElSlider v-model="quality" class="config-item" :min="0" :max="1" :step="0.1" />
      </div>

      <div class="row">
        <div class="title">{{ t('message.imageResolution') }}：</div>
        <ElRadioGroup v-model="dpiType" class="config-item">
          <ElRadioButton style="width: 33.33%" :value="72">72DPI</ElRadioButton>
          <ElRadioButton style="width: 33.33%" :value="150">150DPI</ElRadioButton>
          <ElRadioButton style="width: 33.33%" :value="300">300DPI</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="row">
        <!--
 <div class="title">忽略字体：</div>
        <div class="config-item">
          <el-tooltip :hide-after="0" trigger="hover" placement="top">
            <template #content>
              导出时默认描摹在线字体，如果您在该页面中使用了在线字体，<br />
              并希望导出后仍保留相关样式，可选择关闭【描摹字体】选项。<br />
              但要注意这将增加导出用时。
            </template>
            <el-switch v-model="ignoreWebfont" />
          </el-tooltip>
        </div> 
-->
        <div class="title">{{ t('message.ignoreBloods') }}：</div>
        <div class="config-item">
          <ElSwitch v-model="ignoreClip" />
        </div>
      </div>
    </div>

    <div class="btns">
      <ElButton v-loading.fullscreen.lock="isExporting" class="btn export" type="primary" @click="downloaImage()">
        {{ t('message.exportImages') }}
      </ElButton>
      <ElButton class="btn close" @click="emit('close')">{{ t('message.close') }}</ElButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.export-img-dialog {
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
.configs {
  width: 350px;
  height: calc(100% - 100px);
  display: flex;
  flex-direction: column;
  justify-content: center;
  z-index: 1;

  .row {
    display: flex;
    justify-content: center;
    align-items: center;
    margin-bottom: 20px;
  }

  .title {
    width: 120px;
    position: relative;

    &::after {
      content: attr(data-range);
      position: absolute;
      top: 20px;
      left: 0;
    }
  }
  .config-item {
    flex: 1;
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

<style>
.config-item .el-radio-button__inner {
  width: 100%;
}
</style>
