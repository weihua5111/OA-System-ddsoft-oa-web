<script setup lang="ts">
/**
 * 添加/编辑分类弹窗
 * @description 用于创建或编辑应用分类，包含分类基本信息、图标、显示配置、权限设置等
 */
import { defineOptions } from 'vue';
import { computed, reactive, ref, watch } from 'vue';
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
  NSlider,
  NSpace,
  NSwitch,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { type AppGroup, fetchAppGroupTree, fetchSaveAppGroup } from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  editData: null,
  parentId: ''
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowAddClassify' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  editData?: AppGroup | null;
  parentId?: string | number;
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
  key: '',
  title: '',
  value: '',
  briefIntroduction: '',
  parentId: '',
  sort: 0,
  pcShow: '1',
  appShow: '1',
  topping: '0',
  listStyle: '1',
  icon: '',
  appIcon: '',
  displayDiagram: '',
  backgroundImage: '',
  range: '',
  msgText: '',
  msgColor: '#1890ff',
  initiatedText: '',
  initiatedColor: '#52c41a',
  handledText: '',
  handledColor: '#faad14',
  readText: '',
  readColor: '#f5222d'
});

/** 父分类选项 */
const parentOptions = ref<{ label: string; value: string }[]>([]);

/** 表单验证规则 */
const rules = {
  title: { required: true, message: '请输入分类名称', trigger: ['blur', 'input'] },
  key: { required: true, message: '请输入分类标识', trigger: ['blur', 'input'] }
};

// ==================== 计算属性 ====================

/** 是否为编辑模式 */
const isEdit = computed(() => Boolean(props.editData?.id));

// ==================== 方法 ====================

/**
 * 加载父分类列表
 */
async function loadParentOptions() {
  try {
    const res = await fetchAppGroupTree({ typeStatus: 1 });
    const data = res.data || [];
    parentOptions.value = [
      { label: '无父分类（顶级）', value: '' },
      ...data.map((item: AppGroup) => ({
        label: item.title || item.key || '',
        value: item.key || ''
      }))
    ];
  } catch {
    console.error('加载父分类失败');
  }
}

/**
 * 处理图标上传
 */
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（module=workflow）
async function handleIconUpload(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'workflow');
    formData.icon = uploaded.fileHref;
    options.onFinish();
  } catch (e) {
    console.error('[addClassify.vue] handleIconUpload 上传失败', e);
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
    console.error('[addClassify.vue] handleAppIconUpload 上传失败', e);
    window.$message?.error('上传失败');
    options.onError();
  }
}

/**
 * 处理展示图上传
 */
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（module=workflow）
async function handleDisplayUpload(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'workflow');
    formData.displayDiagram = uploaded.fileHref;
    options.onFinish();
  } catch (e) {
    console.error('[addClassify.vue] handleDisplayUpload 上传失败', e);
    window.$message?.error('上传失败');
    options.onError();
  }
}

/**
 * 处理背景图上传
 */
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（module=workflow）
async function handleBackgroundUpload(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'workflow');
    formData.backgroundImage = uploaded.fileHref;
    options.onFinish();
  } catch (e) {
    console.error('[addClassify.vue] handleBackgroundUpload 上传失败', e);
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
    await fetchSaveAppGroup(formData);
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
    key: '',
    title: '',
    value: '',
    briefIntroduction: '',
    parentId: props.parentId || '',
    sort: 0,
    pcShow: '1',
    appShow: '1',
    topping: '0',
    listStyle: '1',
    icon: '',
    appIcon: '',
    displayDiagram: '',
    backgroundImage: '',
    range: '',
    msgText: '',
    msgColor: '#1890ff',
    initiatedText: '',
    initiatedColor: '#52c41a',
    handledText: '',
    handledColor: '#faad14',
    readText: '',
    readColor: '#f5222d'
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
      loadParentOptions();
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
    :title="isEdit ? '编辑分类' : '添加分类'"
    :style="{ width: '900px', maxHeight: '90vh' }"
    @update:show="handleClose"
  >
    <NScrollbar style="max-height: 65vh">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <!-- 基础信息 -->
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="分类名称" path="title">
              <NInput v-model:value="formData.title" placeholder="请输入分类名称" maxlength="50" show-count />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="分类标识" path="key">
              <NInput v-model:value="formData.key" placeholder="请输入分类唯一标识" maxlength="50" :disabled="isEdit" />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="父分类" path="parentId">
              <NSelect
                v-model:value="formData.parentId"
                :options="parentOptions"
                placeholder="请选择父分类"
                clearable
              />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="排序号" path="sort">
              <NInputNumber
                v-model:value="formData.sort"
                :min="0"
                :max="9999"
                placeholder="数值越小越靠前"
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 简介 -->
        <NFormItem label="简介" path="briefIntroduction">
          <NInput
            v-model:value="formData.briefIntroduction"
            type="textarea"
            placeholder="请输入分类简介"
            :rows="2"
            maxlength="200"
            show-count
          />
        </NFormItem>

        <!-- 显示配置 -->
        <NGrid :cols="3" :x-gap="16" class="mb-4">
          <NGi>
            <NSpace vertical>
              <NText>PC端显示</NText>
              <NSwitch v-model:value="formData.pcShow" true-value="1" false-value="0" />
            </NSpace>
          </NGi>

          <NGi>
            <NSpace vertical>
              <NText>APP端显示</NText>
              <NSwitch v-model:value="formData.appShow" true-value="1" false-value="0" />
            </NSpace>
          </NGi>

          <NGi>
            <NSpace vertical>
              <NText>置顶</NText>
              <NSwitch v-model:value="formData.topping" true-value="1" false-value="0" />
            </NSpace>
          </NGi>
        </NGrid>

        <!-- 列表样式 -->
        <NFormItem label="列表样式" path="listStyle">
          <NSelect
            v-model:value="formData.listStyle"
            :options="[
              { label: '样式一', value: '1' },
              { label: '样式二', value: '2' },
              { label: '样式三', value: '3' }
            ]"
            placeholder="请选择列表样式"
          />
        </NFormItem>

        <!-- 图标上传 -->
        <NGrid :cols="3" :x-gap="16" class="mb-4">
          <NGi>
            <NFormItem label="PC端图标">
              <NUpload :custom-request="handleIconUpload" :show-file-list="false">
                <NButton size="small">上传图标</NButton>
              </NUpload>
              <div v-if="formData.icon" class="mt-2">
                <img :src="formData.icon" alt="" style="width: 40px; height: 40px; border-radius: 4px" />
              </div>
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="APP端图标">
              <NUpload :custom-request="handleAppIconUpload" :show-file-list="false">
                <NButton size="small">上传图标</NButton>
              </NUpload>
              <div v-if="formData.appIcon" class="mt-2">
                <img :src="formData.appIcon" alt="" style="width: 40px; height: 40px; border-radius: 4px" />
              </div>
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="展示图">
              <NUpload :custom-request="handleDisplayUpload" :show-file-list="false">
                <NButton size="small">上传图片</NButton>
              </NUpload>
              <div v-if="formData.displayDiagram" class="mt-2">
                <img
                  :src="formData.displayDiagram"
                  alt=""
                  style="width: 60px; height: 40px; border-radius: 4px; object-fit: cover"
                />
              </div>
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 背景图 -->
        <NFormItem label="背景图片">
          <NUpload :custom-request="handleBackgroundUpload" :show-file-list="false">
            <NButton size="small">上传背景图</NButton>
          </NUpload>
          <div v-if="formData.backgroundImage" class="mt-2">
            <img
              :src="formData.backgroundImage"
              alt=""
              style="width: 120px; height: 60px; border-radius: 4px; object-fit: cover"
            />
          </div>
        </NFormItem>

        <!-- 消息样式配置 -->
        <div class="mt-4 rounded bg-gray-50 p-4">
          <NText strong class="mb-4 block">消息样式配置</NText>
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="待办消息文字">
                <NInput v-model:value="formData.msgText" placeholder="如：待办" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="待办消息颜色">
                <NColorPicker v-model:value="formData.msgColor" />
              </NFormItem>
            </NGi>

            <NGi>
              <NFormItem label="我发起的文字">
                <NInput v-model:value="formData.initiatedText" placeholder="如：我发起" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="我发起颜色">
                <NColorPicker v-model:value="formData.initiatedColor" />
              </NFormItem>
            </NGi>

            <NGi>
              <NFormItem label="我已办理文字">
                <NInput v-model:value="formData.handledText" placeholder="如：我已办理" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="我已办理颜色">
                <NColorPicker v-model:value="formData.handledColor" />
              </NFormItem>
            </NGi>

            <NGi>
              <NFormItem label="已阅文字">
                <NInput v-model:value="formData.readText" placeholder="如：已阅" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="已阅颜色">
                <NColorPicker v-model:value="formData.readColor" />
              </NFormItem>
            </NGi>
          </NGrid>
        </div>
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

<style scoped>
.bg-gray-50 {
  background-color: var(--fill-2);
}
</style>
