<script setup lang="ts">
/**
 * IM 联系人组件
 * 显示：常用联系人、收藏联系人、部门联系人
 */
import { computed, onMounted, ref } from 'vue';
import { NBadge, NCollapse, NCollapseItem, NInput, NScrollbar, NSpin } from 'naive-ui';
import { getUserSelectorList } from '@/service/api/systemDesign';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getDefaultAvatarBySex } from '@/utils/avatar';
import { resolveImStaticUrl } from '../utils/media-url';
import ImEmpty from './ImEmpty.vue';

const systemDesignStore = useSystemDesignStore();

const loading = ref(true);
const expandedDepts = ref<string[]>([]);

// 搜索相关
const searchValue = ref('');
const searchResult = ref<any[]>([]);
const isSearching = ref(false);
const searchDebounceTimer = ref<ReturnType<typeof setTimeout> | null>(null);

// 数据
const oftenData = computed(() => systemDesignStore.oftenData || []);
const favData = computed(() => systemDesignStore.favData || []);
const deptData = computed(() => systemDesignStore.deptData || []);

// 20260526-新增：判断用户是否在线
function isUserOnline(userId: string | number | undefined | null): boolean {
  if (!userId) return false;
  const idStr = String(userId).trim();

  // 1. 检查 onlineUserList（确保数组存在）
  if (Array.isArray(systemDesignStore.onlineUserList) && systemDesignStore.onlineUserList.length >= 0) {
    if (systemDesignStore.onlineUserList.includes(idStr)) return true;
    const idNum = Number(userId);
    if (!isNaN(idNum) && systemDesignStore.onlineUserList.includes(String(idNum))) return true;
  }

  // 2. 检查 messageList 中对应用户的在线状态
  const session = systemDesignStore.messageList.find((s: any) => {
    if (s.type !== 'friend') return false;
    const sessionIds = [s.toUserId, s.targetUserId, s.fromId, s.fromid, s.userId, s.uid, s.id, s.sessionId]
      .map((id: any) => (id ? String(id).trim() : ''))
      .filter(Boolean);
    return sessionIds.includes(idStr) || sessionIds.includes(String(Number(userId)));
  });
  if (session) {
    const status = String(session.onlineStatus ?? '').toLowerCase();
    if (status === 'online') return true;
    if (typeof session.userState === 'boolean') return session.userState;
  }
  return false;
}

// 搜索联系人
function handleSearchInput() {
  if (searchDebounceTimer.value) {
    clearTimeout(searchDebounceTimer.value);
  }
  searchDebounceTimer.value = setTimeout(() => {
    if (searchValue.value.trim()) {
      searchContacts(searchValue.value);
    } else {
      searchResult.value = [];
      isSearching.value = false;
    }
  }, 300);
}

// 搜索联系人API
async function searchContacts(keyword: string) {
  isSearching.value = true;
  try {
    const normalizedKeyword = keyword.trim();
    // 旧接口按组织节点 id 查询，这里使用 name 作为兜底检索参数，对齐j前端“输入即查”能力
    const res: any = await getUserSelectorList({
      id: normalizedKeyword,
      name: normalizedKeyword,
      pageSize: 9999
    } as any);

    const success = res?.code === '0' || res?.code === 0 || res?.code === 200 || Array.isArray(res?.data);
    if (success) {
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      searchResult.value = list;
      return;
    }

    searchResult.value = [];
  } catch (e) {
    console.error('搜索联系人失败:', e);
    searchResult.value = [];
  } finally {
    isSearching.value = false;
  }
}

// 是否有搜索结果
const hasSearchResult = computed(() => searchResult.value.length > 0);

// 获取头像
function getAvatar(item: any): string {
  const userId = item?.userId ?? item?.id ?? item?.userid ?? item?.uid;
  const mapped = systemDesignStore.getImUserProfileById(userId);
  if (mapped?.avatar) {
    return mapped.avatar;
  }

  const avatar = item.avatar || item.photo;
  if (avatar) {
    return resolveImStaticUrl(avatar);
  }

  if (mapped?.sex !== undefined) {
    return getDefaultAvatarBySex({ sex: mapped.sex });
  }

  return getDefaultAvatarBySex(item);
}

// 点击联系人发起聊天
function handleContactClick(item: any) {
  // 20260518-陈伟华-修复私聊会话显示名异常：联系人ID必须优先使用sys_user主键userId，避免传错业务ID导致后端回退“用户+ID”
  const contactId = String(item.userId || item.id || item.userid || item.uid || '');
  // 20260518-陈伟华-修复私聊会话显示名异常：联系人姓名兼容多字段，确保新建会话显示真实姓名
  const displayName = item.name || item.nickName || item.userName || item.username || item.realName || '未知';

  if (!contactId) {
    window.$message?.error('联系人ID缺失，无法发起会话');
    return;
  }

  const chatData = {
    id: contactId,
    name: displayName,
    avatar: getAvatar(item),
    type: 'friend',
    dept: item.deptName || item.department || '',
    position: item.position || item.post || '',
    company: item.company || '',
    // 兼容 status/userState 字段
    userState: item.userState !== undefined ? item.userState : item.status !== 'offline'
  };

  // 切换到消息 Tab 并发起聊天
  systemDesignStore.changeTab('1');
  systemDesignStore.selectMessage({ id: contactId, type: 'friend' });
  systemDesignStore.clickChat(chatData);
  // 获取该联系人的聊天记录（对齐j前端）
  systemDesignStore.getUserChatlog({ id: contactId });
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    await systemDesignStore.getDeptUserDataAction();
  } catch (e) {
    console.error('加载联系人失败', e);
  } finally {
    loading.value = false;
    // 通知 store 联系人数据已加载，触发 SessionList.contactCount 响应式更新
    systemDesignStore.setContactsLoaded(true);
  }
}

// 默认展开第一个部门
function initExpandedDepts() {
  if (deptData.value.length > 0) {
    expandedDepts.value = [deptData.value[0]?.key || ''];
  }
}

onMounted(() => {
  loadData().then(initExpandedDepts);
});
</script>

<template>
  <div class="contacts-container">
    <NSpin :show="loading">
      <NScrollbar>
        <!-- 搜索框 -->
        <div class="search-box">
          <NInput
            v-model:value="searchValue"
            placeholder="搜索联系人"
            clearable
            size="small"
            @update:value="handleSearchInput"
          >
            <template #prefix>
              <i class="i-carbon-search" />
            </template>
          </NInput>
        </div>

        <!-- 搜索结果 -->
        <div v-if="isSearching" class="contacts-section">
          <div class="section-title">搜索结果</div>
          <div class="contacts-list">
            <div
              v-for="item in searchResult"
              :key="item.id"
              class="contact-item"
              role="button"
              tabindex="0"
              @click="handleContactClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="contact-avatar-wrapper">
                <img :src="getAvatar(item)" class="contact-avatar-img" alt="" />
                <span class="contact-online-dot" :class="{ 'is-online': isUserOnline(item.userId || item.id) }" />
              </div>
              <div class="contact-info">
                <div class="contact-name">{{ item.name || item.nickName || item.userName }}</div>
                <div class="contact-dept">{{ item.deptName || item.department || item.position || '' }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 无搜索结果提示 -->
        <div v-else-if="searchValue && !hasSearchResult && !isSearching" class="empty-search">
          <span>未找到联系人</span>
        </div>

        <!-- 常用联系人 -->
        <div v-else-if="!searchValue">
          <div v-if="oftenData.length > 0" class="contacts-section">
            <div class="section-title">常用联系人</div>
            <div class="contacts-list">
              <div
                v-for="item in oftenData"
                :key="item.id"
                class="contact-item"
                role="button"
                tabindex="0"
                @click="handleContactClick(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="contact-avatar-wrapper">
                  <img :src="getAvatar(item)" class="contact-avatar-img" alt="" />
                  <span class="contact-online-dot" :class="{ 'is-online': isUserOnline(item.userId || item.id) }" />
                </div>
                <div class="contact-info">
                  <div class="contact-name">{{ item.name || item.nickName || item.userName }}</div>
                  <div class="contact-dept">{{ item.deptName || item.department || item.position || '' }}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- 收藏联系人 -->
          <div v-if="favData.length > 0" class="contacts-section">
            <div class="section-title">收藏联系人</div>
            <div class="contacts-list">
              <div
                v-for="item in favData"
                :key="item.id"
                class="contact-item"
                role="button"
                tabindex="0"
                @click="handleContactClick(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="contact-avatar-wrapper">
                  <img :src="getAvatar(item)" class="contact-avatar-img" alt="" />
                  <span class="contact-online-dot" :class="{ 'is-online': isUserOnline(item.userId || item.id) }" />
                </div>
                <div class="contact-info">
                  <div class="contact-name">{{ item.name || item.nickName || item.userName }}</div>
                  <div class="contact-dept">{{ item.deptName || item.department || item.position || '' }}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- 机构/部门联系人 -->
          <div v-if="deptData.length > 0" class="contacts-section">
            <div class="section-title">机构</div>
            <NCollapse v-model:expanded-names="expandedDepts" accordion style="margin-top: 12px">
              <NCollapseItem
                v-for="dept in deptData"
                :key="dept.key"
                :title="dept.name + '(' + (dept.list?.length || 0) + ')'"
                :name="dept.key"
              >
                <div class="dept-users">
                  <div
                    v-for="user in dept.list"
                    :key="user.id"
                    class="contact-item"
                    role="button"
                    tabindex="0"
                    @click="handleContactClick(user)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <div class="contact-avatar-wrapper contact-avatar-sm-wrapper">
                      <img :src="getAvatar(user)" class="contact-avatar-img" alt="" />
                      <span class="contact-online-dot" :class="{ 'is-online': isUserOnline(user.userId || user.id) }" />
                    </div>
                    <div class="contact-info">
                      <div class="contact-name">{{ user.name || user.nickName || user.userName }}</div>
                      <div class="contact-dept">{{ user.deptName || user.department || user.position || '' }}</div>
                    </div>
                  </div>
                </div>
              </NCollapseItem>
            </NCollapse>
          </div>
        </div>

        <!-- 空状态 -->
        <ImEmpty
          v-if="!loading && !searchValue && oftenData.length === 0 && favData.length === 0 && deptData.length === 0"
          text="暂无联系人"
        />
      </NScrollbar>
    </NSpin>
  </div>
</template>

<style scoped>
.contacts-container {
  height: 100%;
  overflow: hidden;
}

/* 搜索框 */
.search-box {
  padding: 8px 12px;
  border-bottom: 1px solid var(--line-color);
  box-sizing: border-box;
}

.empty-search {
  padding: 24px 12px;
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}

.contacts-section {
  margin-bottom: 16px;
}

.section-title {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-3);
  padding: 8px 12px;
  background: var(--hover-bg-color);
}

.contacts-list {
  padding: 4px 0;
}

.contact-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  cursor: pointer;
  transition: background 0.2s;
  min-height: 56px;
  box-sizing: border-box;
}

.contact-item:hover {
  background: var(--hover-bg-color);
}

.contact-info {
  flex: 1;
  margin-left: 10px;
  overflow: hidden;
}

.contact-name {
  font-size: 13px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.contact-dept {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

.dept-users {
  padding-bottom: 0px;
}

.contact-avatar {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background-color: rgb(24, 144, 255);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.contact-avatar-sm {
  width: 32px;
  height: 32px;
}

.contact-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 6px;
}

.contact-avatar-text {
  font-size: 14px;
  color: #fff;
  font-weight: 600;
}

.contact-avatar-sm .contact-avatar-text {
  font-size: 12px;
}

:deep(.n-collapse-item__header) {
  font-size: 13px;
  padding: 8px 12px;
  display: flex;
  align-items: center;
}

:deep(.n-collapse-item__header-main) {
  display: flex;
  align-items: center;
  margin-bottom: 15px;
  padding-left: 13px;
}

:deep(.n-collapse-item__header-arrow) {
  display: flex;
  align-items: center;
}

:deep(.n-collapse-item__content-wrapper) {
  margin-top: 0;
}

:deep(.n-collapse-item__content-inner) {
  padding-top: 0;
  min-height: 56px;
  margin-top: -20px;
}

:deep(.n-collapse-item) {
  margin-top: 0;
}

/* 20260526-新增：头像容器（用于定位在线状态点） */
.contact-avatar-wrapper {
  position: relative;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
}

.contact-avatar-wrapper .contact-avatar-img {
  width: 36px;
  height: 36px;
}

.contact-avatar-sm-wrapper {
  width: 32px;
  height: 32px;
}

.contact-avatar-sm-wrapper .contact-avatar-img {
  width: 32px;
  height: 32px;
}

/* 在线状态点 */
.contact-online-dot {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #d9d9d9; /* 灰色-离线 */
  border: 2px solid #fff;
}

.contact-online-dot.is-online {
  background-color: #52c41a; /* 绿色-在线 */
}
</style>
