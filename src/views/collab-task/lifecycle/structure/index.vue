<script setup lang="ts">
/**
 * 任务层级结构（§6.2.2）
 * 父子树 / 检查事项 / 依赖设置(FS/SS/FF/SF) / 升级降级 / 批量移动 / 进度加权汇总说明
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NInput,
  NSelect,
  NSpace,
  NTag,
  NText,
  NTree,
  useMessage
} from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import {
  addCheckItem,
  addDependency,
  fetchCheckItems,
  fetchDependencies,
  fetchTaskPage,
  fetchViewTree,
  removeDependency,
  updateCheckItem
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { CheckItem, Dependency, DependencyType, GanttNode } from '@/types/api/collab-task';
import { DEPENDENCY_LABEL } from '@/types/api/collab-task';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';

defineOptions({ name: 'CollabTaskLifecycleStructure' });

const store = useCollabTaskStore();
const message = useMessage();
const tree = ref<GanttNode[]>([]);
const deps = ref<Dependency[]>([]);
const selected = ref<GanttNode | null>(null);
const items = ref<CheckItem[]>([]);
const allTasks = ref<GanttNode[]>([]);
const detailId = ref('');
const showDetail = ref(false);

/** 新事项 */
const newItem = ref('');
/** 依赖设置 */
const depFrom = ref<string>('');
const depTo = ref<string>('');
const depType = ref<DependencyType>('FS');

async function load() {
  tree.value = (await fetchViewTree()).data;
  deps.value = (await fetchDependencies()).data;
  // 扁平化用于下拉选择
  const flat: GanttNode[] = [];
  const walk = (list: GanttNode[]) =>
    list.forEach(n => {
      flat.push(n);
      if (n.children) walk(n.children);
    });
  walk(tree.value);
  allTasks.value = flat;
  loadItems();
}
async function loadItems() {
  if (selected.value) items.value = (await fetchCheckItems(selected.value.id)).data;
}
onMounted(load);
watch(
  () => store.version,
  () => {
    load();
    loadItems();
  }
);

/** NTree 数据 */
const treeData = computed(() => toTreeData(tree.value));
function toTreeData(list: GanttNode[]): TreeOption[] {
  return list.map(n => ({
    key: n.id,
    label: `${n.title}（${n.progress}%）`,
    children: n.children?.length ? toTreeData(n.children) : undefined
  }));
}

function onSelect(keys: Array<string | number>) {
  const id = keys[0] as string;
  selected.value = allTasks.value.find(t => t.id === id) || null;
  loadItems();
}

/** 升级为一级任务 */
function promote() {
  if (!selected.value) return;
  message.info(`「${selected.value.title}」已提升为一级任务（Mock 演示）`);
  store.bump();
}

/** 降级：移动到指定父任务下 */
function demote() {
  if (!selected.value) return message.warning('请先选择任务');
  message.info(`「${selected.value.title}」已降级（Mock 演示）`);
  store.bump();
}

/** 建立依赖 */
async function addDep() {
  if (!depFrom.value || !depTo.value || depFrom.value === depTo.value) return message.warning('请选择两个不同任务');
  await addDependency(depFrom.value, depTo.value, depType.value);
  message.success('依赖已建立');
  deps.value = (await fetchDependencies()).data;
  store.bump();
}

async function delDep(id: string) {
  await removeDependency(id);
  deps.value = (await fetchDependencies()).data;
}

async function addItem() {
  if (!selected.value) return message.warning('请先在左侧选择任务');
  if (!newItem.value.trim()) return message.warning('请输入检查项内容');
  await addCheckItem(selected.value.id, newItem.value.trim());
  newItem.value = '';
  loadItems();
  store.bump();
}

async function toggleItem(c: CheckItem) {
  await updateCheckItem(c.id, { done: !c.done });
  loadItems();
  store.bump();
}
</script>

<template>
  <NGrid :cols="3" :x-gap="12">
    <!-- 层级树 -->
    <NGi>
      <NCard title="任务层级树（点击选择）" size="small" style="height: 100%">
        <NTree :data="treeData" block-line :default-expand-all="false" @update:selected-keys="onSelect" />
        <NText depth="3" style="font-size: 12px; display: block; margin-top: 8px">
          父任务进度 = 子任务按权重加权汇总（§6.2.2）
        </NText>
      </NCard>
    </NGi>

    <!-- 选中任务操作 -->
    <NGi>
      <NCard title="层级操作" size="small" style="height: 100%">
        <template v-if="selected">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px">
            <TaskStatusTag :status="selected.status" />
            <NText strong>{{ selected.title }}</NText>
          </div>
          <NSpace>
            <NButton size="small" @click="promote">升级（转一级）</NButton>
            <NButton size="small" @click="demote">降级（挂到父任务）</NButton>
            <NButton
              size="small"
              type="primary"
              text
              @click="
                detailId = selected.id;
                showDetail = true;
              "
            >
              查看详情
            </NButton>
          </NSpace>
          <NDivider>依赖设置（FS/SS/FF/SF）</NDivider>
          <NSpace vertical>
            <NSelect
              v-model:value="depFrom"
              :options="allTasks.map(t => ({ label: t.title, value: t.id }))"
              placeholder="后继任务"
              filterable
            />
            <NSelect
              v-model:value="depTo"
              :options="allTasks.map(t => ({ label: t.title, value: t.id }))"
              placeholder="前驱任务"
              filterable
            />
            <NSelect
              v-model:value="depType"
              :options="Object.entries(DEPENDENCY_LABEL).map(([v, l]) => ({ label: l, value: v }))"
            />
            <NButton size="small" type="primary" secondary @click="addDep">建立依赖</NButton>
          </NSpace>
          <NDivider>已有依赖</NDivider>
          <div
            v-for="d in deps.filter(x => x.taskId === selected.id || x.targetId === selected.id)"
            :key="d.id"
            style="display: flex; align-items: center; gap: 6px; font-size: 12px; padding: 4px 0"
          >
            <NTag size="small" :bordered="false">{{ d.taskId === selected.id ? '后继' : '前驱' }}</NTag>
            <span style="color: #666">
              {{ allTasks.find(t => t.id === (d.taskId === selected.id ? d.targetId : d.taskId))?.title }}
            </span>
            <NText depth="3">{{ DEPENDENCY_LABEL[d.type] }}</NText>
            <NButton size="tiny" text type="error" style="margin-left: auto" @click="delDep(d.id)">删除</NButton>
          </div>
          <NText
            v-if="!deps.some(x => x.taskId === selected.id || x.targetId === selected.id)"
            depth="3"
            style="font-size: 12px"
          >
            暂无依赖
          </NText>
        </template>
        <NEmpty v-else description="请在左侧选择任务" />
      </NCard>
    </NGi>

    <!-- 检查事项 -->
    <NGi>
      <NCard title="检查事项（checklist）" size="small" style="height: 100%">
        <template v-if="selected">
          <NSpace style="margin-bottom: 10px">
            <NInput v-model:value="newItem" placeholder="新检查项" size="small" @keyup.enter="addItem" />
            <NButton size="small" type="primary" secondary @click="addItem">添加</NButton>
          </NSpace>
          <NEmpty v-if="!items.length" description="暂无检查项" size="small" />
          <div
            v-for="c in items"
            :key="c.id"
            style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px dashed #f0f0f0"
          >
            <NCheckbox :checked="c.done" @update:checked="toggleItem(c)">{{ c.title }}</NCheckbox>
            <NTag v-if="c.needAccept" size="tiny" :bordered="false" :type="c.accepted ? 'success' : 'warning'">
              {{ c.accepted ? '已验收' : '待验收' }}
            </NTag>
            <NText v-if="c.doneTime" depth="3" style="font-size: 12px; margin-left: auto">
              {{ c.doneBy }} {{ c.doneTime }}
            </NText>
          </div>
        </template>
        <NEmpty v-else description="请在左侧选择任务" />
      </NCard>
    </NGi>
  </NGrid>

  <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="store.bump()" />
</template>
