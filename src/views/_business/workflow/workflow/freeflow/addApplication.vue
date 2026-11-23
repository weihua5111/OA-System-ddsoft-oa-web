<script setup lang="ts">
/**
 * 添加/编辑应用弹窗
 * @description 用于创建或编辑自由流程应用，包含应用基本信息、图标、分类、链接配置等
 */
import { defineOptions } from 'vue';
import { computed, nextTick, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import {
  type AppGroup,
  type Application,
  fetchAppGroupTree,
  fetchDataOptionList,
  fetchDictList,
  fetchFlowList,
  fetchSaveApplication,
  fetchTableDesignList
} from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  editData: null
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowAddApplication' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  editData?: Application | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

// ==================== 状态 ====================
const message = useMessage();
const submitting = ref(false);
const formRef = ref();

/** 表单数据 */
const formData = reactive({
  id: '',
  uuid: '',
  appName: '',
  appNoun: '',
  webIcon: '',
  appIcon: '',
  linkType: 'file',
  linkUrl: '',
  tableFormId: '',
  busFlowId: '',
  busFlowStepId: '',
  modelId: '',
  appGroup: '',
  num: 0,
  oaOpenType: false,
  openMode: '_self',
  appDescription: ''
});

/** 分类列表 */
const groupOptions = ref<{ label: string; value: string; children?: { label: string; value: string }[] }[]>([]);

/** 链接类型选项 */
const linkTypeOptions = [
  { label: '文件上传', value: 'file' },
  { label: '外部链接', value: 'url' },
  { label: '业务流程', value: 'bussProcess' },
  { label: '表单设计', value: 'table' },
  { label: '数据选择器', value: 'tableSelector' },
  { label: '菜单', value: 'menu' }
];

/** 打开方式选项 */
const openModeOptions = [
  { label: '当前窗口', value: '_self' },
  { label: '新窗口', value: '_blank' },
  { label: '弹窗', value: 'modal' }
];

/** 表单设计列表 */
const tableOptions = ref<{ label: string; value: string }[]>([]);

/** 流程列表 */
const flowOptions = ref<{ label: string; value: string }[]>([]);

/** 数据源选项 */
const dataOptionList = ref<{ label: string; value: string }[]>([]);

/** 表单验证规则 */
const rules = {
  appName: { required: true, message: '请输入应用名称', trigger: ['blur', 'input'] },
  linkType: { required: true, message: '请选择链接类型', trigger: ['blur', 'change'] }
};

// ==================== 计算属性 ====================

/** 是否显示链接URL输入 */
const showLinkUrl = computed(() => formData.linkType === 'url');

/** 是否显示表单选择 */
const showTableSelect = computed(() => formData.linkType === 'table');

/** 是否显示流程选择 */
const showFlowSelect = computed(() => formData.linkType === 'bussProcess');

/** 是否显示数据选择器 */
const showDataSelector = computed(() => formData.linkType === 'tableSelector');

/** 是否为编辑模式 */
const isEdit = computed(() => Boolean(props.editData?.id));

// ==================== 方法 ====================

/**
 * 加载分类树
 */
async function loadGroupTree() {
  try {
    const res = await fetchAppGroupTree({ typeStatus: 1 });
    const data = res.data || [];
    groupOptions.value = data.map((item: AppGroup) => ({
      label: item.title || item.key || '',
      value: item.key || '',
      children: item.children?.map((child: AppGroup) => ({
        label: child.title || child.key || '',
        value: child.key || ''
      }))
    }));
  } catch {
    console.error('加载分类失败');
  }
}

/**
 * 加载表单设计列表
 */
async function loadTableList() {
  try {
    const res = await fetchTableDesignList();
    tableOptions.value = (res.data || []).map((item: { formId: string; tableName: string }) => ({
      label: item.tableName,
      value: item.formId
    }));
  } catch {
    console.error('加载表单列表失败');
  }
}

/**
 * 加载流程列表
 */
async function loadFlowList() {
  try {
    const res = await fetchFlowList();
    flowOptions.value = (res.data || []).map((item: { id: string; name: string }) => ({
      label: item.name,
      value: item.id
    }));
  } catch {
    console.error('加载流程列表失败');
  }
}

/**
 * 加载数据源选项
 */
async function loadDataOptionList() {
  try {
    const res = await fetchDataOptionList();
    dataOptionList.value = (res.data || []).map((item: { module: string }) => ({
      label: item.module,
      value: item.module
    }));
  } catch {
    console.error('加载数据源失败');
  }
}

/**
 * 处理PC图标上传
 */
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（module=workflow）
async function handleWebIconUpload(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'workflow');
    formData.webIcon = uploaded.fileHref;
    options.onFinish();
  } catch (e) {
    console.error('[addApplication.vue] handleWebIconUpload 上传失败', e);
    window.$message?.error('上传失败');
    options.onError();
  }
}

/**
 * 处理APP图标上传
 */
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（module=workflow）
async function handleAppIconUpload(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'workflow');
    formData.appIcon = uploaded.fileHref;
    options.onFinish();
  } catch (e) {
    console.error('[addApplication.vue] handleAppIconUpload 上传失败', e);
    window.$message?.error('上传失败');
    options.onError();
  }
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
    await fetchSaveApplication(formData);
    message.success(isEdit.value ? '编辑成功' : '添加成功');
    emit('success');
    handleClose();
  } catch {
    message.error(isEdit.value ? '编辑失败' : '添加失败');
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
 * 重置表单
 */
function resetForm() {
  Object.assign(formData, {
    id: '',
    uuid: '',
    appName: '',
    appNoun: '',
    webIcon: '',
    appIcon: '',
    linkType: 'file',
    linkUrl: '',
    tableFormId: '',
    busFlowId: '',
    busFlowStepId: '',
    modelId: '',
    appGroup: '',
    num: 0,
    oaOpenType: false,
    openMode: '_self',
    appDescription: ''
  });
}

/**
 * 初始化编辑数据
 */
function initEditData() {
  if (props.editData) {
    Object.assign(formData, props.editData);
  }
}

// ==================== 监听器 ====================

/** 监听编辑数据变化 */
watch(
  () => props.editData,
  val => {
    if (val) {
      initEditData();
    } else {
      resetForm();
    }
  },
  { immediate: true }
);

/** 监听弹窗打开 */
watch(
  () => props.visible,
  val => {
    if (val) {
      loadGroupTree();
      loadTableList();
      loadFlowList();
      loadDataOptionList();
      if (!props.editData) {
        resetForm();
      }
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="isEdit ? '编辑应用' : '添加应用'"
    :style="{ width: '800px', maxHeight: '90vh' }"
    @update:show="handleClose"
  >
    <NScrollbar style="max-height: 60vh">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <NGrid :cols="2" :x-gap="16">
          <!-- 应用名称 -->
          <NGi>
            <NFormItem label="应用名称" path="appName">
              <NInput v-model:value="formData.appName" placeholder="请输入应用名称" maxlength="50" show-count />
            </NFormItem>
          </NGi>

          <!-- 应用名词 -->
          <NGi>
            <NFormItem label="应用名词" path="appNoun">
              <NInput v-model:value="formData.appNoun" placeholder="请输入应用名词" maxlength="50" />
            </NFormItem>
          </NGi>

          <!-- 应用分类 -->
          <NGi>
            <NFormItem label="应用分类" path="appGroup">
              <NSelect
                v-model:value="formData.appGroup"
                :options="groupOptions"
                placeholder="请选择应用分类"
                clearable
              />
            </NFormItem>
          </NGi>

          <!-- 链接类型 -->
          <NGi>
            <NFormItem label="链接类型" path="linkType">
              <NSelect v-model:value="formData.linkType" :options="linkTypeOptions" placeholder="请选择链接类型" />
            </NFormItem>
          </NGi>

          <!-- 外部链接 -->
          <NGi v-if="showLinkUrl">
            <NFormItem label="链接地址" path="linkUrl">
              <NInput v-model:value="formData.linkUrl" placeholder="请输入完整URL地址" />
            </NFormItem>
          </NGi>

          <!-- 打开方式 -->
          <NGi v-if="showLinkUrl">
            <NFormItem label="打开方式" path="openMode">
              <NSelect v-model:value="formData.openMode" :options="openModeOptions" placeholder="请选择打开方式" />
            </NFormItem>
          </NGi>

          <!-- 表单选择 -->
          <NGi v-if="showTableSelect">
            <NFormItem label="表单设计" path="tableFormId">
              <NSelect
                v-model:value="formData.tableFormId"
                :options="tableOptions"
                placeholder="请选择表单"
                filterable
              />
            </NFormItem>
          </NGi>

          <!-- 流程选择 -->
          <NGi v-if="showFlowSelect">
            <NFormItem label="业务流程" path="busFlowId">
              <NSelect
                v-model:value="formData.busFlowId"
                :options="flowOptions"
                placeholder="请选择业务流程"
                filterable
              />
            </NFormItem>
          </NGi>

          <!-- 数据选择器 -->
          <NGi v-if="showDataSelector">
            <NFormItem label="数据源" path="modelId">
              <NSelect
                v-model:value="formData.modelId"
                :options="dataOptionList"
                placeholder="请选择数据源"
                filterable
              />
            </NFormItem>
          </NGi>

          <!-- 序号 -->
          <NGi>
            <NFormItem label="排序号" path="num">
              <NInputNumber
                v-model:value="formData.num"
                :min="0"
                :max="9999"
                placeholder="请输入排序号"
                style="width: 100%"
              />
            </NFormItem>
          </NGi>

          <!-- OA打开方式 -->
          <NGi>
            <NFormItem label="OA打开方式" path="oaOpenType">
              <NSwitch v-model:value="formData.oaOpenType" />
              <NText depth="3" class="ml-2">开启后在新窗口打开</NText>
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 应用描述 -->
        <NFormItem label="应用描述" path="appDescription">
          <NInput
            v-model:value="formData.appDescription"
            type="textarea"
            placeholder="请输入应用描述"
            :rows="3"
            maxlength="500"
            show-count
          />
        </NFormItem>

        <!-- PC图标上传 -->
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="PC端图标">
              <NUpload :custom-request="handleWebIconUpload" :show-file-list="false">
                <NButton>上传图标</NButton>
              </NUpload>
              <div v-if="formData.webIcon" class="mt-2">
                <img :src="formData.webIcon" alt="" style="width: 54px; height: 54px; border-radius: 8px" />
              </div>
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="APP端图标">
              <NUpload :custom-request="handleAppIconUpload" :show-file-list="false">
                <NButton>上传图标</NButton>
              </NUpload>
              <div v-if="formData.appIcon" class="mt-2">
                <img :src="formData.appIcon" alt="" style="width: 54px; height: 54px; border-radius: 8px" />
              </div>
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
    </NScrollbar>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">
          {{ isEdit ? '保存' : '添加' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>
