/** * CreateGroup - 创建流程群组弹窗 * @description 工作流创建群组组件，用于创建和管理流程群组及成员 */
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import { AddOutline, PersonOutline } from '@vicons/ionicons5';
import { request } from '@/service/request';
import UserSelector from './UserSelector.vue';
const props = withDefaults(
  defineProps<{
    /** 是否显示 */
    visible: boolean;
    /** 群组数据（编辑模式） */
    groupData?: GroupData;
    /** 刷新树数据回调 */
    getTreeData?: () => void;
  }>(),
  {
    visible: false
  }
);

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', members: GroupMember[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'CreateGroup' });

/** 群组成员 */
export interface GroupMember {
  id: string;
  name: string;
  photo?: string;
  loginame?: string;
  actives?: boolean;
}

/** 群组数据 */
export interface GroupData {
  key?: string;
  title?: string;
}

const message = useMessage();

// 加载状态
const loading = ref(false);

// 群组名称
const groupName = ref('');

// 已选成员列表
const selectMembers = ref<GroupMember[]>([]);

// 用户选择器引用
const userSelectorRef = ref();

// 是否为编辑模式
const isEditMode = computed(() => Boolean(props.groupData?.key));

// 照片基础URL
const photoUrl = '/api';

// 去重后的成员列表
const uniqueMembers = computed(() => {
  const seen = new Set<string>();
  return selectMembers.value.filter(member => {
    const exists = seen.has(member.id);
    seen.add(member.id);
    return !exists;
  });
});

// 监听弹窗显示
watch(
  () => props.visible,
  val => {
    if (val) {
      if (props.groupData) {
        // 编辑模式：加载已有群组数据
        groupName.value = props.groupData.title || '';
        loadGroupMembers();
      } else {
        // 新建模式
        groupName.value = '';
        selectMembers.value = [];
      }
    }
  }
);

// 加载群组成员
async function loadGroupMembers() {
  if (!props.groupData?.key) return;

  try {
    const groupId = props.groupData.key.replace('group_', '');
    const res = await request<Array<Record<string, unknown>>>({
      url: '/flow/userselector/getUserSelectorList',
      method: 'get',
      params: { id: groupId }
    });
    // flat request：res.data 已由 transform 解出后端 R 的 data 载荷
    if (!res.error && Array.isArray(res.data)) {
      selectMembers.value = res.data.map((item: Record<string, unknown>) => ({
        id: String(item.id ?? ''),
        name: String(item.name ?? ''),
        photo: item.photo as string | undefined,
        loginame: item.loginame as string | undefined
      }));
    }
  } catch (error) {
    console.error('加载群组成员失败:', error);
  }
}

// 显示用户选择器
function showUserSelector() {
  userSelectorRef.value?.show(uniqueMembers.value);
}

// 处理用户选择回调
function handleUserSelected(
  users: Array<{
    id?: string | number;
    userId?: string;
    name?: string;
    photo?: string;
    loginame?: string;
    loginName?: string;
  }>
) {
  // UserSelector 回传 NormalizedUser（userId/loginName 为归一化字段），这里映射回群组成员结构
  selectMembers.value = users.map(user => ({
    id: String(user.userId ?? user.id ?? ''),
    name: user.name ?? '',
    photo: user.photo,
    loginame: user.loginame ?? user.loginName
  }));
}

// 删除成员
function removeMember(memberId: string) {
  selectMembers.value = selectMembers.value.filter(m => m.id !== memberId);
}

// 鼠标悬停高亮
function handleMouseOver(member: GroupMember) {
  uniqueMembers.value.forEach(item => {
    item.actives = false;
  });
  member.actives = true;
}

// 鼠标离开取消高亮
function handleMouseLeave(member: GroupMember) {
  member.actives = false;
}

// 头像加载失败处理
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  if (target) {
    target.style.display = 'none';
  }
}

// 确认创建/更新
async function handleConfirm() {
  // 验证
  if (uniqueMembers.value.length === 0) {
    message.warning('请先选择人员');
    return;
  }

  if (!groupName.value.trim()) {
    message.warning('请输入分组名称');
    return;
  }

  loading.value = true;

  try {
    const memberIds = uniqueMembers.value.map(m => m.id);

    if (isEditMode.value) {
      // 更新群组
      const groupId = props.groupData?.key?.replace('group_', '') || '';
      const res = await request({
        url: '/flow/userselector/updategroup',
        method: 'post',
        data: {
          title: groupName.value.trim(),
          ordnum: 10,
          key: groupId
        }
      });

      if (!res.error) {
        // 更新群组成员
        await request({
          url: '/flow/userselector/setgrpuser',
          method: 'post',
          data: {
            groupid: groupId,
            adduserids: memberIds
          }
        });

        message.success('更新成功');
        emit('ok', uniqueMembers.value);
        emit('update:visible', false);

        if (props.getTreeData) {
          props.getTreeData();
        }
      } else {
        message.error(res.error.message || '更新失败');
      }
    } else {
      // 新建群组
      const res = await request<{ key?: string } | string>({
        url: '/flow/userselector/addGroup',
        method: 'post',
        data: {
          title: groupName.value.trim(),
          ordnum: 10
        }
      });

      if (!res.error) {
        // 添加群组成员（data 可能是 { key } 对象或直接是 id 字符串）
        const groupId =
          res.data && typeof res.data === 'object' ? res.data.key ?? '' : (res.data ?? '');
        await request({
          url: '/flow/userselector/setgrpuser',
          method: 'post',
          data: {
            groupid: groupId,
            adduserids: memberIds
          }
        });

        message.success('创建成功');
        emit('ok', uniqueMembers.value);
        emit('update:visible', false);

        if (props.getTreeData) {
          props.getTreeData();
        }
      } else {
        message.error(res.error.message || '创建失败');
      }
    }
  } catch (error) {
    console.error('操作失败:', error);
    message.error('操作失败');
  } finally {
    loading.value = false;
  }
}

// 取消
function handleCancel() {
  emit('update:visible', false);
  emit('cancel');
}

// 暴露方法
defineExpose({
  show: (groupData?: GroupData) => {
    if (groupData) {
      groupName.value = groupData.title || '';
      loadGroupMembers();
    } else {
      groupName.value = '';
      selectMembers.value = [];
    }
    emit('update:visible', true);
  }
});
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    :title="isEditMode ? '编辑群组' : '新建群组'"
    :width="500"
    :mask-closable="false"
    positive-text="确认"
    negative-text="取消"
    :loading="loading"
    @update:show="val => emit('update:visible', val)"
    @positive-click="handleConfirm"
    @negative-click="handleCancel"
  >
    <NCard :bordered="false" class="create-group-card">
      <NForm :model="{ groupName }" label-placement="left" label-width="100">
        <NFormItem label="分组名称" path="groupName">
          <NInput v-model:value="groupName" placeholder="请输入分组名称" maxlength="50" show-count />
        </NFormItem>

        <NFormItem label="选择人员">
          <NButton type="primary" @click="showUserSelector">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            选择人员
          </NButton>
        </NFormItem>
      </NForm>

      <!-- 已选成员展示 -->
      <div class="selected-members">
        <div v-if="uniqueMembers.length === 0" class="empty-state">
          <NEmpty description="暂未选择人员" size="small" />
        </div>

        <div v-else class="members-list">
          <div
            v-for="member in uniqueMembers"
            :key="member.id"
            class="member-item"
            @mouseover="handleMouseOver(member)"
            @mouseleave="handleMouseLeave(member)"
          >
            <NAvatar :size="32" round :src="photoUrl + member.photo" @error="handleAvatarError">
              <NIcon aria-hidden="true"><PersonOutline /></NIcon>
            </NAvatar>
            <span class="member-name" :class="{ actives: member.actives }">
              {{ member.name }}
            </span>
            <NTag
              class="remove-tag"
              :class="{ actives: member.actives }"
              :bordered="false"
              @click="removeMember(member.id)"
            >
              <template #icon>
                <Icon icon="ion:-close-circle" aria-hidden="true" />
              </template>
            </NTag>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @ok="handleUserSelected" />
  </NModal>
</template>

<style scoped>
.create-group-card {
  background: transparent;
}

.selected-members {
  margin-top: 16px;
  min-height: 100px;
  max-height: 300px;
  overflow-y: auto;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
}

.members-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 6px 6px;
  background: rgb(var(--container-bg-color));
  border-radius: 24px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  cursor: default;
}

.member-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.member-name {
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--text-1);
  transition: color 0.3s;
}

.member-name.actives {
  color: rgb(var(--primary-color));
}

.remove-tag {
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.3s;
}

.remove-tag:hover,
.remove-tag.actives {
  opacity: 1;
}

:deep(.n-avatar) {
  background: var(--surface-bg-color);
}

:deep(.n-tag) {
  padding: 0 4px;
  min-width: 20px;
}
</style>
