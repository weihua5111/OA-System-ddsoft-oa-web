/** * ExpressionPermission - 表达式权限配置组件 * @description 用于配置权限表达式，支持变量插入 */
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NAlert, NButton, NCard, NGi, NGrid, NInput, NInputGroup, NPopover, NSpace, NTag } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import type { ExpressionTemplate } from '../types';
import { EXPRESSION_TEMPLATES } from '../types';

const props = withDefaults(defineProps<Props>(), {
  modelValue: ''
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

defineOptions({ name: 'ExpressionPermission' });

interface Props {
  /** 表达式值 */
  modelValue?: string;
}

/** 表达式内容 */
const expression = ref<string>('');

/** 常用表达式列表 */
const templates = EXPRESSION_TEMPLATES;

/** 监听外部数据变化 */
watch(
  () => props.modelValue,
  val => {
    if (val !== undefined) {
      expression.value = val;
    }
  },
  { immediate: true }
);

/** 监听表达式变化 */
watch(expression, val => {
  emit('update:modelValue', val);
});

/** 插入表达式模板 */
function insertTemplate(template: ExpressionTemplate) {
  expression.value += template.value;
}

/** 插入变量到光标位置 */
function insertVariable(variable: { insertValue: string }) {
  expression.value += variable.insertValue;
}

/** 清除表达式 */
function clearExpression() {
  expression.value = '';
}

/** 复制表达式 */
async function copyExpression() {
  try {
    await navigator.clipboard.writeText(expression.value);
  } catch {
    // 兼容不支持剪贴板的浏览器
    const textarea = document.createElement('textarea');
    textarea.value = expression.value;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}
</script>

<template>
  <div class="expression-permission">
    <NSpace vertical :size="16">
      <!-- 表达式输入框 -->
      <NInputGroup>
        <NInput
          v-model:value="expression"
          type="textarea"
          placeholder="请输入权限表达式，如：${initiator.deptId}"
          :rows="4"
          :maxlength="500"
          show-count
          clearable
        />
      </NInputGroup>

      <!-- 操作按钮 -->
      <div class="action-buttons">
        <NButton size="small" @click="copyExpression">
          <template #icon>
            <Icon icon="ph:copy-bold" aria-hidden="true" />
          </template>
          复制
        </NButton>
        <NButton size="small" type="error" @click="clearExpression">
          <template #icon>
            <Icon icon="ph:trash-bold" aria-hidden="true" />
          </template>
          清空
        </NButton>
      </div>

      <!-- 常用表达式模板 -->
      <div class="template-section">
        <div class="section-title">
          <Icon icon="ph:template-bold" aria-hidden="true" />
          <span>常用表达式模板</span>
        </div>

        <div class="template-grid">
          <NGrid :cols="3" :x-gap="12" :y-gap="8">
            <NGi v-for="template in templates" :key="template.value">
              <NPopover trigger="hover" placement="top" :delay="300">
                <template #trigger>
                  <div
                    class="template-item"
                    role="button"
                    tabindex="0"
                    @click="insertTemplate(template)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <NTag size="small" type="info">{{ template.label }}</NTag>
                    <span class="template-value">{{ template.value }}</span>
                  </div>
                </template>
                <span>点击插入此表达式</span>
              </NPopover>
            </NGi>
          </NGrid>
        </div>
      </div>

      <!-- 帮助提示 -->
      <NAlert type="info" :show-icon="false">
        <template #header>
          <div class="help-header">
            <Icon icon="ph:info-bold" aria-hidden="true" />
            <span>表达式说明</span>
          </div>
        </template>
        <div class="help-content">
          <p>
            表达式格式：
            <code>${变量名}</code>
          </p>
          <ul>
            <li>
              <code>${initiator.deptId}</code>
              - 流程发起人所属部门ID
            </li>
            <li>
              <code>${initiator.roleIds}</code>
              - 流程发起人拥有的角色列表
            </li>
            <li>
              <code>${initiator.leaderId}</code>
              - 流程发起人的直接上级ID
            </li>
            <li>
              <code>${dept.leader}</code>
              - 指定部门的负责人
            </li>
            <li>
              <code>${role.users}</code>
              - 指定角色的所有用户
            </li>
            <li>
              <code>${prev.assignee}</code>
              - 上一步的办理人
            </li>
          </ul>
        </div>
      </NAlert>
    </NSpace>
  </div>
</template>

<style scoped>
.expression-permission {
  padding: 8px 0;
}

.action-buttons {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.template-section {
  margin-top: 8px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-color);
  margin-bottom: 12px;
}

.template-grid {
  background: var(--n-color);
  border-radius: 4px;
  padding: 12px;
}

.template-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.template-item:hover {
  background: var(--n-color-hover);
}

.template-value {
  font-size: 11px;
  color: var(--text-color-3);
  font-family: var(--font-mono);
  word-break: break-all;
}

.help-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
}

.help-content {
  font-size: 13px;
  line-height: 1.8;
}

.help-content p {
  margin: 0 0 8px 0;
}

.help-content ul {
  margin: 0;
  padding-left: 20px;
}

.help-content li {
  margin-bottom: 4px;
}

.help-content code {
  background: var(--n-color);
  padding: 2px 6px;
  border-radius: 3px;
  font-family: var(--font-mono);
  font-size: 12px;
}
</style>
