<script setup lang="ts">
// 20261220-chenweihua：问题管理新建/编辑弹框（根因、临时措施、永久修复、已知错误、关联事件单）。
// 依赖：naive-ui、demo/itsm-demo。被依赖：itsm.vue。
// 约束：标题 / 负责人必填；新增由父页写回 itsmDemo.problems；后台态由父页拦截打开。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { ItsmProblem, ItsmTicket, TicketLevel } from '../demo/itsm-demo';

const props = defineProps<{
  show: boolean;
  problem: ItsmProblem | null;
  tickets: ItsmTicket[];
  nowText: string;
}>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', payload: ItsmProblem): void;
  (e: 'toKb', payload: ItsmProblem): void;
}>();
defineOptions({ name: 'ProblemModal' });

const message = useMessage();
const modalStyle = { width: '660px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const LEVELS: TicketLevel[] = ['高', '中', '低'];
const STATUSES: ItsmProblem['status'][] = ['分析中', '已定位', '已解决'];

const form = reactive({
  title: '',
  priority: '中' as TicketLevel,
  status: '分析中' as ItsmProblem['status'],
  owner: '',
  rootCause: '',
  workaround: '',
  permanentFix: '',
  knownError: false,
  targetDate: '',
  relatedTicketNos: [] as string[]
});

const ticketOptions = computed(() =>
  props.tickets.map(t => ({ label: `${t.ticketNo} · ${t.title}`, value: t.ticketNo }))
);

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    const p: Partial<ItsmProblem> = props.problem ?? {};
    Object.assign(form, {
      title: p.title ?? '',
      priority: p.priority ?? '中',
      status: p.status ?? '分析中',
      owner: p.owner ?? '',
      rootCause: p.rootCause ?? '',
      workaround: p.workaround ?? '',
      permanentFix: p.permanentFix ?? '',
      knownError: p.knownError ?? false,
      targetDate: p.targetDate ?? '',
      relatedTicketNos: [...(p.relatedTicketNos ?? [])]
    });
  }
);

function buildPayload(): ItsmProblem | null {
  if (!form.title.trim()) {
    message.warning('请填写问题标题');
    return null;
  }
  if (!form.owner.trim()) {
    message.warning('请填写问题负责人');
    return null;
  }
  if (form.status !== '分析中' && !form.rootCause.trim()) {
    message.warning('状态推进到「已定位 / 已解决」前需填写根因');
    return null;
  }
  const day = props.nowText.slice(0, 12).replace(/[- :]/g, '').slice(0, 8);
  const seq = form.relatedTicketNos.length + 1;
  const base = props.problem;
  return {
    id: base?.id ?? `PB${Date.now()}`,
    problemNo: base?.problemNo ?? `PRB-${day}-${String(seq).padStart(3, '0')}`,
    title: form.title.trim(),
    status: form.status,
    owner: form.owner.trim(),
    rootCause: form.rootCause.trim(),
    workaround: form.workaround.trim(),
    createdAt: base?.createdAt ?? props.nowText,
    relatedTicketNos: [...form.relatedTicketNos],
    priority: form.priority,
    knownError: form.knownError,
    permanentFix: form.permanentFix.trim(),
    updatedAt: props.nowText,
    targetDate: form.targetDate.trim()
  };
}

function submit(): void {
  const payload = buildPayload();
  if (!payload) return;
  emit('submit', payload);
  showProxy.value = false;
}

function toKb(): void {
  const payload = buildPayload();
  if (!payload) return;
  if (!payload.rootCause) {
    message.warning('请先填写根因，再生成知识草稿');
    return;
  }
  emit('toKb', payload);
  showProxy.value = false;
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="problem ? '编辑问题单' : '新建问题单'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <NFormItem label="问题标题" required>
        <NInput v-model:value="form.title" maxlength="60" placeholder="描述重复故障或需根因分析的问题" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="优先级" class="form-col">
          <NSelect v-model:value="form.priority" :options="LEVELS.map(v => ({ label: v, value: v }))" />
        </NFormItem>
        <NFormItem label="状态" class="form-col">
          <NSelect v-model:value="form.status" :options="STATUSES.map(v => ({ label: v, value: v }))" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="负责人" class="form-col" required>
          <NInput v-model:value="form.owner" placeholder="根因分析责任人" />
        </NFormItem>
        <NFormItem label="目标解决日" class="form-col">
          <NInput v-model:value="form.targetDate" placeholder="YYYY-MM-DD" />
        </NFormItem>
      </div>
      <NFormItem label="关联事件单">
        <NSelect
          v-model:value="form.relatedTicketNos"
          multiple
          filterable
          :options="ticketOptions"
          placeholder="选择引发该问题的工单"
        />
      </NFormItem>
      <NFormItem label="根因分析">
        <NInput
          v-model:value="form.rootCause"
          type="textarea"
          :rows="2"
          maxlength="300"
          show-count
          placeholder="技术根因；状态推进到已定位前必填"
        />
      </NFormItem>
      <NFormItem label="临时措施">
        <NInput v-model:value="form.workaround" type="textarea" :rows="2" placeholder="规避方案或临时恢复手段" />
      </NFormItem>
      <NFormItem label="永久修复">
        <NInput v-model:value="form.permanentFix" type="textarea" :rows="2" placeholder="永久修复方案与验证方式" />
      </NFormItem>
      <NFormItem label="已知错误">
        <div class="known-row">
          <NSwitch v-model:value="form.knownError" size="small" />
          <span>标记为已知错误（Known Error），可在知识库中复用临时措施</span>
        </div>
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="space-between" :wrap="true">
        <NButton size="small" secondary :disabled="!form.rootCause.trim()" @click="toKb">生成知识草稿</NButton>
        <NSpace>
          <NButton size="small" @click="showProxy = false">取消</NButton>
          <NButton size="small" type="primary" @click="submit">保存问题单</NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}
.form-col {
  flex: 1 1 0;
  min-width: 0;
}
.known-row {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;
  color: var(--text-2);
}
</style>
