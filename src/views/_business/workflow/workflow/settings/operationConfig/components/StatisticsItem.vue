/** * StatisticsItem - 单个统计项配置组件 * @description 统计项配置，包含数据来源、样式、图表等配置 */
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NCard, NCheckbox, NColorPicker, NForm, NFormItem, NInput, NInputNumber, NSelect } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import { $t } from '@/locales';

interface StatItem {
  dataSource?: string;
  stepId?: string;
  formId?: string;
  formFieldId?: string;
  formList?: Array<{ label: string; key: string }>;
  formFieldList?: Array<{ label: string; key: string }>;
  range?: string;
  statisticsType?: string;
  cycle?: string;
  company?: string;
  companySize?: number;
  companyColor?: string;
  name?: string;
  nameSize?: number;
  nameColor?: string;
  cardHeight?: number;
  backgroundColor?: string;
  backgroundWidth?: number;
  subsection?: string;
  iconHeight?: number;
  iconWidth?: number;
  style?: string;
  chart?: string;
  chartColor?: string;
  trend?: string;
  tips?: string;
  lightUpOpen?: boolean;
  lightUpList?: LightUpItemConfig[];
  sql?: string;
  interface?: string;
  fixed?: string;
}

/** 亮灯预警配置项接口 */
interface LightUpItemConfig {
  [key: string]: unknown;
}

/** 流程节点表单字段 */
interface FormFieldNode {
  fieldId?: string;
  fieldName?: string;
}

/** 流程节点表单 */
interface FormNode {
  formId?: string;
  formVersion?: string;
  formName?: string;
  defaultForm?: boolean;
  fields?: FormFieldNode[];
}

/** 流程节点数据 */
interface FlowNodeData {
  form?: {
    formList?: FormNode[];
  };
  [key: string]: unknown;
}

interface Props {
  item: StatItem;
  index: number;
  stepList: Array<{ key: string; label: string }>;
  allFlowNodeData: Record<string, FlowNodeData>;
}

interface Emits {
  (e: 'update:item', value: StatItem): void;
  (e: 'delete', index: number): void;
  (e: 'openLightUp', item: StatItem, index: number): void;
  (e: 'openPermission', item: StatItem, index: number): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

// 选项列表
const dataSourceList = [
  { id: 'form', name: '表单字段' },
  { id: 'sql', name: 'SQL值' },
  { id: 'interface', name: '接口值' },
  { id: 'fixed', name: '固定值' }
];

const cycleList = [
  { id: 'all', name: '全部' },
  { id: 'year', name: '本年' },
  { id: 'season', name: '本季' },
  { id: 'month', name: '本月' },
  { id: 'week', name: '本周' }
];

const rangeList = [
  { id: 'all', name: '全部' },
  { id: 'user', name: '本人' },
  { id: 'dept', name: '本部门' },
  { id: 'company', name: '本公司' },
  { id: 'appointUser', name: '指定人' },
  { id: 'appointDept', name: '指定部门' },
  { id: 'appointRole', name: '指定角色' }
];

const statisticsTypeList = [
  { id: 'Sum', name: '求和' },
  { id: 'maximum', name: '最大' },
  { id: 'minimum', name: '最小' },
  { id: 'average', name: '平均' },
  { id: 'newest', name: '最新' }
];

const chartList = [
  { id: '1', name: '横向进度' },
  { id: 'radar', name: '雷达图' },
  { id: 'line', name: '折线图' },
  { id: 'pie', name: '饼图' },
  { id: 'category', name: '基础柱状图' }
];

const trendList = [
  { id: '1', name: '同比' },
  { id: '2', name: '环比' },
  { id: '3', name: '变化趋势' }
];

const predefineColors = ['#ff4500', '#ff8c00', '#ffd700', '#90ee90', '#1e90ff', '#c71585'];

// 步骤变更 - 更新表单列表
function handleStepChange() {
  const stepId = props.item.stepId;
  if (!stepId) return;
  const flowNodeData = props.allFlowNodeData?.[stepId];
  if (!flowNodeData) return;

  const formArr = flowNodeData?.form?.formList;
  if (formArr && formArr.length > 0) {
    const formList: Array<{ label: string; key: string }> = [];

    formArr.forEach((formItem: FormNode) => {
      if (formItem.defaultForm) {
        const key = `${formItem.formId}.${formItem.formVersion}`;
        formList.push({ label: formItem.formName ?? '', key });
      }
    });

    if (formList.length > 0) {
      props.item.formId = formList[0].key;
    }
    emit('update:item', props.item);
  }
}

// 表单变更 - 更新字段列表
function handleFormChange() {
  const stepId = props.item.stepId;
  if (!stepId) return;
  const flowNodeData = props.allFlowNodeData?.[stepId];
  if (!flowNodeData) return;

  const formArr = flowNodeData?.form?.formList;
  if (formArr && formArr.length > 0) {
    formArr.forEach((formItem: FormNode) => {
      const key = `${formItem.formId}.${formItem.formVersion}`;
      if (key === props.item.formId && formItem.fields) {
        const fieldList = formItem.fields.map((field: FormFieldNode) => ({
          label: field.fieldName ?? '',
          key: field.fieldId ?? ''
        }));
        props.item.formFieldList = fieldList;
        if (fieldList.length > 0 && !props.item.formFieldId) {
          props.item.formFieldId = fieldList[0].key;
        }
      }
    });
    emit('update:item', props.item);
  }
}

// 更新数据
function updateItem() {
  emit('update:item', props.item);
}

// 删除
function handleDelete() {
  emit('delete', props.index);
}

// 打开亮灯预警
function handleOpenLightUp() {
  emit('openLightUp', props.item, props.index);
}

// 打开权限设置
function handleOpenPermission() {
  emit('openPermission', props.item, props.index);
}
</script>

<template>
  <NCard size="small" class="statistics-item-card">
    <NForm label-placement="left" label-width="auto">
      <!-- 数据来源 -->
      <NFormItem label="数据来源：">
        <NSelect
          v-model:value="item.dataSource"
          :options="dataSourceList"
          placeholder="请选择数据来源"
          style="width: 200px"
          @update:value="updateItem"
        />
      </NFormItem>

      <!-- 表单字段数据源 -->
      <template v-if="item.dataSource === 'form'">
        <NFormItem label="选择步骤：">
          <NSelect
            v-model:value="item.stepId"
            :options="stepList"
            placeholder="选择业务步骤"
            style="width: 200px"
            clearable
            @update:value="handleStepChange"
          />
          <span class="ml-2">的</span>
          <NSelect
            v-model:value="item.formId"
            :options="item.formList || []"
            placeholder="选择表单"
            style="width: 180px; margin-left: 8px"
            clearable
            @update:value="handleFormChange"
          />
          <span class="ml-2">的</span>
          <NSelect
            v-model:value="item.formFieldId"
            :options="item.formFieldList || []"
            placeholder="选择字段"
            style="width: 180px; margin-left: 8px"
            clearable
          />
        </NFormItem>
      </template>

      <!-- SQL数据源 -->
      <template v-if="item.dataSource === 'sql'">
        <NFormItem label="SQL语句：">
          <NInput v-model:value="item.sql" placeholder="输入SQL语句" style="width: 400px" @update:value="updateItem" />
        </NFormItem>
      </template>

      <!-- 接口数据源 -->
      <template v-if="item.dataSource === 'interface'">
        <NFormItem label="接口地址：">
          <NInput
            v-model:value="item.interface"
            placeholder="输入接口地址"
            style="width: 400px"
            @update:value="updateItem"
          />
        </NFormItem>
      </template>

      <!-- 固定值数据源 -->
      <template v-if="item.dataSource === 'fixed'">
        <NFormItem label="固定值：">
          <NInput v-model:value="item.fixed" placeholder="输入固定值" style="width: 200px" @update:value="updateItem" />
        </NFormItem>
      </template>

      <!-- 统计周期和范围 -->
      <NFormItem label="统计周期：">
        <NSelect
          v-model:value="item.cycle"
          :options="cycleList"
          placeholder="统计周期"
          style="width: 120px"
          clearable
        />
        <NSelect
          v-model:value="item.range"
          :options="rangeList"
          placeholder="统计范围"
          style="width: 120px; margin-left: 10px"
          clearable
        />
        <NSelect
          v-model:value="item.statisticsType"
          :options="statisticsTypeList"
          placeholder="统计类型"
          style="width: 120px; margin-left: 10px"
          clearable
        />
      </NFormItem>

      <!-- 样式配置 -->
      <NFormItem label="样式配置：">
        <NInput v-model:value="item.company" placeholder="计量单位" style="width: 100px" />
        <NInputNumber
          v-model:value="item.companySize"
          placeholder="字号"
          :min="12"
          :max="72"
          style="width: 80px; margin-left: 10px"
        />
        <NColorPicker v-model:value="item.companyColor" :swatches="predefineColors" style="margin-left: 10px" />
        <NInput v-model:value="item.name" placeholder="自定义名称" style="width: 120px; margin-left: 10px" />
        <NInputNumber
          v-model:value="item.nameSize"
          placeholder="字号"
          :min="12"
          :max="72"
          style="width: 80px; margin-left: 10px"
        />
        <NColorPicker v-model:value="item.nameColor" :swatches="predefineColors" style="margin-left: 10px" />
      </NFormItem>

      <!-- 图表和趋势 -->
      <NFormItem label="图表趋势：">
        <NSelect
          v-model:value="item.chart"
          :options="chartList"
          placeholder="配套图表"
          style="width: 160px"
          clearable
        />
        <NSelect
          v-model:value="item.trend"
          :options="trendList"
          placeholder="趋势情况"
          style="width: 120px; margin-left: 10px"
          clearable
        />
        <NColorPicker v-model:value="item.chartColor" :swatches="predefineColors" style="margin-left: 10px" />
        <NInput v-model:value="item.tips" placeholder="提示内容" style="width: 120px; margin-left: 10px" />
      </NFormItem>

      <!-- 操作按钮 -->
      <NFormItem label="操作：">
        <NCheckbox v-model:checked="item.lightUpOpen" class="mr-2">亮灯预警</NCheckbox>
        <NButton
          size="small"
          quaternary
          type="primary"
          class="mr-2"
          :aria-label="$t('common.ariaLabel.delete')"
          @click="handleOpenLightUp"
        >
          亮灯预警设置
        </NButton>
        <NButton
          size="small"
          quaternary
          type="primary"
          class="mr-2"
          :aria-label="$t('common.ariaLabel.delete')"
          @click="handleOpenPermission"
        >
          权限设置
        </NButton>
        <NButton size="small" quaternary type="error" :aria-label="$t('common.ariaLabel.delete')" @click="handleDelete">
          <template #icon><Icon icon="material-symbols:remove" aria-hidden="true" /></template>
        </NButton>
      </NFormItem>
    </NForm>
  </NCard>
</template>

<style scoped>
.statistics-item-card {
  margin-bottom: 12px;
}

.ml-2 {
  margin-left: 8px;
}

.mr-2 {
  margin-right: 8px;
}

:deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
