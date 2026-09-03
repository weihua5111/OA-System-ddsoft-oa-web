<script setup lang="ts">
/**
 * TaskMini 催办组件
 * 对应j前端 taskMini/urge.vue
 */
import { defineOptions } from 'vue';
import { ref } from 'vue';
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NAvatar,
  NIcon,
  NCheckbox,
  useMessage
} from 'naive-ui';
import { fetchTaskMiniUrge } from '@/service/api/oa';

defineOptions({ name: 'TaskMiniUrge' });

const message = useMessage();

// ==================== 属性 ====================

const props = defineProps<{
  users: any[];
  taskId: string;
}>();

const emit = defineEmits<{
  (e: 'success'): void;
}>();

// ==================== 状态 ====================

/** 弹窗可见性 */
const visible = ref(false);

/** 提交加载状态 */
const submitLoading = ref(false);

/** 催办内容 */
const content = ref('请尽快按时按量完成工作任务。');

/** 选中的用户列表 */
const selectedUsers = ref<any[]>([]);

// ==================== 方法 ====================

/** 打开弹窗 */
function show() {
  selectedUsers.value = props.users.map(u => ({
    ...u,
    check: false
  }));
  content.value = '请尽快按时按量完成工作任务。';
  visible.value = true;
}

/** 切换选中状态 */
function toggleCheck(index: number) {
  selectedUsers.value[index].check = !selectedUsers.value[index].check;
}

/** 提交催办 */
async function handleSubmit() {
  const selectedIds = selectedUsers.value
    .filter(u => u.check)
    .map(u => u.id);

  if (selectedIds.length === 0) {
    message.error('请选择催办人员');
    return;
  }

  submitLoading.value = true;
  try {
    await fetchTaskMiniUrge({
      id: props.taskId,
      orderId: props.taskId,
      userIds: selectedIds,
      content: content.value,
      contentUrl: '/task/taskDetails?taskId=',
      appContentUrl: '/app/index.html#/task/taskDetails?taskId='
    });

    message.success('催办成功');
    visible.value = false;
    emit('success');
  } catch (error: any) {
    message.error(error.message || '催办失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 取消 */
function handleCancel() {
  visible.value = false;
  selectedUsers.value = [];
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    title="催办"
    style="width: 500px"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="80">
      <NFormItem label="选择人员">
        <div class="user-list">
          <div
            v-for="(user, index) in selectedUsers"
            :key="user.id"
            class="user-item"
            @click="toggleCheck(index)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <div class="checkbox-wrapper">
              <NCheckbox
                :checked="user.check"
                @click.stop="toggleCheck(index)"
              />
            </div>
            <NAvatar
              :size="40"
              :src="user.photo ? `/api${user.photo}` : undefined"
            />
            <span class="user-name">{{ user.name }}</span>
            <span v-if="user.check" class="check-icon">
              <NIcon name="check-circle" aria-hidden="true" />
            </span>
          </div>
        </div>
      </NFormItem>

      <NFormItem label="催办内容">
        <NInput
          v-model:value="content"
          type="textarea"
          :rows="4"
          placeholder="请输入催办内容"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton
          type="primary"
          :loading="submitLoading"
          @click="handleSubmit"
        >
          确定
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.user-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  position: relative;
  transition: background 0.2s;
}

.user-item:hover {
  background: var(--hover-bg-color);
}

.checkbox-wrapper {
  position: absolute;
  top: -4px;
  right: -4px;
}

.user-name {
  font-size: 12px;
  text-align: center;
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.check-icon {
  position: absolute;
  top: 4px;
  left: 4px;
  color: #52c41a;
}
</style>
