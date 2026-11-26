<script setup lang="ts">
// 20261127-chenweihua：看板 tab——列=状态，拖卡=跃迁（非法拒绝回弹），WIP 超限列头标红，
// 泳道=负责人（前端 groupBy assigneeId）；列内拖动走 lexo-rank。
import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
// 20261127-chenweihua：模板 <Draggable> 在用，禁删（lint 曾误判未使用导致卡片整块不渲染）
import Draggable from 'vuedraggable';
import { pmIterationApi, pmTaskApi } from '@/service/api/pm';
import type { PmIteration, PmTask } from '@/types/api/pm';
import TaskDrawer from '@/views/pm/components/TaskDrawer.vue';
import KanbanCard from '../components/kanban/KanbanCard.vue';
import { pmErrText } from '../components/kanban/types';
import type { KanbanColumn, KanbanDragEndEvent, KanbanLane } from '../components/kanban/types';

const props = defineProps<{ projectId: string }>();
const message = useMessage();

const loading = ref(false);
const loadFailed = ref(false);
const moving = ref(false);
const columns = ref<KanbanColumn[]>([]);
const iterations = ref<PmIteration[]>([]);
const iterationId = ref<string | null>(null);
const swimlane = ref(false);
const drawerShow = ref(false);
const drawerTaskId = ref<string | null>(null);

const iterationOptions = computed(() => iterations.value.map(it => ({ label: it.name, value: String(it.id) })));

const totalCards = computed(() => columns.value.reduce((sum, c) => sum + (c.cards?.length ?? 0), 0));

/** 泳道行：普通模式单行；泳道模式按负责人分组，未指派固定排最后 */
const lanes = computed<KanbanLane[]>(() => {
  const cellsOf = (pick: (cards: PmTask[]) => PmTask[]) =>
    columns.value.map(c => ({ status: c.status, cards: pick(c.cards ?? []) }));
  if (!swimlane.value) {
    return [{ key: 'all', name: '', cells: cellsOf(cards => cards) }];
  }
  const byUser = new Map<string, { name: string; byStatus: Map<string, PmTask[]> }>();
  for (const col of columns.value) {
    for (const card of col.cards ?? []) {
      const key = card.assigneeId ? String(card.assigneeId) : 'unassigned';
      let group = byUser.get(key);
      if (!group) {
        group = { name: card.assigneeName || '未指派', byStatus: new Map() };
        byUser.set(key, group);
      }
      const arr = group.byStatus.get(col.status) ?? [];
      arr.push(card);
      group.byStatus.set(col.status, arr);
    }
  }
  return [...byUser.entries()]
    .sort((a, b) => {
      if (a[0] === 'unassigned') return 1;
      if (b[0] === 'unassigned') return -1;
      return a[1].name.localeCompare(b[1].name, 'zh-CN');
    })
    .map(([key, g]) => ({
      key,
      name: g.name,
      cells: columns.value.map(c => ({ status: c.status, cards: g.byStatus.get(c.status) ?? [] }))
    }));
});

function wipExceeded(col: KanbanColumn): boolean {
  return col.wipLimit !== null && col.wipLimit !== undefined && col.wipLimit > 0 && col.count > col.wipLimit;
}

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const data = await pmTaskApi.kanban(props.projectId, iterationId.value ?? undefined);
    const payload = data as { columns?: KanbanColumn[] } | null;
    columns.value = (payload?.columns ?? []).map(c => ({ ...c, cards: c.cards ?? [] }));
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadIterations() {
  try {
    const data = await pmIterationApi.list(props.projectId);
    iterations.value = data ?? [];
  } catch {
    // 迭代下拉是辅助筛选，失败不阻塞看板主体（全局已提示）
  }
}

function openTask(id: string) {
  drawerTaskId.value = id;
  drawerShow.value = true;
}

function onDragEnd(evt: KanbanDragEndEvent) {
  const taskId = evt.item?.dataset?.taskId;
  const toStatus = evt.to?.dataset?.status;
  const fromStatus = evt.from?.dataset?.status;
  if (!taskId || !toStatus) {
    load();
    return;
  }
  if (swimlane.value && evt.from?.dataset?.lane !== evt.to?.dataset?.lane) {
    message.warning('泳道视图暂不支持拖动更换负责人');
    load();
    return;
  }
  if (fromStatus === toStatus) {
    applyRank(taskId, evt.to, evt.item);
    return;
  }
  applyTransition(taskId, toStatus);
}

/** 拖卡=状态跃迁；失败（非法跃迁）原文提示 + 刷新回弹 */
async function applyTransition(taskId: string, status: string) {
  moving.value = true;
  try {
    await pmTaskApi.transition(taskId, status);
    message.success('状态已更新');
  } catch (e) {
    message.error(pmErrText(e));
  } finally {
    moving.value = false;
    await load();
  }
}

/** 列内拖动=排序：取落点前后邻居卡 id 交给后端算 lexo-rank */
async function applyRank(taskId: string, cellEl: HTMLElement, itemEl: HTMLElement) {
  const cards = Array.from(cellEl.querySelectorAll<HTMLElement>('[data-task-id]'));
  const idx = cards.indexOf(itemEl);
  if (idx < 0) {
    await load();
    return;
  }
  const beforeId = idx > 0 ? (cards[idx - 1].dataset.taskId ?? null) : null;
  const afterId = idx < cards.length - 1 ? (cards[idx + 1].dataset.taskId ?? null) : null;
  moving.value = true;
  try {
    await pmTaskApi.rank(taskId, beforeId, afterId);
  } catch (e) {
    message.error(pmErrText(e));
  } finally {
    moving.value = false;
    await load();
  }
}

onMounted(() => {
  load();
  loadIterations();
});
</script>

<template>
  <div class="kanban-tab pv-panel">
    <div class="kanban-toolbar">
      <NSelect
        v-model:value="iterationId"
        :options="iterationOptions"
        placeholder="全部迭代"
        clearable
        class="iteration-select"
        @update:value="load"
      />
      <NCheckbox v-model:checked="swimlane">按负责人泳道</NCheckbox>
      <span class="toolbar-hint">拖卡变更状态，列内拖动排序</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </div>

    <NSpin :show="loading">
      <div class="kanban-body">
        <NResult v-if="loadFailed" status="error" title="看板加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!loading && columns.length === 0" description="暂无状态列，请先在项目设置中配置工作流" />
        <div v-else-if="columns.length" class="board-scroll">
          <div class="board" :style="{ minWidth: `${columns.length * 292}px` }">
            <div class="col-heads">
              <div
                v-for="col in columns"
                :key="col.status"
                class="col-head"
                :class="{ 'wip-exceeded': wipExceeded(col) }"
              >
                <span class="col-name">{{ col.name }}</span>
                <span class="col-count">
                  {{ col.count }}
                  <template v-if="col.wipLimit != null && col.wipLimit > 0">/ {{ col.wipLimit }}</template>
                </span>
              </div>
            </div>
            <div v-for="lane in lanes" :key="lane.key" class="lane">
              <div v-if="swimlane" class="lane-title">{{ lane.name }}</div>
              <div class="lane-cells">
                <div v-for="cell in lane.cells" :key="cell.status" class="cell">
                  <Draggable
                    :list="cell.cards"
                    item-key="id"
                    :group="{ name: 'pm-kanban' }"
                    :animation="150"
                    :disabled="moving"
                    class="cell-list"
                    :data-status="cell.status"
                    :data-lane="lane.key"
                    @end="onDragEnd"
                  >
                    <template #item="{ element }">
                      <KanbanCard :card="element" :data-task-id="String(element.id)" @open="openTask" />
                    </template>
                    <template #footer>
                      <div v-if="cell.cards.length === 0" class="cell-empty">暂无任务</div>
                    </template>
                  </Draggable>
                </div>
              </div>
            </div>
            <NEmpty v-if="!loading && totalCards === 0" class="board-empty" description="当前筛选下暂无任务" />
          </div>
        </div>
      </div>
    </NSpin>

    <TaskDrawer
      :task-id="drawerTaskId ?? ''"
      :show="drawerShow"
      :project-id="projectId"
      @update:show="drawerShow = $event"
      @saved="load"
    />
  </div>
</template>

<style scoped>
.kanban-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}
.iteration-select {
  width: 200px;
}
.toolbar-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.kanban-body {
  min-height: 240px;
}
.board-scroll {
  overflow-x: auto;
  padding-bottom: 4px;
}
.col-heads {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 280px;
  gap: 12px;
  margin-bottom: 8px;
}
.col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  background: var(--fill-2);
  border-radius: var(--app-radius);
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.col-head .col-count {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-3);
}
.col-head.wip-exceeded,
.col-head.wip-exceeded .col-count {
  color: rgb(var(--error-color));
}
.col-head.wip-exceeded {
  background: rgb(var(--error-color) / 0.08);
}
.lane + .lane {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}
.lane-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
.lane-cells {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 280px;
  gap: 12px;
  align-items: start;
}
.cell-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 80px;
  padding: 4px;
  background: var(--fill-2);
  border-radius: var(--app-radius);
}
.cell-empty {
  padding: 20px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-4);
}
.board-empty {
  padding: 24px 0;
}
</style>
