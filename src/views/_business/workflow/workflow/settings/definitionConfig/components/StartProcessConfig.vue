<script setup lang="ts">
/**
 * StartProcessConfig - 启动流程配置组件
 *
 * 功能：
 * 1. 选择需要启动的业务
 * 2. 设置当前步骤与启动业务组件的关系（传值组件、接收值组件）
 */
import { defineOptions } from 'vue';
import { ref, watch } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NButton,
  NIcon,
  NPopover,
  NEmpty,
  NSpin,
  NSpace,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import type { ProcessParam, FormField } from '../types';
import { fetchFormFieldList } from '@/service/api/workflow';

defineOptions({ name: 'StartProcessConfig' });

interface Props {
  flowId: string;
  modelId: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'success', data: any): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 弹窗显示 */
const visible = ref(false);

/** 加载状态 */
const loading = ref(false);

/** 业务ID */
const processId = ref('');

/** 业务名称 */
const processName = ref('');

/** 业务表单字段列表 */
const processFormFields = ref<Array<{ key: string; label: string }>>([]);

/** 当前步骤表单字段列表 */
const formFields = ref<Array<{ key: string; label: string }>>([]);

/** 传值参数列表 */
const processParams = ref<ProcessParam[]>([
  {
    valType: 'value',
    sourceFieldId: '',
    targetFieldId: ''
  }
]);

/** 值类型选项 */
const processValTypeList = [
  { label: '值', value: 'value' },
  { label: '名称', value: 'name' }
];

// ==================== 方法 ====================

/** 打开弹窗 */
function open(
  _processId: string,
  _processName: string,
  _processParams: ProcessParam[],
  _fields: FormField[]
) {
  visible.value = true;

  // 设置当前步骤字段
  formFields.value = _fields.map(f => ({
    key: f.fieldId,
    label: f.fieldName
  }));

  // 设置已有配置
  if (_processId) {
    processId.value = _processId;
    processName.value = _processName;

    // 加载业务表单字段
    loadProcessFormFields(_processId);
  }

  // 设置传值参数
  if (_processParams && _processParams.length > 0) {
    processParams.value = [..._processParams];
  } else {
    processParams.value = [
      {
        valType: 'value',
        sourceFieldId: '',
        targetFieldId: ''
      }
    ];
  }
}

/** 加载业务表单字段 */
async function loadProcessFormFields(pId: string) {
  if (!pId) {
    processFormFields.value = [];
    return;
  }

  try {
    // 调用API获取业务表单字段
    const fields = await fetchFormFieldList(pId);
    if (fields && Array.isArray(fields)) {
      processFormFields.value = fields.map((f: any) => ({
        key: f.fieldId || f.id || f.fieldName,
        label: f.fieldLabel || f.fieldName || f.label
      }));
    } else {
      processFormFields.value = [];
    }
  } catch {
    processFormFields.value = [];
  }
}

/** 选择业务 */
function selectBusiness() {
  // 业务选择器需要与业务系统集成
  // 该功能需要与具体的业务系统（如OA系统）对接
  message.info('业务选择功能需要与业务系统集成');
}

/** 添加传值配置 */
function addParam() {
  processParams.value.push({
    valType: 'value',
    sourceFieldId: '',
    targetFieldId: ''
  });
}

/** 删除传值配置 */
function removeParam(index: number) {
  if (processParams.value.length > 1) {
    processParams.value.splice(index, 1);
  }
}

/** 提交配置 */
function handleSubmit() {
  if (!processId.value) {
    message.warning('请选择启用业务');
    return;
  }

  const result = {
    processId: processId.value,
    processName: processName.value,
    processParams: processParams.value
  };

  emit('success', result);
  visible.value = false;
  message.success('保存成功');
}

/** 关闭弹窗 */
function handleClose() {
  visible.value = false;
}

/** 重置配置 */
function resetConfig() {
  processId.value = '';
  processName.value = '';
  processFormFields.value = [];
  processParams.value = [
    {
      valType: 'value',
      sourceFieldId: '',
      targetFieldId: ''
    }
  ];
}
</script>

<template>
  <div class="start-process-config">
    <NCard title="启动流程设置" size="small" :bordered="false">
      <template #header-extra>
        <NButton type="primary" size="small" @click="visible = true">
          <template #icon>
            <Icon icon="material-symbols:add" aria-hidden="true" />
          </template>
          配置启动业务
        </NButton>
      </template>

      <!-- 已配置的业务 -->
      <div v-if="processId" class="current-config">
        <div class="config-info">
          <span class="label">已配置业务：</span>
          <span class="value">{{ processName }}</span>
          <NButton text type="primary" @click="visible = true">
            编辑
          </NButton>
        </div>

        <!-- 传值关系列表 -->
        <div class="param-list">
          <div class="param-header">
            <span>传值组件</span>
            <span>值类型</span>
            <span>接收值组件</span>
            <span>操作</span>
          </div>
          <div
            v-for="(param, index) in processParams"
            :key="index"
            class="param-row"
          >
            <NSelect
              v-model:value="param.sourceFieldId"
              :options="formFields"
              placeholder="选择传值组件"
              style="width: 200px"
              filterable
            />
            <NSelect
              v-model:value="param.valType"
              :options="processValTypeList"
              style="width: 100px"
            />
            <NSelect
              v-model:value="param.targetFieldId"
              :options="processFormFields"
              placeholder="选择接收组件"
              style="width: 200px"
              filterable
              clearable
            />
            <NSpace>
              <NButton size="tiny" quaternary @click="addParam" :aria-label="$t('common.ariaLabel.add')">
                <Icon icon="material-symbols:add" aria-hidden="true" />
              </NButton>
              <NButton
                v-if="processParams.length > 1"
                size="tiny"
                quaternary
                type="error"
                @click="removeParam(index)"
              >
                <Icon icon="material-symbols:delete" aria-hidden="true" />
              </NButton>
            </NSpace>
          </div>
        </div>
      </div>

      <!-- 未配置 -->
      <NEmpty v-else description="暂未配置启动业务">
        <template #extra>
          <NButton type="primary" @click="visible = true">
            配置启动业务
          </NButton>
        </template>
      </NEmpty>
    </NCard>

    <!-- 配置弹窗 -->
    <NModal
      v-model:show="visible"
      preset="card"
      title="设置启动业务"
      :style="{ width: '800px' }"
      :mask-closable="false"
    >
      <NSpin :show="loading">
        <NForm label-placement="left" :label-width="100">
          <!-- 选择业务 -->
          <NFormItem label="启用业务">
            <NSpace align="center">
              <NInput
                :value="processName"
                placeholder="选择启用业务"
                readonly
                style="width: 280px"
                @click="selectBusiness"
              >
                <template #prefix>
                  <Icon icon="material-symbols:play-circle" aria-hidden="true" />
                </template>
              </NInput>
              <NButton @click="selectBusiness">
                选择业务
              </NButton>
            </NSpace>
          </NFormItem>

          <!-- 组件关系说明 -->
          <NFormItem label="关系说明">
            <NPopover trigger="hover">
              <template #trigger>
                <Icon icon="material-symbols:help" class="help-icon" aria-hidden="true" />
              </template>
              <template #content>
                <div class="help-content">
                  <p><strong>传值组件：</strong>指当前步骤的表单字段，传递的值有两种类型：组件值和组件名称</p>
                  <p><strong>接收值组件：</strong>指启动业务第一个步骤的表单字段，用于接收传值组件传递过来的值</p>
                </div>
              </template>
            </NPopover>
          </NFormItem>

          <!-- 传值配置列表 -->
          <NFormItem label="传值配置">
            <div class="param-form-list">
              <div
                v-for="(param, index) in processParams"
                :key="index"
                class="param-form-row"
              >
                <span class="required">*</span>
                <span>传值组件：</span>
                <NSelect
                  v-model:value="param.sourceFieldId"
                  :options="formFields"
                  placeholder="选择传值组件"
                  style="width: 200px"
                  filterable
                />
                <NSelect
                  v-model:value="param.valType"
                  :options="processValTypeList"
                  style="width: 100px"
                />

                <span class="required">*</span>
                <span>接收值组件：</span>
                <NSelect
                  v-model:value="param.targetFieldId"
                  :options="processFormFields"
                  placeholder="选择接收组件"
                  style="width: 200px"
                  filterable
                  clearable
                />

                <NButton size="tiny" quaternary @click="addParam" :aria-label="$t('common.ariaLabel.add')">
                  <Icon icon="material-symbols:add" aria-hidden="true" />
                </NButton>
                <NButton
                  v-if="processParams.length > 1"
                  size="tiny"
                  quaternary
                  type="error"
                  @click="removeParam(index)"
                >
                  <Icon icon="material-symbols:delete" aria-hidden="true" />
                </NButton>
              </div>
            </div>
          </NFormItem>
        </NForm>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSubmit">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.start-process-config {
  padding: 8px 0;
}

.current-config {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.config-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.config-info .label {
  font-weight: 500;
}

.config-info .value {
  color: var(--n-primary-color);
}

.param-list {
  margin-top: 12px;
}

.param-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 0;
  font-weight: 500;
  color: var(--n-text-color-2);
  border-bottom: 1px solid var(--n-border-color);
}

.param-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px dashed var(--n-border-color);
}

.param-row:last-child {
  border-bottom: none;
}

.param-form-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.param-form-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.required {
  color: red;
}

.help-icon {
  font-size: 18px;
  color: var(--n-primary-color);
  cursor: pointer;
}

.help-content {
  max-width: 300px;
  font-size: 13px;
  line-height: 1.6;
}

.help-content p {
  margin-bottom: 8px;
}

.help-content p:last-child {
  margin-bottom: 0;
}
</style>
