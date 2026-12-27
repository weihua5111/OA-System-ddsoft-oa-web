<script setup lang="ts">
/**
 * FlowEngine IM 添加群成员弹窗组件
 * 完整实现：搜索、选择成员、添加群成员
 * 与j前端 addUserGroup.vue 100% 对齐
 * @author chenweihua
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NCheckbox, NImage, NInput, NModal, NSpin, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { extractList, isOk } from '@/utils/response';
import { resolveImStaticUrl } from '../utils/media-url';
import { getCurrentUserId, getCurrentUserName, getCurrentUserPhoto } from '../utils/user-cache';
import OrgCollapse from './OrgCollapse.vue';
import ImEmpty from './ImEmpty.vue';

interface Props {
  visible: boolean;
  /** 群ID */
  groupId?: string | number;
  /** 已存在的成员ID列表 */
  existingMemberIds?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  groupId: '',
  existingMemberIds: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success', memberIds: string[]): void;
}>();

const message = useMessage();

/** 头像加载失败回退默认图（img-props 的 onError 必须是函数，不能传语句字符串） */
function handleAvatarError(e: Event) {
  (e.target as HTMLImageElement).src = '/image/touxiang.svg';
}

// 响应式数据

/** 弹窗显示状态 */
const show = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

/** 搜索关键字 */
const searchValue = ref('');

/** 搜索结果 */
const searchResults = ref<any[]>([]);

/** 搜索防抖定时器 */
let searchTimer: ReturnType<typeof setTimeout> | null = null;

/** 已选择的成员列表 */
const selectedMembers = ref<any[]>([]);

/** 提交加载中 */
const submitLoading = ref(false);

/** 当前用户信息 */
const currentUser = ref({
  id: getCurrentUserId(),
  name: getCurrentUserName(),
  photo: getCurrentUserPhoto()
});

// 计算属性

/** 已选择的ID集合 */
const selectedIds = computed(() => new Set(selectedMembers.value.map(m => m.id)));

// 格式化方法

/** 获取头像URL */
function getAvatarUrl(user: any): string {
  const avatar = user.photo || user.avatar || '';
  if (!avatar) return '/image/touxiang.svg';
  return resolveImStaticUrl(avatar);
}

/** 判断是否可选中 */
function isDisabled(userId: string): boolean {
  if (userId === currentUser.value.id) return true;
  if (props.existingMemberIds.includes(userId)) return true;
  return false;
}

// API 请求

/** 搜索用户 */
async function searchUsers(keyword: string) {
  if (!keyword.trim()) {
    searchResults.value = [];
    return;
  }

  try {
    // 20260807-修正错位 URL：/system/user/selectorList → GET /admin/userselector/list
    // 参数修复：V2 字段名 keyword（非 name）。
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: { keyword, pageSize: 9999 }
    });

    if (isOk(res)) {
      searchResults.value = extractList(res);
    }
  } catch {
    searchResults.value = [];
  }
}

/** 添加群成员 */
async function handleSubmit() {
  if (selectedMembers.value.length === 0) {
    message.warning('请选择要添加的成员');
    return;
  }

  submitLoading.value = true;
  try {
    // 参数修复：V2 用 memberIds/memberNames 逗号分隔字符串（非 groupid/addIds/addIdNames）。
    // 20261109-chenweihua：后端 /fe/im/group/addMember 用 @RequestParam 接收，必须走 query，
    // 原实现发 JSON body 会 400（缺少 groupId），改为 params。
    const res = await request({
      url: '/fe/im/group/addMember',
      method: 'post',
      params: {
        groupId: props.groupId,
        memberIds: selectedMembers.value.map(m => m.id).join(','),
        memberNames: selectedMembers.value.map(m => m.name).join(',')
      }
    });

    if (isOk(res)) {
      message.success('添加成功');
      // 20261109-chenweihua：先取 ID 再清空，否则 emit 出去的是空数组
      const addedIds = selectedMembers.value.map(m => m.id);
      show.value = false;
      selectedMembers.value = [];
      searchResults.value = [];
      searchValue.value = '';
      emit('success', addedIds);
    } else {
      const errData = res.error?.response?.data as { msg?: string; message?: string } | undefined;
      message.error(errData?.msg || errData?.message || res.error?.message || '添加失败');
    }
  } catch (err: any) {
    message.error(err?.message || '添加失败');
  } finally {
    submitLoading.value = false;
  }
}

// 事件处理

/** 选择/取消选择成员 */
function handleSelect(user: any) {
  if (isDisabled(user.id)) return;

  const index = selectedMembers.value.findIndex(m => m.id === user.id);
  if (index === -1) {
    selectedMembers.value.push(user);
  } else {
    selectedMembers.value.splice(index, 1);
  }
}

/** 删除已选择的成员 */
function handleRemove(userId: string) {
  selectedMembers.value = selectedMembers.value.filter(m => m.id !== userId);
}

/** 关闭弹窗 */
function handleClose() {
  show.value = false;
  selectedMembers.value = [];
  searchResults.value = [];
  searchValue.value = '';
}

// 监听器

/** 搜索防抖 */
watch(searchValue, val => {
  if (searchTimer) clearTimeout(searchTimer);
  if (val.trim()) {
    searchTimer = setTimeout(() => {
      searchUsers(val);
    }, 500);
  } else {
    searchResults.value = [];
  }
});
</script>

<template>
  <!--
 20261109-chenweihua：card 预设不渲染 positive/negative 按钮（那是 dialog 预设的），
       改为显式 footer 插槽，否则选完人员后没有「确定」无法提交。
-->
  <NModal
    v-model:show="show"
    preset="card"
    title="添加人员"
    :width="760"
    :mask-closable="false"
    style="max-width: 760px"
    @close="handleClose"
  >
    <div class="add-member-container">
      <!-- 左侧：成员选择区 -->
      <div class="left-sider">
        <!-- 搜索框 -->
        <div class="search-box">
          <NInput v-model:value="searchValue" placeholder="搜索人员" clearable size="small">
            <template #prefix>
              <i class="i-carbon-search" />
            </template>
          </NInput>
        </div>

        <!-- 搜索结果 -->
        <div v-if="searchValue.trim()" class="user-list">
          <div
            v-for="user in searchResults"
            :key="user.id"
            class="user-item"
            :class="{
              'is-selected': selectedIds.has(user.id),
              'is-disabled': isDisabled(user.id)
            }"
            role="button"
            tabindex="0"
            @click="handleSelect(user)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NCheckbox
              :checked="selectedIds.has(user.id)"
              :disabled="isDisabled(user.id)"
              @click.stop
              @update:checked="handleSelect(user)"
            />
            <NImage
              :src="getAvatarUrl(user)"
              width="28"
              height="28"
              :img-props="{ style: 'border-radius: 4px;', onError: handleAvatarError }"
            />
            <span class="user-name">{{ user.name }}</span>
            <i v-if="user.isfav" class="fav-icon i-carbon-star-filled" @click.stop />
          </div>
          <ImEmpty v-if="searchResults.length === 0" text="未找到用户" size="small" />
        </div>

        <!-- 组织架构树 -->
        <OrgCollapse
          v-else
          :is-select="true"
          :disabled-me="true"
          :selected-ids="Array.from(selectedIds)"
          :user-ids="existingMemberIds"
          @select="handleSelect"
        />
      </div>

      <!-- 右侧：已选择列表 -->
      <div class="right-sider">
        <div class="selected-header">
          <span class="selected-title">群聊人员</span>
          <span class="selected-count">
            已选
            <strong>{{ selectedMembers.length }}</strong>
            个联系人
          </span>
        </div>
        <div class="selected-list">
          <div v-for="user in selectedMembers" :key="user.id" class="selected-item">
            <NImage
              :src="getAvatarUrl(user)"
              width="28"
              height="28"
              :img-props="{ style: 'border-radius: 4px;', onError: handleAvatarError }"
            />
            <span class="selected-name">
              {{ user.name }}
              <span v-if="user.id === currentUser.id" class="self-tag">（我）</span>
            </span>
            <i class="remove-btn i-carbon-close" @click="handleRemove(user.id)" />
          </div>
          <ImEmpty v-if="selectedMembers.length === 0" text="请从左侧选择成员" size="small" />
        </div>
      </div>
    </div>

    <!-- 底部操作区：确定即提交添加成员 -->
    <template #footer>
      <div class="dialog-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
/* 底部操作区：与新建群弹窗一致，右对齐 */
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.add-member-container {
  /* 20261227-chenweihua：加宽左侧部门树列，配合部门名单行不换行展示 */
  display: grid;
  grid-template-columns: 340px 1fr;
  gap: 20px;
  min-height: 500px;
  max-height: 600px;
}

/* 左侧成员选择区 */
.left-sider {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--line-color);
  padding-right: 16px;
  overflow: hidden;
}

.search-box {
  margin-bottom: 12px;
}

.user-list {
  flex: 1;
  overflow-y: auto;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.user-item:hover:not(.is-disabled) {
  background: var(--hover-bg-color);
}

.user-item.is-selected {
  background: rgb(var(--primary-color) / 0.06);
}

.user-item.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.user-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fav-icon {
  color: #ff685e;
  font-size: 14px;
}

/* 右侧已选择列表 */
.right-sider {
  display: flex;
  flex-direction: column;
  padding-left: 4px;
  overflow: hidden;
}

.selected-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}

.selected-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.selected-count {
  font-size: 12px;
  color: var(--text-3);
}

.selected-count strong {
  color: rgb(var(--primary-color));
}

.selected-list {
  flex: 1;
  overflow-y: auto;
  padding-top: 12px;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border-radius: 4px;
  transition: background-color 0.15s;
}

.selected-item:hover {
  background: var(--hover-bg-color);
}

.selected-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.self-tag {
  color: var(--text-3);
  font-size: 12px;
}

.remove-btn {
  font-size: 14px;
  color: var(--text-3);
  cursor: pointer;
  padding: 4px;
  transition: color 0.15s;
  flex-shrink: 0;
}

.remove-btn:hover {
  color: #ff4d4f;
}
</style>
