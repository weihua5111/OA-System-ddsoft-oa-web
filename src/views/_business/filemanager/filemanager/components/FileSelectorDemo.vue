<script setup lang="ts">
import { ref } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import { $t } from '@/locales';
import FileSelector from './FileSelector.vue';

const showSelector = ref(false);
const showMultiSelector = ref(false);
const showFolderSelector = ref(false);
const selectedFiles = ref<any[]>([]);

const handleSingleSelect = (files: any[]) => {
  selectedFiles.value = files;
};

const handleMultiSelect = (files: any[]) => {
  selectedFiles.value = files;
};

const handleFolderSelect = (folders: any[]) => {
  selectedFiles.value = folders;
};
</script>

<template>
  <div class="file-selector-demo">
    <h3>{{ $t('filemanager.selector.demoTitle') }}</h3>

    <NSpace>
      <NButton type="primary" @click="showSelector = true">{{ $t('filemanager.selector.demoSingle') }}</NButton>

      <NButton type="success" @click="showMultiSelector = true">{{ $t('filemanager.selector.demoMultiple') }}</NButton>

      <NButton type="info" @click="showFolderSelector = true">{{ $t('filemanager.selector.demoFolder') }}</NButton>
    </NSpace>

    <!-- 单选模式 -->
    <FileSelector v-model="showSelector" :allow-multiple="false" @confirm="handleSingleSelect" />

    <!-- 多选模式 -->
    <FileSelector v-model="showMultiSelector" :allow-multiple="true" @confirm="handleMultiSelect" />

    <!-- 文件夹选择模式 -->
    <FileSelector
      v-model="showFolderSelector"
      :allow-folder="true"
      :allow-multiple="false"
      @confirm="handleFolderSelect"
    />

    <!-- 选中结果展示 -->
    <div v-if="selectedFiles.length > 0" class="result">
      <h4>{{ $t('filemanager.selector.demoSelected') }}</h4>
      <ul>
        <li v-for="file in selectedFiles" :key="file.id">{{ file.fileName }} ({{ file.fileType }})</li>
      </ul>
    </div>
  </div>
</template>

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
