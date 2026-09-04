<template>
  <div class="file-selector-demo">
    <h3>文件选择器使用示例</h3>

    <n-space>
      <n-button type="primary" @click="showSelector = true">
        选择单个文件
      </n-button>

      <n-button type="success" @click="showMultiSelector = true">
        选择多个文件
      </n-button>

      <n-button type="info" @click="showFolderSelector = true">
        选择文件夹
      </n-button>
    </n-space>

    <!-- 单选模式 -->
    <FileSelector
      v-model="showSelector"
      :allow-multiple="false"
      @confirm="handleSingleSelect"
    />

    <!-- 多选模式 -->
    <FileSelector
      v-model="showMultiSelector"
      :allow-multiple="true"
      @confirm="handleMultiSelect"
    />

    <!-- 文件夹选择模式 -->
    <FileSelector
      v-model="showFolderSelector"
      :allow-folder="true"
      :allow-multiple="false"
      @confirm="handleFolderSelect"
    />

    <!-- 选中结果展示 -->
    <div v-if="selectedFiles.length > 0" class="result">
      <h4>已选文件：</h4>
      <ul>
        <li v-for="file in selectedFiles" :key="file.id">
          {{ file.fileName }} ({{ file.fileType }})
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { NButton, NSpace } from 'naive-ui';

import FileSelector from "./FileSelector.vue";

const showSelector = ref(false);
const showMultiSelector = ref(false);
const showFolderSelector = ref(false);
const selectedFiles = ref<any[]>([]);

const handleSingleSelect = (files: any[]) => {
  selectedFiles.value = files;
  console.log("单选结果:", files);
};

const handleMultiSelect = (files: any[]) => {
  selectedFiles.value = files;
  console.log("多选结果:", files);
};

const handleFolderSelect = (folders: any[]) => {
  selectedFiles.value = folders;
  console.log("文件夹选择结果:", folders);
};
</script>

<style scoped>
.file-selector-demo {
  padding: 20px;
}

.result {
  margin-top: 20px;
  padding: 15px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.result ul {
  margin-top: 10px;
  padding-left: 20px;
}
</style>
