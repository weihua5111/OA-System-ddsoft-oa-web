<script setup lang="ts">
// 20261127-chenweihua：关闭迭代向导——存在未完成项时必选去向（backlog/顺延迭代），
// 否则后端拒绝；未完成数用任务树同源实时统计，不另造口径
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmIterationApi, pmTaskApi } from '@/service/api/pm';
import type { PmIteration, PmTask } from '@/types/api/pm';
import { pmCall } from '../f7Request';

const props = defineProps<{
  show: boolean;
  projectId: string;
  iteration: PmIteration | null;
  iterations: PmIteration[];
}>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const counting = ref(false);
const countError = ref(false);
const unfinishedCount = ref(0);
const submitting = ref(false);

const form = ref<{ unfinishedTarget: 'backlog' | 'iteration'; targetIterationId: string | null }>({
  unfinishedTarget: 'backlog',
  targetIterationId: null
});

/** 目标迭代候选：本项目、非当前、非关闭（与后端校验同口径） */
const targetOptions = computed(() =>
  props.iterations
    .filter(it => String(it.id) !== String(props.iteration?.id) && it.status !== 'closed')
    .map(it => ({ label: `${it.name}${it.status === 'active' ? '（进行中）' : '（规划中）'}`, value: String(it.id) }))
);

const hasUnfinished = computed(() => unfinishedCount.value > 0);

function onTargetChange(v: string | number | boolean) {
  form.value.unfinishedTarget = v === 'iteration' ? 'iteration' : 'backlog';
}

function countUnfinished(list: PmTask[]): number {
  let n = 0;
  for (const t of list) {
    const cat = t.statusCategory || 'todo';
    if (cat !== 'done' && cat !== 'closed') n += 1;
    if (t.children?.length) n += countUnfinished(t.children);
  }
  return n;
}

async function loadCount() {
  if (!props.iteration) return;
  counting.value = true;
  countError.value = false;
  try {
    const tasks = await pmCall<PmTask[]>(pmTaskApi.tree(props.projectId, props.iteration.id));
    unfinishedCount.value = countUnfinished(tasks || []);
  } catch {
    countError.value = true;
  } finally {
    counting.value = false;
  }
}

watch(
  () => props.show,
  v => {
    if (!v) return;
    form.value = { unfinishedTarget: 'backlog', targetIterationId: null };
    unfinishedCount.value = 0;
    loadCount();
  }
);

const rules: FormRules = {
  targetIterationId: {
    required: true,
    message: '请选择顺延的目标迭代',
    trigger: ['change', 'blur'],
    validator() {
      if (hasUnfinished.value && form.value.unfinishedTarget === 'iteration' && !form.value.targetIterationId) {
        return new Error('请选择顺延的目标迭代');
      }
      return true;
    }
  }
};

function close() {
  emit('update:show', false);
}

async function submit() {
  if (!props.iteration || countError.value) return;
  if (hasUnfinished.value) {
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
  }
  submitting.value = true;
  try {
    const body: Record<string, unknown> = {};
    if (hasUnfinished.value) {
      body.unfinishedTarget = form.value.unfinishedTarget;
      if (form.value.unfinishedTarget === 'iteration') {
        body.targetIterationId = form.value.targetIterationId;
      }
    }
    await pmCall(pmIterationApi.close(props.iteration.id, body));
    message.success('迭代已关闭');
    close();
    emit('done');
  } catch {
    // 错误全局已提示，保留弹窗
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
    :title="`关闭迭代：${iteration?.name || ''}`"
    class="iteration-close-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NSpin v-if="counting" class="wizard-spin" />
    <NAlert v-else-if="countError" type="error" title="未完成项统计失败">
      <NButton size="small" @click="loadCount">重试</NButton>
    </NAlert>
    <template v-else>
      <NAlert v-if="hasUnfinished" type="warning" :bordered="false" class="wizard-alert">
        该迭代还有 {{ unfinishedCount }} 个未完成项，关闭前必须指定去向，否则无法关闭。
      </NAlert>
      <NAlert v-else type="success" :bordered="false" class="wizard-alert">
        所有事项已完成，可直接关闭。关闭后迭代只读。
      </NAlert>
      <NForm v-if="hasUnfinished" ref="formRef" :model="form" :rules="rules" label-placement="top">
        <NFormItem label="未完成项去向" path="unfinishedTarget">
          <NRadioGroup :value="form.unfinishedTarget" @update:value="onTargetChange">
            <NRadio value="backlog">移回待办（backlog）</NRadio>
            <NRadio value="iteration">顺延到指定迭代</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="form.unfinishedTarget === 'iteration'" label="目标迭代" path="targetIterationId">
          <NSelect
            v-model:value="form.targetIterationId"
            :options="targetOptions"
            placeholder="选择转入的迭代"
            :disabled="!targetOptions.length"
          />
        </NFormItem>
        <div v-if="form.unfinishedTarget === 'iteration' && !targetOptions.length" class="wizard-tip">
          暂无可转入的迭代（需本项目内未关闭的其他迭代），可先新建迭代或改选移回待办。
        </div>
      </NForm>
    </template>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="submitting" :disabled="counting || countError" @click="submit">
          确认关闭
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.iteration-close-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.wizard-spin {
  display: flex;
  justify-content: center;
  padding: 32px 0;
}
.wizard-alert {
  margin-bottom: 12px;
}
.wizard-tip {
  font-size: 12px;
  color: var(--text-3);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
