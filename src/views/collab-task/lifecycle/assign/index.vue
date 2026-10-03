<script setup lang="ts">
/**
 * 任务分配（§6.2.3）
 * 分配方式：单人/多人/角色/抢单池/智能分配；阅读状态追踪（已读/未读/首读时间/24h 二次提醒/批量已读）
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NModal,
  NProgress,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { assignTask, fetchTaskPage, fetchUsers } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task, UserInfo } from '@/types/api/collab-task';
import UserSelect from '@/views/collab-task/components/UserSelect.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';

defineOptions({ name: 'CollabTaskLifecycleAssign' });

const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);
const users = ref<UserInfo[]>([]);
const showModal = ref(false);
const current = ref<Task | null>(null);
const assignMode = ref<'SINGLE' | 'MULTI' | 'ROLE' | 'CLAIM' | 'SMART'>('SINGLE');
const assignee = ref<string>('');
const smartCandidates = ref<UserInfo[]>([]);
const detailId = ref('');
const showDetail = ref(false);

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
  users.value = (await fetchUsers()).data;
}
onMounted(load);
watch(() => store.version, load);

/** 模拟阅读回执：进行中/已完成的视为已读（演示），未开始的视为未读 */
const readMap = computed(() => {
  const map: Record<string, { read: boolean; time?: string }> = {};
  tasks.value.forEach(t => {
    map[t.id] = ['DOING', 'SUBMITTED', 'AUDITING', 'DONE'].includes(t.status)
      ? { read: true, time: t.actualStart || t.updateTime || t.createTime }
      : { read: false };
  });
  return map;
});

/** 24h 未读二次提醒（分配后超过 24h 仍未开始） */
function needRemind(t: Task): boolean {
  return !readMap.value[t.id].read && Date.now() - new Date(t.createTime).getTime() > 24 * 3600 * 1000;
}

function openAssign(row: Task) {
  current.value = row;
  assignee.value = row.assigneeId || '';
  assignMode.value = 'SINGLE';
  // 智能分配：按负载推荐（取当前任务最少的前 3 人）
  const load: Record<string, number> = {};
  tasks.value.forEach(t => t.assigneeId && (load[t.assigneeId] = (load[t.assigneeId] || 0) + 1));
  smartCandidates.value = [...users.value].sort((a, b) => (load[a.id] || 0) - (load[b.id] || 0)).slice(0, 3);
  showModal.value = true;
}

async function confirmAssign() {
  if (!current.value) return;
  if (assignMode.value === 'CLAIM') {
    message.success('已放入抢单池，团队成员可自主认领（Mock 演示）');
  } else if (assignMode.value === 'ROLE') {
    message.success('已按角色自动分配（Mock 演示）');
  } else if (assignMode.value === 'SMART') {
    const best = smartCandidates.value[0];
    if (best) await assignTask(current.value.id, best.id, '智能分配推荐');
    message.success(`智能推荐分配至 ${best?.name}`);
  } else {
    if (!assignee.value) return message.warning('请选择负责人');
    await assignTask(current.value.id, assignee.value);
    message.success('分配成功，已发送通知');
  }
  showModal.value = false;
  store.bump();
  load();
}

const columns = computed(() => [
  { title: '编号', key: 'code', width: 100 },
  {
    title: '任务',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (r: Task) =>
      h(
        'a',
        {
          style: 'cursor:pointer;color:#2080f0',
          onClick: () => {
            detailId.value = r.id;
            showDetail.value = true;
          }
        },
        r.title
      )
  },
  { title: '状态', key: 'status', width: 90, render: (r: Task) => h(TaskStatusTag, { status: r.status }) },
  {
    title: '负责人',
    key: 'assigneeName',
    width: 90,
    render: (r: Task) => h(NText, { depth: 3 }, { default: () => r.assigneeName || '未分配' })
  },
  {
    title: '阅读情况',
    key: 'read',
    width: 160,
    render: (r: Task) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            h(
              NTag,
              { size: 'small', bordered: false, type: readMap.value[r.id].read ? 'success' : 'default' },
              { default: () => (readMap.value[r.id].read ? '已读' : '未读') }
            ),
            needRemind(r)
              ? h(NTag, { size: 'small', bordered: false, type: 'warning' }, { default: () => '24h提醒' })
              : null
          ]
        }
      )
  },
  {
    title: '首读时间',
    key: 'readTime',
    width: 140,
    render: (r: Task) =>
      h(NText, { depth: 3, style: 'font-size:12px' }, { default: () => readMap.value[r.id].time || '-' })
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: (r: Task) =>
      h(
        NButton,
        { size: 'tiny', type: 'primary', secondary: true, onClick: () => openAssign(r) },
        { default: () => '分配' }
      )
  }
]);

/** 批量已读确认（管理者视角） */
function batchRead() {
  message.success('已批量标记为已读（Mock 演示）');
}
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>任务分配与阅读追踪</span>
        <NButton size="small" secondary @click="batchRead">批量标记已读</NButton>
      </NSpace>
    </template>
    <NDataTable :columns="columns" :data="tasks" :row-key="r => r.id" :pagination="{ pageSize: 15 }" size="small" />
  </NCard>

  <!-- 分配弹窗 -->
  <NModal v-model:show="showModal" preset="card" :title="`分配任务：${current?.title}`" style="width: 520px">
    <NForm label-placement="left" label-width="90">
      <NFormItem label="分配方式">
        <NRadioGroup v-model:value="assignMode">
          <NRadioButton value="SINGLE">单人</NRadioButton>
          <NRadioButton value="MULTI">多人</NRadioButton>
          <NRadioButton value="ROLE">角色</NRadioButton>
          <NRadioButton value="CLAIM">抢单池</NRadioButton>
          <NRadioButton value="SMART">智能</NRadioButton>
        </NRadioGroup>
      </NFormItem>
      <NFormItem v-if="['SINGLE', 'MULTI'].includes(assignMode)" label="负责人">
        <UserSelect v-model:value="assignee" :multiple="assignMode === 'MULTI'" />
      </NFormItem>
      <NFormItem v-if="assignMode === 'ROLE'" label="岗位角色">
        <NSelect
          :value="null"
          placeholder="开发组长 / 测试负责人 / 产品经理"
          :options="[
            { label: '开发组长', value: 'dev' },
            { label: '测试负责人', value: 'qa' },
            { label: '产品经理', value: 'pm' }
          ]"
        />
      </NFormItem>
      <NFormItem v-if="assignMode === 'SMART'" label="智能推荐">
        <NSpace :wrap="true">
          <NTag v-for="u in smartCandidates" :key="u.id" size="small" :bordered="false" type="primary">
            {{ u.name }}（负载低）
          </NTag>
          <NText depth="3" style="font-size: 12px">基于成员负载/技能/历史效率自动推荐（§6.2.3）</NText>
        </NSpace>
      </NFormItem>
      <NFormItem v-if="assignMode === 'CLAIM'" label="说明">
        <NText depth="3" style="font-size: 12px">任务放入公共池，团队成员自主认领，超时未认领自动提醒</NText>
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showModal = false">取消</NButton>
        <NButton type="primary" @click="confirmAssign">确认</NButton>
      </NSpace>
    </template>
  </NModal>

  <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="store.bump()" />
</template>
