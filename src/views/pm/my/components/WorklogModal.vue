<script setup lang="ts">
// 20261127-chenweihua：记工时弹窗 —— 分节表单 + 必填校验 + 提交 loading。
// 任务候选取「我的任务」按项目过滤，保证任务在所选项目内且我有记录权限；
// 后端日限：单笔 ≤12h、当日合计 >8h 软提示（走响应 msg）、>12h 拒绝。
import { computed, ref, watch } from 'vue';
import type { FormInst, FormRules } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { pmMyApi, pmProjectApi, pmWorklogApi } from '@/service/api/pm';
import type { PmTask } from '@/types/api/pm';
import { WORK_TYPE_LABEL, todayStr } from '@/views/pm/index/components/pmData';

const props = defineProps<{ show: boolean }>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'PmWorklogModal' });

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const model = ref({
  projectId: null as string | null,
  taskId: null as string | null,
  workDate: todayStr() as string | null,
  hours: 1 as number | null,
  workType: 'dev',
  remark: ''
});

const rules: FormRules = {
  projectId: [{ required: true, message: '请选择项目', trigger: ['change', 'blur'] }],
  taskId: [{ required: true, message: '请选择任务', trigger: ['change', 'blur'] }],
  workDate: [{ required: true, type: 'string', message: '请选择工作日期', trigger: ['change', 'blur'] }],
  hours: [{ required: true, type: 'number', message: '请填写时长', trigger: ['change', 'blur'] }]
};

const projectOptions = ref<{ label: string; value: string }[]>([]);
const myTasks = ref<PmTask[]>([]);
const optionsLoading = ref(false);

const taskOptions = computed(() =>
  myTasks.value
    .filter(t => model.value.projectId && String(t.projectId) === String(model.value.projectId))
    .map(t => ({ label: `${t.taskCode ? `${t.taskCode} · ` : ''}${t.title}`, value: String(t.id) }))
);

const workTypeOptions = Object.entries(WORK_TYPE_LABEL).map(([value, label]) => ({ label, value }));

async function loadOptions() {
  optionsLoading.value = true;
  try {
    const [pRes, tRes] = await Promise.allSettled([pmProjectApi.my(), pmMyApi.tasks({ pageNum: 1, pageSize: 1000 })]);
    if (pRes.status === 'fulfilled' && pRes.value) {
      projectOptions.value = pRes.value.map(p => ({ label: p.name, value: String(p.id) }));
    }
    if (tRes.status === 'fulfilled' && tRes.value) {
      myTasks.value = tRes.value.rows || [];
    }
  } finally {
    optionsLoading.value = false;
  }
}

watch(
  () => props.show,
  v => {
    if (v) {
      model.value = { projectId: null, taskId: null, workDate: todayStr(), hours: 1, workType: 'dev', remark: '' };
      loadOptions();
    }
  }
);

function onProjectChange() {
  model.value.taskId = null;
}

/** 后端拒绝未来日期，控件同口径禁用 */
function disableFutureDate(ts: number): boolean {
  return ts > Date.now();
}

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  submitting.value = true;
  try {
    const { data, error, response } = await pmWorklogApi.createFlat({
      projectId: model.value.projectId,
      taskId: model.value.taskId,
      workDate: model.value.workDate,
      hours: model.value.hours,
      workType: model.value.workType,
      remark: model.value.remark.trim() || undefined
    });
    if (!error && data) {
      // 超 8h 软提示由后端 okMsg 携带，原样透出
      const msg = (response?.data as { msg?: string } | undefined)?.msg;
      if (msg && msg.includes('超过')) message.warning(msg);
      else message.success('工时已记录（草稿），请在列表中提交审批');
      emit('update:show', false);
      emit('saved');
    }
  } catch {
    // 业务错误全局已提示
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '620px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    title="记工时"
    class="worklog-modal"
    :mask-closable="false"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
      <h4 class="form-section">工作内容</h4>
      <NFormItem label="项目" path="projectId" required>
        <NSelect
          v-model:value="model.projectId"
          :options="projectOptions"
          :loading="optionsLoading"
          placeholder="选择我参与的项目"
          filterable
          @update:value="onProjectChange"
        />
      </NFormItem>
      <NFormItem label="任务" path="taskId" required>
        <NSelect
          v-model:value="model.taskId"
          :options="taskOptions"
          :loading="optionsLoading"
          :disabled="!model.projectId"
          placeholder="先选项目，再选我的任务"
          filterable
        />
      </NFormItem>

      <h4 class="form-section">工时明细</h4>
      <div class="form-duo">
        <NFormItem label="工作日期" path="workDate" required>
          <NDatePicker
            v-model:formatted-value="model.workDate"
            type="date"
            value-format="yyyy-MM-dd"
            :is-date-disabled="disableFutureDate"
            class="full"
          />
        </NFormItem>
        <NFormItem label="时长（小时）" path="hours" required>
          <NInputNumber v-model:value="model.hours" :min="0.5" :max="12" :step="0.5" class="full" />
        </NFormItem>
      </div>
      <NFormItem label="工作类型" path="workType">
        <NSelect v-model:value="model.workType" :options="workTypeOptions" />
      </NFormItem>
      <NFormItem label="说明" path="remark">
        <NInput
          v-model:value="model.remark"
          type="textarea"
          :rows="2"
          maxlength="500"
          show-count
          placeholder="做了什么（选填）"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" :loading="submitting" @click="submit">保存</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.worklog-modal {
  width: 520px;
}
.form-section {
  margin: 0 0 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.form-section + .form-section,
.form-duo + .form-section {
  margin-top: 4px;
}
.form-duo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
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
