<script setup lang="ts">
// 20261127-chenweihua：里程碑新建/编辑弹窗——实际日期与验收状态不开放编辑（只能走验收），
// 负责人/验收人改名时同步解析昵称，避免列表 ownerName 滞留旧值
import { computed, nextTick, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmMetaApi, pmMilestoneApi } from '@/service/api/pm';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmMilestone, PmUserOption } from '@/types/api/pm';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import { pmCall } from '../f7Request';

const props = defineProps<{ show: boolean; projectId: string; milestone: PmMilestone | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

interface MilestoneForm {
  name: string;
  plannedDate: string | null;
  ownerId: string | null;
  acceptorId: string | null;
  deliverable: string;
  description: string;
}

const form = ref<MilestoneForm>({
  name: '',
  plannedDate: null,
  ownerId: null,
  acceptorId: null,
  deliverable: '',
  description: ''
});

const isEdit = computed(() => Boolean(props.milestone));
const title = computed(() => (isEdit.value ? '编辑里程碑' : '新建里程碑'));

watch(
  () => props.show,
  v => {
    if (!v) return;
    const m = props.milestone;
    form.value = {
      name: m?.name || '',
      plannedDate: m?.plannedDate || null,
      ownerId: m?.ownerId ? String(m.ownerId) : null,
      acceptorId: m?.acceptorId ? String(m.acceptorId) : null,
      deliverable: m?.deliverable || '',
      description: m?.description || ''
    };
  }
);

const rules: FormRules = {
  name: { required: true, message: '请输入里程碑名称', trigger: ['blur', 'input'] },
  plannedDate: { required: true, type: 'string', message: '请选择计划日期', trigger: ['change', 'blur'] }
};

function close() {
  emit('update:show', false);
}

/** 用户 id → 昵称（后端 ownerName/acceptorName 由前端随 body 带上） */
async function resolveNames(): Promise<{ ownerName?: string; acceptorName?: string }> {
  if (!form.value.ownerId && !form.value.acceptorId) return {};
  const users = (await pmCall<PmUserOption[]>(pmMetaApi.users())) || [];
  const nameOf = (id: string | null) => users.find(u => String(u.userId) === String(id))?.nickName;
  return { ownerName: nameOf(form.value.ownerId), acceptorName: nameOf(form.value.acceptorId) };
}

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.milestone-form-modal'));
    return;
  }
  submitting.value = true;
  try {
    const names = await resolveNames();
    const body: Record<string, unknown> = {
      projectId: props.projectId,
      name: form.value.name.trim(),
      plannedDate: form.value.plannedDate,
      ownerId: form.value.ownerId,
      ownerName: names.ownerName,
      acceptorId: form.value.acceptorId,
      acceptorName: names.acceptorName,
      deliverable: form.value.deliverable || null,
      description: form.value.description || null
    };
    if (props.milestone) {
      body.id = props.milestone.id;
      body.version = props.milestone.version;
      await pmCall(pmMilestoneApi.update(body));
      message.success('里程碑已更新');
    } else {
      await pmCall(pmMilestoneApi.create(body));
      message.success('里程碑已创建');
    }
    close();
    emit('done');
  } catch {
    // 错误全局已提示，弹窗保留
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
    class="milestone-form-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" require-mark-placement="left">
      <div class="form-section">基本信息</div>
      <NFormItem label="里程碑名称" path="name">
        <NInput v-model:value="form.name" placeholder="如：需求评审通过" :maxlength="100" />
      </NFormItem>
      <div class="form-grid">
        <NFormItem label="计划日期" path="plannedDate">
          <NDatePicker
            v-model:formatted-value="form.plannedDate"
            type="date"
            value-format="yyyy-MM-dd"
            clearable
            class="full"
          />
        </NFormItem>
        <NFormItem label="负责人" path="ownerId">
          <PmUserPicker v-model="form.ownerId" />
        </NFormItem>
      </div>
      <div class="form-section">交付与验收</div>
      <NFormItem label="交付物" path="deliverable">
        <NInput v-model:value="form.deliverable" placeholder="本里程碑应交付的成果" :maxlength="200" />
      </NFormItem>
      <NFormItem label="验收人" path="acceptorId">
        <PmUserPicker v-model="form.acceptorId" />
      </NFormItem>
      <NFormItem label="描述" path="description">
        <NInput
          v-model:value="form.description"
          type="textarea"
          :rows="2"
          :maxlength="1000"
          placeholder="补充说明（可选）"
        />
      </NFormItem>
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
.milestone-form-modal {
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
