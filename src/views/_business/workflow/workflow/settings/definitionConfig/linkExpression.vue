<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NCollapse, NCollapseItem, NForm, NFormItem, NInput, NModal, NTag, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

// Emits
const emit = defineEmits<{
  (e: 'confirm', data: ExpressionData): void;
  (e: 'cancel'): void;
  (e: 'update:visible', value: boolean): void;
}>();

defineOptions({
  name: 'LinkExpression'
});

const message = useMessage();

// Props
interface Props {
  visible?: boolean;
}

// 接口定义
interface ExpressionData {
  linkExpression?: string;
  expressionDesc?: string;
  [key: string]: any;
}

// 内部状态
const dialogVisible = ref(false);
const loading = ref(false);

const formData = reactive<ExpressionData>({
  linkExpression: '',
  expressionDesc: ''
});

// 存储外部传入的原始数据
let externalData: any = null;

// 计算属性：预览表达式
const previewExpression = computed(() => {
  if (!formData.linkExpression) return '';
  return formData.linkExpression;
});

// 监听 props.visible 变化
watch(
  () => props.visible,
  newVal => {
    dialogVisible.value = newVal;
  },
  { immediate: true }
);

// 监听 dialogVisible 变化，同步到父组件
watch(dialogVisible, newVal => {
  emit('update:visible', newVal);
});

// 显示弹窗
const show = () => {
  dialogVisible.value = true;
};

// 初始化数据
const initData = (flowId?: string, index?: number, expression?: string | ExpressionData) => {
  externalData = {
    flowId,
    index
  };

  if (expression) {
    // 支持直接传入字符串（expression值）或者对象
    if (typeof expression === 'string') {
      formData.linkExpression = expression;
      formData.expressionDesc = '';
    } else {
      formData.linkExpression = expression.linkExpression || '';
      formData.expressionDesc = expression.expressionDesc || '';
    }
  } else {
    formData.linkExpression = '';
    formData.expressionDesc = '';
  }
};

// 重置表单
const resetForm = () => {
  formData.linkExpression = '';
  formData.expressionDesc = '';
  externalData = null;
};

// 关闭弹窗
const handleClose = () => {
  resetForm();
  emit('cancel');
};

// 取消
const handleCancel = () => {
  dialogVisible.value = false;
  resetForm();
  emit('cancel');
};

// 确认
const handleConfirm = () => {
  // 简单校验
  if (!formData.linkExpression || formData.linkExpression.trim() === '') {
    message.warning('请输入表达式');
    return;
  }

  loading.value = true;

  try {
    const resultData: ExpressionData = {
      linkExpression: formData.linkExpression.trim(),
      expressionDesc: formData.expressionDesc?.trim() || '',
      ...externalData
    };

    emit('confirm', resultData);
    dialogVisible.value = false;
    resetForm();
  } finally {
    loading.value = false;
  }
};

// 暴露方法
defineExpose({
  show,
  initData
});
</script>

<template>
  <NModal
    v-model:show="dialogVisible"
    preset="card"
    title="编辑表达式"
    :style="{ width: '700px' }"
    :mask-closable="false"
    @close="handleClose"
  >
    <div class="link-expression-content">
      <NForm :model="formData" label-placement="left" :label-width="100">
        <NFormItem label="表达式">
          <NInput
            v-model:value="formData.linkExpression"
            type="textarea"
            :rows="6"
            placeholder="输入表达式，如：${field1} > 100 AND ${field2} == '是'"
            show-count
            maxlength="2000"
          />
        </NFormItem>

        <NFormItem label="表达式说明">
          <NInput
            v-model:value="formData.expressionDesc"
            type="textarea"
            :rows="2"
            placeholder="可选，输入表达式的描述说明"
          />
        </NFormItem>

        <NFormItem label="预览">
          <div class="expression-preview">
            <NTag type="info" :bordered="false">
              {{ previewExpression || '暂无预览' }}
            </NTag>
          </div>
        </NFormItem>

        <NFormItem label="帮助">
          <div class="help-info">
            <NCollapse>
              <NCollapseItem title="表达式语法说明" name="1">
                <div class="help-content">
                  <p>
                    <strong>变量引用：</strong>
                    使用 ${字段ID} 引用表单字段值
                  </p>
                  <p>
                    <strong>比较运算符：</strong>
                    ==、!=、>、<、>=、<=
                  </p>
                  <p>
                    <strong>逻辑运算符：</strong>
                    AND、OR、NOT
                  </p>
                  <p><strong>示例：</strong></p>
                  <p class="example">${amount} > 1000 AND ${status} == '待审批'</p>
                  <p class="example">${type} == 1 OR ${type} == 2</p>
                </div>
              </NCollapseItem>
            </NCollapse>
          </div>
        </NFormItem>
      </NForm>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.link-expression-content {
  padding: 10px 0;

  .expression-preview {
    width: 100%;
    min-height: 32px;
    padding: 8px 12px;
    background-color: var(--surface-bg-color);
    border-radius: 4px;
    word-break: break-all;
  }

  .help-info {
    width: 100%;

    .help-content {
      padding: 8px;
      font-size: 13px;
      line-height: 1.8;
      color: var(--text-2);

      p {
        margin: 4px 0;

        &.example {
          padding-left: 16px;
          color: #409eff;
          font-family: var(--font-mono);
        }
      }
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
