<script setup lang="ts">
// 20261127-chenweihua：依赖 tab——前置任务树选择 + FS/SS/FF/SF + 滞后天数；
// 环检测拒绝时后端返回环路径原文，这里 NAlert 原样展示（不做二次翻译）。
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { TreeSelectOption } from 'naive-ui';
import { pmTaskApi } from '@/service/api/pm';
import type { PmTask, PmTaskDep } from '@/types/api/pm';
import { DEP_TYPE_OPTIONS, errMsg, flattenTasks } from './taskShared';

const props = defineProps<{ task: PmTask; projectId: string }>();
const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const deps = ref<PmTaskDep[]>([]);
const taskMap = ref<Map<string, PmTask>>(new Map());
const treeOptions = ref<TreeSelectOption[]>([]);
const loading = ref(false);
const error = ref('');
const addShow = ref(false);
const submitting = ref(false);
const addError = ref('');
const form = ref({ predId: null as string | null, depType: 'FS', lagDays: 0 });

const currentId = computed(() => String(props.task.id));

function label(id: string): string {
  const t = taskMap.value.get(String(id));
  return t ? `${t.taskCode ? `${t.taskCode} ` : ''}${t.title}` : String(id);
}

function toOptions(tasks: PmTask[]): TreeSelectOption[] {
  return tasks
    .filter(t => String(t.id) !== currentId.value)
    .map(t => ({
      key: t.id,
      label: `${t.taskCode ? `${t.taskCode} ` : ''}${t.title}`,
      children: t.children?.length ? toOptions(t.children) : undefined
    }));
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [depList, tree] = await Promise.all([pmTaskApi.deps(props.task.id), pmTaskApi.tree(props.projectId)]);
    deps.value = depList || [];
    const flat = flattenTasks(tree || []);
    taskMap.value = new Map(flat.map(t => [String(t.id), t]));
    treeOptions.value = toOptions(tree || []);
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    loading.value = false;
  }
}

watch(() => props.task.id, load, { immediate: true });

function openAdd() {
  form.value = { predId: null, depType: 'FS', lagDays: 0 };
  addError.value = '';
  addShow.value = true;
}

async function submitAdd() {
  if (!form.value.predId) {
    addError.value = '请选择前置任务';
    return;
  }
  submitting.value = true;
  addError.value = '';
  try {
    await pmTaskApi.addDep({
      projectId: props.projectId,
      predId: form.value.predId,
      succId: props.task.id,
      depType: form.value.depType,
      lagDays: form.value.lagDays
    });
    message.success('依赖已添加');
    addShow.value = false;
    load();
    emit('changed');
  } catch (e) {
    // 环检测/自依赖/重复边：后端消息含环路径，原文展示
    addError.value = errMsg(e);
  } finally {
    submitting.value = false;
  }
}

async function removeDep(dep: PmTaskDep) {
  try {
    await pmTaskApi.removeDep(dep.id);
    message.success('依赖已删除');
    load();
    emit('changed');
  } catch (e) {
    error.value = errMsg(e);
  }
}

function direction(dep: PmTaskDep): string {
  return String(dep.succId) === currentId.value ? '前置' : '后继';
}

function otherId(dep: PmTaskDep): string {
  return String(dep.succId) === currentId.value ? dep.predId : dep.succId;
}
const modalStyle = { width: '640px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <div class="pm-deps">
    <NAlert v-if="error" type="error" :bordered="false" class="pm-deps__error">{{ error }}</NAlert>
    <NSpin :show="loading">
      <NEmpty v-if="!deps.length && !loading" size="small" description="暂无依赖关系" />
      <div v-else class="pm-deps__list">
        <div v-for="dep in deps" :key="dep.id" class="pm-deps__row">
          <NTag size="small" :bordered="false">{{ direction(dep) }}</NTag>
          <span class="pm-deps__name">{{ label(otherId(dep)) }}</span>
          <span class="pm-deps__meta">{{ dep.depType || 'FS' }} · 滞后 {{ dep.lagDays ?? 0 }} 天</span>
          <NButton size="tiny" quaternary type="error" @click="removeDep(dep)">删除</NButton>
        </div>
      </div>
    </NSpin>
    <NButton size="small" type="primary" ghost class="pm-deps__add-btn" @click="openAdd">添加依赖</NButton>

    <NModal
      :show="addShow"
      preset="card"
      :style="modalStyle"
      title="添加前置依赖"
      class="task-deps-modal"
      @update:show="v => (addShow = v)"
    >
      <NAlert v-if="addError" type="error" :bordered="false" class="pm-deps__error">{{ addError }}</NAlert>
      <NForm label-placement="left" label-width="88">
        <NFormItem label="前置任务" required>
          <NTreeSelect
            v-model:value="form.predId"
            :options="treeOptions"
            filterable
            clearable
            key-field="key"
            label-field="label"
            children-field="children"
            placeholder="搜索并选择前置任务"
          />
        </NFormItem>
        <NFormItem label="依赖类型">
          <NSelect v-model:value="form.depType" :options="DEP_TYPE_OPTIONS" />
        </NFormItem>
        <NFormItem label="滞后天数">
          <NInputNumber v-model:value="form.lagDays" :min="-365" :max="365" class="pm-deps__full" />
          <template #feedback>负值表示提前量</template>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addShow = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="submitAdd">添加</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.task-deps-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.pm-deps__error {
  margin-bottom: 8px;
  white-space: pre-wrap;
}
.pm-deps__list {
  display: flex;
  flex-direction: column;
}
.pm-deps__row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--line-color);
}
.pm-deps__row:hover {
  background: var(--hover-bg-color);
}
.pm-deps__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--text-1);
}
.pm-deps__meta {
  font-size: 12px;
  color: var(--text-3);
}
.pm-deps__add-btn {
  margin-top: 8px;
}
.pm-deps__full {
  width: 100%;
}
</style>
