<script setup lang="ts">
import { ref } from 'vue';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'TaskIntegration'
});

interface Emits {
  (e: 'update'): void;
  (e: 'close'): void;
}

/** 弹窗显示状态 */
const isModalVisible = ref(false);

/** 当前任务数据 */
const currentTaskData = ref<any>(null);

/** 弹窗引用 */
const modalRef = ref<any>(null);

/** 显示任务编辑弹窗
 * @param data 任务数据
 */
function showModal(data?: any) {
  currentTaskData.value = data || null;
  isModalVisible.value = true;
}

/** 关闭弹窗 */
function handleClose() {
  isModalVisible.value = false;
  currentTaskData.value = null;
  emit('close');
}

/** 保存成功回调 */
function handleSaved() {
  emit('update');
  handleClose();
}

/** 暴露方法给父组件 */
defineExpose({
  showModal
});
</script>

<template>
  <!--
    任务编辑组件集成点
    实际项目中应替换为真实的任务编辑组件
    例如：import AddTask from '@/views/task/addTaskList.vue';
  -->
  <NModal
    v-model:show="isModalVisible"
    preset="card"
    :title="currentTaskData ? '编辑任务' : '新建任务'"
    class="task-edit-modal"
    :style="{ width: '900px', maxHeight: '90vh' }"
    :bordered="false"
    @close="handleClose"
  >
    <div class="task-edit-content">
      <!-- 占位内容 - 实际项目中替换为真实的任务编辑组件 -->
      <NResult status="info" title="任务编辑组件集成点">
        <template #footer>
          <p v-if="currentTaskData">任务ID: {{ currentTaskData.id || 'N/A' }}</p>
          <div class="result-actions">
            <NButton @click="handleClose">取消</NButton>
            <NButton type="primary" @click="handleSaved">保存</NButton>
          </div>
        </template>
      </NResult>
    </div>
  </NModal>
</template>

<style scoped lang="scss">
.task-edit-modal {
  :deep(.n-card__content) {
    padding: 16px;
  }
}

.task-edit-content {
  min-height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;

  .result-actions {
    display: flex;
    gap: 12px;
    justify-content: center;
    margin-top: 16px;
  }
}
</style>
