<script setup lang="ts">
/**
 * StorageConfigPanel - 存储配置面板
 *
 * 【对齐旧tr ProcessDefSet.vue: 存储配置 Tab】
 * 来源：旧tr ProcessDefSet.vue 第6221-6253行
 *
 * 功能：
 * 1. 存储内容选择（表单/附件）
 * 2. 存储文件格式设置（流水号、步骤名、业务名、部门等）
 * 3. 文件夹格式选择（三种预设格式）
 * 4. 存储位置配置（文件夹选择器）
 *
 * 【修改记录】
 * 2026-06-24: 对齐旧tr逻辑，修复文件选择器字段映射
 */
import { defineOptions } from 'vue';
import { ref, watch } from 'vue';
import {
  NForm,
  NFormItem,
  NCheckbox,
  NCheckboxGroup,
  NSelect,
  NInput,
  NIcon,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import { FileSelector } from '@/views/_business/file-library/file-library/selector';
import type { FileItem } from '@/types/api/file';

defineOptions({ name: 'StorageConfigPanel' });

const message = useMessage();

// ==================== 接口定义 ====================

interface Props {
  /** 存储配置 - 对齐旧tr: fileSaveObj */
  storageConfig: {
    /** 存储内容（表单/附件） */
    storageContent?: string[];
    /** 存储文件格式（流水号、步骤名等） */
    fileFormat?: string[];
    /** 文件夹格式类型 */
    type?: string | null;
    /** 存储位置/文件夹路径 - 对齐旧tr: fileSaveObj.fileName */
    fileName?: string;
    /** 存储位置ID - 对齐旧tr: fileSaveObj.fileHref */
    fileHref?: string;
  };
}

const props = withDefaults(defineProps<Props>(), {
  storageConfig: () => ({
    storageContent: [],
    fileFormat: [],
    type: null,
    fileName: '',
    fileHref: ''
  })
});

const emit = defineEmits<{
  (e: 'update:storageConfig', value: any): void;
}>();

// ==================== 状态 ====================

/** 存储内容 - 对齐旧tr: fileSaveObj.storageContent */
const storageContent = ref<string[]>([...(props.storageConfig.storageContent || [])]);

/** 存储文件格式 - 对齐旧tr: fileSaveObj.fileFormat */
const fileFormat = ref<string[]>([...(props.storageConfig.fileFormat || [])]);

/** 文件夹格式类型 - 对齐旧tr: fileSaveObj.type */
const type = ref<string | null>(props.storageConfig.type ?? null);

/** 存储位置/文件夹路径 - 对齐旧tr: fileSaveObj.fileName (origUrl) */
const fileName = ref(props.storageConfig.fileName || '');

/** 存储位置ID - 对齐旧tr: fileSaveObj.fileHref */
const fileHref = ref(props.storageConfig.fileHref || '');

/** 文件夹选择器弹窗显示状态 - 对齐旧tr: fsFlag */
const showFolderSelector = ref(false);

/** 存储内容选项 - 对齐旧tr: a-checkbox value="from"/"file" */
const storageContentOptions = [
  { label: '表单', value: 'from' },
  { label: '附件', value: 'file' }
];

/** 存储文件格式选项 - 对齐旧tr: a-checkbox value="1"-"8" */
const fileFormatOptions = [
  { label: '流水号', value: '1' },
  { label: '步骤名', value: '2' },
  { label: '业务名', value: '3' },
  { label: '新建人部门', value: '4' },
  { label: '新建人', value: '5' },
  { label: '新建时间', value: '6' },
  { label: '业务类型', value: '7' },
  { label: '紧急程度', value: '8' }
];

/** 文件夹格式选项 - 对齐旧tr: a-select-option value="1"/"2"/"3" */
const folderFormatOptions = [
  { label: '时间年月文件夹>业务类型>业务名', value: '1' },
  { label: '业务类型>业务名+时间年月文件夹', value: '2' },
  { label: '业务类型>时间年月文件夹>业务名', value: '3' }
];

// ==================== 方法 ====================

/**
 * 同步数据到父组件 - 对齐旧tr: saveFile 方法
 * 【关键】每次修改都同步到父组件，与旧tr行为一致
 */
function syncToParent() {
  emit('update:storageConfig', {
    storageContent: storageContent.value,
    fileFormat: fileFormat.value,
    type: type.value,
    fileName: fileName.value,
    fileHref: fileHref.value
  });
}

/** 存储内容变化 - 对齐旧tr: v-model="fileSaveObj.storageContent" */
function onStorageContentChange() {
  syncToParent();
}

/** 文件格式变化 - 对齐旧tr: v-model="fileSaveObj.fileFormat" */
function onFileFormatChange() {
  syncToParent();
}

/** 文件夹格式变化 - 对齐旧tr: v-model="fileSaveObj.type" */
function onTypeChange() {
  syncToParent();
}

/**
 * 打开文件夹选择器 - 对齐旧tr: fsOpen('fileSaveObj')
 * 对齐旧tr：点击输入框时打开文件选择器
 */
function openFolderSelector() {
  showFolderSelector.value = true;
}

/**
 * 确认选择文件夹 - 对齐旧tr: selectedFile 方法
 * 【关键】使用 origUrl 作为 fileName，fileHref 作为 ID
 * 字段映射：
 * - 旧tr origUrl (fileName) -> 新前端 fileName
 * - 旧tr fileHref -> 新前端 fileHref
 */
function onFolderSelected(file: FileItem) {
  if (file) {
    // 对齐旧tr: fileSaveObj.fileName = file.origUrl;
    // 新前端 FileItem 中 fileName 字段对应旧tr的 origUrl
    fileName.value = file.fileName || file.origUrl || '';
    // 对齐旧tr: fileSaveObj.fileHref = file.fileHref;
    fileHref.value = file.fileHref || String(file.id || '');
    syncToParent();
  }
  showFolderSelector.value = false;
}

/** 关闭文件夹选择器 - 对齐旧tr: fsClose 方法 */
function closeFolderSelector() {
  showFolderSelector.value = false;
}

/** 清除存储位置 - 对齐旧tr: 清除按钮 */
function clearFileName() {
  fileName.value = '';
  fileHref.value = '';
  syncToParent();
}

/** 格式化选项过滤 - 对齐旧tr: :filter-option */
function filterOption(input: string, option: any) {
  return option.label.toLowerCase().includes(input.toLowerCase());
}

// ==================== 监听 ====================

/**
 * 监听 props 变化 - 对齐旧tr: watch fileSaveObj 变化
 * 切换步骤时，从 allFlowNodeData 加载新的 fileSaveObj
 */
watch(
  () => props.storageConfig,
  (newVal) => {
    if (newVal) {
      storageContent.value = [...(newVal.storageContent || [])];
      fileFormat.value = [...(newVal.fileFormat || [])];
      type.value = newVal.type ?? null;
      fileName.value = newVal.fileName || '';
      fileHref.value = newVal.fileHref || '';
    }
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <NForm
    style="height: 85vh; margin-top: 15px"
    label-placement="left"
    label-width="120"
  >
    <!-- 存储内容 - 对齐旧tr: a-form-item label="存储内容" -->
    <NFormItem label="存储内容">
      <NCheckboxGroup v-model:value="storageContent" @update:value="onStorageContentChange">
        <NCheckbox value="from">表单</NCheckbox>
        <NCheckbox value="file">附件</NCheckbox>
      </NCheckboxGroup>
    </NFormItem>

    <!-- 存储文件格式 - 对齐旧tr: a-form-item label="存储文件格式" -->
    <NFormItem label="存储文件格式">
      <NCheckboxGroup v-model:value="fileFormat" @update:value="onFileFormatChange">
        <NCheckbox value="1">流水号</NCheckbox>
        <NCheckbox value="2">步骤名</NCheckbox>
        <NCheckbox value="3">业务名</NCheckbox>
        <NCheckbox value="4">新建人部门</NCheckbox>
        <NCheckbox value="5">新建人</NCheckbox>
        <NCheckbox value="6">新建时间</NCheckbox>
        <NCheckbox value="7">业务类型</NCheckbox>
        <NCheckbox value="8">紧急程度</NCheckbox>
      </NCheckboxGroup>
    </NFormItem>

    <!-- 文件夹格式 - 对齐旧tr: a-form-item label="文件夹格式" -->
    <NFormItem label="文件夹格式">
      <NSelect
        style="width: 300px"
        placeholder="请选择生成文件夹格式"
        clearable
        filterable
        :filter-option="filterOption"
        v-model:value="type"
        @update:value="onTypeChange"
        :options="folderFormatOptions"
      />
    </NFormItem>

    <!-- 存储位置 - 对齐旧tr: a-form-item label="存储位置" -->
    <NFormItem label="存储位置">
      <NInput
        v-model:value="fileName"
        :readonly="true"
        @click="openFolderSelector"
        style="width: 300px"
        placeholder="请选择存储位置"
      />
    </NFormItem>
  </NForm>

  <!-- 文件夹选择器 - 对齐旧tr: FileSelector 组件 -->
  <!--
    【关键】FileSelector 组件使用 visible prop 和 selected 事件
    visible 控制显示隐藏
    isFileType=true 允许选择文件夹
    @selected 选择确认回调
  -->
  <FileSelector
    :visible="showFolderSelector"
    title="选择存储位置"
    :is-file-type="true"
    :multiple="false"
    @selected="onFolderSelected"
    @update:visible="(val: boolean) => showFolderSelector = val"
  />
</template>

<style scoped>
/* 样式与旧tr对齐 */
</style>
