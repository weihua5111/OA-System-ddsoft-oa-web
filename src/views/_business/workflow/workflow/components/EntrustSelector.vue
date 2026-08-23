<script setup lang="ts">
/**
 * 委托选择器组件
 * @description 对齐旧前端 EntrustSelector.vue 功能
 *              用于将当前任务委托给其他人处理
 *
 * @example
 * <EntrustSelector
 *   ref="entrustSelectorRef"
 *   v-model:visible="visible"
 *   :inst-id="row.instid"
 *   :task-id="row.taskid"
 *   :step-id="row.stepid"
 *   :bus-name="row.name"
 *   @ok="handleEntrustSuccess"
 * />
 */
import { ref, watch, computed } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NText,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';
import { fetchDelegateTask } from '@/service/api/workflow';
import UserSelector from './UserSelector.vue';

defineOptions({ name: 'EntrustSelector' });

const props = withDefaults(defineProps<{
  /** 弹窗显隐 */
  visible?: boolean;
  /** 流程实例ID */
  instId?: string;
  /** 任务ID */
  taskId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 业务名称（用于消息模板） */
  busName?: string;
}>(), {
  visible: false,
  instId: '',
  taskId: '',
  stepId: '',
  busName: ''
});

const emit = defineEmits<{
  'update:visible': [val: boolean];
  /** 确认回调 */
  confirm: [data: { targetUserId: string; message: string }];
  /** 委托成功回调 */
  ok: [];
  /** 取消回调 */
  cancel: [];
  /** 选择用户事件 */
  'select-user': [];
}>();

const message = useMessage();

/** visible 双向代理（v-model 不能直接绑 prop） */
const visibleModel = computed({
  get: () => props.visible,
  set: (val: boolean) => emit('update:visible', val)
});

/** 受托人ID */
const sponsorUserId = ref('');
/** 受托人名称 */
const sponsorUserName = ref('');
/** 委托消息内容 */
const messageContent = ref('');
/** 提交中状态 */
const submitting = ref(false);
/** 用户选择器引用 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/**
 * 生成默认委托消息
 */
function generateDefaultMessage() {
  if (props.busName) {
    messageContent.value = `您有一条待办业务："关于${props.busName}"的，请及时办理！`;
  } else {
    messageContent.value = '您有一条待办业务，请及时办理！';
  }
}

/**
 * 选择委托人 - 打开用户选择器
 * @description 对齐旧前端 setStepUser() 函数
 */
function handleSelectUser() {
  emit('select-user');
  // 打开用户选择器
  userSelectorRef.value?.show();
}

/**
 * 清除选择的委托人
 * @description 对齐旧前端 clearStepUser() 函数
 */
function clearStepUser() {
  sponsorUserId.value = '';
  sponsorUserName.value = '';
}

/**
 * 设置选中的用户（由 UserSelector 回调调用）
 * @description 对齐旧前端 setSelectedUser() 函数
 */
function setSelectedUser(user: { id?: string; loginName?: string; name?: string }) {
  if (user) {
    sponsorUserId.value = user.id || user.loginName || '';
    sponsorUserName.value = user.name || '';
  }
}

/**
 * 提交委托
 * @description 对齐旧前端 handleSubmit() 函数
 */
async function handleSubmit() {
  if (!sponsorUserId.value) {
    message.warning('请选择委托人');
    return;
  }

  submitting.value = true;
  try {
    await fetchDelegateTask({
      taskId: props.taskId,
      targetUserId: sponsorUserId.value,
      message: messageContent.value
    });
    message.success('委托成功');
    emit('ok');
    emit('update:visible', false);
  } catch (error) {
    console.error('委托失败:', error);
    message.error('委托失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 取消
 */
function handleCancel() {
  emit('cancel');
  emit('update:visible', false);
}

/**
 * 弹窗关闭
 */
function handleClose(val: boolean) {
  emit('update:visible', val);
}

/**
 * UserSelector 确认回调。
 * @description UserSelector 触发 emit('confirm', SelectedUser[])，SelectedUser 包含：
 *   - key:   等同于 userId（两者一致，因为 UserSelector 的 key = String(item.id)）
 *   - userId: 用户ID
 *   - name: 用户姓名
 *   - loginName: 登录名
 *   - deptName: 部门名
 * 这里取第一个用户（limit=1）的 userId/key 作为委托人ID。
 */
function handleUserSelectorConfirm(users: Array<{ key: string; userId?: string; name: string; loginName?: string; deptName?: string }>) {
  if (Array.isArray(users) && users.length > 0) {
    const user = users[0];
    // 优先用 userId，其次用 key（理论上相等）
    sponsorUserId.value = user.userId || user.key || '';
    sponsorUserName.value = user.name || '';
  }
}

/**
 * 弹出用户选择器（供父组件调用）
 */
function showUserSelector() {
  userSelectorRef.value?.show();
}

// 监听 visible 变化
watch(() => props.visible, (visible) => {
  if (visible) {
    // 重置表单状态
    sponsorUserId.value = '';
    sponsorUserName.value = '';
    generateDefaultMessage();
  }
});

// 监听 busName 变化，更新消息内容
watch(() => props.busName, () => {
  if (props.visible) {
    generateDefaultMessage();
  }
});

// 暴露方法给父组件调用
defineExpose({
  /** 设置选中的用户 */
  setSelectedUser,
  /** 弹出用户选择器 */
  showUserSelector
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="entrust-selector-modal"
    style="width: 600px"
    :title="'委托'"
    @update:show="handleClose"
  >
    <div class="entrust-content">
      <!-- 委托人选择 -->
      <NCard size="small" class="entrust-card">
        <NText :depth="3" style="margin-bottom: 10px; display: block">
          委托人：
        </NText>
        <NText strong style="margin-right: 16px">
          {{ sponsorUserName || '未选择' }}
        </NText>
        <NSpace vertical size="small" style="margin-top: 10px">
          <!-- 选择委托人按钮 -->
          <NButton type="primary" size="small" @click="handleSelectUser">
            选择委托人
          </NButton>
          <!-- 清空委托人按钮 -->
          <NButton size="small" @click="clearStepUser">
            清空委托人
          </NButton>
        </NSpace>
      </NCard>

      <!-- 消息通知 -->
      <NCard size="small" class="message-card" style="margin-top: 12px">
        <NForm labelPlacement="left" labelWidth="80">
          <NFormItem label="消息通知:">
            <NInput
              v-model:value="messageContent"
              type="textarea"
              :rows="4"
              placeholder="请输入消息通知内容"
            />
          </NFormItem>
        </NForm>
      </NCard>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确认</NButton>
      </NSpace>
    </template>

    <!--
      用户选择器（用于选择受托人）
      20260722-修复：
      1. 添加 :visible="visible" 确保 UserSelector 能响应弹窗显隐状态
      2. 添加 :auto-load="true" 确保 UserSelector 自动加载用户树数据
      3. @confirm → @ok：与 detail.vue 侧统一（UserSelector 统一改为 emit @ok）
    -->
    <UserSelector
      ref="userSelectorRef"
      v-model:visible="visibleModel"
      multiple
      :limit="1"
      :auto-load="true"
      @ok="handleUserSelectorConfirm"
    />
  </NModal>
</template>

<style scoped>
.entrust-content {
  padding: 8px 0;
}

.entrust-card {
  background-color: ghostwhite;
}

.message-card {
  background-color: ghostwhite;
}
</style>
