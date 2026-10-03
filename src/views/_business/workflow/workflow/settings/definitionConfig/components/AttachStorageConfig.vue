<script setup lang="ts">
/**
 * AttachStorageConfig - 附件存储名称配置组件
 *
 * 功能：
 * 1. 设置附件存储标签（最多10个标签）
 * 2. 设置附件默认值标签
 * 3. 支持固定值标签和表单组件标签
 *
 * 【接入 ProcessDefSet 存储配置 Tab】
 * 步骤列表从父组件传入（而不是内部 mock），与 LedgerConfig.vue 保持一致
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchFormFieldList, fetchStepFormList } from '@/service/api/workflow';
import Icon from '@/components/common/Icon.vue';
import type { AttachTag, StepInfo, TagType } from '../types';

const props = withDefaults(defineProps<Props>(), {
  procDefId: '',
  stepId: '',
  modelId: '',
  stepList: () => [],
  attachStorageConfig: () => ({})
});

const emit = defineEmits<{
  (e: 'update:attachStorageConfig', value: any): void;
}>();

defineOptions({ name: 'AttachStorageConfig' });

interface Props {
  /** 流程定义ID */
  procDefId?: string;
  /** 当前步骤ID */
  stepId?: string;
  /** 模型ID - 用于API调用 */
  modelId?: string;
  /** 步骤列表 - 与 LedgerConfig.vue 保持一致 */
  stepList?: StepInfo[];
  /** 附件存储配置 - 外部传入的初始化数据 */
  attachStorageConfig?: {
    storageTag?: { name?: string; config?: AttachTag[] };
    chooseTag?: { name?: string; config?: AttachTag[] };
  };
}

const message = useMessage();

// ==================== 状态 ====================

/** 弹窗显示 */
const modalVisible = ref(false);

/** 弹窗标题 */
const modalTitle = ref('');

/** 当前配置类型 */
const dataGroup = ref<'storageTag' | 'chooseTag'>('storageTag');

/** 标签类型 */
const valType = ref<TagType>('fixedVal');

/** 固定值 */
const fixedVal = ref('');

/** 选择的步骤 key（string，非对象） */
const stepKey = ref<string | null>(null);

/** 选择的表单 key（string，非对象） */
const formKey = ref<string | null>(null);

/** 选择的字段 key（string，非对象） */
const fieldKey = ref<string | null>(null);

/** 步骤列表（外部传入） */
const curFlowStepList = ref<StepInfo[]>([]);

/** 表单列表 */
const formList = ref<Array<{ value: string; label: string }>>([]);

/** 表单字段列表 */
const formFieldList = ref<Array<{ value: string; label: string }>>([]);

/** 存储标签列表 */
const storageTagList = ref<AttachTag[]>([]);

/** 默认值标签列表 */
const chooseTagList = ref<AttachTag[]>([]);

/** 标签类型选项 */
const tagTypeOptions = [
  { label: '固定值标签', value: 'fixedVal' },
  { label: '组件标签', value: 'formComponent' }
];

// ==================== 计算属性：用于 tag 显示的 label ====================

/** 当前选中的步骤 label */
const stepLabel = computed(() => {
  const s = curFlowStepList.value.find(s => s.key === stepKey.value);
  return s?.label ?? '';
});

/** 当前选中的表单 label */
const formLabel = computed(() => {
  const f = formList.value.find(f => f.value === formKey.value);
  return f?.label ?? '';
});

/** 当前选中的字段 label */
const fieldLabel = computed(() => {
  const f = formFieldList.value.find(f => f.value === fieldKey.value);
  return f?.label ?? '';
});

// ==================== 计算属性 ====================

/** 当前显示的标签列表 */
const currentTagList = computed(() => {
  return dataGroup.value === 'storageTag' ? storageTagList.value : chooseTagList.value;
});

// ==================== 监听：外部传入配置变化时同步本地 ====================

watch(
  () => props.attachStorageConfig,
  newVal => {
    if (newVal) {
      storageTagList.value = newVal.storageTag?.config || [];
      chooseTagList.value = newVal.chooseTag?.config || [];
    }
  },
  { immediate: true, deep: true }
);

/** 步骤列表监听 */
watch(
  () => props.stepList,
  newList => {
    if (newList && newList.length > 0) {
      curFlowStepList.value = [...newList];
    }
  },
  { immediate: true }
);

// ==================== 方法 ====================

/** 同步配置到父组件 */
function syncToParent() {
  const config = {
    storageTag: {
      name: storageTagList.value.map(t => t.value).join('、'),
      config: storageTagList.value
    },
    chooseTag: {
      name: chooseTagList.value.map(t => t.value).join('、'),
      config: chooseTagList.value
    }
  };
  emit('update:attachStorageConfig', config);
}

/** 打开存储标签弹窗 */
function openStorageTagModal() {
  dataGroup.value = 'storageTag';
  modalTitle.value = '设置附件存储标签';
  resetModalForm();
  modalVisible.value = true;
}

/** 打开默认值标签弹窗 */
function openChooseTagModal() {
  dataGroup.value = 'chooseTag';
  modalTitle.value = '设置附件默认值标签';
  resetModalForm();
  modalVisible.value = true;
}

/** 重置弹窗表单 */
function resetModalForm() {
  valType.value = 'fixedVal';
  fixedVal.value = '';
  stepKey.value = null;
  formKey.value = null;
  fieldKey.value = null;
  formList.value = [];
  formFieldList.value = [];
}

/** 步骤变更 */
async function onStepChange(value: string | null) {
  if (!value) {
    formKey.value = null;
    fieldKey.value = null;
    formList.value = [];
    formFieldList.value = [];
    return;
  }

  formKey.value = null;
  fieldKey.value = null;
  formFieldList.value = [];

  try {
    const modelId = props.modelId || props.procDefId || '';
    const forms = await fetchStepFormList(modelId, value);
    if (forms && Array.isArray(forms)) {
      formList.value = forms.map((f: any) => ({
        value: f.formId || f.id,
        label: f.formName || f.name
      }));
    } else {
      formList.value = [];
    }
  } catch {
    formList.value = [];
  }
}

/** 表单变更 */
async function onFormChange(value: string | null) {
  if (!value) {
    fieldKey.value = null;
    formFieldList.value = [];
    return;
  }

  fieldKey.value = null;

  try {
    const fields = await fetchFormFieldList(value);
    if (fields && Array.isArray(fields)) {
      formFieldList.value = fields.map((f: any) => ({
        value: f.fieldId || f.id || f.fieldName,
        label: f.fieldLabel || f.fieldName || f.label
      }));
    } else {
      formFieldList.value = [];
    }
  } catch {
    formFieldList.value = [];
  }
}

/**
 * 选择字段后仅同步一次（占位）。
 * 字段列表已由 onFormChange 填好，无需再拉。
 */
/**
 * 字段层 NSelect 占位函数
 * - 字段列表已由 selectForm 填好
 * - v-model 已自动写 formFieldVal.value
 */
function onFieldChange() {
  // 占位：选字段本身不触发额外数据加载
}

/** 插入标签 */
function insertTag() {
  if (valType.value === 'fixedVal') {
    if (!fixedVal.value) {
      message.warning('请输入固定值标签');
      return;
    }

    const tag: AttachTag = {
      key: 'fixedVal',
      value: fixedVal.value
    };

    addTag(tag);
    fixedVal.value = '';
  } else {
    if (!stepKey.value || !formKey.value || !fieldKey.value) {
      message.warning('请完整选择步骤、表单和组件');
      return;
    }

    const tag: AttachTag = {
      key: `${stepKey.value}.${formKey.value}.${fieldKey.value}`,
      value: `${stepLabel.value}.${formLabel.value}.${fieldLabel.value}`
    };

    addTag(tag);
    stepKey.value = null;
    formKey.value = null;
    fieldKey.value = null;
    formList.value = [];
    formFieldList.value = [];
  }
}

/** 添加标签 */
function addTag(tag: AttachTag) {
  if (currentTagList.value.length >= 10) {
    message.warning('标签最多可设置10个');
    return;
  }

  const exists = currentTagList.value.some(t => t.key === tag.key);
  if (exists) {
    message.warning('该标签已存在');
    return;
  }

  if (dataGroup.value === 'storageTag') {
    storageTagList.value.push(tag);
  } else {
    chooseTagList.value.push(tag);
  }

  syncToParent();
}

/** 删除标签 */
function deleteTag(index: number) {
  if (dataGroup.value === 'storageTag') {
    storageTagList.value.splice(index, 1);
  } else {
    chooseTagList.value.splice(index, 1);
  }
  syncToParent();
}

/** 关闭弹窗 */
function handleClose() {
  modalVisible.value = false;
}

/** 保存配置 */
function handleSave() {
  syncToParent();
  message.success('保存成功');
  modalVisible.value = false;
}
</script>

<template>
  <div class="attach-storage-config">
    <NCard size="small" :bordered="false">
      <template #header>
        <span style="font-weight: 600; font-size: 14px">附件存储名称配置</span>
      </template>
      <NAlert type="info" :show-icon="true" class="mb-4">
        <template #header>
          <span>说明</span>
        </template>
        <p>设置附件存储标签和默认值标签，最多可设置10个标签。</p>
        <p>由[]包含的表示表单组件标签，其余是固定值标签</p>
      </NAlert>

      <NGrid :cols="2" :x-gap="24">
        <!-- 存储标签 -->
        <NGi>
          <div class="tag-section">
            <div class="section-header">
              <span class="section-title">存储标签</span>
              <NButton size="small" @click="openStorageTagModal">
                <template #icon>
                  <Icon icon="material-symbols:add" aria-hidden="true" />
                </template>
                添加标签
              </NButton>
            </div>

            <div v-if="storageTagList.length > 0" class="tag-list">
              <NTag
                v-for="(tag, index) in storageTagList"
                :key="tag.key + index"
                closable
                @close="
                  () => {
                    storageTagList.splice(index, 1);
                    syncToParent();
                  }
                "
              >
                {{ tag.key === 'fixedVal' ? tag.value : `[${tag.value}]` }}
              </NTag>
            </div>
            <NEmpty v-else description="暂无存储标签" />
          </div>
        </NGi>

        <!-- 默认值标签 -->
        <NGi>
          <div class="tag-section">
            <div class="section-header">
              <span class="section-title">默认值标签</span>
              <NButton size="small" @click="openChooseTagModal">
                <template #icon>
                  <Icon icon="material-symbols:add" aria-hidden="true" />
                </template>
                添加标签
              </NButton>
            </div>

            <div v-if="chooseTagList.length > 0" class="tag-list">
              <NTag
                v-for="(tag, index) in chooseTagList"
                :key="tag.key + index"
                closable
                @close="
                  () => {
                    chooseTagList.splice(index, 1);
                    syncToParent();
                  }
                "
              >
                {{ tag.key === 'fixedVal' ? tag.value : `[${tag.value}]` }}
              </NTag>
            </div>
            <NEmpty v-else description="暂无默认值标签" />
          </div>
        </NGi>
      </NGrid>

      <!-- 保存按钮 -->
      <div class="save-section">
        <NButton type="primary" @click="handleSave">
          <template #icon>
            <Icon icon="material-symbols:save" aria-hidden="true" />
          </template>
          保存配置
        </NButton>
      </div>
    </NCard>

    <!-- 添加标签弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="modalTitle"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <NForm label-placement="left" :label-width="100">
        <!-- 标签类型 -->
        <NFormItem label="标签类型">
          <NSelect v-model:value="valType" :options="tagTypeOptions" style="width: 200px" />
        </NFormItem>

        <!-- 固定值 -->
        <NFormItem v-if="valType === 'fixedVal'" label="固定值">
          <NInput v-model:value="fixedVal" placeholder="输入固定值标签" style="width: 300px" />
        </NFormItem>

        <!-- 组件标签 -->
        <template v-else>
          <NFormItem label="步骤">
            <NSelect
              v-model:value="stepKey"
              :options="curFlowStepList.map(s => ({ label: s.label, value: s.key }))"
              placeholder="选择步骤"
              style="width: 180px"
              clearable
              @update:value="onStepChange"
            />
          </NFormItem>

          <NFormItem label="表单">
            <NSelect
              v-model:value="formKey"
              :options="formList"
              placeholder="选择表单"
              style="width: 180px"
              clearable
              :disabled="!stepKey"
              @update:value="onFormChange"
            />
          </NFormItem>

          <NFormItem label="组件">
            <NSelect
              v-model:value="fieldKey"
              :options="formFieldList"
              placeholder="选择组件"
              style="width: 180px"
              clearable
              :disabled="!formKey"
              @update:value="onFieldChange"
            />
          </NFormItem>
        </template>

        <!-- 插入按钮 -->
        <NFormItem label=" ">
          <NButton type="primary" @click="insertTag">
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            插入标签
          </NButton>
        </NFormItem>

        <!-- 已有标签 -->
        <NFormItem label="已有标签">
          <div class="modal-tag-list">
            <div v-if="currentTagList.length > 0" class="tag-list">
              <NTag v-for="(tag, index) in currentTagList" :key="tag.key + index" closable @close="deleteTag(index)">
                {{ tag.key === 'fixedVal' ? tag.value : `[${tag.value}]` }}
              </NTag>
            </div>
            <span v-else class="empty-text">暂无标签</span>
          </div>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">关闭</NButton>
          <NButton type="primary" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.attach-storage-config {
  padding: 8px 0;
}

.mb-4 {
  margin-bottom: 16px;
}

.tag-section {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  min-height: 200px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-weight: 500;
  color: var(--n-text-color-1);
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.modal-tag-list {
  min-height: 60px;
}

.empty-text {
  color: var(--n-text-color-3);
  font-size: 13px;
}

.save-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
  text-align: center;
}
</style>
