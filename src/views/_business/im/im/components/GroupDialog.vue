<script setup lang="ts">
/**
 * FlowEngine IM 群聊创建/设置弹窗组件
 * 完整实现：创建群聊、修改群设置、群公告管理
 * @author chenweihua
 */
import { ref, computed, watch } from 'vue';
import {
  NModal,
  NInput,
  NButton,
  NScrollbar,
  NImage,
  NSwitch,
  useMessage,
} from 'naive-ui';
import { request } from '@/service/request';
import { isOk, extractList } from '@/utils/response';
import MemberSelect from './MemberSelect.vue';

interface Props {
  visible: boolean;
  /** 模式：create-创建群聊 | edit-编辑群设置 */
  mode?: 'create' | 'edit';
  /** 群ID（编辑模式必传） */
  groupId?: string | number;
  /** 初始群名（编辑模式） */
  groupName?: string;
  /** 初始群公告（编辑模式） */
  groupNotice?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  mode: 'create',
  groupId: '',
  groupName: '',
  groupNotice: '',
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success', data: any): void;
}>();

const message = useMessage();

// ========== 响应式数据 ==========

/** 弹窗显示状态 */
const show = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
});

/** 群聊名称 */
const groupName = ref('');

/** 群公告 */
const groupNotice = ref('');

/** 群成员列表 */
const selectedMembers = ref<any[]>([]);

/** 提交加载状态 */
const submitLoading = ref(false);

/** 当前用户信息 */
const currentUser = ref({
  id: localStorage.getItem('USER_ID') || '',
  name: localStorage.getItem('USER_NAME') || '',
  avatar: localStorage.getItem('USER_PHOTO') || '',
});

/** 已选择的成员 ID 集合 */
const selectedIds = computed(() => new Set(selectedMembers.value.map((m) => m.id)));

// ========== 计算属性 ==========

/** 群名占位符 */
const namePlaceholder = computed(() => {
  if (selectedMembers.value.length < 2) return '请输入群名';
  const names = selectedMembers.value.map((m) => m.name).slice(0, 3);
  if (names.length <= 3) return names.join('、') + '的群聊';
  return names.join('、') + `等${selectedMembers.value.length}人的群聊`;
});

/** 弹窗标题 */
const modalTitle = computed(() => {
  return props.mode === 'create' ? '创建群聊' : '群设置';
});

// ========== API 请求 ==========

/** 获取群信息 */
async function fetchGroupInfo() {
  if (!props.groupId) return;

  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/getGroupUserAll?id → GET /fe/im/group/info?groupId
    // 说明：V2 将群信息(/fe/im/group/info)与群成员(/fe/im/group/members)分开，这里取群信息。
    const res = await request({
      url: '/fe/im/group/info',
      method: 'get',
      params: { groupId: props.groupId },
    });

    if (isOk(res)) {
      groupName.value = res.data?.groupname || res.data?.name || '';
      groupNotice.value = res.data?.notice || '';
      // 加载群成员
      await fetchGroupMembers();
    }
  } catch {
    message.error('获取群信息失败');
  }
}

/** 获取群成员列表 */
async function fetchGroupMembers() {
  if (!props.groupId) return;

  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/getGroupUserAll?id → GET /fe/im/group/members?groupId
    // 参数修复：V2 query 字段名为 groupId（非 id）。
    const res = await request({
      url: '/fe/im/group/members',
      method: 'get',
      params: { groupId: props.groupId },
    });

    if (isOk(res)) {
      selectedMembers.value = extractList(res);
    }
  } catch {
    selectedMembers.value = [];
  }
}

/** 创建群聊 */
async function handleCreateGroup() {
  if (selectedMembers.value.length < 2) {
    message.warning('群聊必须选择两位以上人员');
    return;
  }

  submitLoading.value = true;
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/saveGroup → POST /fe/im/group/create
    // 参数修复：V2 用 memberIds/memberNames 逗号分隔字符串（非 ids）。
    const params: Record<string, any> = {
      groupName: groupName.value.trim() || namePlaceholder.value,
      memberIds: selectedMembers.value.map((m) => m.id).join(','),
      memberNames: selectedMembers.value.map((m) => m.name).join(','),
    };

    const res = await request({
      url: '/fe/im/group/create',
      method: 'post',
      data: params,
    });

    if (isOk(res)) {
      message.success('成功创建群聊');
      show.value = false;
      resetForm();
      emit('success', res.data);

      // 刷新群聊列表
      const store = (window as any).$store;
      store?.dispatch?.('systemDesign/getGroupChatList');
    } else {
      message.error(res?.msg || res?.message || '创建群聊失败');
    }
  } catch (err: any) {
    message.error(err?.message || '创建群聊失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 更新群设置 */
async function handleUpdateGroup() {
  if (!props.groupId) return;

  submitLoading.value = true;
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/updateLayimGroup → PUT /fe/im/group/update
    // 参数修复：V2 用 query 传 groupId/groupName/groupAvatar（非 body）。
    const res = await request({
      url: '/fe/im/group/update',
      method: 'put',
      params: {
        groupId: props.groupId,
        groupName: groupName.value.trim(),
      },
    });

    if (isOk(res)) {
      message.success('保存成功');
      show.value = false;
      emit('success', { groupName: groupName.value.trim() });
    } else {
      message.error(res?.msg || res?.message || '保存失败');
    }
  } catch (err: any) {
    message.error(err?.message || '保存失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 确认操作 */
async function handleSubmit() {
  if (props.mode === 'create') {
    await handleCreateGroup();
  } else {
    await handleUpdateGroup();
  }
}

/** 重置表单 */
function resetForm() {
  groupName.value = '';
  groupNotice.value = '';
  selectedMembers.value = [];
  if (currentUser.value.id) {
    selectedMembers.value = [
      {
        id: currentUser.value.id,
        name: currentUser.value.name,
        avatar: currentUser.value.avatar,
      },
    ];
  }
}

// ========== 事件处理 ==========

/** 获取头像 URL */
function getAvatarUrl(user: any): string {
  const avatar = user.avatar || user.photo || '';
  if (!avatar) return '/image/touxiang.svg';
  return avatar.startsWith('/') ? `/api${avatar}` : avatar;
}

/** 移除成员 */
function handleRemoveMember(user: any) {
  const index = selectedMembers.value.findIndex((m) => m.id === user.id);
  if (index !== -1) {
    selectedMembers.value.splice(index, 1);
  }
}

/** 成员选择回调 */
function handleMemberSelect(members: any[]) {
  selectedMembers.value = members;
}

// ========== 监听器 ==========

/** 监听弹窗打开 */
watch(
  () => props.visible,
  (val) => {
    if (val) {
      resetForm();
      if (props.mode === 'edit' && props.groupId) {
        groupName.value = props.groupName || '';
        groupNotice.value = props.groupNotice || '';
        fetchGroupInfo();
      }
    }
  }
);
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    :title="modalTitle"
    :width="700"
    :mask-closable="false"
    :confirm-loading="submitLoading"
    style="max-width: 700px;"
    @positive-click="handleSubmit"
    positive-text="确定"
    negative-text="取消"
  >
    <div class="group-dialog-container">
      <!-- 群名称 -->
      <div class="form-item">
        <div class="form-label">群名称</div>
        <NInput
          v-model:value="groupName"
          :placeholder="namePlaceholder"
          clearable
          maxlength="30"
          show-count
        />
      </div>

      <!-- 群公告（编辑模式） -->
      <div v-if="mode === 'edit'" class="form-item">
        <div class="form-label">群公告</div>
        <NInput
          v-model:value="groupNotice"
          type="textarea"
          placeholder="请输入群公告（选填）"
          :rows="3"
          maxlength="200"
          show-count
        />
      </div>

      <!-- 群聊成员（创建模式） -->
      <div v-if="mode === 'create'" class="form-item">
        <div class="form-label">
          群聊人员
          <span class="label-hint">（至少选择2人）</span>
        </div>
        <MemberSelect
          :selected-members="selectedMembers"
          @update="handleMemberSelect"
        />
      </div>

      <!-- 已选成员列表（编辑模式） -->
      <div v-if="mode === 'edit' && selectedMembers.length > 0" class="form-item">
        <div class="form-label">
          群聊人员
          <span class="label-hint">（{{ selectedMembers.length }}人）</span>
        </div>
        <NScrollbar style="max-height: 200px;">
          <div class="selected-list">
            <div
              v-for="user in selectedMembers"
              :key="user.id"
              class="selected-item"
            >
              <NImage
                :src="getAvatarUrl(user)"
                width="28"
                height="28"
                :img-props="{ style: 'border-radius: 4px;', onerror: `this.src='/image/touxiang.svg'` }"
              />
              <span class="selected-name">
                {{ user.userName || user.name }}
                <span v-if="user.id === currentUser.id" class="self-tag">（我）</span>
              </span>
            </div>
          </div>
        </NScrollbar>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.group-dialog-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.label-hint {
  font-size: 12px;
  font-weight: normal;
  color: var(--text-3);
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 4px;
}

.selected-name {
  font-size: 13px;
  color: var(--text-1);
}

.self-tag {
  color: var(--text-3);
  font-size: 12px;
}
</style>
