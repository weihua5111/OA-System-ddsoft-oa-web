<script setup lang="ts">
/**
 * ct 任务详情（20261116 T0-09/T0-10，路由 /collab-task/task/detail/:id）
 * M0 闭环：基础信息 + 状态流转（唯一入口 transit）+ 进度 + 阻塞 + 转派 + 子任务 + 依赖。
 * 进展/检查项/工时/评论/附件/动态页签在 M1 接入（T1-04~07）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import {
  addCtDependency,
  assignCtTask,
  blockCtTask,
  fetchCtChildren,
  fetchCtPredecessors,
  fetchCtSuccessors,
  fetchCtTaskDetail,
  removeCtDependency,
  transitCtTask,
  unblockCtTask,
  updateCtProgress
} from '@/service/api/ct';
import type { CtDependency, CtStatusCode, CtTask } from '@/types/api/ct';
import { CT_STATUS_COLOR, CT_STATUS_LABEL } from '@/types/api/ct';
import CtTaskFormDrawer from '../../components/CtTaskFormDrawer.vue';
import UserSelect from '../../components/UserSelect.vue';

const route = useRoute();
const router = useRouter();
const message = useMessage();

const taskId = computed(() => String(route.params.id ?? ''));
const loading = ref(false);
const task = ref<CtTask | null>(null);
const children = ref<CtTask[]>([]);
const predecessors = ref<CtDependency[]>([]);
const successors = ref<CtDependency[]>([]);

const drawerShow = ref(false);
const subtaskDrawerShow = ref(false);
const transitTarget = ref<CtStatusCode | null>(null);
const progressValue = ref(0);
const blockReason = ref('');
const assigneeId = ref<string | null>(null);
const depTargetId = ref('');
const depType = ref('FS');

/** 默认状态方案的客户端提示矩阵（服务端状态机是唯一裁决，此处仅收窄可选项） */
const TRANSITIONS: Record<CtStatusCode, CtStatusCode[]> = {
  DRAFT: ['TODO', 'CANCELLED', 'VOID'],
  TODO: ['DOING', 'CANCELLED', 'VOID'],
  DOING: ['SUBMITTED', 'PAUSED', 'CANCELLED', 'VOID'],
  SUBMITTED: ['AUDITING', 'VOID'],
  AUDITING: ['DONE', 'DOING', 'VOID'],
  DONE: ['DOING'],
  PAUSED: ['DOING', 'VOID'],
  CANCELLED: [],
  VOID: []
};

const transitOptions = computed(() =>
  (task.value ? TRANSITIONS[task.value.statusCode] : []).map(code => ({ label: CT_STATUS_LABEL[code], value: code }))
);

async function load() {
  if (!taskId.value) return;
  loading.value = true;
  try {
    task.value = await fetchCtTaskDetail(taskId.value);
    progressValue.value = task.value.progress;
    blockReason.value = task.value.blockReason;
    const [c, p, s] = await Promise.all([
      fetchCtChildren(taskId.value),
      fetchCtPredecessors(taskId.value),
      fetchCtSuccessors(taskId.value)
    ]);
    children.value = c;
    predecessors.value = p;
    successors.value = s;
  } catch (e) {
    message.error(e instanceof Error ? e.message : '加载失败');
  } finally {
    loading.value = false;
  }
}

async function doTransit() {
  if (!task.value || !transitTarget.value) return;
  try {
    await transitCtTask(task.value.id, transitTarget.value);
    message.success('状态已更新');
    transitTarget.value = null;
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '流转被拒绝');
  }
}

async function saveProgress() {
  if (!task.value) return;
  try {
    await updateCtProgress(task.value.id, progressValue.value);
    message.success('进度已更新');
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '进度更新失败');
  }
}

async function toggleBlock() {
  if (!task.value) return;
  try {
    if (task.value.blockReason) {
      await unblockCtTask(task.value.id);
      message.success('已解除阻塞');
    } else {
      if (!blockReason.value.trim()) {
        message.warning('请填写阻塞原因');
        return;
      }
      await blockCtTask(task.value.id, blockReason.value.trim());
      message.success('已标记阻塞');
    }
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '操作失败');
  }
}

async function doAssign() {
  if (!task.value || !assigneeId.value) return;
  try {
    await assignCtTask(task.value.id, assigneeId.value);
    message.success('已转派');
    assigneeId.value = null;
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '转派失败');
  }
}

async function addDep() {
  if (!task.value || !depTargetId.value.trim()) return;
  try {
    await addCtDependency({ taskId: task.value.id, targetTaskId: depTargetId.value.trim(), depType: depType.value });
    message.success('依赖已添加');
    depTargetId.value = '';
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '依赖添加失败');
  }
}

async function removeDep(dep: CtDependency) {
  try {
    await removeCtDependency(dep.id);
    message.success('依赖已移除');
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '移除失败');
  }
}

function openChild(child: CtTask) {
  router.push(`/collab-task/task/detail/${child.id}`);
}

watch(taskId, load);
onMounted(load);
</script>

<template>
  <div class="min-h-500px flex-col gap-12px p-16px">
    <NEmpty v-if="!loading && !task" description="任务不存在或无权查看" />
    <template v-if="task">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-8px">
          <h2 class="m-0 text-18px font-600">{{ task.title }}</h2>
          <NTag
            :bordered="false"
            :color="{ color: CT_STATUS_COLOR[task.statusCode] + '22', textColor: CT_STATUS_COLOR[task.statusCode] }"
          >
            {{ CT_STATUS_LABEL[task.statusCode] }}
          </NTag>
          <NTag v-if="task.blockReason" type="warning" :bordered="false">阻塞</NTag>
        </div>
        <NSpace>
          <NButton size="small" @click="drawerShow = true">编辑</NButton>
          <NButton size="small" :loading="loading" @click="load">刷新</NButton>
        </NSpace>
      </div>

      <NCard size="small" title="基础信息">
        <NDescriptions :column="3" label-placement="left" size="small">
          <NDescriptionsItem label="编号">{{ task.taskNo }}</NDescriptionsItem>
          <NDescriptionsItem label="优先级">{{ ['低', '中', '高', '紧急'][task.priority - 1] }}</NDescriptionsItem>
          <NDescriptionsItem label="进度">{{ task.progress }}%</NDescriptionsItem>
          <NDescriptionsItem label="负责人">{{ task.ownerId || '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ task.creatorId }}</NDescriptionsItem>
          <NDescriptionsItem label="层级">{{ task.level }}</NDescriptionsItem>
          <NDescriptionsItem label="计划开始">
            {{ task.planStart ? task.planStart.slice(0, 10) : '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="计划结束">{{ task.planEnd ? task.planEnd.slice(0, 10) : '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="截止">
            {{ task.dueDate ? task.dueDate.slice(0, 16).replace('T', ' ') : '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="预估工时">{{ task.estHours }}h</NDescriptionsItem>
          <NDescriptionsItem label="实际工时">{{ task.actualHours }}h</NDescriptionsItem>
          <NDescriptionsItem label="权重">{{ task.weight }}</NDescriptionsItem>
          <NDescriptionsItem label="描述" :span="3">{{ task.description || '—' }}</NDescriptionsItem>
          <NDescriptionsItem v-if="task.blockReason" label="阻塞原因" :span="3">
            {{ task.blockReason }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NCard size="small" title="快捷操作">
        <NSpace vertical :size="12">
          <NSpace align="center">
            <span class="text-13px w-70px">状态流转</span>
            <NSelect
              v-model:value="transitTarget"
              :options="transitOptions"
              placeholder="选择目标状态"
              style="width: 160px"
            />
            <NButton type="primary" size="small" :disabled="!transitTarget" @click="doTransit">流转</NButton>
          </NSpace>
          <NSpace align="center">
            <span class="text-13px w-70px">进度</span>
            <NInputNumber v-model:value="progressValue" :min="0" :max="100" size="small" style="width: 120px" />
            <NButton size="small" @click="saveProgress">保存进度</NButton>
          </NSpace>
          <NSpace align="center">
            <span class="text-13px w-70px">阻塞</span>
            <NInput
              v-model:value="blockReason"
              size="small"
              placeholder="阻塞原因"
              style="width: 240px"
              :disabled="Boolean(task.blockReason)"
            />
            <NButton size="small" :type="task.blockReason ? 'success' : 'warning'" @click="toggleBlock">
              {{ task.blockReason ? '解除阻塞' : '标记阻塞' }}
            </NButton>
          </NSpace>
          <NSpace align="center">
            <span class="text-13px w-70px">转派</span>
            <UserSelect v-model:value="assigneeId" size="small" placeholder="选择新负责人" style="width: 240px" />
            <NButton size="small" :disabled="!assigneeId" @click="doAssign">转派</NButton>
          </NSpace>
        </NSpace>
      </NCard>

      <NCard size="small" :title="`子任务（${children.length}）`">
        <template #header-extra>
          <NButton size="tiny" @click="subtaskDrawerShow = true">新建子任务</NButton>
        </template>
        <NEmpty v-if="children.length === 0" size="small" description="无子任务" />
        <div
          v-for="c in children"
          :key="c.id"
          class="flex cursor-pointer items-center justify-between border-b border-gray-100 py-6px last:border-b-0"
          @click="openChild(c)"
        >
          <span class="text-13px">{{ c.title }}</span>
          <NSpace :size="8" align="center">
            <span class="text-12px text-gray-400">{{ c.progress }}%</span>
            <NTag
              size="small"
              :bordered="false"
              :color="{ color: CT_STATUS_COLOR[c.statusCode] + '22', textColor: CT_STATUS_COLOR[c.statusCode] }"
            >
              {{ CT_STATUS_LABEL[c.statusCode] }}
            </NTag>
          </NSpace>
        </div>
      </NCard>

      <NCard size="small" title="依赖关系">
        <NSpace vertical :size="8">
          <NSpace align="center">
            <NInput v-model:value="depTargetId" size="small" placeholder="前置任务 ID" style="width: 200px" />
            <NSelect
              v-model:value="depType"
              size="small"
              style="width: 100px"
              :options="[
                { label: 'FS', value: 'FS' },
                { label: 'SS', value: 'SS' },
                { label: 'FF', value: 'FF' },
                { label: 'SF', value: 'SF' }
              ]"
            />
            <NButton size="small" @click="addDep">添加前置</NButton>
          </NSpace>
          <div v-if="predecessors.length === 0 && successors.length === 0" class="text-12px text-gray-400">无依赖</div>
          <div v-for="d in predecessors" :key="d.id" class="flex items-center justify-between text-13px">
            <span>前置：{{ d.targetTaskId }}（{{ d.depType }}{{ d.lagDays ? ` +${d.lagDays}天` : '' }}）</span>
            <NButton size="tiny" quaternary type="error" @click="removeDep(d)">移除</NButton>
          </div>
          <div v-for="d in successors" :key="d.id" class="text-13px text-gray-500">
            后继：{{ d.taskId }}（{{ d.depType }}）
          </div>
        </NSpace>
      </NCard>
    </template>

    <CtTaskFormDrawer v-model:show="drawerShow" :task="task" @saved="load" />
    <CtTaskFormDrawer
      v-model:show="subtaskDrawerShow"
      :default-parent-id="taskId"
      :default-set-id="task?.setId"
      @saved="load"
    />
  </div>
</template>
