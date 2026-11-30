<script setup lang="ts">
// 20261127-chenweihua：组合新建/编辑弹窗——名称/编号/负责人/描述/状态；编号创建后不可改（后端 update 不接收编号）
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmProgramApi } from '@/service/api/pm';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmProgram } from '@/types/api/pm';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import { pmData } from '../../projects/components/pm-data';
import { resolveUserNames } from '../../projects/components/project-meta';
import { PROGRAM_STATUS_OPTIONS } from './program-meta';

const props = defineProps<{
  show: boolean;
  program?: PmProgram | null;
  parentId?: string | null;
  parentName?: string;
}>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const model = reactive({
  name: '',
  programCode: '',
  ownerId: null as string | null,
  description: '',
  status: 'planning'
});

const rules: FormRules = {
  name: { required: true, message: '请输入组合名称', trigger: ['blur', 'input'] }
};

watch(
  () => props.show,
  v => {
    if (v) {
      model.name = props.program?.name || '';
      model.programCode = props.program?.programCode || '';
      model.ownerId = props.program?.ownerId ? String(props.program.ownerId) : null;
      model.description = props.program?.description || '';
      model.status = props.program?.status || 'planning';
      formRef.value?.restoreValidation();
    }
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.program-modal'));
    return;
  }
  submitting.value = true;
  try {
    const names = await resolveUserNames([model.ownerId]);
    const ownerName = model.ownerId ? names[model.ownerId] : undefined;
    let ok: unknown = null;
    if (props.program) {
      ok = await pmData(
        pmProgramApi.update({
          id: props.program.id,
          version: props.program.version,
          name: model.name.trim(),
          ownerId: model.ownerId,
          ownerName,
          description: model.description.trim(),
          status: model.status
        })
      );
    } else {
      ok = await pmData(
        pmProgramApi.create({
          name: model.name.trim(),
          programCode: model.programCode.trim() || undefined,
          ownerId: model.ownerId,
          ownerName,
          description: model.description.trim(),
          status: model.status,
          parentId: props.parentId ?? undefined
        })
      );
    }
    if (ok !== null) {
      message.success(props.program ? '组合已更新' : '组合已创建');
      emit('saved');
      emit('update:show', false);
    }
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '520px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="program ? '编辑组合' : '新建组合'"
    class="program-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
      <NFormItem v-if="!program && parentName" label="上级组合">
        <span class="parent-name">{{ parentName }}</span>
      </NFormItem>
      <NFormItem label="组合名称" path="name">
        <NInput v-model:value="model.name" placeholder="请输入组合名称" maxlength="100" />
      </NFormItem>
      <NFormItem label="组合编号">
        <NInput
          v-model:value="model.programCode"
          :disabled="Boolean(program)"
          placeholder="留空自动生成"
          maxlength="50"
        />
        <template #feedback>
          <span class="field-hint">{{ program ? '编号创建后不可修改' : '留空时后端自动生成 PRO- 编号' }}</span>
        </template>
      </NFormItem>
      <NFormItem label="负责人">
        <PmUserPicker v-model="model.ownerId" />
      </NFormItem>
      <NFormItem label="状态">
        <NSelect v-model:value="model.status" :options="PROGRAM_STATUS_OPTIONS" />
      </NFormItem>
      <NFormItem label="战略描述">
        <NInput
          v-model:value="model.description"
          type="textarea"
          :rows="3"
          maxlength="1000"
          placeholder="组合的战略定位与目标"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">保存</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.program-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.parent-name {
  font-size: 13px;
  color: var(--text-2);
}
.field-hint {
  font-size: 12px;
  color: var(--text-3);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
