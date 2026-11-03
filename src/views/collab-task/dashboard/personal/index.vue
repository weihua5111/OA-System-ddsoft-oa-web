<script setup lang="ts">
/**
 * 个人工作台（§6.1.1）
 * 待办概览 / 今日任务 / 逾期预警 / 我创建的 / 我负责的（状态分组）/ 最近访问
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NList,
  NListItem,
  NProgress,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { fetchTaskPage } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { getCurrentUserId } from '@/views/collab-task/composables/currentUser';
import type { Task } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';

defineOptions({ name: 'CollabTaskDashboardPersonal' });

const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);
const detailId = ref('');
const showDetail = ref(false);

/** 当前登录用户 ID（原先取 Mock 的 u1，后端 ownerId 是 Long，收到 "u1" 直接 400） */
const me = computed(() => getCurrentUserId());

/** 今天日期 */
const today = new Date().toISOString().slice(0, 10);

/** 加载我的全部任务（负责人=当前用户） */
async function load() {
  const res = await fetchTaskPage({ assigneeId: me.value, pageSize: 100 });
  tasks.value = res.data.list;
}
onMounted(load);
watch(() => store.version, load);

/** 待办（未完成，按优先级+截止排序） */
const todoList = computed(() =>
  tasks.value
    .filter(t => !['DONE', 'CANCELLED', 'VOID'].includes(t.status))
    .sort((a, b) => b.priority - a.priority || String(a.planEnd || '').localeCompare(String(b.planEnd || '')))
);
/** 今日任务 */
const todayList = computed(() => tasks.value.filter(t => t.planEnd === today && t.status !== 'DONE'));
/** 逾期任务（显示逾期天数） */
const overdueList = computed(() =>
  tasks.value.filter(t => t.planEnd && t.planEnd < today && !['DONE', 'CANCELLED', 'VOID', 'PAUSED'].includes(t.status))
);
/** 我创建的 */
const createdList = computed(() => tasks.value.filter(t => t.creatorId === me.value));
/** 我负责的（状态分组） */
const groupList = computed(() => {
  const groups: Record<string, Task[]> = {};
  ['TODO', 'DOING', 'AUDITING', 'DONE', 'PAUSED'].forEach(
    s => (groups[s] = tasks.value.filter(t => t.assigneeId === me.value && t.status === s))
  );
  return groups;
});

function overdueDays(t: Task): number {
  return Math.max(1, Math.round((Date.now() - new Date(t.planEnd || Date.now()).getTime()) / 86400000));
}

function openDetail(id: string) {
  const t = tasks.value.find(x => x.id === id);
  if (t) store.visit(t);
  detailId.value = id;
  showDetail.value = true;
}

/** 快速完成（今日任务快捷标记） */
async function quickDone(t: Task) {
  const { updateTaskStatus } = await import('@/service/api/collab-task');
  await updateTaskStatus(t.id, 'DONE');
  message.success('已完成');
  store.bump();
  load();
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NGrid :cols="3" :x-gap="12" :y-gap="12">
      <!-- 待办任务概览 -->
      <NGi>
        <NCard title="待办任务" size="small">
          <NList v-if="todoList.length">
            <NListItem v-for="t in todoList.slice(0, 8)" :key="t.id" style="cursor: pointer" @click="openDetail(t.id)">
              <div style="display: flex; align-items: center; gap: 6px">
                <TaskPriorityTag :priority="t.priority" />
                <NText depth="2" ellipsis style="max-width: 180px">{{ t.title }}</NText>
                <span v-if="t.planEnd && t.planEnd < today" style="color: #d03050; font-size: 12px">
                  {{ t.planEnd }}
                </span>
              </div>
            </NListItem>
          </NList>
          <NEmpty v-else description="暂无待办" size="small" />
        </NCard>
      </NGi>

      <!-- 今日任务 -->
      <NGi>
        <NCard title="今日任务" size="small">
          <NList v-if="todayList.length">
            <NListItem v-for="t in todayList" :key="t.id" style="cursor: pointer" @click="openDetail(t.id)">
              <div style="display: flex; align-items: center; gap: 6px">
                <NText depth="2" ellipsis style="max-width: 160px">{{ t.title }}</NText>
                <NButton size="tiny" type="success" text style="margin-left: auto" @click.stop="quickDone(t)">
                  完成
                </NButton>
              </div>
            </NListItem>
          </NList>
          <NEmpty v-else description="今日无任务" size="small" />
        </NCard>
      </NGi>

      <!-- 逾期预警 -->
      <NGi>
        <NCard title="逾期预警" size="small">
          <NList v-if="overdueList.length">
            <NListItem v-for="t in overdueList" :key="t.id" style="cursor: pointer" @click="openDetail(t.id)">
              <div style="display: flex; align-items: center; gap: 6px">
                <NTag type="error" size="small" :bordered="false">{{ `逾期 ${overdueDays(t)} 天` }}</NTag>
                <NText depth="2" ellipsis style="max-width: 150px">{{ t.title }}</NText>
              </div>
            </NListItem>
          </NList>
          <NEmpty v-else description="暂无逾期" size="small" />
        </NCard>
      </NGi>
    </NGrid>

    <NGrid :cols="2" :x-gap="12">
      <!-- 我创建的任务 -->
      <NGi>
        <NCard title="我创建的任务" size="small">
          <NList v-if="createdList.length">
            <NListItem
              v-for="t in createdList.slice(0, 6)"
              :key="t.id"
              style="cursor: pointer"
              @click="openDetail(t.id)"
            >
              <div style="display: flex; align-items: center; gap: 8px">
                <TaskStatusTag :status="t.status" />
                <NText depth="2" ellipsis style="max-width: 220px">{{ t.title }}</NText>
                <NText depth="3" style="font-size: 12px; margin-left: auto">{{ t.progress }}%</NText>
              </div>
            </NListItem>
          </NList>
          <NEmpty v-else description="暂无" size="small" />
        </NCard>
      </NGi>

      <!-- 我负责的任务（状态分组） -->
      <NGi>
        <NCard title="我负责的任务" size="small">
          <NSpace vertical :size="6">
            <div v-for="(list, status) in groupList" :key="status" style="display: flex; align-items: center; gap: 8px">
              <NTag size="small" :bordered="false" style="width: 64px; justify-content: center">
                {{ { TODO: '待开始', DOING: '进行中', AUDITING: '待验收', DONE: '已完成', PAUSED: '已暂停' }[status] }}
              </NTag>
              <div style="flex: 1; display: flex; gap: 6px; overflow: hidden; flex-wrap: wrap">
                <NText v-if="!list.length" depth="3" style="font-size: 12px">—</NText>
                <NButton
                  v-for="t in list.slice(0, 4)"
                  :key="t.id"
                  size="tiny"
                  quaternary
                  type="primary"
                  @click="openDetail(t.id)"
                >
                  {{ t.title }}
                </NButton>
                <NText v-if="list.length > 4" depth="3" style="font-size: 12px">+{{ list.length - 4 }}</NText>
              </div>
              <NText depth="3" style="font-size: 12px">{{ list.length }}</NText>
            </div>
          </NSpace>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 最近访问 -->
    <NCard title="最近访问" size="small">
      <NSpace v-if="store.recentVisits.length" :size="8" wrap>
        <NButton
          v-for="v in store.recentVisits"
          :key="v.id"
          size="tiny"
          quaternary
          type="info"
          @click="openDetail(v.id)"
        >
          {{ v.title }}
        </NButton>
      </NSpace>
      <NEmpty v-else description="暂无最近访问" size="small" />
    </NCard>

    <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="store.bump()" />
  </div>
</template>
