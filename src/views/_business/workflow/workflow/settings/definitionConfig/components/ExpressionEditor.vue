<script setup lang="ts">
/**
 * ExpressionEditor - 表达式编辑器组件
 *
 * 功能：
 * 1. 支持插入时间变量：{Y}年、{M}月、{D}日、{H}时、{I}分、{S}秒
 * 2. 支持插入用户变量：{U}用户姓名、{R}角色
 * 3. 支持插入部门变量：{SD}短部门、{LD}长部门
 * 4. 支持插入业务变量：{F}业务名、{FS}业务分类名称
 * 5. 支持插入流水变量：{RUN}流水号、{N}编号
 * 6. 支持插入步骤变量：{FTN}步骤名称
 * 7. 支持插入表单字段：{步骤ID#表单ID#字段ID}
 *
 * 【对齐旧tr workNameExpression.vue 和 ProcessDefSet.vue setContentExpression方法】
 */
import { defineOptions } from 'vue';
import { ref, watch } from 'vue';
import {
  NModal,
  NCard,
  NInput,
  NInputNumber,
  NButton,
  NSpace,
  NSelect,
  NGrid,
  NGi,
  NFormItem,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';

defineOptions({ name: 'ExpressionEditorModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 标题 */
  title?: string;
  /** 初始表达式值 */
  expression?: string;
  /** 步骤列表（用于表单字段选择） */
  steps?: Array<{ key: string; label: string }>;
  /** 步骤配置列表 */
  stepSets?: Array<any>;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  title: '表达式编辑器',
  expression: '',
  steps: () => [],
  stepSets: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', expression: string): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 表达式内容 */
const expressionText = ref('');

/** 编号计数器起始值 */
const autoBeginNumber = ref(1);

/** 编号显示长度 */
const autoNumberLength = ref(0);

// ==================== 表达式变量 ====================

/** 时间变量 */
const timeVariables = [
  { label: '年', value: '{Y}', example: '2006' },
  { label: '月', value: '{M}', example: '01-12' },
  { label: '日', value: '{D}', example: '01-31' },
  { label: '时', value: '{H}', example: '00-23' },
  { label: '分', value: '{I}', example: '00-59' },
  { label: '秒', value: '{S}', example: '00-59' }
];

/** 用户变量 */
const userVariables = [
  { label: '用户姓名', value: '{U}', example: '张三' },
  { label: '角色', value: '{R}', example: '管理员' }
];

/** 部门变量 */
const deptVariables = [
  { label: '短部门', value: '{SD}', example: '技术部' },
  { label: '长部门', value: '{LD}', example: '技术研发中心' }
];

/** 业务变量 */
const businessVariables = [
  { label: '业务名', value: '{F}', example: '请假申请' },
  { label: '业务分类名称', value: '{FS}', example: '行政类' }
];

/** 流水变量 */
const flowVariables = [
  { label: '流水号', value: '{RUN}', example: '001' },
  { label: '编号', value: '{N}', example: '自动递增' }
];

/** 步骤变量 */
const stepVariables = [
  { label: '步骤名称', value: '{FTN}', example: '部门审批' }
];

// ==================== 方法 ====================

/** 插入表达式变量 */
function insertVariable(value: string) {
  expressionText.value += value;
}

/** 清除表达式 */
function clearExpression() {
  expressionText.value = '';
}

/** 验证表达式 */
function validateExpression(): boolean {
  if (!expressionText.value.trim()) {
    message.warning('请输入表达式内容');
    return false;
  }
  return true;
}

/** 确认提交 */
function handleConfirm() {
  if (validateExpression()) {
    emit('confirm', expressionText.value);
    emit('update:visible', false);
  }
}

/** 取消关闭 */
function handleCancel() {
  emit('update:visible', false);
  emit('cancel');
}

/** 监听visible变化，同步expression到本地状态 */
watch(() => props.visible, (val) => {
  if (val) {
    expressionText.value = props.expression || '';
    autoBeginNumber.value = 1;
    autoNumberLength.value = 0;
  }
});

/** 监听expression变化，同步到本地状态 */
watch(() => props.expression, (val) => {
  expressionText.value = val || '';
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="title"
    :style="{ width: '800px' }"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="expression-editor">
      <!-- 表达式输入区域 -->
      <NCard title="表达式内容" size="small" class="mb-4">
        <NInput
          v-model:value="expressionText"
          type="textarea"
          :rows="4"
          placeholder="请输入表达式内容，或点击下方按钮插入变量"
        />
        <div class="expression-tip">
          <span class="tip-label">提示：</span>
          <span>可手动输入或点击下方按钮插入变量，变量会自动添加到表达式末尾</span>
        </div>
      </NCard>

      <!-- 编号设置（用于{RUN}或{N}变量） -->
      <NCard title="编号设置" size="small" class="mb-4">
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="编号计数器起始值">
              <NInputNumber
                v-model:value="autoBeginNumber"
                :min="1"
                :max="9999"
                placeholder="起始值"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="编号显示长度">
              <NInputNumber
                v-model:value="autoNumberLength"
                :min="0"
                :max="10"
                placeholder="0表示按实际位数"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <div class="expression-tip">
          <span class="tip-label">说明：</span>
          <span>编号显示长度设置为4时，如编号为1则显示为0001；设置为0则按实际位数显示</span>
        </div>
      </NCard>

      <!-- 时间变量 -->
      <NCard title="时间变量" size="small" class="mb-4">
        <NSpace>
          <NButton
            v-for="item in timeVariables"
            :key="item.value"
            size="small"
            @click="insertVariable(item.value)"
          >
            <template #icon>
              <Icon icon="material-symbols:schedule" aria-hidden="true" />
            </template>
            {{ item.label }}
          </NButton>
        </NSpace>
        <div class="variable-example">
          <span class="tip-label">示例：</span>
          <span v-for="item in timeVariables" :key="item.value" class="example-item">
            {{ item.value }} = {{ item.example }}
          </span>
        </div>
      </NCard>

      <!-- 用户变量 -->
      <NCard title="用户变量" size="small" class="mb-4">
        <NSpace>
          <NButton
            v-for="item in userVariables"
            :key="item.value"
            size="small"
            @click="insertVariable(item.value)"
          >
            <template #icon>
              <Icon icon="material-symbols:person" aria-hidden="true" />
            </template>
            {{ item.label }}
          </NButton>
        </NSpace>
        <div class="variable-example">
          <span class="tip-label">示例：</span>
          <span v-for="item in userVariables" :key="item.value" class="example-item">
            {{ item.value }} = {{ item.example }}
          </span>
        </div>
      </NCard>

      <!-- 部门变量 -->
      <NCard title="部门变量" size="small" class="mb-4">
        <NSpace>
          <NButton
            v-for="item in deptVariables"
            :key="item.value"
            size="small"
            @click="insertVariable(item.value)"
          >
            <template #icon>
              <Icon icon="material-symbols:account-tree" aria-hidden="true" />
            </template>
            {{ item.label }}
          </NButton>
        </NSpace>
        <div class="variable-example">
          <span class="tip-label">示例：</span>
          <span v-for="item in deptVariables" :key="item.value" class="example-item">
            {{ item.value }} = {{ item.example }}
          </span>
        </div>
      </NCard>

      <!-- 业务变量 -->
      <NCard title="业务变量" size="small" class="mb-4">
        <NSpace>
          <NButton
            v-for="item in businessVariables"
            :key="item.value"
            size="small"
            @click="insertVariable(item.value)"
          >
            <template #icon>
              <Icon icon="material-symbols:description" aria-hidden="true" />
            </template>
            {{ item.label }}
          </NButton>
        </NSpace>
        <div class="variable-example">
          <span class="tip-label">示例：</span>
          <span v-for="item in businessVariables" :key="item.value" class="example-item">
            {{ item.value }} = {{ item.example }}
          </span>
        </div>
      </NCard>

      <!-- 流水变量 -->
      <NCard title="流水变量" size="small" class="mb-4">
        <NSpace>
          <NButton
            v-for="item in flowVariables"
            :key="item.value"
            size="small"
            @click="insertVariable(item.value)"
          >
            <template #icon>
              <Icon icon="material-symbols:numbers" aria-hidden="true" />
            </template>
            {{ item.label }}
          </NButton>
        </NSpace>
        <div class="variable-example">
          <span class="tip-label">示例：</span>
          <span v-for="item in flowVariables" :key="item.value" class="example-item">
            {{ item.value }} = {{ item.example }}
          </span>
        </div>
      </NCard>

      <!-- 步骤变量 -->
      <NCard title="步骤变量" size="small" class="mb-4">
        <NSpace>
          <NButton
            v-for="item in stepVariables"
            :key="item.value"
            size="small"
            @click="insertVariable(item.value)"
          >
            <template #icon>
              <Icon icon="material-symbols:step" aria-hidden="true" />
            </template>
            {{ item.label }}
          </NButton>
        </NSpace>
        <div class="variable-example">
          <span class="tip-label">示例：</span>
          <span v-for="item in stepVariables" :key="item.value" class="example-item">
            {{ item.value }} = {{ item.example }}
          </span>
        </div>
      </NCard>

      <!-- 使用示例 -->
      <NCard title="使用示例" size="small">
        <div class="example-list">
          <div class="example-item">
            <span class="example-label">文号格式：</span>
            <code>成建委发[{Y}]{N}号</code>
            <span class="example-result">→ 成建委发[2006]0001号</span>
          </div>
          <div class="example-item">
            <span class="example-label">通知标题：</span>
            <code>【{F}】待办提醒 - {U}</code>
            <span class="example-result">→ 【请假申请】待办提醒 - 张三</span>
          </div>
          <div class="example-item">
            <span class="example-label">邮件主题：</span>
            <code>{SD} - {FTN}审批通知</code>
            <span class="example-result">→ 技术部 - 部门审批审批通知</span>
          </div>
        </div>
      </NCard>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="clearExpression">清空</NButton>
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.expression-editor {
  max-height: 70vh;
  overflow-y: auto;
}

.mb-4 {
  margin-bottom: 16px;
}

.expression-tip {
  margin-top: 8px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.tip-label {
  color: var(--n-primary-color);
  font-weight: 500;
}

.variable-example {
  margin-top: 8px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.variable-example .example-item {
  margin-right: 16px;
}

.example-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.example-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.example-label {
  min-width: 80px;
  color: var(--n-text-color-2);
}

.example-item code {
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 4px;
  font-family: monospace;
}

.example-result {
  color: var(--n-success-color);
}
</style>
