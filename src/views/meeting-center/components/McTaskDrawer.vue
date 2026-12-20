<script setup lang="ts">
// 20261218-chenweihua：会议任务新建弹层（内嵌在会议详情/会议任务页，不再跳转系统任务页面）。
// 依赖：demo/store（saveTask/db）、demo/data（people/CURRENT_USER）、naive-ui；已登录时调系统 createTask 关联会议。
// 被依赖：detail.vue、task.vue。约束：会议模块演示态写 demo store；登录态同时以 bizType=meeting 同步系统任务中心，
//       复用系统任务接口而不是另造任务体系；不用 useMessage（会议中心外壳无 NMessageProvider），提示统一走 pushToast。
import { computed, ref, watch } from 'vue';
import { NButton, NDatePicker, NInput, NModal, NSelect } from 'naive-ui';
import { createTask } from '@/service/api/collab-task';
import { useAuthStore } from '@/store/modules/auth';
import { CURRENT_USER, TODAY, people } from '../demo/data';
import { db, pushToast, saveTask } from '../demo/source';
import type { MeetingTask } from '../demo/types';
import McUserPicker from './McUserPicker.vue';

const props = defineProps<{
  show: boolean;
  /** 固定关联会议（详情页传入）；不传则在弹层内选择会议 */
  meetingId?: string;
  presetTitle?: string;
  presetDue?: string;
}>();

const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved', task: MeetingTask): void }>();

defineOptions({ name: 'McTaskDrawer' });

const authStore = useAuthStore();

const selectableMeetings = computed(() => db.meetings.filter(m => m.status !== 'cancelled' && m.status !== 'archived'));
const meetingOptions = computed(() =>
  selectableMeetings.value.map(m => ({ label: `${m.title} · ${m.date} ${m.start}`, value: m.id }))
);

const targetId = ref('');
const title = ref('');
const assignee = ref(CURRENT_USER.name);
const dept = ref(CURRENT_USER.dept);
const due = ref<string | null>(TODAY);
const priority = ref<MeetingTask['priority']>('medium');
const status = ref<MeetingTask['status']>('todo');
const source = ref('会议交办');
const description = ref('');

const targetMeeting = computed(() => db.meetings.find(m => m.id === targetId.value));

const priorityOptions = [
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' }
];
const statusOptions = [
  { label: '待办', value: 'todo' },
  { label: '进行中', value: 'doing' }
];
const sourceOptions = ['会议交办', '议题结论', '会议纪要', '手动交办'].map(v => ({ label: v, value: v }));

function defaultMeetingId(): string {
  const list = selectableMeetings.value;
  if (props.meetingId && list.some(m => m.id === props.meetingId)) return props.meetingId;
  return (list.find(m => m.status === 'ongoing') || list.find(m => m.status === 'published') || list[0])?.id || '';
}

function fillForMeeting(meetingId: string, keepTitle: boolean): void {
  const m = db.meetings.find(x => x.id === meetingId);
  if (!m) return;
  if (!keepTitle || !title.value.trim()) title.value = props.presetTitle || `【${m.title}】会议任务`;
  if (!props.presetDue) due.value = m.date;
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    targetId.value = defaultMeetingId();
    title.value = props.presetTitle || '';
    assignee.value = CURRENT_USER.name;
    dept.value = CURRENT_USER.dept;
    due.value = props.presetDue || null;
    priority.value = 'medium';
    status.value = 'todo';
    source.value = '会议交办';
    description.value = '';
    fillForMeeting(targetId.value, true);
  },
  { immediate: true }
);

function onMeetingChange(id: string): void {
  targetId.value = id;
  // 未固定会议时切换会议，标题/截止日跟随新会议（用户改过的标题不覆盖）
  const m = db.meetings.find(x => x.id === id);
  if (!m) return;
  if (!title.value.trim() || /^【.*】会议任务$/.test(title.value)) {
    title.value = `【${m.title}】会议任务`;
  }
  if (!props.presetDue) due.value = m.date;
}

function onAssigneePicked(users: { name: string; dept?: string }[]): void {
  const u = users[0];
  assignee.value = u?.name || '';
  const p = u?.dept ? u : people.find(x => x.name === assignee.value);
  if (p?.dept) dept.value = p.dept;
}

async function submit(): Promise<void> {
  const m = targetMeeting.value;
  if (!m) {
    pushToast('warning', '请选择关联会议');
    return;
  }
  if (!title.value.trim()) {
    pushToast('warning', '请填写任务标题');
    return;
  }
  const task = await saveTask(m.id, {
    title: title.value.trim(),
    assignee: assignee.value || '未指定',
    dept: dept.value,
    due: due.value || m.date,
    priority: priority.value,
    status: status.value,
    source: source.value,
    description: description.value
  });
  if (!task) {
    pushToast('error', '创建失败：关联会议不存在');
    return;
  }
  emit('saved', task);
  emit('update:show', false);

  // 已登录（真实环境）：同时写入系统任务中心，关联业务=会议；失败不回滚会议内任务
  if (authStore.isLogin) {
    createTask({
      title: task.title,
      description: task.description,
      bizType: 'meeting',
      bizId: m.id,
      bizName: m.title,
      planStart: task.due,
      planEnd: task.due,
      priority: task.priority === 'high' ? 3 : task.priority === 'low' ? 1 : 2,
      status: task.status === 'doing' ? 'DOING' : 'TODO',
      type: '会议'
    })
      .then(res => {
        if (!res?.data?.id) throw new Error('sync failed');
        pushToast('info', '已同步到系统任务中心（关联会议）');
      })
      .catch(() => pushToast('warning', '系统任务中心同步失败，会议任务已创建'));
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="新建会议任务"
    :bordered="false"
    style="width: 620px; max-width: 94vw"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <div class="mc-modal task-form">
      <div v-if="!meetingId" class="tf-row">
        <label class="tf-label">关联会议</label>
        <NSelect
          size="small"
          filterable
          :value="targetId || null"
          :options="meetingOptions"
          placeholder="选择要关联的会议"
          @update:value="onMeetingChange"
        />
      </div>
      <div v-else class="tf-linked">
        <span class="tf-linked-label">关联会议</span>
        <strong>{{ targetMeeting?.title || '—' }}</strong>
        <span class="tf-linked-meta">
          {{ targetMeeting?.date }} {{ targetMeeting?.start }}-{{ targetMeeting?.end }}
        </span>
      </div>

      <div class="tf-row">
        <label class="tf-label">
          任务标题
          <i>*</i>
        </label>
        <NInput v-model:value="title" size="small" placeholder="例如：【Q4 路线图评审会】补充专项复盘报告" />
      </div>

      <div class="tf-grid">
        <div class="tf-row">
          <label class="tf-label">负责人</label>
          <McUserPicker :model-value="assignee" placeholder="选择负责人" @pick="onAssigneePicked" />
        </div>
        <div class="tf-row">
          <label class="tf-label">所属部门</label>
          <NInput v-model:value="dept" size="small" placeholder="部门" />
        </div>
        <div class="tf-row">
          <label class="tf-label">截止日期</label>
          <NDatePicker
            v-model:formatted-value="due"
            value-format="yyyy-MM-dd"
            type="date"
            size="small"
            style="width: 100%"
          />
        </div>
        <div class="tf-row">
          <label class="tf-label">优先级</label>
          <NSelect v-model:value="priority" size="small" :options="priorityOptions" />
        </div>
        <div class="tf-row">
          <label class="tf-label">初始状态</label>
          <NSelect v-model:value="status" size="small" :options="statusOptions" />
        </div>
        <div class="tf-row">
          <label class="tf-label">任务来源</label>
          <NSelect v-model:value="source" size="small" :options="sourceOptions" />
        </div>
      </div>

      <div class="tf-row">
        <label class="tf-label">任务内容</label>
        <NInput
          v-model:value="description"
          type="textarea"
          :rows="3"
          placeholder="交付物、验收标准或补充说明（可选）"
        />
      </div>
      <p class="tf-note">
        {{
          authStore.isLogin
            ? '保存后将写入会议任务并同步到系统任务中心（关联业务：会议）。'
            : '演示环境：任务写入会议模块本地演示数据；正式版将同步到系统任务中心并关联本会议。'
        }}
      </p>
    </div>

    <template #footer>
      <div class="tf-foot">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">创建任务</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
/* NModal 挂到 body，主题别名在弹层内重新挂载，避免 --mc-* 丢失 */
.mc-modal {
  --mc-primary: rgb(var(--primary-color));
  --mc-primary-soft: rgb(var(--primary-color) / 0.12);
  --mc-surface: rgb(var(--container-bg-color));
  --mc-text: rgb(var(--base-text-color));
  --mc-muted: rgb(var(--base-text-color) / 0.72);
  --mc-faint: rgb(var(--base-text-color) / 0.42);
  --mc-border: rgb(var(--base-text-color) / 0.12);
  --mc-border-soft: rgb(var(--base-text-color) / 0.08);
  --mc-hover: rgb(var(--base-text-color) / 0.045);
}
.task-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tf-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.tf-label {
  font-size: 12px;
  color: var(--mc-muted);
}
.tf-label i {
  color: var(--mc-error, rgb(var(--error-color)));
  font-style: normal;
}
.tf-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.tf-linked {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 8px;
  background: var(--mc-primary-soft);
  font-size: 12px;
}
.tf-linked-label {
  color: var(--mc-muted);
}
.tf-linked strong {
  color: var(--mc-text);
  font-weight: 600;
}
.tf-linked-meta {
  color: var(--mc-muted);
  font-size: 11px;
}
.tf-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
  color: var(--mc-faint);
}
.tf-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
