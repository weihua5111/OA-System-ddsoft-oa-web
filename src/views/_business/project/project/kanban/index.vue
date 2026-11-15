<script setup lang="ts">
/**
 * 项目管理看板（/project/project/kanban）
 *
 * 功能：
 * 1. 三列固定看板：待办 / 进行中 / 已完成
 * 2. 卡片拖拽：支持跨列移动与同列内重排（带落点指示线）
 * 3. 卡片新增 / 编辑 / 删除（标题 + 描述 + 优先级 + 负责人头像）
 * 4. 数据持久化到 localStorage（按项目隔离），数据访问集中在 kanban-service.ts，便于以后替换为后台接口
 * 5. 与「项目管理」结合：顶部项目选择器复用项目管理列表接口，卡片菜单可直达本项目看板
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  NAvatar,
  NButton,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import { AddOutline, CreateOutline, TrashOutline } from '@vicons/ionicons5';
import { fetchProjectManagementList } from '@/views/_business/project/project/projectManagement/api';
import {
  type ColumnId,
  type KanbanBoard,
  type Priority,
  createCard,
  findCard,
  loadBoard,
  moveCard,
  saveBoard
} from './kanban-service';
import type { Assignee, ColumnDef } from './kanban-types';

defineOptions({ name: 'ProjectKanban' });

const message = useMessage();
const route = useRoute();

// ============ 列定义（固定三列） ============
const COLUMN_DEFS: ColumnDef[] = [
  { id: 'todo', title: '待办' },
  { id: 'in-progress', title: '进行中' },
  { id: 'done', title: '已完成' }
];

// ============ 优先级元数据 ============
const PRIORITY_META: Record<Priority, { label: string; type: 'error' | 'warning' | 'success' }> = {
  high: { label: '高', type: 'error' },
  medium: { label: '中', type: 'warning' },
  low: { label: '低', type: 'success' }
};

// 负责人头像配色（新建时可选）
const AVATAR_COLORS = ['#0088fe', '#18a058', '#f0a020', '#e5484d', '#7c5cff', '#13c2c2'];

// ============ 项目选择器（复用项目管理列表，实现「与项目管理结合」） ============
const projectOptions = ref<Array<{ label: string; value: string }>>([]);
const currentProjectId = ref<string>('demo');

const currentProjectName = computed(() => {
  const hit = projectOptions.value.find(o => o.value === currentProjectId.value);
  return hit?.label ?? '演示项目';
});

async function loadProjects() {
  try {
    // 与「项目管理」主页调用同一接口，保证看板归属真实项目
    const res = await fetchProjectManagementList({ pageNo: 1, pageSize: 100 });
    // 该接口返回结构（PageResult）的类型未声明 records 字段，与本项目其他调用处一致以 any 兜底
    const data = res?.data as any;
    if (res?.code === 0 && data?.records?.length) {
      const list = data.records as Array<{ id: string | number; name?: string; title?: string }>;
      projectOptions.value = list.map((p: any) => ({
        label: p.name || p.title || '未命名项目',
        value: String(p.id)
      }));
    }
  } catch (err) {
    // 后台不可用时降级为本地默认项目，看板仍可用
    console.warn('[kanban] 读取项目列表失败，已降级为本地默认项目', err);
  }
  if (!projectOptions.value.length) {
    projectOptions.value = [{ label: '演示项目', value: 'demo' }];
  }
  // 优先使用路由带入的项目 id
  const fromQuery = route.query.projectId ? String(route.query.projectId) : '';
  if (fromQuery && projectOptions.value.some(o => o.value === fromQuery)) {
    currentProjectId.value = fromQuery;
  } else if (!projectOptions.value.some(o => o.value === currentProjectId.value)) {
    currentProjectId.value = projectOptions.value[0].value;
  }
}

// ============ 看板数据 ============
const board = ref<KanbanBoard>(loadBoard(currentProjectId.value));

function persist() {
  saveBoard(currentProjectId.value, board.value);
}

// 切换项目时重新加载对应看板
watch(currentProjectId, id => {
  board.value = loadBoard(id);
});

// ============ 拖拽状态 ============
const dragCardId = ref<string | null>(null);
const dragFrom = ref<ColumnId | null>(null);
const dropTarget = reactive<{ column: ColumnId | null; index: number }>({ column: null, index: -1 });

function onDragStart(cardId: string, columnId: ColumnId, e: DragEvent) {
  dragCardId.value = cardId;
  dragFrom.value = columnId;
  // 拖拽影像半透明，提升可读性与现代感
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', cardId);
  }
}

function onDragEnd() {
  dragCardId.value = null;
  dragFrom.value = null;
  dropTarget.column = null;
  dropTarget.index = -1;
}

// 悬停在某张卡片上：根据鼠标上下半区决定插入点（stopPropagation 避免列级 dragover 覆盖）
function onCardDragOver(columnId: ColumnId, index: number, e: DragEvent) {
  e.preventDefault();
  e.stopPropagation();
  if (!dragCardId.value) return;
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const before = e.clientY < rect.top + rect.height / 2;
  dropTarget.column = columnId;
  dropTarget.index = before ? index : index + 1;
}

// 悬停在列空白区域：落入列尾（卡片 dragover 已 stopPropagation，故此处只在空白区触发）
function onColumnDragOver(columnId: ColumnId, e: DragEvent) {
  e.preventDefault();
  if (!dragCardId.value) return;
  dropTarget.column = columnId;
  dropTarget.index = board.value[columnId].length;
}

function onDrop(columnId: ColumnId) {
  if (!dragCardId.value || !dragFrom.value) return;
  const toIndex =
    dropTarget.column === columnId && dropTarget.index >= 0 ? dropTarget.index : board.value[columnId].length;
  moveCard(board.value, dragCardId.value, columnId, toIndex);
  persist();
  onDragEnd();
}

// 落点指示线是否显示（位于某列第 index 张卡片之前，或列尾）
function showIndicator(columnId: ColumnId, index: number): boolean {
  return dropTarget.column === columnId && dropTarget.index === index;
}

// ============ 卡片新增 / 编辑 / 删除 ============
const modalVisible = ref(false);
const editingCardId = ref<string | null>(null);
const addTargetColumn = ref<ColumnId>('todo');

const formModel = reactive<{
  title: string;
  description: string;
  priority: Priority;
  assigneeName: string;
  assigneeColor: string;
}>({
  title: '',
  description: '',
  priority: 'medium',
  assigneeName: '',
  assigneeColor: AVATAR_COLORS[0]
});

const modalTitle = computed(() => (editingCardId.value ? '编辑任务' : '新增任务'));

function resetForm() {
  formModel.title = '';
  formModel.description = '';
  formModel.priority = 'medium';
  formModel.assigneeName = '';
  formModel.assigneeColor = AVATAR_COLORS[0];
}

function openAdd(columnId: ColumnId) {
  editingCardId.value = null;
  addTargetColumn.value = columnId;
  resetForm();
  modalVisible.value = true;
}

function openEdit(cardId: string) {
  const found = findCard(board.value, cardId);
  if (!found) return;
  editingCardId.value = cardId;
  formModel.title = found.card.title;
  formModel.description = found.card.description;
  formModel.priority = found.card.priority;
  formModel.assigneeName = found.card.assignee?.name ?? '';
  formModel.assigneeColor = found.card.assignee?.color ?? AVATAR_COLORS[0];
  modalVisible.value = true;
}

function handleSave() {
  if (!formModel.title.trim()) {
    message.warning('请输入任务标题');
    return;
  }
  const assignee: Assignee | null = formModel.assigneeName.trim()
    ? { name: formModel.assigneeName.trim(), color: formModel.assigneeColor }
    : null;

  if (editingCardId.value) {
    const found = findCard(board.value, editingCardId.value);
    if (found) {
      found.card.title = formModel.title.trim();
      found.card.description = formModel.description.trim();
      found.card.priority = formModel.priority;
      found.card.assignee = assignee;
    }
  } else {
    const card = createCard({
      title: formModel.title.trim(),
      description: formModel.description.trim(),
      priority: formModel.priority,
      assignee
    });
    board.value[addTargetColumn.value].unshift(card);
  }
  persist();
  modalVisible.value = false;
}

function removeCard(cardId: string) {
  const found = findCard(board.value, cardId);
  if (!found) return;
  board.value[found.column].splice(found.index, 1);
  persist();
  message.success('已删除任务');
}

// 姓名首字作为头像内容（中文取首字，英文取首字母）
function avatarText(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  const first = trimmed.charAt(0);
  return /[a-zA-Z]/.test(first) ? first.toUpperCase() : first;
}

// 统计总数，用于工具栏展示
const totalCount = computed(() => COLUMN_DEFS.reduce((sum, col) => sum + board.value[col.id].length, 0));

onMounted(async () => {
  await loadProjects();
  board.value = loadBoard(currentProjectId.value);
});
</script>

<template>
  <div class="kanban-page">
    <!-- 工具栏 -->
    <header class="kanban-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-label">项目</span>
        <NSelect v-model:value="currentProjectId" :options="projectOptions" :style="{ width: '220px' }" size="medium" />
        <span class="toolbar-count">共 {{ totalCount }} 个任务</span>
      </div>
      <div class="toolbar-right">
        <NButton tertiary @click="loadProjects">
          <template #icon><NIcon :component="CreateOutline" /></template>
          刷新项目
        </NButton>
      </div>
    </header>

    <!-- 三列看板 -->
    <div class="kanban-board">
      <section
        v-for="col in COLUMN_DEFS"
        :key="col.id"
        class="kanban-column"
        :class="{ 'is-drag-over': dropTarget.column === col.id }"
      >
        <!-- 列头 -->
        <header class="column-header">
          <div class="column-title">
            <span class="column-name">{{ col.title }}</span>
            <NTag size="small" round :bordered="false" class="column-count">
              {{ board[col.id].length }}
            </NTag>
          </div>
          <NButton quaternary circle size="small" title="新增任务" @click="openAdd(col.id)">
            <template #icon><NIcon :component="AddOutline" /></template>
          </NButton>
        </header>

        <!-- 列体（拖拽放置区） -->
        <div class="column-body" @dragover="onColumnDragOver(col.id, $event)" @drop="onDrop(col.id)">
          <div v-if="showIndicator(col.id, 0)" class="drop-indicator" />

          <template v-for="(card, i) in board[col.id]" :key="card.id">
            <article
              class="task-card"
              :class="{ 'is-dragging': dragCardId === card.id }"
              draggable="true"
              @dragstart="onDragStart(card.id, col.id, $event)"
              @dragend="onDragEnd"
              @dragover="onCardDragOver(col.id, i, $event)"
              @click="openEdit(card.id)"
            >
              <div class="card-title">{{ card.title }}</div>
              <div v-if="card.description" class="card-desc">{{ card.description }}</div>

              <footer class="card-footer">
                <NTag :type="PRIORITY_META[card.priority].type" size="small" round>
                  {{ PRIORITY_META[card.priority].label }}优先级
                </NTag>

                <span class="card-spacer" />

                <NSpace v-if="card.assignee" :size="6" align="center" class="assignee">
                  <NAvatar
                    :size="22"
                    round
                    :style="{ backgroundColor: card.assignee.color, color: '#fff', fontSize: '12px' }"
                  >
                    {{ avatarText(card.assignee.name) }}
                  </NAvatar>
                  <span class="assignee-name">{{ card.assignee.name }}</span>
                </NSpace>

                <NPopconfirm positive-text="删除" negative-text="取消" @positive-click="removeCard(card.id)">
                  <template #trigger>
                    <NButton quaternary circle size="tiny" class="card-del" title="删除任务" @click.stop>
                      <template #icon><NIcon :component="TrashOutline" /></template>
                    </NButton>
                  </template>
                  确认删除该任务？
                </NPopconfirm>
              </footer>
            </article>

            <div v-if="showIndicator(col.id, i + 1)" class="drop-indicator" />
          </template>

          <NEmpty
            v-if="board[col.id].length === 0"
            size="small"
            description="暂无任务，点击右上角 + 新增"
            class="column-empty"
          />
        </div>
      </section>
    </div>

    <!-- 新增 / 编辑 弹窗 -->
    <NModal
      v-model:show="modalVisible"
      :title="modalTitle"
      preset="card"
      style="width: 480px; max-width: 92vw"
      :mask-closable="false"
    >
      <NForm :model="formModel" label-placement="top">
        <NFormItem label="任务标题" required>
          <NInput
            v-model:value="formModel.title"
            placeholder="请输入任务标题"
            maxlength="50"
            show-count
            @keydown.enter.prevent="handleSave"
          />
        </NFormItem>

        <NFormItem label="任务描述">
          <NInput
            v-model:value="formModel.description"
            type="textarea"
            placeholder="补充说明（可选）"
            :autosize="{ minRows: 2, maxRows: 5 }"
            maxlength="200"
            show-count
          />
        </NFormItem>

        <NFormItem label="优先级">
          <NRadioGroup v-model:value="formModel.priority">
            <NSpace>
              <NRadio value="high">高</NRadio>
              <NRadio value="medium">中</NRadio>
              <NRadio value="low">低</NRadio>
            </NSpace>
          </NRadioGroup>
        </NFormItem>

        <NFormItem label="负责人">
          <div class="assignee-editor">
            <NInput v-model:value="formModel.assigneeName" placeholder="输入负责人姓名（可选）" :style="{ flex: 1 }" />
            <NAvatar
              v-if="formModel.assigneeName.trim()"
              :size="28"
              round
              :style="{ backgroundColor: formModel.assigneeColor, color: '#fff', fontSize: '13px' }"
            >
              {{ avatarText(formModel.assigneeName) }}
            </NAvatar>
            <div class="color-swatches">
              <button
                v-for="c in AVATAR_COLORS"
                :key="c"
                type="button"
                class="swatch"
                :class="{ active: formModel.assigneeColor === c }"
                :style="{ backgroundColor: c }"
                :title="c"
                @click="formModel.assigneeColor = c"
              />
            </div>
          </div>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.kanban-page {
  padding: 16px;
  min-height: calc(100dvh - 120px);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

/* ===== 工具栏 ===== */
.kanban-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-label {
  font-size: 14px;
  font-weight: 600;
  color: #1f2329;
}

.toolbar-count {
  font-size: 13px;
  color: #8a9099;
}

/* ===== 看板区 ===== */
.kanban-board {
  display: flex;
  gap: 16px;
  flex: 1;
  overflow-x: auto;
  padding-bottom: 8px;
}

.kanban-column {
  flex: 1 1 0;
  min-width: 300px;
  max-width: 460px;
  background: var(--fill-3);
  border: 1px solid var(--line-color);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 170px);
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.kanban-column.is-drag-over {
  background: #e8f1ff;
  border-color: rgb(var(--primary-color));
  box-shadow: inset 0 0 0 1px #0088fe;
}

.column-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 12px 10px;
  border-bottom: 1px solid var(--line-color);
}

.column-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.column-name {
  font-size: 14px;
  font-weight: 600;
  color: #1f2329;
}

.column-count {
  background: var(--fill-3);
  color: #5a6068;
}

.column-body {
  flex: 1;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

.column-empty {
  margin: auto;
}

/* ===== 卡片 ===== */
.task-card {
  background: var(--surface-bg-color);
  border: 1px solid #eef0f3;
  border-radius: 10px;
  padding: 12px;
  cursor: grab;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.06);
  transition:
    box-shadow 0.18s ease,
    transform 0.18s ease,
    border-color 0.18s ease;
}

.task-card:hover {
  box-shadow: 0 6px 16px rgba(16, 24, 40, 0.12);
  transform: translateY(-1px);
  border-color: #d8dde3;
}

.task-card:active {
  cursor: grabbing;
}

.task-card.is-dragging {
  opacity: 0.4;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  color: #1f2329;
  word-break: break-word;
}

.card-desc {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.5;
  color: #5a6068;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-footer {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-spacer {
  flex: 1;
}

.assignee {
  max-width: 120px;
}

.assignee-name {
  font-size: 12.5px;
  color: #5a6068;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-del {
  opacity: 0;
  transition: opacity 0.15s ease;
}

.task-card:hover .card-del {
  opacity: 1;
}

/* ===== 落点指示线 ===== */
.drop-indicator {
  height: 3px;
  border-radius: 2px;
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 2px rgba(0, 136, 254, 0.18);
}

/* ===== 弹窗内负责人编辑 ===== */
.assignee-editor {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.color-swatches {
  display: flex;
  gap: 6px;
}

.swatch {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  padding: 0;
  outline: none;
}

.swatch.active {
  border-color: #1f2329;
}

/* ===== 响应式 ===== */
@media (max-width: 768px) {
  .kanban-board {
    flex-direction: column;
    overflow-x: visible;
  }

  .kanban-column {
    min-width: 0;
    max-width: none;
    max-height: none;
  }

  .column-body {
    max-height: 50dvh;
  }
}
</style>
