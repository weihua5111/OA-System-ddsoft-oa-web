<script setup lang="ts">
/**
 * 任务检查列表组件
 * @author chenweihua
 * @description 任务目标/检查列表管理
 */
import { ref, computed, reactive, onMounted } from 'vue';
import {
  NButton,
  NIcon,
  NSpace,
  NCheckbox,
  NProgress,
  NEmpty,
  NInput,
  NModal,
  NForm,
  NFormItem,
  useMessage
} from 'naive-ui';
import {
  TrashOutline,
  CreateOutline,
  AddOutline
} from '@vicons/ionicons5';;;
import { h } from 'vue';
import {
  fetchTaskCheck,
  fetchTaskTargetAdd,
  fetchTaskUpdateCheckResult,
  type TaskTarget
} from '@/service/api/oa/task';

const props = defineProps<{
  taskId: string;
  targetList?: TaskTarget[];
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const editVisible = ref(false);
const editForm = reactive({
  isEdit: false,
  id: '',
  content: '',
  stageName: ''
});

// 使用传入的 targetList 或本地列表
const targetList = computed(() => props.targetList || []);

// 计算进度
const progress = computed(() => {
  if (targetList.value.length === 0) return 0;
  const completed = targetList.value.filter(t =>
    t.oaTaskTargetResultList?.some(r => r.isDone)
  ).length;
  return Math.round((completed / targetList.value.length) * 100);
});

// 获取阶段列表
const stageGroups = computed(() => {
  const groups: Record<string, TaskTarget[]> = {};

  targetList.value.forEach(target => {
    const stageName = target.stageName || '默认阶段';
    if (!groups[stageName]) {
      groups[stageName] = [];
    }
    groups[stageName].push(target);
  });

  return Object.entries(groups).map(([name, targets]) => ({
    name,
    targets
  }));
});

// 判断检查项是否完成
function isTargetDone(target: TaskTarget): boolean {
  return target.oaTaskTargetResultList?.some(r => r.isDone) || false;
}

// 切换完成状态
async function handleToggle(target: TaskTarget) {
  if (props.readonly) {
    message.warning('只读模式下不能修改');
    return;
  }

  loading.value = true;
  try {
    const firstResult = target.oaTaskTargetResultList?.[0];
    if (firstResult) {
      await fetchTaskCheck({
        id: target.id,
        resultId: firstResult.id,
        value: isTargetDone(target) ? '0' : '1'
      });
    } else {
      await fetchTaskTargetAdd(props.taskId, target.target);
    }
    message.success(isTargetDone(target) ? '已取消完成' : '已完成');
    emit('refresh');
  } catch {
    message.error('操作失败');
  } finally {
    loading.value = false;
  }
}

// 打开新建
function openCreate() {
  editForm.isEdit = false;
  editForm.id = '';
  editForm.content = '';
  editForm.stageName = '';
  editVisible.value = true;
}

// 打开编辑
function openEdit(target: TaskTarget) {
  editForm.isEdit = true;
  editForm.id = target.id;
  editForm.content = target.target;
  editForm.stageName = target.stageName || '';
  editVisible.value = true;
}

// 保存
async function handleSave() {
  if (!editForm.content.trim()) {
    message.error('请输入检查项内容');
    return;
  }

  submitting.value = true;
  try {
    await fetchTaskTargetAdd(props.taskId, editForm.content);
    message.success('保存成功');
    editVisible.value = false;
    emit('refresh');
  } catch {
    message.error('操作失败');
  } finally {
    submitting.value = false;
  }
}

// 删除
async function handleDelete(target: TaskTarget) {
  // TODO: 调用删除API
  message.info('删除功能待实现');
}
</script>

<template>
  <div class="task-checklist">
    <div class="checklist-header">
      <div class="header-left">
        <span class="title">检查列表</span>
        <span class="count">({{ targetList.length }})</span>
      </div>
      <div v-if="!readonly" class="header-right">
        <NButton size="small" @click="openCreate">
          <template #icon><NIcon aria-hidden="true"><AddOutline /></NIcon></template>
          添加
        </NButton>
      </div>
    </div>

    <!-- 进度条 -->
    <div v-if="targetList.length > 0" class="checklist-progress">
      <NProgress
        type="line"
        :percentage="progress"
        :show-indicator="true"
        :height="8"
        :border-radius="4"
        status="success"
      />
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="targetList.length === 0" description="暂无检查项" />

      <div v-else class="checklist-items">
        <div
          v-for="target in targetList"
          :key="target.id"
          class="checklist-item"
          :class="{ completed: isTargetDone(target) }"
        >
          <div class="item-checkbox">
            <NCheckbox
              :checked="isTargetDone(target)"
              :disabled="readonly"
              @update:checked="handleToggle(target)"
            />
          </div>
          <div class="item-content">
            <span class="item-text">{{ target.target }}</span>
            <span v-if="target.stageName" class="item-stage">{{ target.stageName }}</span>
          </div>
          <div v-if="!readonly" class="item-actions">
            <NSpace>
              <NButton text size="tiny" @click="openEdit(target)">
                <NIcon aria-hidden="true"><CreateOutline /></NIcon>
              </NButton>
              <NButton text size="tiny" type="error" @click="handleDelete(target)">
                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              </NButton>
            </NSpace>
          </div>
        </div>
      </div>
    </NSpin>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="editVisible"
      preset="card"
      :title="editForm.isEdit ? '编辑检查项' : '添加检查项'"
      :style="{ width: '500px' }"
    >
      <NForm label-placement="top">
        <NFormItem label="检查项内容" required>
          <NInput
            v-model:value="editForm.content"
            type="textarea"
            :rows="3"
            placeholder="请输入检查项内容"
          />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="editVisible = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSave">
            保存
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.task-checklist {
  padding: 16px 0;
}

.checklist-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 4px;
}

.title {
  font-weight: 500;
  color: #333;
}

.count {
  color: #999;
  font-size: 13px;
}

.checklist-progress {
  margin-bottom: 16px;
}

.checklist-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.checklist-item {
  display: flex;
  align-items: flex-start;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 6px;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.checklist-item:hover {
  background: #f0f0f0;
}

.checklist-item.completed {
  opacity: 0.7;
}

.checklist-item.completed .item-text {
  text-decoration: line-through;
  color: #999;
}

.item-checkbox {
  margin-right: 12px;
  margin-top: 2px;
}

.item-content {
  flex: 1;
  min-width: 0;
}

.item-text {
  line-height: 1.6;
  word-break: break-all;
}

.item-stage {
  display: inline-block;
  margin-top: 4px;
  font-size: 12px;
  color: #999;
}

.item-actions {
  margin-left: 12px;
  opacity: 0;
  transition: opacity 0.2s;
}

.checklist-item:hover .item-actions {
  opacity: 1;
}
</style>
