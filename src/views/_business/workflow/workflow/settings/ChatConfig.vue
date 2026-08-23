<script setup lang="ts">
/**
 * ChatConfig - 聊天配置组件
 *
 * 功能（与j前端 100% 对齐）：
 * 1. 在线客服接待人选择（通过用户选择器弹窗）
 * 2. 保存接待人配置
 */
import { defineOptions } from 'vue';
import { ref, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { request } from '@/service/request';

defineOptions({ name: 'ChatConfig' });

// ==================== 类型定义 ====================

interface FlowReceiver {
  /** 记录ID */
  id?: string;
  /** 流程模型ID */
  modelId: string;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
}

interface UserItem {
  id: number;
  userId?: number;
  name: string;
  userName?: string;
  nickName?: string;
  label?: string;
}

// ==================== Props ====================

interface Props {
  flowId: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'success'): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 接待人名称 - 对应j前端 receptionName */
const receptionName = ref('');

/** 接待人ID - 对应j前端 receptionUserId */
const receptionUserId = ref('');

/** 接待人记录ID - 对应j前端 receptionId */
const receptionId = ref('');

/** 保存加载状态 */
const saveLoading = ref(false);

/** 用户选择器引用 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 预选用户列表 */
const preselectedUsers = ref<{ id: string | number; name: string }[]>([]);

// ==================== 方法 ====================

/**
 * 获取业务接待人
 * 对应j前端 getFlowReceiver 方法
 */
async function getFlowReceiver() {
  if (!props.flowId) return;

  try {
    const res = await request<FlowReceiver | null>({
      url: '/flow/business/receiver',
      method: 'get',
      params: { modelId: props.flowId }
    });

    if (res.data) {
      receptionUserId.value = res.data.userId;
      receptionName.value = res.data.userName;
      receptionId.value = res.data.id || '';
    } else {
      receptionUserId.value = '';
      receptionName.value = '';
      receptionId.value = '';
    }
  } catch {
    console.error('加载接待人配置失败');
  }
}

/**
 * 点击选择用户 - 对应j前端 changeUser(1, 'reception')
 * 打开用户选择器，limit=1表示单选，type='reception'表示选择接待人
 */
function handleSelectUser() {
  const preselected = receptionUserId.value
    ? [{ id: receptionUserId.value, name: receptionName.value }]
    : [];
  userSelectorRef.value?.show(preselected);
}

/**
 * 用户选择器确认回调 - 对应j前端 selectusr(data) 方法
 * 将选中的用户设置到接待人字段
 */
function handleUserSelected(users: UserItem[]) {
  if (users && users.length > 0) {
    // 取第一个用户
    const selectedUser = users[0];
    receptionUserId.value = String(selectedUser.id || selectedUser.userId || '');
    receptionName.value = selectedUser.nickName || selectedUser.userName || selectedUser.name || '';
  }
}

/**
 * 保存业务接待人
 * 对应j前端 onSaveFlowReceiver 方法
 */
async function onSaveFlowReceiver() {
  saveLoading.value = true;
  try {
    const params: FlowReceiver = {
      modelId: props.flowId,
      userId: receptionUserId.value,
      userName: receptionName.value
    };

    // 如果有记录ID，说明是更新
    if (receptionId.value) {
      params.id = receptionId.value;
    }

    const res = await request({
      url: '/flow/business/receiver',
      method: 'post',
      data: params
    });

    // 如果返回成功且有ID，更新本地记录ID
    if (res.data?.id) {
      receptionId.value = res.data.id;
    }

    message.success('保存成功');
    emit('success');
  } catch {
    message.error('保存失败');
  } finally {
    saveLoading.value = false;
  }
}

// ==================== 生命周期 ====================

onMounted(() => {
  getFlowReceiver();
});
</script>

<template>
  <div class="chat-config">
    <!-- 配置表单 - 与j前端 layout 完全一致 -->
    <NForm :label-col="{ span: 4 }" :wrapper-col="{ span: 18 }">
      <!-- 在线客服接待人 -->
      <NFormItem label="在线咨询接待人">
        <NSpace align="center">
          <NInput
            v-model:value="receptionName"
            placeholder="请选择"
            readonly
            style="width: 180px; margin-right: 10px"
            @click="handleSelectUser"
          />
          <NButton
            type="primary"
            :loading="saveLoading"
            @click="onSaveFlowReceiver"
          >
            保存
          </NButton>
        </NSpace>
      </NFormItem>
    </NForm>

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="1"
      @confirm="handleUserSelected"
    />
  </div>
</template>

<style scoped>
.chat-config {
  padding: 16px;
}

.chat-config :deep(.n-form-item) {
  margin-bottom: 16px;
}
</style>
