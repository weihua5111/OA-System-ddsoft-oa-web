<script setup lang="ts">
/**
 * CreateFlowGroupModal - 新建/编辑流程分类弹窗
 * @description 用于创建或编辑流程分类，包含上级分类选择、分类名称、排序号、分类图标上传
 */
import { defineOptions } from 'vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NForm,
  NFormItem,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NUpload,
  useMessage
} from 'naive-ui';
import type { SelectOption, UploadFileInfo } from 'naive-ui';
import { type FlowProcate, fetchSaveProcate } from '@/service/api/workflow';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  mode: 'create',
  data: null,
  treeData: () => []
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'CreateFlowGroupModal' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  mode: 'create' | 'edit' | 'addChild';
  data?: FlowProcate | null;
  treeData: FlowProcate[];
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

// ==================== 状态 ====================
const message = useMessage();
const submitting = ref(false);
const formRef = ref<any>();

/** 表单数据 */
const formData = reactive({
  id: '',
  pid: undefined as string | undefined,
  name: '',
  sort: 1,
  icon: ''
});

/** 上级分类选项 */
const parentOptions = ref<SelectOption[]>([]);

/** 上传文件列表 */
const fileList = ref<UploadFileInfo[]>([]);

/** 上传地址 */
const uploadUrl = '/api/flow/sys/file/webupload/upload';

/** 表单验证规则 */
const rules = {
  name: { required: true, message: '请输入分类名称', trigger: ['blur', 'input'] },
  sort: { required: true, message: '请输入排序号', type: 'number', trigger: ['blur', 'change'] }
};

// ==================== 计算属性 ====================

/** 弹窗标题 */
const modalTitle = computed(() => {
  switch (props.mode) {
    case 'create':
      return '新建业务分类';
    case 'edit':
      return '编辑业务分类';
    case 'addChild':
      return '新增子分类';
    default:
      return '业务分类';
  }
});

// ==================== 方法 ====================

/**
 * 加载上级分类选项
 */
function loadParentOptions() {
  const options: SelectOption[] = [{ label: '无上级分类', value: '' }];

  const addOptions = (items: FlowProcate[], depth = 0) => {
    for (const item of items) {
      const prefix = '\u3000'.repeat(depth);
      options.push({
        label: `${prefix}${item.name || ''}`,
        value: item.id || ''
      });
      if (item.children && item.children.length > 0) {
        addOptions(item.children, depth + 1);
      }
    }
  };

  addOptions(props.treeData);
  parentOptions.value = options;
}

/**
 * 初始化表单数据
 */
function initFormData() {
  if (props.mode === 'edit' && props.data) {
    formData.id = props.data.id || '';
    formData.pid = props.data.pid || undefined;
    formData.name = props.data.name || '';
    formData.sort = props.data.sort || 1;
    formData.icon = props.data.icon || '';

    if (props.data.icon) {
      fileList.value = [
        {
          id: 'icon',
          name: 'icon',
          status: 'finished',
          url: formatIconUrl(props.data.icon)
        }
      ] as UploadFileInfo[];
    } else {
      fileList.value = [];
    }
  } else if (props.mode === 'addChild' && props.data) {
    formData.id = '';
    formData.pid = props.data.pid || props.data.id;
    formData.name = '';
    formData.sort = props.data.sort || 1;
    formData.icon = '';
    fileList.value = [];
  } else {
    formData.id = '';
    formData.pid = undefined;
    formData.name = '';
    formData.sort = 1;
    formData.icon = '';
    fileList.value = [];
  }
}

/**
 * 格式化图标URL
 */
function formatIconUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `/api${url}`;
}

/**
 * 处理上传文件变化
 */
function handleUploadChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  fileList.value = options.fileList;

  if (options.file.status === 'finished') {
    const response = options.file.response as any;
    if (response && response.code === 0) {
      formData.icon = response.data ? response.data.replace('/api', '') : '';
      message.success('图标上传成功');
    } else {
      message.error(response?.msg || '上传失败');
    }
  }
}

/**
 * 上传前校验
 */
function handleBeforeUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(file)) return false;
  const fileObj = file.file as File | undefined;
  const isImage = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/gif';

  if (!isImage) {
    message.error('只能上传 JPG/PNG/GIF 格式的图片');
    return false;
  }

  const isLt2M = fileObj ? fileObj.size / 1024 / 1024 < 2 : true;
  if (!isLt2M) {
    message.error('图片大小不能超过 2MB');
    return false;
  }

  return true;
}

/**
 * 提交表单
 */
async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    await fetchSaveProcate({
      id: formData.id || undefined,
      pid: formData.pid || undefined,
      name: formData.name,
      sort: formData.sort,
      icon: formData.icon
    });

    message.success(props.mode === 'create' ? '创建成功' : '保存成功');
    emit('success');
    handleClose();
  } catch {
    message.error(props.mode === 'create' ? '创建失败' : '保存失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  emit('update:visible', false);
}

/**
 * 清除图标
 */
function clearIcon() {
  fileList.value = [];
  formData.icon = '';
}

// ==================== 监听器 ====================

watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      loadParentOptions();
      initFormData();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    :title="modalTitle"
    style="width: 600px"
    :loading="submitting"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleClose"
    @close="handleClose"
  >
    <NSpin :show="submitting">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="left" label-width="100">
        <NFormItem label="上级分类" path="pid">
          <NSelect
            v-model:value="formData.pid"
            :options="parentOptions"
            placeholder="选择上级分类"
            clearable
            style="width: 100%"
          />
        </NFormItem>

        <NFormItem label="分类名称" path="name" required>
          <NInput v-model:value="formData.name" placeholder="请输入分类名称" maxlength="50" show-count />
        </NFormItem>

        <NFormItem label="排序号" path="sort" required>
          <NInputNumber
            v-model:value="formData.sort"
            :min="1"
            :max="99999"
            placeholder="请输入排序号"
            style="width: 100%"
          />
        </NFormItem>

        <NFormItem label="分类图标">
          <div class="flex flex-col gap-2">
            <NUpload
              v-model:file-list="fileList"
              :action="uploadUrl"
              :headers="{
                Authorization: getAuthorization() || ''
              }"
              :max="1"
              :show-file-list="false"
              accept="image/jpeg,image/png,image/gif"
              :before-upload="handleBeforeUpload"
              @change="handleUploadChange"
            >
              <NButton size="small">上传图标</NButton>
            </NUpload>

            <div v-if="fileList.length > 0 && fileList[0].status === 'finished'" class="flex items-center gap-2">
              <NImage
                :src="formatIconUrl(formData.icon)"
                width="64"
                height="64"
                object-fit="contain"
                class="border border-gray-200 rounded dark:border-gray-700"
              />
              <NButton size="tiny" @click="clearIcon">清除</NButton>
            </div>

            <span class="text-xs text-gray-400">支持 JPG/PNG/GIF 格式，最大 2MB</span>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>
  </NModal>
</template>

<style scoped></style>
