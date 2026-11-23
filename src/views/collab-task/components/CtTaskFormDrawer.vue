<script setup lang="ts">
/**
 * ct 任务表单抽屉（20261116 T0-10，新建/编辑一体）
 * 对接 /oa/ct/task/create|update；操作人/租户由服务端装配。
 * 状态与负责人不在此修改（走详情页专用入口），编辑仅 patch 业务字段。
 */
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import { createCtTask, updateCtTask } from '@/service/api/ct';
import type { CtTask } from '@/types/api/ct';
import UserSelect from './UserSelect.vue';

const props = withDefaults(
  defineProps<{ show: boolean; task?: CtTask | null; defaultSetId?: string; defaultParentId?: string }>(),
  {
    task: null,
    defaultSetId: '',
    defaultParentId: ''
  }
);
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved', id: string): void }>();

const message = useMessage();
const saving = ref(false);
const isEdit = computed(() => Boolean(props.task?.id));

const form = reactive({
  title: '',
  description: '',
  priority: 2,
  ownerId: null as string | null,
  planRange: null as [number, number] | null,
  dueDate: null as number | null,
  estHours: 0,
  participantIds: [] as string[]
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    if (props.task) {
      form.title = props.task.title;
      form.description = props.task.description;
      form.priority = props.task.priority;
      form.ownerId = props.task.ownerId || null;
      form.planRange =
        props.task.planStart && props.task.planEnd
          ? [new Date(props.task.planStart).getTime(), new Date(props.task.planEnd).getTime()]
          : null;
      form.dueDate = props.task.dueDate ? new Date(props.task.dueDate).getTime() : null;
      form.estHours = props.task.estHours;
      form.participantIds = [];
    } else {
      form.title = '';
      form.description = '';
      form.priority = 2;
      form.ownerId = null;
      form.planRange = null;
      form.dueDate = null;
      form.estHours = 0;
      form.participantIds = [];
    }
  }
);

const priorityOptions = [
  { label: '低', value: 1 },
  { label: '中', value: 2 },
  { label: '高', value: 3 },
  { label: '紧急', value: 4 }
];

// 20261116-chenweihua：宿主 Jackson 双向 yyyy-MM-dd HH:mm:ss（JacksonConfig.DATETIME_FORMAT），
// 发 ISO/T/Z 格式会 400；本地时间按该格式序列化。
function toIso(ts: number | null | undefined): string | undefined {
  if (!ts) return undefined;
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function submit() {
  if (!form.title.trim()) {
    message.warning('请填写任务标题');
    return;
  }
  saving.value = true;
  try {
    if (isEdit.value && props.task) {
      await updateCtTask({
        id: props.task.id,
        title: form.title.trim(),
        description: form.description,
        priority: form.priority,
        planStart: toIso(form.planRange?.[0]),
        planEnd: toIso(form.planRange?.[1]),
        dueDate: toIso(form.dueDate),
        estHours: form.estHours,
        version: props.task.version
      });
      message.success('已保存');
      emit('saved', props.task.id);
    } else {
      const id = await createCtTask({
        title: form.title.trim(),
        description: form.description,
        priority: form.priority,
        ownerId: form.ownerId || undefined,
        setId: props.defaultSetId || undefined,
        parentId: props.defaultParentId || undefined,
        planStart: toIso(form.planRange?.[0]),
        planEnd: toIso(form.planRange?.[1]),
        dueDate: toIso(form.dueDate),
        estHours: form.estHours,
        participantIds: form.participantIds
      });
      message.success('任务已创建');
      emit('saved', id);
    }
    emit('update:show', false);
  } catch (e) {
    message.error(e instanceof Error ? e.message : '保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NDrawer :show="props.show" :width="480" @update:show="(v: boolean) => emit('update:show', v)">
    <NDrawerContent :title="isEdit ? '编辑任务' : '新建任务'" closable>
      <NForm label-placement="top">
        <NFormItem label="标题" required>
          <NInput v-model:value="form.title" placeholder="任务标题" maxlength="255" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="form.description" type="textarea" :rows="4" placeholder="任务描述" />
        </NFormItem>
        <NFormItem label="优先级">
          <NSelect v-model:value="form.priority" :options="priorityOptions" />
        </NFormItem>
        <NFormItem v-if="!isEdit" label="负责人">
          <UserSelect v-model:value="form.ownerId" placeholder="默认创建人" />
        </NFormItem>
        <NFormItem label="计划起止">
          <NDatePicker v-model:value="form.planRange" type="daterange" clearable style="width: 100%" />
        </NFormItem>
        <NFormItem label="截止时间">
          <NDatePicker v-model:value="form.dueDate" type="datetime" clearable style="width: 100%" />
        </NFormItem>
        <NFormItem label="预估工时（小时）">
          <NInputNumber v-model:value="form.estHours" :min="0" :precision="1" :step="0.5" style="width: 100%" />
        </NFormItem>
        <NFormItem v-if="!isEdit" label="参与人">
          <UserSelect v-model:value="form.participantIds" multiple placeholder="选择参与人" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="emit('update:show', false)">取消</NButton>
          <NButton type="primary" :loading="saving" @click="submit">保存</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>
