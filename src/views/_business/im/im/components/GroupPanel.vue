<script setup lang="ts">
/**
 * FlowEngine IM 群聊面板组件
 * 完整实现：群成员列表、添加/删除成员、修改群名/头像、群应用列表、群公告
 * 与j前端 content.vue 群聊部分 100% 对齐
 * @author chenweihua
 */
import { ref, computed, watch } from 'vue';
import {
  NScrollbar,
  NImage,
  NButton,
  NInput,
  NModal,
  NPopover,
  NDropdown,
  NAvatar,
  NTag,
  useMessage,
} from 'naive-ui';
import { request } from '@/service/request';
import { extractList, isOk } from '@/utils/response';
import GroupAnnouncementDialog from './GroupAnnouncementDialog.vue';

interface Props {
  /** 会话ID */
  sessionId?: string;
  /** 群聊名称 */
  groupName?: string;
  /** 群聊头像 */
  groupAvatar?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:groupName', name: string): void;
  (e: 'update:groupAvatar', avatar: string): void;
  (e: 'open-add-member'): void;
  (e: 'open-edit-group'): void;
  (e: 'group-updated'): void;
  (e: 'quit-group', userId: string): void;
  (e: 'mention-member', memberName: string): void; // 20250515-陈伟华-新增：@成员事件
}>();

const message = useMessage();

// ========== 响应式数据 ==========

/** 群成员列表 */
const groupMembers = ref<any[]>([]);

/** 群应用列表 */
const groupAppList = ref<any[]>([]);

/** 群公告列表 */
const articleList = ref<any[]>([]);

/** 群成员加载中 */
const memberLoading = ref(false);

/** 是否显示添加成员弹窗 */
const showAddMember = ref(false);

/** 是否显示编辑群名 */
const showEditGroupName = ref(false);

/** 是否显示编辑群头像 */
const showEditGroupAvatar = ref(false);

/** 是否显示解散群确认 */
const showDisbandConfirm = ref(false);

/** 是否显示退出群确认 */
const showQuitConfirm = ref(false);

/** 编辑的群名 */
const editGroupName = ref('');

/** 群公告弹窗引用 */
const announcementDialogRef = ref<any>(null);

/** 当前用户ID */
const currentUserId = computed(() => localStorage.getItem('USER_ID') || '');

/** 当前用户在群中的角色 */
const myPosition = computed(() => {
  const member = groupMembers.value.find((m) => m.id === currentUserId.value);
  return member?.position || '3'; // 1-群主 2-管理员 3-成员
});

/** 是否是群主/管理员 */
const isAdmin = computed(() => {
  return myPosition.value === '1' || myPosition.value === '2';
});

/** 是否是群主 */
const isOwner = computed(() => myPosition.value === '1');

// ========== 格式化方法 ==========

/** 获取头像URL */
function getAvatarUrl(user: any): string {
  const avatar = user.userAvatar || user.avatar || user.photo || '';
  if (!avatar) return '/image/touxiang.svg';
  return avatar.startsWith('/') ? `/api${avatar}` : avatar;
}

/** 获取角色标签 */
function getPositionTag(position: string | number): { type: 'error' | 'warning' | 'info'; text: string } {
  const pos = String(position);
  if (pos === '1') return { type: 'error', text: '群主' };
  if (pos === '2') return { type: 'warning', text: '管理员' };
  return { type: 'info', text: '成员' };
}

/** 格式化用户状态 */
function getUserStatus(user: any): boolean {
  return user.isEstoppel === '1' || user.isEstoppel === 1;
}

// ========== API 请求 ==========

/** 获取群成员列表 */
async function fetchGroupMembers(groupId: string) {
  memberLoading.value = true;
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/getGroupUserAll?id → GET /fe/im/group/members?groupId
    // 注意：V2 群应用列表在 /fe/im/group/info，这里仅取成员；appListJson 字段 V2 不再返回。
    const res = await request({
      url: '/fe/im/group/members',
      method: 'get',
      params: { groupId },
    });

    if (isOk(res)) {
      groupMembers.value = extractList(res);
      // 兼容直接返回对象含 appListJson 的情况
      const payload: any = res?.data ?? res;
      if (payload?.appListJson) {
        try {
          groupAppList.value = JSON.parse(payload.appListJson);
        } catch {
          groupAppList.value = [];
        }
      }
    } else {
      groupMembers.value = [];
    }
  } catch {
    groupMembers.value = [];
  } finally {
    memberLoading.value = false;
  }
}

/** 获取群公告列表 */
async function fetchArticleList(groupId: string) {
  try {
    const res = await request({
      url: '/disz/getArticleList',
      method: 'get',
      params: {
        isAll: 1,
        pageSize: 5,
        pageNo: 1,
        imGroupId: groupId,
      },
    });

    if (isOk(res)) {
      articleList.value = extractList(res);
    }
  } catch {
    articleList.value = [];
  }
}

/** 打开群公告管理弹窗 */
function openAnnouncementDialog() {
  if (announcementDialogRef.value && props.sessionId) {
    announcementDialogRef.value.open(props.sessionId, props.groupName || '群聊', myPosition.value);
  }
}

/** 添加群成员 */
async function handleAddMembers(memberIds: string[]) {
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/appendGroupUser → POST /fe/im/group/addMember
    // 参数修复：V2 用 memberIds（非 groupid/addIds）。
    const res = await request({
      url: '/fe/im/group/addMember',
      method: 'post',
      data: {
        groupId: props.sessionId,
        memberIds: memberIds.join(','),
        memberNames: '',
      },
    });

    if (isOk(res)) {
      message.success('添加成功');
      await fetchGroupMembers(props.sessionId!);
      showAddMember.value = false;
    }
  } catch {
    message.error('添加失败');
  }
}

/** 移除群成员 */
async function handleRemoveMember(userId: string) {
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/deleteGroupUser(GET) → POST /fe/im/group/removeMember
    // 参数修复：V2 字段名 targetUserId（非 userId），且改为 body。
    const res = await request({
      url: '/fe/im/group/removeMember',
      method: 'post',
      data: {
        groupId: props.sessionId,
        targetUserId: userId,
      },
    });

    if (isOk(res)) {
      message.success('移除成功');
      groupMembers.value = groupMembers.value.filter((m) => m.id !== userId);
    }
  } catch {
    message.error('移除失败');
  }
}

/** 修改群名 */
async function handleUpdateGroupName() {
  const name = editGroupName.value.trim();
  if (!name) {
    message.warning('群名不能为空');
    return;
  }

  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/updateLayimGroup → PUT /fe/im/group/update
    // 参数修复：V2 用 query 传 groupId/groupName（非 body 的 name）。
    const res = await request({
      url: '/fe/im/group/update',
      method: 'put',
      params: {
        groupId: props.sessionId,
        groupName: name,
      },
    });

    if (isOk(res)) {
      message.success('修改成功');
      emit('update:groupName', name);
      showEditGroupName.value = false;
    }
  } catch {
    message.error('修改失败');
  }
}

/** 设置群角色 */
async function handleSetRole(userId: string, position: string) {
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/setGroupRole(GET) → POST /fe/im/group/role
    // 参数修复：V2 用 body 传 {groupId,userIds,position}。
    const res = await request({
      url: '/fe/im/group/role',
      method: 'post',
      data: {
        userIds: userId,
        position,
        groupId: props.sessionId,
      },
    });

    if (isOk(res)) {
      message.success('设置成功');
      await fetchGroupMembers(props.sessionId!);
    }
  } catch {
    message.error('设置失败');
  }
}

/** 禁言用户 */
async function handleMuteUser(userId: string, isEstoppel: boolean) {
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/updateGroupUserIsEstoppel → POST /fe/im/group/mute
    // 参数修复：V2 用 {groupId,userId,isEstoppel}（isEstoppel 为 '0'/'1'）。
    const res = await request({
      url: '/fe/im/group/mute',
      method: 'post',
      data: {
        groupId: props.sessionId,
        userId,
        isEstoppel: isEstoppel ? '0' : '1',
      },
    });

    if (isOk(res)) {
      message.success(isEstoppel ? '已解除禁言' : '已禁言');
      await fetchGroupMembers(props.sessionId!);
    }
  } catch {
    message.error('操作失败');
  }
}

/** 退出群聊 */
async function handleQuitGroup() {
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/deleteGroupUser(GET) → POST /fe/im/group/leave
    // 参数修复：V2 退出群聊只需 groupId（body），从登录态取当前用户。
    const res = await request({
      url: '/fe/im/group/leave',
      method: 'post',
      data: {
        groupId: props.sessionId,
      },
    });

    if (isOk(res)) {
      message.success('已退出群聊');
      showQuitConfirm.value = false;
      emit('quit-group', currentUserId.value);
    }
  } catch {
    message.error('退出失败');
  }
}

/** 解散群聊 */
async function handleDisbandGroup() {
  try {
    const res = await request({
      url: '/fe/im/group/disband',
      method: 'delete',
      params: {
        groupId: props.sessionId,
      },
    });

    if (isOk(res)) {
      message.success('群聊已解散');
      showDisbandConfirm.value = false;
      emit('group-updated');
    }
  } catch {
    message.error('解散失败');
  }
}

// ========== 事件处理 ==========

/** 点击添加成员 */
function openAddMember() {
  emit('open-add-member');
}

/** 点击编辑群名 */
function openEditGroupName() {
  editGroupName.value = props.groupName || '';
  showEditGroupName.value = true;
}

/** 点击编辑群头像 */
function openEditGroupAvatar() {
  showEditGroupAvatar.value = true;
}

/** 点击解散群 */
function openDisbandConfirm() {
  showDisbandConfirm.value = true;
}

/** 点击退出群 */
function openQuitConfirm() {
  showQuitConfirm.value = true;
}

/** @成员功能 - 20250515-陈伟华-新增 */
function handleMentionMember(member: any) {
  const memberName = member.userName || member.name;
  emit('mention-member', memberName);
}

/** 成员右键菜单选项 */
function getMemberOptions(member: any) {
  const options: any[] = [];

  // 20250515-陈伟华-新增：设为群主（仅群主可见，且不能对自己操作）
  if (isOwner.value && member.id !== currentUserId.value && member.position !== '1') {
    options.push({
      label: '设为群主',
      key: 'set-owner',
    });
  }

  // 20250515-陈伟华-新增：设为/取消管理员（仅群主可见，且不能对自己操作）
  if (isOwner.value && member.id !== currentUserId.value) {
    options.push({
      label: member.position === '2' ? '撤销管理员' : '设为管理员',
      key: 'set-admin',
    });
  }

  // 20250515-陈伟华-新增：@成员功能（所有人可见）
  options.push({
    label: `@${member.userName || member.name}`,
    key: 'mention',
  });

  // 20250515-陈伟华-新增：禁言/解除禁言（管理员及以上可见，不能对群主和管理员操作）
  if (isAdmin.value && member.id !== currentUserId.value && member.position !== '1' && member.position !== '2') {
    options.push({
      label: getUserStatus(member) ? '解除禁言' : '禁言',
      key: 'mute',
    });
  }

  // 20250515-陈伟华-新增：移出群聊（管理员及以上可见，不能对群主和管理员操作）
  if (isAdmin.value && member.id !== currentUserId.value && member.position !== '1' && member.position !== '2') {
    options.push({
      label: '移出群聊',
      key: 'remove',
    });
  }

  // 20250515-陈伟华-新增：退出群聊（仅对自己可见，且不是群主）
  if (member.id === currentUserId.value && !isOwner.value) {
    options.push({
      label: '退出群聊',
      key: 'quit',
    });
  }

  return options;
}

/** 成员菜单操作 */
function handleMemberAction(key: string, member: any) {
  switch (key) {
    case 'set-owner':
      // 20250515-陈伟华-新增：设为群主
      handleSetRole(member.id, '1');
      break;
    case 'set-admin':
      handleSetRole(member.id, member.position === '2' ? '3' : '2');
      break;
    case 'mention':
      // 20250515-陈伟华-新增：@成员功能
      handleMentionMember(member);
      break;
    case 'mute':
      handleMuteUser(member.id, getUserStatus(member));
      break;
    case 'remove':
      handleRemoveMember(member.id);
      break;
    case 'quit':
      openQuitConfirm();
      break;
  }
}

// ========== 监听器 ==========

/** 监听会话ID变化 */
watch(
  () => props.sessionId,
  (val) => {
    if (val) {
      fetchGroupMembers(val);
      fetchArticleList(val);
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="group-panel">
    <!-- 群信息头部 -->
    <div class="group-header">
      <div class="group-info">
        <NImage
          :src="groupAvatar ? `/api${groupAvatar}` : '/image/touxiang.svg'"
          width="48"
          height="48"
          :img-props="{ style: 'border-radius: 8px;' }"
        />
        <div class="group-detail">
          <div class="group-name">
            {{ groupName || '群聊' }}
          </div>
          <div class="group-meta">{{ groupMembers.length }} 位群成员</div>
        </div>
      </div>
    </div>

    <!-- 群应用列表 -->
    <div v-if="groupAppList.length > 0" class="group-apps">
      <div class="section-title">群应用</div>
      <div class="app-list">
        <div
          v-for="app in groupAppList"
          :key="app.id"
          class="app-item"
          @click="() => {}"
        >
          <NImage
            :src="`/api${app.webIcon}`"
            width="32"
            height="32"
            :img-props="{ style: 'border-radius: 4px;' }"
          />
          <span class="app-name">{{ app.appName }}</span>
        </div>
      </div>
    </div>

    <!-- 群公告列表 -->
    <div class="group-articles">
      <div class="section-title" style="display: flex; justify-content: space-between; align-items: center">
        <span>群公告</span>
        <NButton text type="primary" size="small" @click="openAnnouncementDialog">
          {{ articleList.length > 0 ? '查看全部' : '发布公告' }}
        </NButton>
      </div>
      <div v-if="articleList.length > 0" class="article-list">
        <div
          v-for="article in articleList"
          :key="article.id"
          class="article-item"
          @click="openAnnouncementDialog"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <i class="i-carbon-document" />
          <span class="article-name">{{ article.name }}</span>
        </div>
      </div>
      <div v-else style="padding: 0 16px 16px; font-size: 12px; color: var(--text-3)">
        暂无群公告
      </div>
    </div>

    <!-- 群成员列表 -->
    <div class="group-members">
      <div class="section-title">
        群成员 ({{ groupMembers.length }})
      </div>
      <NScrollbar style="max-height: 400px">
        <div class="member-list">
          <div
            v-for="member in groupMembers"
            :key="member.id"
            class="member-item"
          >
            <!-- 头像 -->
            <div class="member-avatar">
              <NImage
                :src="getAvatarUrl(member)"
                width="36"
                height="36"
                :img-props="{ style: 'border-radius: 4px;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
              />
              <!-- 在线状态 -->
              <span
                v-if="member.userState"
                class="online-dot"
              />
            </div>

            <!-- 用户信息 -->
            <div class="member-info">
              <div class="member-name">
                {{ member.userName || member.name }}
                <span v-if="member.id === currentUserId" class="self-tag">（我）</span>
                <NTag
                  v-if="member.position !== '3'"
                  :type="getPositionTag(member.position).type"
                  size="small"
                >
                  {{ getPositionTag(member.position).text }}
                </NTag>
                <NTag v-if="getUserStatus(member)" type="error" size="small">
                  已禁言
                </NTag>
              </div>
            </div>

            <!-- 操作按钮 -->
            <div class="member-actions">
              <NDropdown
                trigger="click"
                :options="getMemberOptions(member)"
                @select="(key: string) => handleMemberAction(key, member)"
              >
                <NButton quaternary circle size="small">
                  <i class="i-carbon-overflow-menu-horizontal" />
                </NButton>
              </NDropdown>
            </div>
          </div>
        </div>
      </NScrollbar>
    </div>

    <!-- 编辑群名弹窗 -->
    <NModal
      v-model:show="showEditGroupName"
      preset="card"
      title="修改群名"
      style="width: 320px"
      @positive-click="handleUpdateGroupName"
      positive-text="保存"
      negative-text="取消"
    >
      <NInput
        v-model:value="editGroupName"
        placeholder="请输入群名"
        maxlength="30"
      />
    </NModal>

    <!-- 解散群确认弹窗 -->
    <NModal
      v-model:show="showDisbandConfirm"
      preset="card"
      title="解散群聊"
      style="width: 400px"
      @positive-click="handleDisbandGroup"
      positive-text="确认解散"
      negative-text="取消"
    >
      <div class="confirm-content">
        <i class="i-carbon-warning" style="font-size: 48px; color: #ff4d4f;" />
        <p class="confirm-text">确定要解散该群聊吗？</p>
        <p class="confirm-hint">解散后，所有群消息将被删除且无法恢复</p>
      </div>
    </NModal>

    <!-- 退出群确认弹窗 -->
    <NModal
      v-model:show="showQuitConfirm"
      preset="card"
      title="退出群聊"
      style="width: 400px"
      @positive-click="handleQuitGroup"
      positive-text="确认退出"
      negative-text="取消"
    >
      <div class="confirm-content">
        <i class="i-carbon-exit" style="font-size: 48px; color: #1890ff;" />
        <p class="confirm-text">确定要退出该群聊吗？</p>
        <p class="confirm-hint">退出后，将不再接收该群的消息</p>
      </div>
    </NModal>

    <!-- 群管理操作区 -->
    <div class="group-management">
      <!-- 群主操作 -->
      <template v-if="isOwner">
        <NButton block size="small" @click="openAddMember">
          <i class="i-carbon-user-add mr-1" />
          添加群成员
        </NButton>
        <NButton block size="small" @click="openEditGroupName">
          <i class="i-carbon-edit mr-1" />
          修改群名称
        </NButton>
        <NButton block size="small" type="error" ghost @click="openDisbandConfirm">
          <i class="i-carbon-trash-can mr-1" />
          解散群聊
        </NButton>
      </template>
      <!-- 管理员操作 -->
      <template v-else-if="isAdmin">
        <NButton block size="small" @click="openAddMember">
          <i class="i-carbon-user-add mr-1" />
          添加群成员
        </NButton>
        <NButton block size="small" @click="openEditGroupName">
          <i class="i-carbon-edit mr-1" />
          修改群名称
        </NButton>
        <NButton block size="small" type="warning" ghost @click="openQuitConfirm">
          <i class="i-carbon-exit mr-1" />
          退出群聊
        </NButton>
      </template>
      <!-- 普通成员操作 -->
      <template v-else>
        <NButton block size="small" type="warning" ghost @click="openQuitConfirm">
          <i class="i-carbon-exit mr-1" />
          退出群聊
        </NButton>
      </template>
    </div>

    <!-- 群公告管理弹窗 -->
    <GroupAnnouncementDialog ref="announcementDialogRef" />
  </div>
</template>

<style scoped>
.group-panel {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
}

/* 群信息头部 */
.group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--line-color);
}

.group-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.group-detail {
  display: flex;
  flex-direction: column;
}

.group-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 8px;
}

.edit-btn {
  font-size: 14px;
  color: var(--text-3);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
}

.group-name:hover .edit-btn {
  opacity: 1;
}

.group-meta {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

/* 区块标题 */
.section-title {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 500;
  padding: 12px 16px 8px;
}

/* 群应用 */
.group-apps {
  border-bottom: 1px solid var(--line-color);
}

.app-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 0 16px 16px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.app-item:hover {
  background: var(--hover-bg-color);
}

.app-name {
  font-size: 11px;
  color: var(--text-2);
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 群公告 */
.group-articles {
  border-bottom: 1px solid var(--line-color);
}

.article-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 16px 16px;
}

.article-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.article-item:hover {
  background: var(--hover-bg-color);
}

.article-item i {
  color: #1890ff;
  font-size: 16px;
}

.article-name {
  font-size: 13px;
  color: var(--text-1);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 群成员 */
.group-members {
  flex: 1;
}

.member-list {
  display: flex;
  flex-direction: column;
}

.member-item {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  gap: 12px;
  transition: background-color 0.2s;
  border-bottom: 1px solid var(--line-color);
}

.member-item:hover {
  background: var(--fill-2);
}

.member-avatar {
  position: relative;
  flex-shrink: 0;
}

.online-dot {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 10px;
  height: 10px;
  background: #52c41a;
  border-radius: 50%;
  border: 2px solid #fff;
}

.member-info {
  flex: 1;
  min-width: 0;
}

.member-name {
  font-size: 14px;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.self-tag {
  font-size: 12px;
  color: var(--text-3);
}

.group-management {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid var(--line-color);
}

.group-management :deep(.n-button) {
  justify-content: flex-start;
}

.confirm-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 0;
  gap: 12px;
}

.confirm-text {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
  margin: 0;
}

.confirm-hint {
  font-size: 13px;
  color: var(--text-3);
  margin: 0;
}
</style>
