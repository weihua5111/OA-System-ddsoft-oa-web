<script setup lang="ts">
/**
 * 会议报名弹窗
 *
 * 支持个人报名和单位报名两种方式
 */
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSpace,
  NSpin,
  NTag,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import { AddOutline, CloseOutline } from '@vicons/ionicons5';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { deptSignup, fetchCompanyTree, singleSignup } from '../api';

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    meetingId?: string;
  }>(),
  {
    visible: true,
    meetingId: ''
  }
);
const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'success'): void;
}>();
const route = useRoute();
const currentMeetingId = computed(() => {
  const routeMeetingId = route.query.meetingId ?? route.query.id;
  return props.meetingId || (Array.isArray(routeMeetingId) ? routeMeetingId[0] : routeMeetingId) || '';
});

const message = useMessage();

/** 提交状态 */
const loading = ref(false);

/** 报名方式 */
const signupMode = ref<'single' | 'dept'>('single');

/** 备注 */
const memo = ref('');

/** 单位报名时的报名单位（后端 deptSignup 要求真实部门ID） */
const signupDeptId = ref<number | null>(null);

/** 部门树选项 */
const deptTree = ref<any[]>([]);

/** 加载部门树 */
async function loadDeptTree() {
  try {
    const res = await fetchCompanyTree();
    if (res?.data) {
      deptTree.value = res.data;
    }
  } catch (error) {
    console.error('加载部门树失败:', error);
  }
}

/** 参与人员列表 */
const joinUserList = ref<Array<{ id: number; name: string; photo?: string; nickName?: string; userName?: string }>>([]);

/** 请假人员列表 */
const leaveUserList = ref<Array<{ id: number; name: string; photo?: string; nickName?: string; userName?: string }>>(
  []
);

/** 用户选择器 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorMode = ref<'join' | 'leave'>('join');

/** 添加参与人员 */
function handleAddJoinUser() {
  userSelectorMode.value = 'join';
  userSelectorRef.value?.show(
    joinUserList.value.map(u => ({ id: u.id, name: u.name || u.nickName || u.userName || '', photo: u.photo }))
  );
}

/** 添加请假人员 */
function handleAddLeaveUser() {
  userSelectorMode.value = 'leave';
  userSelectorRef.value?.show(
    leaveUserList.value.map(u => ({ id: u.id, name: u.name || u.nickName || u.userName || '', photo: u.photo }))
  );
}

/** 用户选择确认 */
function handleUserSelectorConfirm(users: any[]) {
  if (userSelectorMode.value === 'join') {
    joinUserList.value = [...joinUserList.value, ...users];
  } else {
    leaveUserList.value = [...leaveUserList.value, ...users];
  }
}

/** 移除参与人员 */
function handleRemoveJoinUser(index: number) {
  joinUserList.value.splice(index, 1);
}

/** 移除请假人员 */
function handleRemoveLeaveUser(index: number) {
  leaveUserList.value.splice(index, 1);
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 重置表单 */
function resetForm() {
  signupMode.value = 'single';
  memo.value = '';
  signupDeptId.value = null;
  joinUserList.value = [];
  leaveUserList.value = [];
}

/** 提交报名 */
async function handleSubmit() {
  if (!currentMeetingId.value) {
    message.error('缺少会议ID');
    return;
  }

  if (!memo.value.trim()) {
    message.error('请填写备注');
    return;
  }

  loading.value = true;

  try {
    if (signupMode.value === 'single') {
      // 个人报名
      await singleSignup({
        meetingId: currentMeetingId.value,
        memo: memo.value,
        joinFlag: '1'
      });
      message.success('个人报名成功');
    } else {
      // 单位报名
      if (!signupDeptId.value) {
        message.error('请选择报名单位');
        loading.value = false;
        return;
      }
      if (joinUserList.value.length === 0 && leaveUserList.value.length === 0) {
        message.error('请选择参加人或请假人');
        loading.value = false;
        return;
      }

      await deptSignup({
        meetingId: currentMeetingId.value,
        deptId: signupDeptId.value,
        memo: memo.value,
        userIds: [...joinUserList.value.map(u => String(u.id)), ...leaveUserList.value.map(u => String(u.id))],
        contentUrl: '/meeting/meetingDetails?id=',
        appContentUrl: '/app/index.html#/meeting/meetingDetails?id='
      });
      message.success('单位报名成功');
    }

    emit('success');
    handleClose();
  } catch (error) {
    console.error('报名失败:', error);
    message.error('报名失败');
  } finally {
    loading.value = false;
  }
}

/** 监听显示状态 */
watch(
  () => props.visible,
  val => {
    if (val) {
      resetForm();
      loadDeptTree();
    }
  }
);
</script>

<template>
  <div class="meeting-signup-page">
    <NModal :show="visible" preset="card" title="会议报名" style="width: 500px" @close="handleClose">
      <NSpin :show="loading">
        <NForm :model="{}" label-placement="left" label-width="90">
          <!-- 报名方式 -->
          <NFormItem label="报名方式">
            <NRadioGroup v-model:value="signupMode">
              <NRadio value="single">个人报名</NRadio>
              <NRadio value="dept">单位报名</NRadio>
            </NRadioGroup>
          </NFormItem>

          <!-- 报名单位（单位报名时显示） -->
          <NFormItem v-show="signupMode === 'dept'" label="报名单位" required>
            <NTreeSelect
              v-model:value="signupDeptId"
              :options="deptTree"
              placeholder="请选择报名单位"
              clearable
              default-expand-all
            />
          </NFormItem>

          <!-- 参与人员（单位报名时显示） -->
          <NFormItem v-show="signupMode === 'dept'" label="参加人员">
            <div class="user-list">
              <div v-for="(user, index) in joinUserList" :key="user.id" class="user-item">
                <NAvatar :size="32" round>{{ (user.name || user.nickName || user.userName || 'U').charAt(0) }}</NAvatar>
                <span class="user-name">{{ user.name || user.nickName || user.userName }}</span>
                <NButton quaternary circle size="small" @click="handleRemoveJoinUser(index)">
                  <template #icon>
                    <NIcon :component="CloseOutline" aria-hidden="true" />
                  </template>
                </NButton>
              </div>
              <NButton quaternary @click="handleAddJoinUser">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                添加
              </NButton>
            </div>
          </NFormItem>

          <!-- 请假人员（单位报名时显示） -->
          <NFormItem v-show="signupMode === 'dept'" label="请假人员">
            <div class="user-list">
              <div v-for="(user, index) in leaveUserList" :key="user.id" class="user-item">
                <NAvatar :size="32" round>{{ (user.name || user.nickName || user.userName || 'U').charAt(0) }}</NAvatar>
                <span class="user-name">{{ user.name || user.nickName || user.userName }}</span>
                <NTag size="small" type="warning" style="margin-left: 4px">请假</NTag>
                <NButton quaternary circle size="small" @click="handleRemoveLeaveUser(index)">
                  <template #icon>
                    <NIcon :component="CloseOutline" aria-hidden="true" />
                  </template>
                </NButton>
              </div>
              <NButton quaternary @click="handleAddLeaveUser">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                添加
              </NButton>
            </div>
          </NFormItem>

          <!-- 备注 -->
          <NFormItem label="备注">
            <NInput
              v-model:value="memo"
              type="textarea"
              placeholder="请输入备注"
              :autosize="{ minRows: 3, maxRows: 6 }"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="handleClose">取消</NButton>
            <NButton type="primary" :loading="loading" @click="handleSubmit">提交报名</NButton>
          </NSpace>
        </template>
      </NSpin>
    </NModal>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelectorConfirm" />
  </div>
</template>

<style scoped lang="scss">
.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  min-height: 60px;
  width: 100%;

  .user-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 8px;
    background: rgb(var(--container-bg-color));
    border-radius: 20px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);

    .user-name {
      max-width: 80px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
</style>
