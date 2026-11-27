<script setup lang="ts">
/**
 * 任务详情抽屉（共享组件，20261127-chenweihua）
 * props 契约：taskId / show(v-model) / projectId；emits：update:show / saved。
 * 列表、看板、甘特、日历、我的任务都 import 本抽屉，保存后靠 saved 事件通知各自刷新。
 * 本体只做组装：字段网格与六个 tab 拆在 projects/detail/components/task/ 下。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { pmIterationApi, pmTaskApi } from '@/service/api/pm';
import { usePmStore } from '@/store';
import TaskInlineCell from '@/views/pm/projects/detail/components/task/TaskInlineCell.vue';
import TaskFieldGrid from '@/views/pm/projects/detail/components/task/TaskFieldGrid.vue';
import TaskSubtasks from '@/views/pm/projects/detail/components/task/TaskSubtasks.vue';
import TaskDeps from '@/views/pm/projects/detail/components/task/TaskDeps.vue';
import TaskWorklogs from '@/views/pm/projects/detail/components/task/TaskWorklogs.vue';
import TaskComments from '@/views/pm/projects/detail/components/task/TaskComments.vue';
import TaskAttachments from '@/views/pm/projects/detail/components/task/TaskAttachments.vue';
import TaskActivities from '@/views/pm/projects/detail/components/task/TaskActivities.vue';
import {
  errMsg,
  isConflict,
  itemTypeOptions,
  loadMyRoles,
  transitionOptions
} from '@/views/pm/projects/detail/components/task/taskShared';
import type { PmConfig, PmIteration, PmTask } from '@/types/api/pm';

const props = defineProps<{ taskId: string | null; show: boolean; projectId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const pmStore = usePmStore();

/** 抽屉内点子任务可切换查看对象；prop taskId 变化时重置 */
const activeId = ref<string | null>(null);
const task = ref<PmTask | null>(null);
const config = ref<PmConfig | null>(null);
const iterations = ref<PmIteration[]>([]);
const roleCodes = ref<string[]>([]);
const isSuper = ref(false);
const loading = ref(false);
const loadError = ref('');
const saving = ref(false);

const statusOptions = computed(() =>
  task.value
    ? transitionOptions({
        config: config.value,
        itemType: task.value.itemType,
        from: task.value.status,
        roleCodes: roleCodes.value,
        isSuper: isSuper.value
      })
    : []
);
const itemTypeLabel = computed(
  () => itemTypeOptions(config.value).find(o => o.value === task.value?.itemType)?.label || '任务'
);

async function loadDetail() {
  if (!activeId.value) return;
  const id = activeId.value;
  loading.value = true;
  loadError.value = '';
  try {
    const raw = await pmTaskApi.detail(id);
    // 抽屉内快速切换 A→B 时丢弃 A 的迟到响应，避免内容串台
    if (id !== activeId.value) return;
    // TaskDetailVO（任务+参与人+关注人+依赖+子任务摘要）字段未在前端类型定义，兼容平铺/嵌套两种形态
    const t = ((raw?.task as PmTask | undefined) ?? (raw as unknown as PmTask)) || null;
    task.value = t && t.id ? t : null;
    if (!task.value) loadError.value = '任务不存在或无权查看';
  } catch (e) {
    if (id === activeId.value) loadError.value = errMsg(e);
  } finally {
    if (id === activeId.value) loading.value = false;
  }
}

async function loadContext() {
  try {
    config.value = await pmStore.loadConfig(props.projectId);
  } catch {
    config.value = null;
  }
  loadMyRoles(props.projectId).then(r => {
    roleCodes.value = r.roleCodes;
    isSuper.value = r.isSuper;
  });
  try {
    iterations.value = (await pmIterationApi.list(props.projectId)) || [];
  } catch {
    iterations.value = [];
  }
}

watch(
  () => [props.show, props.taskId] as const,
  ([show, id]) => {
    if (!show || !id) return;
    activeId.value = id;
    task.value = null;
    loadDetail();
    loadContext();
  },
  { immediate: true }
);

/** 字段保存：带 version 乐观锁；409 提示刷新并回读最新值 */
async function save(patch: Record<string, unknown>) {
  if (!task.value || saving.value) return;
  saving.value = true;
  try {
    const v = await pmTaskApi.update({ id: task.value.id, version: task.value.version, ...patch });
    task.value.version = typeof v === 'number' ? v : Number(task.value.version ?? 0) + 1;
    message.success('已保存');
    emit('saved');
    loadDetail();
  } catch (e) {
    if (isConflict(e)) {
      message.warning('数据已被他人修改，已为你刷新，请重试');
      loadDetail();
    } else {
      message.error(errMsg(e));
    }
  } finally {
    saving.value = false;
  }
}

async function doTransition(status: string) {
  if (!task.value) return;
  try {
    await pmTaskApi.transition(task.value.id, status);
    message.success('状态已流转');
    emit('saved');
    loadDetail();
  } catch (e) {
    message.error(errMsg(e));
    loadDetail();
  }
}

function openTask(id: string) {
  activeId.value = id;
  task.value = null;
  loadDetail();
}

/** tab 内写操作（子任务/依赖/工时）后：回读任务 + 通知父级刷新 */
function onChildChanged() {
  emit('saved');
  loadDetail();
}
</script>

<template>
  <NDrawer :show="show" :width="720" placement="right" @update:show="v => emit('update:show', v)">
    <NDrawerContent body-content-style="padding: 16px">
      <template #header>
        <div v-if="task" class="pm-drawer__head">
          <span class="pm-drawer__code">{{ task.taskCode || `#${task.taskNo ?? task.id}` }}</span>
          <div class="pm-drawer__title">
            <TaskInlineCell :row="task" :config="config" field="title" @save="v => save({ title: v })" />
          </div>
          <TaskInlineCell
            :row="task"
            :config="config"
            field="status"
            :status-options="statusOptions"
            @transition="doTransition"
          />
        </div>
        <span v-else>任务详情</span>
      </template>

      <NSpin :show="loading">
        <NResult v-if="loadError" status="warning" title="加载失败" :description="loadError" size="small">
          <template #footer>
            <NButton size="small" type="primary" @click="loadDetail">重试</NButton>
          </template>
        </NResult>

        <div v-else-if="task" class="pm-drawer__body">
          <div class="pm-drawer__meta">
            <NTag size="small" :bordered="false">{{ itemTypeLabel }}</NTag>
            <span v-if="task.creatorName" class="pm-drawer__meta-text">创建人：{{ task.creatorName }}</span>
            <span v-if="task.actualStart" class="pm-drawer__meta-text">实际开始：{{ task.actualStart }}</span>
            <span v-if="task.actualEnd" class="pm-drawer__meta-text">实际结束：{{ task.actualEnd }}</span>
          </div>

          <TaskFieldGrid :task="task" :config="config" :iterations="iterations" @save="save" />

          <NTabs type="line" size="small" display-directive="show:lazy" class="pm-drawer__tabs">
            <NTabPane name="subtasks" tab="子任务">
              <TaskSubtasks
                :task="task"
                :project-id="projectId"
                :config="config"
                @open="openTask"
                @changed="onChildChanged"
              />
            </NTabPane>
            <NTabPane name="deps" tab="依赖">
              <TaskDeps :task="task" :project-id="projectId" @changed="onChildChanged" />
            </NTabPane>
            <NTabPane name="worklogs" tab="工时">
              <TaskWorklogs :task="task" :project-id="projectId" @changed="onChildChanged" />
            </NTabPane>
            <NTabPane name="comments" tab="评论">
              <TaskComments :task="task" :project-id="projectId" />
            </NTabPane>
            <NTabPane name="attachments" tab="附件">
              <TaskAttachments :task="task" :project-id="projectId" />
            </NTabPane>
            <NTabPane name="activities" tab="活动">
              <TaskActivities :task="task" />
            </NTabPane>
          </NTabs>
        </div>

        <NEmpty v-else-if="!loading" description="暂无任务数据" />
      </NSpin>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.pm-drawer__head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.pm-drawer__code {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--text-3);
}
.pm-drawer__title {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}
.pm-drawer__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pm-drawer__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.pm-drawer__meta-text {
  font-size: 12px;
  color: var(--text-3);
}
.pm-drawer__tabs {
  margin-top: 4px;
}
</style>
