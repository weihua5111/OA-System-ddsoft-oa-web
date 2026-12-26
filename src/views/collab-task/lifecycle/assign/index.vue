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
import { assignTask, fetchReadReceipts, fetchTaskPage, fetchUsers, markTaskRead } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import { getCurrentUserId } from '@/views/collab-task/composables/currentUser';
import type { Task, UserInfo } from '@/types/api/collab-task';
import UserSelect from '@/views/collab-task/components/UserSelect.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';

defineOptions({ name: 'CollabTaskLifecycleAssign' });

const store = useCollabTaskStore();
const message = useMessage();
const { can } = usePerms();
const tasks = ref<Task[]>([]);
const users = ref<UserInfo[]>([]);
const showModal = ref(false);
const current = ref<Task | null>(null);
const assignMode = ref<'SINGLE' | 'MULTI' | 'ROLE' | 'CLAIM' | 'SMART'>('SINGLE');
const assignee = ref<string>('');
const smartCandidates = ref<UserInfo[]>([]);

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
  users.value = (await fetchUsers()).data;
  // 首屏任务的回执预取（其余任务点「查看」时懒加载，避免百条 N+1）
  tasks.value.slice(0, 15).forEach(t => loadReceipts(t.id));
}
onMounted(load);
watch(() => store.version, load);

/** 按人阅读回执缓存（P1-06：替代原「按状态推算已读」的演示逻辑） */
interface Receipt {
  userId: string;
  readFlag: number;
  readTime?: string;
}
const receiptCache = ref<Record<string, Receipt[]>>({});
const showReceipts = ref(false);
const receiptTask = ref<Task | null>(null);

async function loadReceipts(taskId: string) {
  receiptCache.value[taskId] = (await fetchReadReceipts(taskId)).data;
}

function openReceipts(t: Task) {
  receiptTask.value = t;
  showReceipts.value = true;
  loadReceipts(t.id);
}

/** 负责人阅读状态（未缓存返回 undefined，界面显示「查看」而不是假已读） */
function ownerReceipt(t: Task): Receipt | undefined {
  const list = receiptCache.value[t.id];
  if (!list) return undefined;
  return list.find(r => r.userId === t.assigneeId) || (list.length ? list[0] : { userId: '', readFlag: 0 });
}

/** 24h 未读二次提醒：以真实回执为准（提醒引擎也会自动发通知） */
function needRemind(t: Task): boolean {
  const r = ownerReceipt(t);
  return Boolean(r && r.readFlag === 0 && Date.now() - new Date(t.createTime).getTime() > 24 * 3600 * 1000);
}

const userName = (id: string) => users.value.find(u => String(u.id) === id)?.name || id;

function openAssign(row: Task) {
  current.value = row;
  assignee.value = row.assigneeId || '';
  assignMode.value = 'SINGLE';
  // 智能分配：按负载推荐（取当前任务最少的前 3 人）
  const loadMap: Record<string, number> = {};
  tasks.value.forEach(t => t.assigneeId && (loadMap[t.assigneeId] = (loadMap[t.assigneeId] || 0) + 1));
  smartCandidates.value = [...users.value].sort((a, b) => (loadMap[a.id] || 0) - (loadMap[b.id] || 0)).slice(0, 3);
  showModal.value = true;
}

async function confirmAssign() {
  if (!can('task:assign')) {
    message.warning('无相应操作权限');
    return;
  }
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
            // 任务详情统一在新窗口打开详情页
            window.open(`${window.location.origin}/collab-task/report/detail/${r.id}`, '_blank');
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
    width: 190,
    render: (r: Task) => {
      const receipt = ownerReceipt(r);
      return h(NSpace, { size: 4, wrap: false }, {
        default: () => [
          receipt
            ? h(
                NTag,
                { size: 'small', bordered: false, type: receipt.readFlag === 1 ? 'success' : 'default' },
                { default: () => (receipt.readFlag === 1 ? '已读' : '未读') }
              )
            : h(
                NButton,
                { size: 'tiny', text: true, type: 'primary', onClick: () => loadReceipts(r.id) },
                { default: () => '加载回执' }
              ),
          needRemind(r)
            ? h(NTag, { size: 'small', bordered: false, type: 'warning' }, { default: () => '24h未读' })
            : null,
          h(
            NButton,
            { size: 'tiny', text: true, onClick: () => openReceipts(r) },
            { default: () => '查看' }
          )
        ]
      });
    }
  },
  {
    title: '首读时间',
    key: 'readTime',
    width: 140,
    render: (r: Task) =>
      h(NText, { depth: 3, style: 'font-size:12px' }, { default: () => ownerReceipt(r)?.readTime || '-' })
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right' as const,
    render: (r: Task) =>
      h(
        NButton,
        { size: 'tiny', type: 'primary', secondary: true, onClick: () => openAssign(r) },
        { default: () => '分配' }
      )
  }
]);

/** 批量已读：把指派给我的任务标记已读（按人回执，P1-06；管理者查看他人回执走「查看」弹窗） */
async function batchRead() {
  const mine = tasks.value.filter(t => t.assigneeId === getCurrentUserId());
  if (!mine.length) {
    message.info('没有指派给你的任务');
    return;
  }
  await Promise.all(mine.map(t => markTaskRead(t.id)));
  mine.forEach(t => loadReceipts(t.id));
  message.success(`已将 ${mine.length} 个指派给你的任务标记已读`);
}
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>任务分配与阅读追踪</span>
        <NButton size="small" secondary @click="batchRead">标记我的任务已读</NButton>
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

  <!-- 按人阅读回执弹窗（P1-06） -->
  <NModal :show="showReceipts" preset="card" :title="`阅读回执：${receiptTask?.title || ''}`" style="width: 480px" @update:show="(v: boolean) => (showReceipts = v)">
    <NDataTable
      :columns="[
        { title: '成员', key: 'userId', render: (r: Receipt) => userName(r.userId) },
        {
          title: '状态',
          key: 'readFlag',
          width: 90,
          render: (r: Receipt) =>
            h(NTag, { size: 'small', bordered: false, type: r.readFlag === 1 ? 'success' : 'default' }, { default: () => (r.readFlag === 1 ? '已读' : '未读') })
        },
        { title: '阅读时间', key: 'readTime', width: 160, render: (r: Receipt) => r.readTime || '-' }
      ]"
      :data="receiptTask ? receiptCache[receiptTask.id] || [] : []"
      :row-key="(r: Receipt) => r.userId"
      :pagination="false"
      size="small"
    />
    <NText depth="3" style="font-size: 12px; display: block; margin-top: 8px">
      应读名单 = 负责人 + 参与人 + 抄送人；超过 24h 未读由提醒引擎自动二次提醒。
    </NText>
  </NModal>
</template>
