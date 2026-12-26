<script setup lang="ts">
/**
 * 提交审计与任务验收（§6.2.5）
 * - 提交审计：执行人提交完成申请（交付说明+交付物），系统自动校验（前置完成+必填交付物齐全）；
 * - 验收：单人/会签/逐级，通过/驳回(原因)，驳回退回进行中；验收历史与多维评分留痕。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  fetchAcceptances,
  fetchDependencies,
  fetchTaskPage,
  submitAcceptance,
  submitTask,
  submitTaskForAccept
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { AcceptMethod, Acceptance, Dependency, Task } from '@/types/api/collab-task';
import { ACCEPT_METHOD_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import { usePerms } from '@/views/collab-task/composables/usePerms';

defineOptions({ name: 'CollabTaskLifecycleAudit' });

const store = useCollabTaskStore();
const message = useMessage();
const { can } = usePerms();
const tasks = ref<Task[]>([]);
const deps = ref<Dependency[]>([]);
const showAudit = ref(false);
const current = ref<Task | null>(null);
/** 弹窗模式：audit=提交审计（进行中/待提交）；accept=任务验收（待验收） */
const modalMode = ref<'audit' | 'accept'>('audit');
const selected = ref<Task | null>(null);
const histories = ref<Acceptance[]>([]);

/** 审计表单 */
const deliverNote = ref('');
const deliverables = ref<string[]>([]);
const newDeliverable = ref('');
/** 验收表单 */
const acceptForm = ref({
  method: 'SINGLE' as AcceptMethod,
  result: 'PASS' as 'PASS' | 'REJECT',
  rejectReason: '',
  scores: { quality: 90, timeliness: 90, cost: 90, total: 0 },
  comment: ''
});

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
  deps.value = (await fetchDependencies()).data;
}
onMounted(load);
watch(() => store.version, load);

/** 系统自动校验：前置任务全部完成 + 必填交付物齐全（§6.2.5） */
const checkResult = computed(() => {
  if (!current.value) return { pass: false, errors: [] as string[] };
  const errors: string[] = [];
  const preds = deps.value.filter(d => d.taskId === current.value!.id);
  const unfinished = preds.filter(p => !['DONE'].includes(tasks.value.find(t => t.id === p.targetId)?.status || ''));
  if (unfinished.length) errors.push(`存在 ${unfinished.length} 个前置任务未完成`);
  if (!deliverables.value.length) errors.push('必填交付物清单为空');
  return { pass: !errors.length, errors };
});

function refresh() {
  store.bump();
  load();
}

/** 仅「进行中 / 待提交」任务可提交审计；其余状态不给入口，避免触发后端非法流转报错 */
function openAudit(row: Task) {
  if (row.status !== 'DOING' && row.status !== 'SUBMITTED') {
    message.warning(`「${TASK_STATUS_LABEL[row.status]}」任务无需提交审计`);
    return;
  }
  modalMode.value = 'audit';
  current.value = row;
  deliverNote.value = '';
  deliverables.value = [];
  newDeliverable.value = '';
  showAudit.value = true;
}

function addDeliverable() {
  if (newDeliverable.value.trim()) {
    deliverables.value.push(newDeliverable.value.trim());
    newDeliverable.value = '';
  }
}

/**
 * 提交完成申请：校验通过则进入待验收。
 * 后端状态机「进行中」不能直跳「待验收」，必须 进行中 → 待提交 → 待验收：
 * DOING 走 /oa/task/submit 再走 /oa/task/accept-submit；SUBMITTED 直接走 /oa/task/accept-submit。
 */
async function submitAudit() {
  if (!can('task:audit')) {
    message.warning('无相应操作权限');
    return;
  }
  const task = current.value;
  if (!task) return;
  if (task.status !== 'DOING' && task.status !== 'SUBMITTED') {
    message.warning(`「${TASK_STATUS_LABEL[task.status]}」任务无需重复提交`);
    return;
  }
  if (!checkResult.value.pass) {
    message.warning(checkResult.value.errors.join('；'));
    return;
  }
  try {
    if (task.status === 'DOING') await submitTask(task.id);
    await submitTaskForAccept(task.id);
  } catch {
    // 失败原因已由全局拦截器提示；刷新列表同步实际状态（如第一步已成功、任务已到待提交）
    refresh();
    return;
  }
  message.success('提交成功，任务进入「待验收」');
  showAudit.value = false;
  refresh();
}

/** 仅「待验收」任务可验收 */
function openAccept(row: Task) {
  if (row.status !== 'AUDITING') {
    message.warning('仅待验收任务可进行验收');
    return;
  }
  modalMode.value = 'accept';
  current.value = row;
  acceptForm.value = {
    method: 'SINGLE',
    result: 'PASS',
    rejectReason: '',
    scores: { quality: 90, timeliness: 90, cost: 90, total: 0 },
    comment: ''
  };
  showAudit.value = true;
}

async function confirmAccept() {
  if (!can('task:accept')) {
    message.warning('无相应操作权限');
    return;
  }
  const task = current.value;
  if (!task) return;
  if (task.status !== 'AUDITING') {
    message.warning('仅待验收任务可进行验收');
    return;
  }
  if (acceptForm.value.result === 'REJECT' && !acceptForm.value.rejectReason.trim()) {
    message.warning('驳回必须填写原因');
    return;
  }
  const s = acceptForm.value.scores;
  s.total = Math.round((s.quality + s.timeliness + s.cost) / 3);
  try {
    await submitAcceptance(task.id, {
      method: acceptForm.value.method,
      result: acceptForm.value.result,
      rejectReason: acceptForm.value.result === 'REJECT' ? acceptForm.value.rejectReason : undefined,
      items: [{ name: '验收标准清单', passed: acceptForm.value.result === 'PASS' }],
      scores: s,
      comment: acceptForm.value.comment
    });
  } catch {
    // 失败原因已由全局拦截器提示，刷新同步最新状态
    refresh();
    return;
  }
  message.success(acceptForm.value.result === 'PASS' ? '验收通过，任务已完成' : '已驳回，任务退回进行中');
  showAudit.value = false;
  refresh();
}

async function selectTask(row: Task) {
  selected.value = row;
  histories.value = (await fetchAcceptances(row.id)).data;
}

const columns = computed(() => [
  { title: '编号', key: 'code', width: 100 },
  {
    title: '任务',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (r: Task) => h('a', { style: 'cursor:pointer;color:#2080f0', onClick: () => selectTask(r) }, r.title)
  },
  { title: '状态', key: 'status', width: 100, render: (r: Task) => h(TaskStatusTag, { status: r.status }) },
  { title: '负责人', key: 'assigneeName', width: 90 },
  {
    title: '操作',
    key: 'actions',
    width: 170,
    fixed: 'right' as const,
    render: (r: Task) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            r.status === 'DOING' || r.status === 'SUBMITTED'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'primary', secondary: true, onClick: () => openAudit(r) },
                  { default: () => '提交审计' }
                )
              : null,
            r.status === 'AUDITING'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'success', secondary: true, onClick: () => openAccept(r) },
                  { default: () => '验收' }
                )
              : null
          ]
        }
      )
  }
]);
</script>

<template>
  <NGrid :cols="2" :x-gap="12">
    <NGi>
      <NCard size="small" :bordered="true" title="提交与验收列表">
        <NDataTable
          :columns="columns"
          :data="tasks"
          :row-key="r => r.id"
          :pagination="{ pageSize: 12 }"
          size="small"
          @update:row-key="selectTask"
        />
      </NCard>
    </NGi>
    <NGi>
      <NCard size="small" :bordered="true" title="验收轨迹（历史留痕）">
        <NEmpty v-if="!selected && !histories.length" description="点击左侧任务查看验收历史" />
        <template v-if="selected">
          <NText strong>{{ selected.title }}</NText>
          <NEmpty v-if="!histories.length" description="暂无验收记录" size="small" style="margin-top: 12px" />
          <div
            v-for="a in histories"
            :key="a.id"
            style="border: 1px solid var(--line-color, #f0f0f0); border-radius: 8px; padding: 10px; margin-top: 8px"
          >
            <NSpace align="center" :size="8">
              <NTag
                :type="a.result === 'PASS' ? 'success' : a.result === 'REJECT' ? 'error' : 'warning'"
                size="small"
                :bordered="false"
              >
                {{ a.result === 'PASS' ? '通过' : a.result === 'REJECT' ? '驳回' : '待验收' }}
              </NTag>
              <NTag size="small" :bordered="false">
                {{ ACCEPT_METHOD_LABEL[a.method] }}
              </NTag>
              <NText depth="3" style="font-size: 12px">{{ a.acceptorName }} {{ a.acceptTime }}</NText>
            </NSpace>
            <div v-if="a.rejectReason" style="color: #d03050; font-size: 13px; margin-top: 6px">
              驳回原因：{{ a.rejectReason }}
            </div>
            <div v-if="a.comment" style="color: #666; font-size: 13px; margin-top: 4px">评语：{{ a.comment }}</div>
            <div style="margin-top: 6px; font-size: 12px; color: #999">
              质量 {{ a.scores.quality }} ｜ 时效 {{ a.scores.timeliness }} ｜ 成本 {{ a.scores.cost }} ｜ 综合
              {{ a.scores.total }}
            </div>
            <div v-if="a.items?.length" style="margin-top: 6px; font-size: 12px">
              <NTag
                v-for="it in a.items"
                :key="it.name"
                size="tiny"
                :bordered="false"
                :type="it.passed ? 'success' : 'error'"
                style="margin-right: 6px"
              >
                {{ it.name }} {{ it.passed ? '✓' : '✗' }}
              </NTag>
            </div>
          </div>
        </template>
      </NCard>
    </NGi>
  </NGrid>

  <!-- 提交审计 / 验收弹窗 -->
  <NModal
    v-model:show="showAudit"
    preset="card"
    :title="`${modalMode === 'accept' ? '任务验收' : '提交审计'}：${current?.title}`"
    style="width: 560px"
  >
    <template v-if="modalMode === 'accept'">
      <NForm label-placement="left" label-width="90">
        <NFormItem label="验收方式">
          <NSelect
            v-model:value="acceptForm.method"
            :options="Object.entries(ACCEPT_METHOD_LABEL).map(([v, l]) => ({ label: l, value: v }))"
          />
        </NFormItem>
        <NFormItem label="结果">
          <NSelect
            v-model:value="acceptForm.result"
            :options="[
              { label: '通过', value: 'PASS' },
              { label: '驳回', value: 'REJECT' }
            ]"
          />
        </NFormItem>
        <NFormItem v-if="acceptForm.result === 'REJECT'" label="驳回原因" required>
          <NInput
            v-model:value="acceptForm.rejectReason"
            type="textarea"
            :rows="2"
            placeholder="驳回后任务退回进行中"
          />
        </NFormItem>
        <NFormItem label="质量评分">
          <NInputNumber v-model:value="acceptForm.scores.quality" :min="0" :max="100" />
        </NFormItem>
        <NFormItem label="时效评分">
          <NInputNumber v-model:value="acceptForm.scores.timeliness" :min="0" :max="100" />
        </NFormItem>
        <NFormItem label="成本评分">
          <NInputNumber v-model:value="acceptForm.scores.cost" :min="0" :max="100" />
        </NFormItem>
        <NFormItem label="评语">
          <NInput v-model:value="acceptForm.comment" type="textarea" :rows="2" placeholder="验收评价" />
        </NFormItem>
      </NForm>
    </template>
    <template v-else>
      <NText depth="3" style="display: block; font-size: 12px; margin-bottom: 12px">
        {{
          current?.status === 'DOING'
            ? '当前「进行中」：提交后将依次流转 进行中 → 待提交 → 待验收'
            : '当前「待提交」：提交后进入「待验收」'
        }}
      </NText>
      <NForm label-placement="left" label-width="90">
        <NFormItem label="交付说明">
          <NInput v-model:value="deliverNote" type="textarea" :rows="3" placeholder="交付内容与说明" />
        </NFormItem>
        <NFormItem label="交付物">
          <NSpace>
            <NInput
              v-model:value="newDeliverable"
              placeholder="交付物名称"
              style="width: 260px"
              @keyup.enter="addDeliverable"
            />
            <NButton size="small" @click="addDeliverable">添加</NButton>
          </NSpace>
        </NFormItem>
        <NFormItem label="已添加">
          <div>
            <NTag
              v-for="d in deliverables"
              :key="d"
              size="small"
              :bordered="false"
              type="success"
              style="margin-right: 6px"
            >
              {{ d }}
            </NTag>
            <NText v-if="!deliverables.length" depth="3" style="font-size: 12px">（必填，否则自动校验不通过）</NText>
          </div>
        </NFormItem>
        <NDivider />
        <div style="font-size: 13px">
          <div style="margin-bottom: 6px"><b>系统自动校验：</b></div>
          <div v-for="e in checkResult.errors" :key="e" style="color: #d03050">✗ {{ e }}</div>
          <div v-if="checkResult.pass" style="color: #18a058">✓ 全部校验通过，可提交</div>
        </div>
      </NForm>
    </template>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showAudit = false">取消</NButton>
        <template v-if="modalMode === 'accept'">
          <NButton v-if="can('task:accept')" type="primary" @click="confirmAccept">确认验收</NButton>
        </template>
        <template v-else>
          <NButton v-if="can('task:audit')" type="primary" @click="submitAudit">提交申请</NButton>
        </template>
      </NSpace>
    </template>
  </NModal>
</template>
