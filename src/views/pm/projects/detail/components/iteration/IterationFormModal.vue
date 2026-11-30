<script setup lang="ts">
// 20261127-chenweihua：迭代新建/编辑弹窗——编辑带 version 乐观锁；关闭态只读由后端兜底
import { computed, nextTick, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormItemRule, FormRules } from 'naive-ui';
import { pmIterationApi } from '@/service/api/pm';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmIteration } from '@/types/api/pm';
import { pmCall } from '../f7Request';

const props = defineProps<{ show: boolean; projectId: string; iteration: PmIteration | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

interface IterationForm {
  name: string;
  goal: string;
  startDate: string | null;
  endDate: string | null;
  capacityPoints: number | null;
  capacityHours: number | null;
}

const form = ref<IterationForm>({
  name: '',
  goal: '',
  startDate: null,
  endDate: null,
  capacityPoints: null,
  capacityHours: null
});

const isEdit = computed(() => Boolean(props.iteration));
const title = computed(() => (isEdit.value ? '编辑迭代' : '新建迭代'));

watch(
  () => props.show,
  v => {
    if (!v) return;
    const it = props.iteration;
    form.value = {
      name: it?.name || '',
      goal: it?.goal || '',
      startDate: it?.startDate || null,
      endDate: it?.endDate || null,
      capacityPoints:
        it?.capacityPoints !== null && it?.capacityPoints !== undefined ? Number(it.capacityPoints) : null,
      capacityHours: it?.capacityHours !== null && it?.capacityHours !== undefined ? Number(it.capacityHours) : null
    };
  }
);

const rules: FormRules = {
  name: { required: true, message: '请输入迭代名称', trigger: ['blur', 'input'] },
  endDate: {
    trigger: ['change', 'blur'],
    validator(_rule: FormItemRule, value: string | null) {
      if (value && form.value.startDate && value <= form.value.startDate) {
        return new Error('结束日期必须晚于开始日期');
      }
      return true;
    }
  }
};

function close() {
  emit('update:show', false);
}

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.iteration-form-modal'));
    return;
  }
  submitting.value = true;
  try {
    const body: Record<string, unknown> = {
      projectId: props.projectId,
      name: form.value.name.trim(),
      goal: form.value.goal || null,
      startDate: form.value.startDate,
      endDate: form.value.endDate,
      capacityPoints: form.value.capacityPoints,
      capacityHours: form.value.capacityHours
    };
    if (props.iteration) {
      body.id = props.iteration.id;
      body.version = props.iteration.version;
      await pmCall(pmIterationApi.update(body));
      message.success('迭代已更新');
    } else {
      await pmCall(pmIterationApi.create(body));
      message.success('迭代已创建');
    }
    close();
    emit('done');
  } catch {
    // 业务/网络错误全局已提示，弹窗保留供修改重试
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '640px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="title"
    class="iteration-form-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" require-mark-placement="left">
      <div class="form-section">基本信息</div>
      <NFormItem label="迭代名称" path="name">
        <NInput v-model:value="form.name" placeholder="如：Sprint 12" :maxlength="100" />
      </NFormItem>
      <NFormItem label="迭代目标" path="goal">
        <NInput v-model:value="form.goal" type="textarea" :rows="2" placeholder="本迭代要达成的目标" :maxlength="500" />
      </NFormItem>
      <div class="form-section">排期与容量</div>
      <div class="form-grid">
        <NFormItem label="开始日期" path="startDate">
          <NDatePicker
            v-model:formatted-value="form.startDate"
            type="date"
            value-format="yyyy-MM-dd"
            clearable
            class="full"
          />
        </NFormItem>
        <NFormItem label="结束日期" path="endDate">
          <NDatePicker
            v-model:formatted-value="form.endDate"
            type="date"
            value-format="yyyy-MM-dd"
            clearable
            class="full"
          />
        </NFormItem>
        <NFormItem label="容量（点数）" path="capacityPoints">
          <NInputNumber v-model:value="form.capacityPoints" :min="0" :precision="1" placeholder="故事点" class="full" />
        </NFormItem>
        <NFormItem label="容量（工时）" path="capacityHours">
          <NInputNumber v-model:value="form.capacityHours" :min="0" :precision="1" placeholder="小时" class="full" />
        </NFormItem>
      </div>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">保存</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.iteration-form-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.form-section {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
  padding-bottom: 6px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--line-color);
}
.form-section + .form-grid,
.form-section + .n-form-item {
  margin-top: 4px;
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 12px;
}
.full {
  width: 100%;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
