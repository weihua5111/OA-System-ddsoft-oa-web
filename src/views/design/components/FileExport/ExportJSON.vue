<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import useCanvasExport from '@/views/design/hooks/useCanvasExport';

const emit = defineEmits<{ (event: 'close'): void }>();

// 20260328-陈伟华-延迟到 onMounted，避免 Pinia 未就绪
let _getJSONData: () => string = () => '';
let _exportJSON: () => void = () => {};

onMounted(() => {
  const ce = useCanvasExport();
  _getJSONData = ce.getJSONData;
  _exportJSON = ce.exportJSON;
});

const getJSONData = () => _getJSONData();
const exportJSON = () => _exportJSON();
</script>

<template>
  <div class="export-json-dialog">
    <div class="preview">
      <pre>{{ getJSONData() }}</pre>
    </div>
    <div class="btns">
      <ElButton class="btn export" type="primary" @click="exportJSON()">导出 JSON</ElButton>
      <ElButton class="btn close" @click="emit('close')">关闭</ElButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.export-json-dialog {
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.preview {
  width: 100%;
  height: calc(100% - 100px);
  display: flex;
  flex-direction: column;
  justify-content: center;
  background-color: #f9f9f9;
  color: #0451a5;
  pre {
    margin: 0;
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
::-webkit-scrollbar {
  width: 10px;
  height: 10px;
  background-color: #f9f9f9;
}
::-webkit-scrollbar-thumb {
  background-color: #c1c1c1;
}
</style>

<style>
.preview svg {
  width: 100%;
  height: 100%;
}
</style>
