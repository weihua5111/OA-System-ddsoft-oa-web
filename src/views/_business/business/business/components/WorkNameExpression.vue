<script setup lang="ts">
/**
 * 自动标题表达式配置组件
 * @author chenweihua
 * 功能：配置自动编号计数器、显示长度、工作名称表达式
 * 表达式支持：{Y}年、{M}月、{D}日、{H}时、{I}分、{S}秒、{U}用户、{R}角色、{SD}短部门、{LD}长部门、{F}业务组合器名称、{FS}组合器类型名称、{N}自动编号
 */
import { ref, watch, computed } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NGrid,
  NGi,
  NInput,
  NInputNumber,
  NButton,
  NIcon,
  NSpace,
  NText,
  NDivider,
  NAlert,
  NTag,
  useMessage
} from 'naive-ui';
import type { FormRules, FormItemRule } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 初始自动编号起始值 */
  autoBeginNumber?: number;
  /** 初始自动编号显示长度 */
  autoNumberLength?: number;
  /** 初始工作名称表达式 */
  workNameExpression?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  autoBeginNumber: 1,
  autoNumberLength: 4,
  workNameExpression: ''
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: {
    autoBeginNumber: number;
    autoNumberLength: number;
    workNameExpression: string;
  }): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();
const loading = ref(false);

// 表单数据
const formData = ref({
  autoBeginNumber: 1,
  autoNumberLength: 4,
  workNameExpression: ''
});

// 表达式片段定义
interface ExpressionItem {
  key: string;
  label: string;
  description: string;
  example?: string;
}

const expressionItems: ExpressionItem[] = [
  { key: '{Y}', label: '年', description: '当前年份', example: '2026' },
  { key: '{M}', label: '月', description: '当前月份', example: '04' },
  { key: '{D}', label: '日', description: '当前日期', example: '06' },
  { key: '{H}', label: '时', description: '当前小时', example: '15' },
  { key: '{I}', label: '分', description: '当前分钟', example: '30' },
  { key: '{S}', label: '秒', description: '当前秒数', example: '45' },
  { key: '{U}', label: '用户姓名', description: '当前用户姓名', example: '张三' },
  { key: '{R}', label: '角色', description: '当前用户角色', example: '系统管理员' },
  { key: '{SD}', label: '短部门', description: '当前用户所属部门简称', example: '技术部' },
  { key: '{LD}', label: '长部门', description: '当前用户所属部门全称', example: '技术研发部' },
  { key: '{F}', label: '组合器名称', description: '业务组合器名称', example: '客户管理' },
  { key: '{FS}', label: '类型名称', description: '业务组合器类型名称', example: '管理系统' },
  { key: '{N}', label: '自动编号', description: '自动递增编号', example: '0001' }
];

// 常用表达式模板
const expressionTemplates = [
  { label: '公文格式', expression: '〔{Y}〕{N}号' },
  { label: '审批流程', expression: '{F}-〔{Y}{M}{D}〕-{N}' },
  { label: '订单编号', expression: 'ORD{Y}{M}{D}-{N}' },
  { label: '合同编号', expression: 'HT-{Y}-{N}' },
  { label: '报销单号', expression: 'BX-{Y}{M}{D}-{N}' }
];

// 预览文本
const previewText = computed(() => {
  let expression = formData.value.workNameExpression || '';
  
  // 模拟替换
  const now = new Date();
  expression = expression.replace(/\{Y\}/g, String(now.getFullYear()));
  expression = expression.replace(/\{M\}/g, String(now.getMonth() + 1).padStart(2, '0'));
  expression = expression.replace(/\{D\}/g, String(now.getDate()).padStart(2, '0'));
  expression = expression.replace(/\{H\}/g, String(now.getHours()).padStart(2, '0'));
  expression = expression.replace(/\{I\}/g, String(now.getMinutes()).padStart(2, '0'));
  expression = expression.replace(/\{S\}/g, String(now.getSeconds()).padStart(2, '0'));
  expression = expression.replace(/\{U\}/g, '张三');
  expression = expression.replace(/\{R\}/g, '系统管理员');
  expression = expression.replace(/\{SD\}/g, '技术部');
  expression = expression.replace(/\{LD\}/g, '技术研发部');
  expression = expression.replace(/\{F\}/g, '客户管理');
  expression = expression.replace(/\{FS\}/g, '管理系统');
  
  // 自动编号处理
  const numLength = formData.value.autoNumberLength || 4;
  const startNum = formData.value.autoBeginNumber || 1;
  expression = expression.replace(/\{N\}/g, String(startNum).padStart(numLength, '0'));
  
  return expression;
});

// 插入表达式
function insertExpression(key: string) {
  formData.value.workNameExpression += key;
}

// 使用模板
function useTemplate(template: { expression: string }) {
  formData.value.workNameExpression = template.expression;
}

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    emit('confirm', {
      autoBeginNumber: formData.value.autoBeginNumber,
      autoNumberLength: formData.value.autoNumberLength,
      workNameExpression: formData.value.workNameExpression
    });
    emit('update:visible', false);
    message.success('自动标题配置保存成功');
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 监听visible变化，重置/加载数据
watch(() => props.visible, (val) => {
  if (val) {
    formData.value = {
      autoBeginNumber: props.autoBeginNumber,
      autoNumberLength: props.autoNumberLength,
      workNameExpression: props.workNameExpression
    };
  }
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="自动标题配置"
    :style="{ width: '800px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val) => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="info">业务组合器配置</NTag>
    </template>

    <NGrid :cols="2" :x-gap="24" :y-gap="16">
      <!-- 左侧：配置表单 -->
      <NGi>
        <NCard title="基础配置" size="small">
          <NForm label-placement="left" label-width="130">
            <NFormItem label="自动编号起始值">
              <NInputNumber
                v-model:value="formData.autoBeginNumber"
                :min="1"
                :max="999999"
                style="width: 100%"
              />
            </NFormItem>
            <NFormItem label="编号显示长度">
              <NInputNumber
                v-model:value="formData.autoNumberLength"
                :min="0"
                :max="10"
                style="width: 100%"
              />
            </NFormItem>
            <NFormItem label="编号示例">
              <NText depth="3">
                {{ String(formData.autoBeginNumber).padStart(formData.autoNumberLength || 1, '0') }}
              </NText>
              <NText depth="3" style="margin-left: 8px; font-size: 12px;">
                ({{ formData.autoNumberLength === 0 ? '按实际位数' : `${formData.autoNumberLength}位补零` }})
              </NText>
            </NFormItem>
          </NForm>
        </NCard>

        <NDivider />

        <!-- 表达式输入 -->
        <NCard title="工作名称表达式" size="small">
          <NFormItem label="表达式内容">
            <NInput
              v-model:value="formData.workNameExpression"
              type="textarea"
              :rows="3"
              placeholder="请输入或从下方选择表达式片段"
            />
          </NFormItem>

          <!-- 快速插入按钮 -->
          <div class="expression-buttons">
            <NButton
              v-for="item in expressionItems"
              :key="item.key"
              size="tiny"
              @click="insertExpression(item.key)"
            >
              {{ item.label }}
            </NButton>
          </div>

          <!-- 常用模板 -->
          <NDivider orientation="left">常用模板</NDivider>
          <NSpace>
            <NTag
              v-for="template in expressionTemplates"
              :key="template.label"
              :label="template.label"
              checkable
              @update:checked="useTemplate(template)"
            >
              {{ template.label }}
            </NTag>
          </NSpace>
        </NCard>
      </NGi>

      <!-- 右侧：帮助说明和预览 -->
      <NGi>
        <NCard title="表达式说明" size="small">
          <div class="expression-help">
            <div
              v-for="item in expressionItems"
              :key="item.key"
              class="help-item"
            >
              <NTag type="primary" size="small">{{ item.key }}</NTag>
              <span class="help-desc">{{ item.description }}</span>
              <NText v-if="item.example" depth="3" class="help-example">{{ item.example }}</NText>
            </div>
          </div>
        </NCard>

        <NDivider />

        <NCard title="效果预览" size="small">
          <NAlert type="success" :show-icon="false">
            <template #header>
              <NText strong>当前表达式：</NText>
              <NText type="success">{{ formData.workNameExpression || '（未配置）' }}</NText>
            </template>
            <div class="preview-result">
              <NText strong style="font-size: 16px; color: #18a058;">
                {{ previewText || '（预览结果）' }}
              </NText>
            </div>
          </NAlert>

          <NDivider />

          <NAlert type="info" :show-icon="false">
            <template #header>使用说明</template>
            <div class="help-tips">
              <NText depth="3">1. 自动编号 {N} 会根据起始值和长度自动生成</NText>
              <NText depth="3">2. 日期和时间占位符会根据当前时间自动替换</NText>
              <NText depth="3">3. 用户和部门信息会根据当前登录用户自动获取</NText>
              <NText depth="3">4. 组合器名称和类型需要保存后生效</NText>
            </div>
          </NAlert>
        </NCard>
      </NGi>
    </NGrid>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton @click="formData = { autoBeginNumber: 1, autoNumberLength: 4, workNameExpression: '' }">
          重置
        </NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">
          保存配置
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.expression-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.expression-help {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.help-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.help-desc {
  flex: 1;
  font-size: 13px;
}

.help-example {
  font-size: 12px;
  font-family: monospace;
}

.preview-result {
  margin-top: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  text-align: center;
}

.help-tips {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
</style>
