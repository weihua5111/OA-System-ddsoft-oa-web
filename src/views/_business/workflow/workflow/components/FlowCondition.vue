/** * FlowCondition - 条件组件 * @description 工作流条件配置组件，用于配置步骤路由条件 */
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NPopover,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';
import UserSelector from '@/components/UserSelector.vue';
import DeptSelector from '@/components/DeptSelector.vue';

const props = defineProps<{
  /** 步骤列表 */
  stepList?: StepItem[];
  /** 表单列表 */
  formList?: FormItem[];
  /** 表单字段列表 */
  formFieldList?: FormItem[];
  /** 初始配置 */
  config?: ConditionConfig;
  /** 流程ID */
  flowId?: string;
  /** 步骤ID */
  stepId?: string;
}>();

const emit = defineEmits<{
  (e: 'save', config: ConditionConfig): void;
  (e: 'update:config', config: ConditionConfig): void;
}>();

// 父组件传入的是 { key, label } 结构，NSelect 需要 { label, value }，统一映射
const stepOptions = computed(() => (props.stepList ?? []).map(item => ({ label: item.label, value: item.key })));
const formOptions = computed(() => (props.formList ?? []).map(item => ({ label: item.label, value: item.key })));
const formFieldOptions = computed(() =>
  (props.formFieldList ?? []).map(item => ({ label: item.label, value: item.key }))
);

defineOptions({ name: 'FlowCondition' });

/** 步骤项 */
interface StepItem {
  key: string;
  label: string;
}

/** 表单项 */
interface FormItem {
  key: string;
  label: string;
}

/** 条件项 */
export interface ConditionItem {
  /** 条件类型: 1=表单字段, 2=办理人 */
  type: string;
  /** 步骤ID */
  stepId: string;
  /** 表单ID */
  formId: string;
  /** 表单字段ID */
  formFieldId: string;
  /** 审批类型 */
  approvalType: number;
  /** 运算符 */
  operator: string;
  /** 值类型 */
  valType: string;
  /** 固定值 */
  fixedVal: string;
  /** 单元格值 */
  cellVal: string;
  /** SQL */
  sql: string;
  /** 接口值 */
  interfaceVal: string;
  /** 用户名称 */
  userName: string;
  /** 部门名称 */
  deptName: string;
  /** 结果 */
  result: number;
}

/** 条件组 */
export interface ConditionGroup {
  /** 条件列表 */
  conditionList: ConditionItem[];
}

/** 条件配置数据 */
export interface ConditionConfig {
  /** 条件组列表 */
  groups: ConditionGroup[];
  /** 模板ID */
  fileId?: string;
  /** 模板名称 */
  fileName?: string;
}

const message = useMessage();

// 加载状态
const loading = ref(false);

// 用户选择器引用
const userSelectorRef = ref();
const deptSelectorRef = ref();

// 条件组列表
const conditionGroups = ref<ConditionGroup[]>([{ conditionList: [createDefaultCondition()] }]);

// 选择索引
const selectedIndex = ref({ group: -1, item: -1, type: '' });

// 条件类型选项
const conditionTypeOptions = [
  { label: '表单字段', value: '1' },
  { label: '办理人', value: '2' }
];

// 运算符选项
const operatorOptions = [
  { label: '等于', value: 'EQ' },
  { label: '不等于', value: 'NEQ' },
  { label: '大于', value: 'GT' },
  { label: '小于', value: 'LT' },
  { label: '大于等于', value: 'GTE' },
  { label: '小于等于', value: 'LTE' },
  { label: '包含', value: 'IN' },
  { label: '不包含', value: 'NOT_IN' },
  { label: '为空', value: 'IS_NULL' },
  { label: '不为空', value: 'IS_NOT_NULL' },
  { label: '介于', value: 'BETWEEN' }
];

// 值类型选项
const valueTypeOptions = [
  { label: '固定值', value: 'fixedVal' },
  { label: '表单字段', value: 'formComponent' },
  { label: '自动表达式', value: 'expression' },
  { label: 'SQL值', value: 'sql' },
  { label: '接口值', value: 'Interface' },
  { label: '用户', value: 'user' },
  { label: '部门', value: 'dept' },
  { label: '指定步骤', value: 'sponsor' }
];

// 审批类型选项
const approvalTypeOptions = [
  { label: '主办人', value: 1 },
  { label: '经办人', value: 2 },
  { label: '抄送人', value: 3 }
];

// 结果选项
const resultOptions = [
  { label: '为真时', value: 1 },
  { label: '为假时', value: 2 }
];

// 创建默认条件项
function createDefaultCondition(): ConditionItem {
  return {
    type: '1',
    stepId: '',
    formId: '',
    formFieldId: '',
    approvalType: 1,
    operator: 'GT',
    valType: 'fixedVal',
    fixedVal: '',
    cellVal: '',
    sql: '',
    interfaceVal: '',
    userName: '',
    deptName: '',
    result: 1
  };
}

// 监听props变化
watch(
  () => props.config,
  val => {
    if (val?.groups?.length) {
      conditionGroups.value = val.groups;
    }
  },
  { immediate: true, deep: true }
);

// 添加条件组
function addConditionGroup() {
  conditionGroups.value.push({
    conditionList: [createDefaultCondition()]
  });
}

// 删除条件组
function deleteConditionGroup(index: number) {
  if (conditionGroups.value.length > 1) {
    conditionGroups.value.splice(index, 1);
  } else {
    message.warning('至少保留一个条件组');
  }
}

// 添加条件
function addCondition(groupIndex: number) {
  conditionGroups.value[groupIndex].conditionList.push(createDefaultCondition());
}

// 删除条件
function deleteCondition(groupIndex: number, itemIndex: number) {
  if (conditionGroups.value[groupIndex].conditionList.length > 1) {
    conditionGroups.value[groupIndex].conditionList.splice(itemIndex, 1);
  } else {
    message.warning('至少保留一个条件');
  }
}

// 选择用户
function selectUser(groupIndex: number, itemIndex: number) {
  selectedIndex.value = { group: groupIndex, item: itemIndex, type: 'user' };
  userSelectorRef.value?.show();
}

// 选择部门
function selectDept(groupIndex: number, itemIndex: number) {
  selectedIndex.value = { group: groupIndex, item: itemIndex, type: 'dept' };
  deptSelectorRef.value?.show();
}

// 用户选择回调
function handleUserSelected(users: Array<{ name: string }>) {
  const { group, item } = selectedIndex.value;
  if (group >= 0 && item >= 0 && users.length > 0) {
    conditionGroups.value[group].conditionList[item].userName = users[0].name;
  }
}

// 部门选择回调
function handleDeptSelected(depts: Array<{ title: string }>) {
  const { group, item } = selectedIndex.value;
  if (group >= 0 && item >= 0 && depts.length > 0) {
    conditionGroups.value[group].conditionList[item].deptName = depts[0].title;
  }
}

// 打开表达式编辑器
function openExpressionEditor(groupIndex: number, itemIndex: number) {
  // 表达式编辑器功能（需要集成表达式编辑器组件）
  message.info('表达式编辑器功能开发中');
}

// 保存配置
function handleSave() {
  loading.value = true;
  try {
    const config: ConditionConfig = {
      groups: conditionGroups.value
    };
    emit('save', config);
    emit('update:config', config);
    message.success('保存成功');
  } catch (error) {
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

// 判断是否显示第二个值（介于运算符）
function showSecondValue(operator: string): boolean {
  return operator === 'BETWEEN';
}
</script>

<template>
  <NCard title="条件配置" :bordered="false" class="flow-condition">
    <div class="condition-container">
      <!-- 条件组列表 -->
      <div v-for="(group, groupIndex) in conditionGroups" :key="groupIndex" class="condition-group">
        <!-- 条件列表 -->
        <div v-for="(condition, itemIndex) in group.conditionList" :key="itemIndex" class="condition-item">
          <NGrid :cols="12" :x-gap="8" :y-gap="8" class="condition-grid">
            <!-- 条件类型 -->
            <NGridItem>
              <NSelect
                v-model:value="condition.type"
                :options="conditionTypeOptions"
                placeholder="选择类型"
                style="width: 100px"
              />
            </NGridItem>

            <!-- 步骤选择 -->
            <NGridItem>
              <NSelect
                v-model:value="condition.stepId"
                :options="stepOptions"
                placeholder="选择步骤"
                style="width: 120px"
                clearable
              />
            </NGridItem>

            <!-- 表单选择 -->
            <NGridItem v-if="condition.type === '1'">
              <NSelect
                v-model:value="condition.formId"
                :options="formOptions"
                placeholder="选择表单"
                style="width: 100px"
                clearable
              />
            </NGridItem>

            <!-- 字段选择 -->
            <NGridItem v-if="condition.type === '1'">
              <NSelect
                v-model:value="condition.formFieldId"
                :options="formFieldOptions"
                placeholder="选择字段"
                style="width: 100px"
                clearable
              />
            </NGridItem>

            <!-- 审批类型 -->
            <NGridItem v-if="condition.type === '2'">
              <NSelect v-model:value="condition.approvalType" :options="approvalTypeOptions" style="width: 100px" />
            </NGridItem>

            <!-- 运算符 -->
            <NGridItem>
              <NSelect
                v-model:value="condition.operator"
                :options="operatorOptions"
                placeholder="运算符"
                style="width: 100px"
              />
            </NGridItem>

            <!-- 值类型 -->
            <NGridItem>
              <NSelect
                v-model:value="condition.valType"
                :options="valueTypeOptions"
                placeholder="值类型"
                style="width: 120px"
              />
            </NGridItem>

            <!-- 固定值 -->
            <NGridItem v-if="condition.valType === 'fixedVal'">
              <NInput v-model:value="condition.fixedVal" placeholder="固定值" style="width: 120px" />
            </NGridItem>

            <!-- 用户选择 -->
            <NGridItem v-if="condition.valType === 'user'">
              <NInput
                v-model:value="condition.userName"
                placeholder="选择用户"
                readonly
                style="width: 120px"
                @click="selectUser(groupIndex, itemIndex)"
              />
            </NGridItem>

            <!-- 部门选择 -->
            <NGridItem v-if="condition.valType === 'dept'">
              <NInput
                v-model:value="condition.deptName"
                placeholder="选择部门"
                readonly
                style="width: 120px"
                @click="selectDept(groupIndex, itemIndex)"
              />
            </NGridItem>

            <!-- 表达式 -->
            <NGridItem v-if="condition.valType === 'expression'">
              <NInput
                v-model:value="condition.interfaceVal"
                placeholder="表达式"
                readonly
                style="width: 120px"
                @click="openExpressionEditor(groupIndex, itemIndex)"
              />
            </NGridItem>

            <!-- 结果 -->
            <NGridItem>
              <NSelect v-model:value="condition.result" :options="resultOptions" style="width: 80px" />
            </NGridItem>

            <!-- 操作按钮 -->
            <NGridItem>
              <NSpace>
                <NButton size="small" @click="addCondition(groupIndex)">
                  <template #icon>
                    <Icon icon="ion:-plus-outlined" aria-hidden="true" />
                  </template>
                </NButton>
                <NButton
                  size="small"
                  type="error"
                  :disabled="group.conditionList.length <= 1"
                  @click="deleteCondition(groupIndex, itemIndex)"
                >
                  <template #icon>
                    <NIcon aria-hidden="true"><MinusOutlined /></NIcon>
                  </template>
                </NButton>
              </NSpace>
            </NGridItem>
          </NGrid>

          <!-- 帮助提示 -->
          <NPopover trigger="hover" placement="top">
            <template #trigger>
              <Icon icon="ion:-question-circle-outlined" aria-hidden="true" />
            </template>
            <div class="help-content">
              <p>日期格式: yyyy-MM-dd</p>
              <p>日期时间格式: yyyy-MM-dd HH:mm:ss</p>
            </div>
          </NPopover>
        </div>

        <!-- 组操作 -->
        <div class="group-actions">
          <NSpace>
            <NButton size="small" type="primary" ghost @click="addConditionGroup">添加条件组</NButton>
            <NButton
              size="small"
              type="error"
              ghost
              :disabled="conditionGroups.length <= 1"
              @click="deleteConditionGroup(groupIndex)"
            >
              删除条件组
            </NButton>
          </NSpace>
        </div>
      </div>

      <!-- 保存按钮 -->
      <div class="form-actions">
        <NButton type="primary" :loading="loading" @click="handleSave">保存配置</NButton>
      </div>
    </div>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="1" @ok="handleUserSelected" />

    <!-- 部门选择器 -->
    <DeptSelector ref="deptSelectorRef" :limit="1" @ok="handleDeptSelected" />
  </NCard>
</template>

<style scoped>
.flow-condition {
  background: rgb(var(--container-bg-color));
}

.condition-container {
  padding: 8px;
}

.condition-group {
  margin-bottom: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.condition-item {
  position: relative;
  padding: 12px;
  margin-bottom: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  border: 1px solid var(--line-color);
}

.condition-grid {
  align-items: center;
}

.help-icon {
  position: absolute;
  right: 8px;
  top: 8px;
  color: var(--text-3);
  cursor: help;
}

.help-content {
  font-size: 12px;
  color: var(--text-2);
}

.help-content p {
  margin: 4px 0;
}

.group-actions {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}

.form-actions {
  margin-top: 24px;
  text-align: center;
}
</style>
