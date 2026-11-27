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
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NForm, NFormItem, NInput, NModal, NSpace, NText, useMessage } from 'naive-ui';
import { fetchDelegateTask } from '@/service/api/workflow';
import { useAuthStore } from '@/store/modules/auth';
import UserSelector from './UserSelector.vue';

const props = withDefaults(
  defineProps<{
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
  }>(),
  {
    visible: false,
    instId: '',
    taskId: '',
    stepId: '',
    busName: ''
  }
);

const emit = defineEmits<{
  'update:visible': [val: boolean];
  /** 确认回调 */
  confirm: [data: { targetUserId: string; message: string }];
  /** 委托成功回调：带上受托人信息，供父组件记录操作日志（父组件不要再调一次接口） */
  ok: [data: { userId: string; userName: string; msg: string }];
  /** 取消回调 */
  cancel: [];
  /** 选择用户事件 */
  'select-user': [];
}>();

defineOptions({ name: 'EntrustSelector' });

const message = useMessage();
const authStore = useAuthStore();

/** 20261127-chenweihua：当前登录人姓名，用于默认委托消息「张三把【流程】委托给你，请及时办理。」 */
const currentUserName = computed(() => {
  const user: any = (authStore.userInfo as any)?.user || {};
  return user.userName || user.nickName || user.loginName || '';
});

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
 *
 * 20261127-chenweihua：按用户要求的模板生成，用户可自行修改：
 *   张三把【流程名称】委托给你，请及时办理。
 */
function generateDefaultMessage() {
  const who = currentUserName.value || '同事';
  const name = props.busName || '流程';
  messageContent.value = `${who}把【${name}】委托给你，请及时办理。`;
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
      targetUserId: sponsorUserId.value
    });
    message.success('委托成功');
    // 20261127-chenweihua：把受托人信息回传父组件，父组件只记录操作日志，不再重复调委托接口
    emit('ok', {
      userId: sponsorUserId.value,
      userName: sponsorUserName.value,
      msg: messageContent.value
    });
    emit('update:visible', false);
  } catch (error: any) {
    // 20261127-chenweihua：优先展示后端业务提示（如「你不是本步骤的主办人或经办人，无权限委托。」）
    const msg = error?.message || error?.msg || '';
    message.error(msg && msg !== '委托失败' ? msg : '委托失败');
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
function handleUserSelectorConfirm(
  users: Array<{ key: string; userId?: string; name: string; loginName?: string; deptName?: string }>
) {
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
watch(
  () => props.visible,
  visible => {
    if (visible) {
      // 重置表单状态
      sponsorUserId.value = '';
      sponsorUserName.value = '';
      generateDefaultMessage();
    }
  }
);

// 监听 busName 变化，更新消息内容
watch(
  () => props.busName,
  () => {
    if (props.visible) {
      generateDefaultMessage();
    }
  }
);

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
    title="委托"
    @update:show="handleClose"
  >
    <div class="entrust-content">
      <!-- 委托人选择：20261127-chenweihua 按用户要求改为一行显示（标签 + 姓名 + 两个按钮同一行） -->
      <NCard size="small" class="entrust-card">
        <div class="entrust-line">
          <NText :depth="3">委托人：</NText>
          <NText strong class="entrust-name">{{ sponsorUserName || '未选择' }}</NText>
          <NButton type="primary" size="small" @click="handleSelectUser">选择委托人</NButton>
          <NButton size="small" @click="clearStepUser">清空委托人</NButton>
        </div>
      </NCard>

      <!-- 消息通知 -->
      <NCard size="small" class="message-card" style="margin-top: 12px">
        <NForm label-placement="left" label-width="80">
          <NFormItem label="消息通知:">
            <NInput v-model:value="messageContent" type="textarea" :rows="4" placeholder="请输入消息通知内容" />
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
      20261127-chenweihua：只能选择唯一受托人——limit=1 即单选（设计器版 UserSelector
      用 limit 表达单选/多选，旧的多选 prop 已无意义，去掉避免误读）
    -->
    <UserSelector
      ref="userSelectorRef"
      v-model:visible="visibleModel"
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

/* 20261127-chenweihua：委托人行内布局，不换行 */
.entrust-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  white-space: nowrap;
}

.entrust-line .entrust-name {
  margin-right: 8px;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.message-card {
  background-color: ghostwhite;
}
</style>
