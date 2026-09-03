<script setup lang="ts">
/**
 * 会议分享组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 选择分享人员（多选）
 * 2. 选择分享类型：发到聊天、系统信息、短信通知
 * 
 * @author chenweihua (对齐j前端 meetingShare.vue)
 */
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal, NForm, NFormItem, NButton, NSpace, NIcon,
  NAvatar, NCheckboxGroup, NCheckbox, useMessage
} from 'naive-ui';
;
import {
  fetchMeetingShare,
  type TaskMember
} from '@/service/api/oa';

// 引入选择器组件
import UserSelector from '@/views/design/components/UserSelector/index.vue';

// 消息实例
const message = useMessage();

// ==================== Props & Emits ====================

interface Props {
  /** 是否显示弹窗 */
  show: boolean;
  /** 会议ID */
  meetingId?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  meetingId: null
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

// ==================== 状态定义 ====================

/** 弹窗显示状态 */
const modalShow = computed({
  get: () => props.show,
  set: (val) => emit('update:show', val)
});

/** 确认加载状态 */
const confirmLoading = ref(false);

/** 会议ID */
const meetingId = ref<string | null>(null);

/** 分享用户列表 */
const userList = ref<TaskMember[]>([]);

/** 用户选择器相关状态 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 分享类型 */
const shareType = ref('2,3');

// ==================== 计算属性 ====================

/** 分享类型选项 */
const shareTypeOptions = [
  { label: '发到聊天', value: '1' },
  { label: '系统信息', value: '2,3' },
  { label: '短信通知', value: '4' }
];

/** 分享类型复选框值 */
const shareTypeChecked = computed({
  get: () => {
    const type = shareType.value || '';
    return {
      '1': type.includes('1'),
      '2,3': type.includes('2') || type.includes('3'),
      '4': type.includes('4')
    };
  },
  set: (val) => {
    const types: string[] = [];
    if (val['1']) types.push('1');
    if (val['2,3']) types.push('2', '3');
    if (val['4']) types.push('4');
    const uniqueTypes = [...new Set(types)].sort((a, b) => parseInt(a) - parseInt(b));
    shareType.value = uniqueTypes.join(',');
  }
});

// ==================== 方法定义 ====================

/**
 * 显示弹窗（对应j前端 show）
 */
function handleShow(id: string) {
  if (!id) return;
  meetingId.value = id;
  // 重置数据
  userList.value = [];
  shareType.value = '2,3';
  modalShow.value = true;
}

/**
 * 提交（对应j前端 handleSubmit）
 */
async function handleSubmit() {
  if (userList.value.length === 0) {
    message.error('请选择分享用户！');
    return;
  }
  if (!shareType.value) {
    message.error('请选择分享类型！');
    return;
  }
  
  confirmLoading.value = true;
  
  try {
    const data = {
      meetingId: meetingId.value,
      contentUrl: '/meeting/meetingDetails?id=',
      appContentUrl: '/app/index.html#/meeting/meetingDetails?id=',
      shareType: shareType.value,
      userIds: userList.value.map(u => u.id)
    };
    
    await fetchMeetingShare(data);
    message.success('分享成功！');
    modalShow.value = false;
    emit('success');
  } catch (error) {
    console.error('Share error:', error);
    message.error('分享失败');
  } finally {
    confirmLoading.value = false;
  }
}

/**
 * 取消
 */
function handleCancel() {
  modalShow.value = false;
  confirmLoading.value = false;
}

/**
 * 打开用户选择器
 */
function handleOpenUserSelector() {
  userSelectorRef.value?.show(userList.value as any);
}

/**
 * 用户选择回调（集成新系统选择器）
 */
function handleUserConfirm(users: any[]) {
  userList.value = users;
}

/**
 * 设置选中的用户
 */

/**
 * 移除用户
 */
function handleRemoveUser(index: number) {
  userList.value.splice(index, 1);
}

// 暴露方法给父组件
defineExpose({
  show: handleShow
});

/** 监听 props.meetingId 变化，自动加载数据 */
watch(() => props.meetingId, (val) => {
  if (val) {
    handleShow(val);
  }
});
</script>

<template>
  <n-modal
    v-model:show="modalShow"
    preset="dialog"
    title="会议分享"
    :loading="confirmLoading"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <n-form label-placement="left" label-width="80">
      <!-- 分享人员 -->
      <n-form-item label="分享人员">
        <n-space vertical align="start">
          <n-space>
            <div 
              v-for="(u, index) in userList" 
              :key="u.id" 
              class="user-avatar"
            >
              <n-avatar :src="u.photo" round :size="40" />
              <div>{{ u.name }}</div>
              <n-button 
                text 
                type="error" 
                size="tiny"
                @click="handleRemoveUser(index)"
              >
                移除
              </n-button>
            </div>
            <n-button circle @click="handleOpenUserSelector">
              <template #icon>
                <n-icon :component="AddOutline" aria-hidden="true" />
              </template>
            </n-button>
          </n-space>
          <n-text depth="3" style="font-size: 12px">
            点击 + 选择分享人员
          </n-text>
        </n-space>
      </n-form-item>

      <!-- 分享类型 -->
      <n-form-item label="分享类型">
        <n-checkbox-group v-model:value="shareTypeChecked">
          <n-space>
            <n-checkbox value="1" label="发到聊天" />
            <n-checkbox value="2,3" label="系统信息" />
            <n-checkbox value="4" label="短信通知" />
          </n-space>
        </n-checkbox-group>
      </n-form-item>
    </n-form>

    <!-- 用户选择器组件（集成新系统） -->
    <UserSelector
      ref="userSelectorRef"
      :limit="0"
      @confirm="handleUserConfirm"
      @cancel="() => {}"
    />
  </n-modal>
</template>

<style scoped>
.user-avatar {
  margin: 0 10px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
</style>
