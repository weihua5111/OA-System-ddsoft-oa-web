<script setup lang="ts">
/**
 * 文档「改名 / 新建文件夹」名称输入弹窗
 *
 * 20261027-chenweihua：这两个动作都需要用户输入一个名字，
 * 而 `useDialog()` 的 content 只能放文本、放不了输入框 ——
 * 所以单独做一个带输入框的弹窗，两处共用。
 *
 * <p>20261030-chenweihua：原型的「文件改名」面板是「新名称：<输入框> .xls」+「原名：合同模板.xls」，
 * 后缀单独占一格、原名带后缀。这里照抄这个版式：
 * - 改名时传 suffix / originalName，新建文件夹时两者都为空（文件夹没有后缀、也没有原名）。
 */
import { computed, ref, watch } from 'vue';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 弹窗标题 */
  title: string;
  /** 输入框提示 */
  placeholder?: string;
  /** 默认值 */
  defaultValue?: string;
  /** 文件后缀（改名时用；新建文件夹为空） */
  suffix?: string;
  /** 原名（改名时用，带后缀；新建文件夹为空） */
  originalName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 用户确认（带输入值） */
  confirm: [value: string];
}>();

const value = ref('');

/** 原型把后缀单独显示成一格 */
const suffixText = computed(() => (props.suffix ? `.${props.suffix}` : ''));

watch(
  () => props.show,
  shown => {
    if (!shown) return;
    value.value = props.defaultValue ?? '';
  }
);

function handleConfirm(): void {
  const next = value.value.trim();
  if (!next) return;
  const suffix = suffixText.value;
  // 20261030-chenweihua：原型那一格后缀是给人看的，不该拼进文件名 ——
  // 用户要是自己把「.xls」敲进去了，提交前去掉，别把文件改成「合同模板.xls.xls」。
  const base = suffix && next.toLowerCase().endsWith(suffix.toLowerCase()) ? next.slice(0, -suffix.length) : next;
  emit('confirm', base);
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="crm-document-name"
    :title="props.title"
    :bordered="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="72" size="small">
      <NFormItem label="新名称：">
        <NSpace :size="6" align="center">
          <NInput
            :value="value"
            :placeholder="props.placeholder ?? '请输入名称'"
            @update:value="v => (value = v)"
            @keyup:enter="handleConfirm"
          />
          <span v-if="suffixText" class="crm-document-name__suffix">{{ suffixText }}</span>
        </NSpace>
      </NFormItem>
      <NFormItem v-if="props.originalName" label="原名：">
        <NText depth="3">{{ props.originalName }}</NText>
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :disabled="!value.trim()" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-document-name {
  width: 760px;
}

.crm-document-name__suffix {
  font-size: 13px;
  opacity: 0.7;
}
</style>
