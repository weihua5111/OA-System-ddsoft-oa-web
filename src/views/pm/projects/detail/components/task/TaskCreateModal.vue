<script setup lang="ts">
// 20261127-chenweihua：新建任务弹窗——标题必填，父任务用树选择（层级上限由后端校验）。
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules, TreeSelectOption } from 'naive-ui';
import { pmTaskApi } from '@/service/api/pm';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import type { PmConfig, PmTask } from '@/types/api/pm';
import { PRIORITY_OPTIONS, errMsg, itemTypeOptions } from './taskShared';

const props = defineProps<{ show: boolean; projectId: string; config: PmConfig | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);
const parentOptions = ref<TreeSelectOption[]>([]);
const parentLoading = ref(false);

const form = reactive({
  title: '',
  itemType: 'task',
  parentId: null as string | null,
  assigneeId: null as string | null,
  priority: 'P2',
  plannedStart: null as string | null,
  plannedEnd: null as string | null,
  estimatedHours: null as number | null,
  storyPoints: null as number | null,
  description: ''
});

const rules: FormRules = {
  title: { required: true, message: '请输入任务标题', trigger: ['blur', 'input'] },
  itemType: { required: true, message: '请选择工作项类型', trigger: ['blur', 'change'] }
};

function toTreeOptions(tasks: PmTask[]): TreeSelectOption[] {
  return tasks.map(t => ({
    key: t.id,
    label: `${t.taskCode ? `${t.taskCode} ` : ''}${t.title}`,
    children: t.children?.length ? toTreeOptions(t.children) : undefined
  }));
}

watch(
  () => props.show,
  async v => {
    if (!v) return;
    Object.assign(form, {
      title: '',
      itemType: itemTypeOptions(props.config)[0]?.value || 'task',
      parentId: null,
      assigneeId: null,
      priority: 'P2',
      plannedStart: null,
      plannedEnd: null,
      estimatedHours: null,
      storyPoints: null,
      description: ''
    });
    parentLoading.value = true;
    try {
      parentOptions.value = toTreeOptions((await pmTaskApi.tree(props.projectId)) || []);
    } catch {
      parentOptions.value = [];
    } finally {
      parentLoading.value = false;
    }
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.task-create-modal'));
    return;
  }
  if (form.plannedStart && form.plannedEnd && form.plannedStart > form.plannedEnd) {
    message.warning('计划开始不能晚于计划结束');
    return;
  }
  submitting.value = true;
  try {
    await pmTaskApi.create({
      projectId: props.projectId,
      title: form.title.trim(),
      itemType: form.itemType,
      parentId: form.parentId,
      assigneeId: form.assigneeId,
      priority: form.priority,
      plannedStart: form.plannedStart,
      plannedEnd: form.plannedEnd,
      estimatedHours: form.estimatedHours,
      storyPoints: form.storyPoints,
      description: form.description || undefined
    });
    message.success('任务已创建');
    emit('update:show', false);
    emit('saved');
  } catch (e) {
    message.error(errMsg(e));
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
    title="新建任务"
    class="task-create-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="88">
      <NFormItem label="标题" path="title">
        <NInput v-model:value="form.title" placeholder="任务标题" maxlength="200" />
      </NFormItem>
      <div class="pm-task-create__grid">
        <NFormItem label="类型" path="itemType">
          <NSelect v-model:value="form.itemType" :options="itemTypeOptions(config)" />
        </NFormItem>
        <NFormItem label="父任务">
          <NTreeSelect
            v-model:value="form.parentId"
            :options="parentOptions"
            :loading="parentLoading"
            clearable
            filterable
            key-field="key"
            label-field="label"
            children-field="children"
            placeholder="不选则为顶层任务"
          />
        </NFormItem>
        <NFormItem label="负责人">
          <PmUserPicker v-model:model-value="form.assigneeId" />
        </NFormItem>
        <NFormItem label="优先级">
          <NSelect v-model:value="form.priority" :options="PRIORITY_OPTIONS" />
        </NFormItem>
        <NFormItem label="计划开始">
          <NDatePicker
            v-model:formatted-value="form.plannedStart"
            type="date"
            clearable
            value-format="yyyy-MM-dd"
            class="pm-task-create__full"
          />
        </NFormItem>
        <NFormItem label="计划结束">
          <NDatePicker
            v-model:formatted-value="form.plannedEnd"
            type="date"
            clearable
            value-format="yyyy-MM-dd"
            class="pm-task-create__full"
          />
        </NFormItem>
        <NFormItem label="预估工时">
          <NInputNumber
            v-model:value="form.estimatedHours"
            :min="0"
            :max="9999"
            placeholder="小时"
            class="pm-task-create__full"
          />
        </NFormItem>
        <NFormItem label="故事点">
          <NInputNumber
            v-model:value="form.storyPoints"
            :min="0"
            :max="999"
            placeholder="点"
            class="pm-task-create__full"
          />
        </NFormItem>
      </div>
      <NFormItem label="描述">
        <NInput
          v-model:value="form.description"
          type="textarea"
          :rows="3"
          placeholder="任务描述（可选）"
          maxlength="2000"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">创建</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.task-create-modal {
  width: 640px;
  max-width: calc(100vw - 32px);
}
.pm-task-create__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  column-gap: 16px;
}
.pm-task-create__full {
  width: 100%;
}
</style>
