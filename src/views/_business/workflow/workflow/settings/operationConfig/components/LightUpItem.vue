/** * LightUpItem - 单个亮灯预警条件组件 * @description 单个预警条件配置项 */
<script setup lang="ts">
import { ref } from 'vue';
import { NButton, NCard, NColorPicker, NForm, NFormItem, NInput, NInputNumber, NSelect, NSpace } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import { $t } from '@/locales';

interface LightUpItem {
  compareType?: string;
  dataSource?: string;
  process?: string;
  stepId?: string;
  formId?: string;
  formFieldId?: string;
  statisticsType?: string;
  stepList?: Array<{ key: string; label: string }>;
  stepSet?: Record<string, any>;
  formList?: Array<{ formId: string; formName: string }>;
  fieldList?: Array<{ fieldId: string; fieldName: string }>;
  sql?: string;
  Interface?: string;
  fixed?: string;
  databaseConnectionConfig?: any;
  showConnectConfigModal?: boolean;
  color?: string;
  prompt?: string;
  dataSourceTwo?: string;
  processTwo?: string;
  stepIdTwo?: string;
  formIdTwo?: string;
  formFieldIdTwo?: string;
  statisticsTypeTwo?: string;
  stepListTwo?: Array<{ key: string; label: string }>;
  stepSetTwo?: Record<string, any>;
  formListTwo?: Array<{ formId: string; formName: string }>;
  fieldListTwo?: Array<{ fieldId: string; fieldName: string }>;
  sqlTwo?: string;
  InterfaceTwo?: string;
  fixedTwo?: string;
  databaseConnectionConfigTwo?: any;
  showConnectConfigModalTwo?: boolean;
}

interface Props {
  item: LightUpItem;
  index: number;
  total: number;
  stepList: Array<{ key: string; label: string }>;
  allFlowNodeData: Record<string, any>;
}

interface Emits {
  (e: 'update:item', value: LightUpItem): void;
  (e: 'delete', index: number): void;
  (e: 'add'): void;
  (e: 'showConfig', index: number, type: string): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

// 选项列表
const compareTypeList = [
  { label: '等于', value: 'EQ' },
  { label: '大于', value: 'GT' },
  { label: '小于', value: 'LT' },
  { label: '大于等于', value: 'GE' },
  { label: '小于等于', value: 'LE' },
  { label: '不等于', value: 'NE' },
  { label: '介于', value: 'BT' }
];

const dataSourceList = [
  { label: '表单字段', value: 'form' },
  { label: 'SQL值', value: 'sql' },
  { label: '接口值', value: 'interface' },
  { label: '固定值', value: 'fixed' }
];

const statisticsTypeList = [
  { label: '求和', value: 'Sum' },
  { label: '最大', value: 'maximum' },
  { label: '最小', value: 'minimum' },
  { label: '平均', value: 'average' },
  { label: '最新', value: 'newest' }
];

const predefineColors = ['#ff4500', '#ff8c00', '#ffd700', '#90ee90', '#1e90ff', '#c71585'];

// 步骤变更 - 更新表单列表
function handleStepChange() {
  props.item.formId = undefined;
  props.item.formFieldId = undefined;
  // 与原实现一致：每次变更都重建空数组，避免重复触发时累积旧选项
  const formList: NonNullable<LightUpItem['formList']> = [];
  const fieldList: NonNullable<LightUpItem['fieldList']> = [];
  props.item.formList = formList;
  props.item.fieldList = fieldList;

  const stepId = props.item.stepId;
  if (!stepId) return;
  const flowNodeData = props.allFlowNodeData?.[stepId];
  if (!flowNodeData) return;

  const formArr = flowNodeData?.form?.formList;
  if (formArr && formArr.length > 0) {
    formArr.forEach((formItem: any) => {
      if (formItem.defaultForm) {
        const key = `${formItem.formId}.${formItem.formVersion}`;
        formList.push({ formId: key, formName: formItem.formName });
        if (formItem.fields && formItem.fields.length > 0 && formList.length === 1) {
          formItem.fields.forEach((field: any) => {
            fieldList.push({ fieldId: field.fieldId, fieldName: field.fieldName });
          });
          if (!props.item.formFieldId) {
            props.item.formFieldId = formItem.fields[0].fieldId;
          }
        }
      }
    });
    if (formList.length > 0 && !props.item.formId) {
      props.item.formId = formList[0].formId;
    }
  }

  emit('update:item', props.item);
}

// 表单变更 - 更新字段列表
function handleFormChange() {
  props.item.formFieldId = undefined;
  // 与原实现一致：重建字段数组
  const fieldList: NonNullable<LightUpItem['fieldList']> = [];
  props.item.fieldList = fieldList;

  const stepId = props.item.stepId;
  if (!stepId) return;
  const flowNodeData = props.allFlowNodeData?.[stepId];
  if (!flowNodeData) return;

  const formArr = flowNodeData?.form?.formList;
  if (formArr && formArr.length > 0) {
    formArr.forEach((formItem: any) => {
      const key = `${formItem.formId}.${formItem.formVersion}`;
      if (key === props.item.formId && formItem.fields) {
        formItem.fields.forEach((field: any) => {
          fieldList.push({ fieldId: field.fieldId, fieldName: field.fieldName });
        });
        if (fieldList.length > 0 && !props.item.formFieldId) {
          props.item.formFieldId = fieldList[0].fieldId;
        }
      }
    });
  }

  emit('update:item', props.item);
}

// 第二个步骤变更
function handleStepTwoChange() {
  props.item.formIdTwo = undefined;
  props.item.formFieldIdTwo = undefined;
  // 与原实现一致：每次变更都重建空数组
  const formListTwo: NonNullable<LightUpItem['formListTwo']> = [];
  const fieldListTwo: NonNullable<LightUpItem['fieldListTwo']> = [];
  props.item.formListTwo = formListTwo;
  props.item.fieldListTwo = fieldListTwo;

  const stepIdTwo = props.item.stepIdTwo;
  if (!stepIdTwo) return;
  const flowNodeData = props.allFlowNodeData?.[stepIdTwo];
  if (!flowNodeData) return;

  const formArr = flowNodeData?.form?.formList;
  if (formArr && formArr.length > 0) {
    formArr.forEach((formItem: any) => {
      if (formItem.defaultForm) {
        const key = `${formItem.formId}.${formItem.formVersion}`;
        formListTwo.push({ formId: key, formName: formItem.formName });
        if (formItem.fields && formItem.fields.length > 0 && formListTwo.length === 1) {
          formItem.fields.forEach((field: any) => {
            fieldListTwo.push({ fieldId: field.fieldId, fieldName: field.fieldName });
          });
          if (!props.item.formFieldIdTwo) {
            props.item.formFieldIdTwo = formItem.fields[0].fieldId;
          }
        }
      }
    });
    if (formListTwo.length > 0 && !props.item.formIdTwo) {
      props.item.formIdTwo = formListTwo[0].formId;
    }
  }

  emit('update:item', props.item);
}

// 第二个表单变更
function handleFormTwoChange() {
  props.item.formFieldIdTwo = undefined;
  // 与原实现一致：重建字段数组
  const fieldListTwo: NonNullable<LightUpItem['fieldListTwo']> = [];
  props.item.fieldListTwo = fieldListTwo;

  const stepIdTwo = props.item.stepIdTwo;
  if (!stepIdTwo) return;
  const flowNodeData = props.allFlowNodeData?.[stepIdTwo];
  if (!flowNodeData) return;

  const formArr = flowNodeData?.form?.formList;
  if (formArr && formArr.length > 0) {
    formArr.forEach((formItem: any) => {
      const key = `${formItem.formId}.${formItem.formVersion}`;
      if (key === props.item.formIdTwo && formItem.fields) {
        formItem.fields.forEach((field: any) => {
          fieldListTwo.push({ fieldId: field.fieldId, fieldName: field.fieldName });
        });
        if (fieldListTwo.length > 0 && !props.item.formFieldIdTwo) {
          props.item.formFieldIdTwo = fieldListTwo[0].fieldId;
        }
      }
    });
  }

  emit('update:item', props.item);
}

// 数据源变更
function handleDataSourceTwoChange() {
  if (props.item.dataSourceTwo === 'sql') {
    props.item.showConnectConfigModalTwo = false;
    props.item.databaseConnectionConfigTwo = {};
  }
  emit('update:item', props.item);
}

// 显示配置弹窗
function handleShowConfig(type: string = '') {
  emit('showConfig', props.index, type);
}

// 更新数据
function updateData() {
  emit('update:item', props.item);
}

// 删除
function handleDelete() {
  emit('delete', props.index);
}

// 添加
function handleAdd() {
  emit('add');
}
</script>

<template>
  <NCard size="small" class="lightup-item-card">
    <NForm label-placement="left" label-width="auto">
      <!-- 比较类型和数据来源 -->
      <NFormItem label="预警条件：">
        <NSelect
          v-model:value="item.compareType"
          :options="compareTypeList"
          placeholder="表达式"
          style="width: 120px"
        />
        <NSelect
          v-model:value="item.dataSource"
          :options="dataSourceList"
          placeholder="请选择数据来源"
          style="width: 150px; margin-left: 8px"
          @update:value="updateData"
        />
      </NFormItem>

      <!-- 表单字段数据源 -->
      <template v-if="item.dataSource === 'form'">
        <NFormItem label="选择步骤：">
          <NSelect
            v-model:value="item.stepId"
            :options="stepList"
            placeholder="选择业务步骤"
            style="width: 180px"
            clearable
            @update:value="handleStepChange"
          />
          <NSelect
            v-model:value="item.formId"
            :options="item.formList || []"
            placeholder="选择表单"
            style="width: 180px; margin-left: 8px"
            clearable
            :render-label="(option: any) => option.formName"
            :render-value="(option: any) => option.formId"
            @update:value="handleFormChange"
          />
          <NSelect
            v-model:value="item.formFieldId"
            :options="item.fieldList || []"
            placeholder="选择字段"
            style="width: 180px; margin-left: 8px"
            clearable
            :render-label="(option: any) => option.fieldName"
            :render-value="(option: any) => option.fieldId"
          />
        </NFormItem>
        <NFormItem label="统计类型：">
          <NSelect
            v-model:value="item.statisticsType"
            :options="statisticsTypeList"
            placeholder="统计类型"
            style="width: 150px"
            clearable
          />
        </NFormItem>
      </template>

      <!-- SQL数据源 -->
      <template v-if="item.dataSource === 'sql'">
        <NFormItem label="设置连接：">
          <NInput
            :value="item.databaseConnectionConfig?.database"
            placeholder="点击设置"
            style="width: 200px"
            readonly
            @click="handleShowConfig()"
          />
        </NFormItem>
        <NFormItem label="SQL语句：">
          <NInput v-model:value="item.sql" placeholder="输入SQL语句" style="width: 400px" />
        </NFormItem>
      </template>

      <!-- 接口数据源 -->
      <template v-if="item.dataSource === 'interface'">
        <NFormItem label="接口地址：">
          <NInput v-model:value="item.Interface" placeholder="输入接口" style="width: 400px" />
        </NFormItem>
      </template>

      <!-- 固定值数据源 -->
      <template v-if="item.dataSource === 'fixed'">
        <NFormItem label="固定值：">
          <NInput v-model:value="item.fixed" placeholder="输入固定值" style="width: 200px" />
        </NFormItem>
      </template>

      <!-- 介于条件 -->
      <template v-if="item.compareType === 'BT'">
        <NFormItem label="与：">
          <NSelect
            v-model:value="item.dataSourceTwo"
            :options="dataSourceList"
            placeholder="请选择数据来源"
            style="width: 150px"
            @update:value="handleDataSourceTwoChange"
          />
        </NFormItem>

        <!-- 第二个表单字段 -->
        <template v-if="item.dataSourceTwo === 'form'">
          <NFormItem label="选择步骤：">
            <NSelect
              v-model:value="item.stepIdTwo"
              :options="stepList"
              placeholder="选择业务步骤"
              style="width: 180px"
              clearable
              @update:value="handleStepTwoChange"
            />
            <NSelect
              v-model:value="item.formIdTwo"
              :options="item.formListTwo || []"
              placeholder="选择表单"
              style="width: 180px; margin-left: 8px"
              clearable
              :render-label="(option: any) => option.formName"
              @update:value="handleFormTwoChange"
            />
            <NSelect
              v-model:value="item.formFieldIdTwo"
              :options="item.fieldListTwo || []"
              placeholder="选择字段"
              style="width: 180px; margin-left: 8px"
              clearable
              :render-label="(option: any) => option.fieldName"
            />
          </NFormItem>
          <NFormItem label="统计类型：">
            <NSelect
              v-model:value="item.statisticsTypeTwo"
              :options="statisticsTypeList"
              placeholder="统计类型"
              style="width: 150px"
              clearable
            />
          </NFormItem>
        </template>

        <!-- 第二个SQL -->
        <template v-if="item.dataSourceTwo === 'sql'">
          <NFormItem label="设置连接：">
            <NInput
              :value="item.databaseConnectionConfigTwo?.database"
              placeholder="点击设置"
              style="width: 200px"
              readonly
              @click="handleShowConfig('two')"
            />
          </NFormItem>
          <NFormItem label="SQL语句：">
            <NInput v-model:value="item.sqlTwo" placeholder="输入SQL语句" style="width: 400px" />
          </NFormItem>
        </template>

        <!-- 第二个接口 -->
        <template v-if="item.dataSourceTwo === 'interface'">
          <NFormItem label="接口地址：">
            <NInput v-model:value="item.InterfaceTwo" placeholder="输入接口" style="width: 400px" />
          </NFormItem>
        </template>

        <!-- 第二个固定值 -->
        <template v-if="item.dataSourceTwo === 'fixed'">
          <NFormItem label="固定值：">
            <NInput v-model:value="item.fixedTwo" placeholder="输入固定值" style="width: 200px" />
          </NFormItem>
        </template>
      </template>

      <!-- 样式设置 -->
      <NFormItem label="样式设置：">
        <span class="label-text">亮灯颜色：</span>
        <NColorPicker v-model:value="item.color" :swatches="predefineColors" style="margin-left: 8px" />
        <NInput v-model:value="item.prompt" placeholder="风险提示" style="width: 200px; margin-left: 16px" />
      </NFormItem>

      <!-- 操作按钮 -->
      <NFormItem label="操作：">
        <NSpace>
          <NButton size="small" quaternary type="info" :aria-label="$t('common.ariaLabel.add')" @click="handleAdd">
            <template #icon><Icon icon="material-symbols:add" aria-hidden="true" /></template>
          </NButton>
          <NButton v-if="total > 1" size="small" quaternary type="error" @click="handleDelete">
            <template #icon><Icon icon="material-symbols:remove" aria-hidden="true" /></template>
          </NButton>
        </NSpace>
      </NFormItem>
    </NForm>
  </NCard>
</template>

<style scoped>
.lightup-item-card {
  margin-bottom: 12px;
}

.label-text {
  display: inline-block;
  width: 70px;
  text-align: right;
}

:deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
