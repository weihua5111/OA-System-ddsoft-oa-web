<script setup lang="ts">
// 20261127-chenweihua：记工时/编辑弹窗——禁未来日期、0-24h；
// >8h 软提示不拒绝：后端把提示放在 R.msg（transform 只取 data），这里从原始 response 读 msg 原文弹出。
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmWorklogApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmTask, PmWorklog } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { WORK_TYPE_OPTIONS, taskSelectOptions } from './worklogShared';

const props = defineProps<{
  show: boolean;
  projectId: string;
  tasks: PmTask[];
  worklog: PmWorklog | null;
  reloadTasks?: () => void;
}>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const form = reactive({
  taskId: null as string | null,
  workDate: null as string | null,
  hours: 8 as number | null,
  workType: 'dev',
  remark: ''
});

const rules: FormRules = {
  taskId: { required: true, message: '请选择任务', trigger: ['blur', 'change'] },
  workDate: { required: true, message: '请选择工作日期', trigger: ['blur', 'change'] },
  hours: {
    required: true,
    type: 'number',
    validator: (_rule, value: number | null) => {
      if (value === null || value === undefined) return new Error('请输入小时数');
      if (value <= 0 || value > 24) return new Error('小时数须在 0–24 之间');
      return true;
    },
    trigger: ['blur', 'change']
  }
};

const taskOptions = computed(() => taskSelectOptions(props.tasks));

/** 禁未来日期（FR-9.1）：当天 0 点时间戳 ≤ 当前时刻，明天起被禁 */
function disableFuture(ts: number): boolean {
  return ts > Date.now();
}

watch(
  () => props.show,
  v => {
    if (!v) return;
    const w = props.worklog;
    Object.assign(form, {
      taskId: w?.taskId ? String(w.taskId) : null,
      workDate: w?.workDate ?? null,
      hours: w ? Number(w.hours ?? 0) : 8,
      workType: w?.workType ?? 'dev',
      remark: w?.remark ?? ''
    });
    formRef.value?.restoreValidation();
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.worklog-form-modal'));
    return;
  }
  submitting.value = true;
  const body = {
    projectId: props.projectId,
    taskId: form.taskId,
    workDate: form.workDate,
    hours: form.hours,
    workType: form.workType,
    remark: form.remark.trim() || undefined
  };
  try {
    if (props.worklog) {
      const res = await pmSettle(() =>
        pmWorklogApi.update({ ...body, id: props.worklog?.id, version: props.worklog?.version })
      );
      if (!res.ok) {
        message.error(requestErrorText(res.error, '工时更新失败'));
        return;
      }
      message.success('工时已更新');
    } else {
      // 不走 pmSettle：需要原始 response 里的软提示 msg（>8h 负荷提示），故用 createFlat
      const { data, error, response } = await pmWorklogApi.createFlat(body);
      if (error || data === null) {
        message.error(requestErrorText(error, '记工时失败'));
        return;
      }
      const raw = response?.data as { msg?: unknown } | undefined;
      const soft = typeof raw?.msg === 'string' && raw.msg !== '操作成功' ? raw.msg : '';
      if (soft) {
        message.warning(soft);
      } else {
        message.success('工时已记录');
      }
    }
    emit('update:show', false);
    emit('saved');
  } catch (e) {
    message.error(requestErrorText(e, '记工时失败'));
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
    :title="worklog ? '编辑工时' : '记工时'"
    class="worklog-form-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="88">
      <div class="form-section">工时信息</div>
      <NFormItem label="任务" path="taskId">
        <NSelect v-model:value="form.taskId" :options="taskOptions" filterable placeholder="搜索并选择任务" />
      </NFormItem>
      <NAlert v-if="!tasks.length" type="warning" class="task-empty-alert">
        任务列表为空或加载失败，无法选择任务
        <NButton size="tiny" quaternary type="primary" @click="reloadTasks?.()">重新加载</NButton>
      </NAlert>
      <div class="form-grid">
        <NFormItem label="工作日期" path="workDate">
          <NDatePicker
            v-model:formatted-value="form.workDate"
            type="date"
            value-format="yyyy-MM-dd"
            :is-date-disabled="disableFuture"
            class="full-w"
          />
        </NFormItem>
        <NFormItem label="小时数" path="hours">
          <NInputNumber v-model:value="form.hours" :min="0" :max="24" :step="0.5" :precision="1" class="full-w">
            <template #suffix>h</template>
          </NInputNumber>
        </NFormItem>
      </div>
      <NFormItem label="工作类型">
        <NSelect v-model:value="form.workType" :options="WORK_TYPE_OPTIONS" />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          v-model:value="form.remark"
          type="textarea"
          :rows="3"
          maxlength="500"
          placeholder="工作内容说明（可选）"
        />
      </NFormItem>
      <p class="form-hint">同人同日合计不得超过 12 小时；超过 8 小时将提示工作负荷。禁记未来日期。</p>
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
.worklog-form-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.form-section {
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 16px;
}
.full-w {
  width: 100%;
}
.task-empty-alert {
  margin-bottom: 12px;
}
.form-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
