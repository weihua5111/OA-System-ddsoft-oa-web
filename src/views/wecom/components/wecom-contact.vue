<script setup lang="ts">
/**
 * 企业微信 - 通讯录模块 v4（Store 真实数据版）
 *
 * 数据流：
 *   useSystemDesignStore (共享 Store)
 *   → deptData → 组织架构树 + 联系人列表
 *   → oftenData → 最近联系人
 *   → groupChatList → 群聊列表
 */
import { computed, ref, watch } from 'vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import CreateGroupDialog from '@/views/_business/im/im/components/CreateGroupDialog.vue';
import type { ContactItem, DeptNode, GroupItem } from '../data';
import { getAvatarColor } from '../utils/avatarColor';
import WecomIcon from './WecomIcon.vue';

const emit = defineEmits<{
  (e: 'chat-user', userData: { id: string; type: string; username?: string; avatar?: string }): void;
  (e: 'open-group', groupData: { id: string; type: string; name: string; avatar?: string }): void;
}>();

const store = useSystemDesignStore();

type TabKey = 'recent' | 'org' | 'group';
type FilterMode = 'all' | 'internal' | 'external';

/** 20260808-新增：新建群聊弹窗状态 */
const createGroupVisible = ref(false);

const keyword = ref('');
const selectedContact = ref<ContactItem | null>(null);
const activeTab = ref<TabKey>('recent');
const activeDeptId = ref<string>('');
const showDeptTree = ref(true);
const contactFilter = ref<FilterMode>('all');

/* ── 在线状态映射 ── */
const statusMap: Record<string, { color: string; label: string }> = {
  online: { color: 'rgb(var(--primary-color))', label: '在线' },
  busy: { color: '#ff9800', label: '忙碌' },
  away: { color: 'var(--text-3)', label: '离开' },
  offline: { color: '#d1d5db', label: '离线' }
};

/* ══════════════════════════════════════════
   数据转换：Store → 前端 UI 类型
   ══════════════════════════════════════════ */

/** 简单拼音首字母（fallback 到 name[0]） */
function simplePinyin(name: string): string {
  return name || '';
}

/** 将 Store 用户对象转为 ContactItem */
/**
 * 【2026-08-08 修复】保留原始 id：user.id 可能是字符串（UUID/"u-101"），原 `Number(user.id) || 0` 会把全部用户 id 强制成 0，
 * 导致联系人列表里"点击不同用户→选中的 active id 全是 0、点击头像/卡片发消息全部命中同一人"等连锁问题。
 * 缺失时回退空串，避免误命中。
 */
function storeUserToContact(user: any, deptId: string): ContactItem {
  const name = user.name || user.username || '';
  return {
    id: user.id != null ? user.id : '',
    name,
    avatar: name.charAt(0) || '?',
    avatarColor: getAvatarColor(name),
    pinyin: simplePinyin(name),
    gender: user.sex === '1' ? 'male' : user.sex === '0' ? 'female' : 'unknown',
    dept: user.deptName || '',
    position: user.postName || user.positionName || '',
    email: '',
    phone: user.phonenumber || user.phoneNumber || user.mobile || '',
    wecomId: user.username || String(user.id || ''),
    onlineStatus: 'offline',
    added: true,
    isExternal: false,
    deptId: deptId ?? '',
    tags: [],
    companyName: ''
  };
}

/**
 * 递归遍历 Store deptData 构建 DeptNode 树
 *
 * 【2026-08-08 修复】后端 deptData 的 id 通常是字符串（UUID/"dept-101" 等），
 * 原代码 `id: Number(dept.id) || 0` 会把字符串 id 全部强制成 0，
 * 导致 4 个子部门 id 全是 0，渲染时 `activeDeptId === '0'` 同时命中，
 * 出现"4 个一起变绿、点不动、右边显示 0人"的现象。
 * 修复：保留原始 id（字符串或数字均可），缺失时用 `${parentKey}_${index}` 生成唯一 key。
 *
 * 【2026-09-11 修复】/admin/userselector/tree 的部门真实标识是节点 `key`（与 $dept/$grp
 * 等特殊节点一致），很多部门节点并不携带 `id` 字段。若按 `dept.id` 去 store.deptData
 * 里二次定位会因 id 缺失而全部匹配失败，导致"点部门右边空"。因此这里把每个节点的用户
 * 列表（兼容 list/users/userList 多字段）直接挂在节点上，点击时扁平化节点本身即可，
 * 不依赖 id 重定位。详见 flattenDeptUsers 与 selectDept。
 */
function buildDeptTree(deptList: any[], parentKey = ''): DeptNode[] {
  return deptList.map((dept: any, index: number) => {
    const users = pickNodeUsers(dept);
    const childKey = `${parentKey + (dept.id != null ? String(dept.id) : `i${index}`)}_`;
    const children = dept.children ? buildDeptTree(dept.children, childKey) : undefined;
    const id = dept.id != null ? dept.id : childKey + index;
    return {
      id,
      name: dept.name || '',
      count: users.length,
      users,
      children,
      expanded: false
    };
  });
}

/** 取部门节点的用户列表，兼容 list / users / userList 多种后端字段 */
function pickNodeUsers(dept: any): any[] {
  if (Array.isArray(dept?.list)) return dept.list;
  if (Array.isArray(dept?.users)) return dept.users;
  if (Array.isArray(dept?.userList)) return dept.userList;
  return [];
}

/** 递归从 deptData 收集所有用户（含子部门） */
function collectAllUsers(deptList: any[]): ContactItem[] {
  const result: ContactItem[] = [];
  for (const dept of deptList) {
    const users = dept.list || [];
    const deptId = String(dept.id || '');
    for (const u of users) {
      result.push(storeUserToContact(u, deptId));
    }
    if (dept.children) {
      result.push(...collectAllUsers(dept.children));
    }
  }
  return result;
}

/**
 * 【2026-09-11】递归扁平化选中的部门节点，返回其自身及所有子部门的成员。
 * 直接基于点击时拿到的 DeptNode（节点上已挂 users 列表）收集，不再按 id 去
 * deptData 二次定位，避免真实部门以 `key` 标识、无 `id` 字段时定位失败。
 */
function flattenDeptUsers(node: DeptNode): ContactItem[] {
  const result: ContactItem[] = [];
  (node.users || []).forEach((u: any) => result.push(storeUserToContact(u, String(node.id))));
  if (node.children) {
    for (const child of node.children) {
      result.push(...flattenDeptUsers(child));
    }
  }
  return result;
}

/* ══════════════════════════════════════════
   响应式计算数据
   ══════════════════════════════════════════ */

/** 部门树（用 ref + watch 替代 computed，确保 expanded 响应式生效） */
const deptTree = ref<DeptNode[]>([]);

watch(
  () => store.deptData,
  val => {
    const arr = Array.isArray(val) ? val : [];
    deptTree.value = buildDeptTree(arr);
  },
  { immediate: true, deep: true }
);

/** 所有联系人（来自 deptData，去重） */
const allContacts = computed<ContactItem[]>(() => {
  const arr = Array.isArray(store.deptData) ? store.deptData : [];
  // 【2026-08-08 修复】id 现在可能是 string|number，Set 类型同步
  const seen = new Set<string | number>();
  const users = collectAllUsers(arr);
  return users.filter(u => {
    if (seen.has(u.id)) return false;
    seen.add(u.id);
    return true;
  });
});

/** 最近联系人（oftenData） */
const recentContacts = computed<ContactItem[]>(() => {
  // 【2026-08-08 防御】store.oftenData 在加载完成前/接口结构变更时可能不是数组，
  // 强转 Array 防止 .map 抛 TypeError，进而触发 vueuc/follower 警告连发。
  const arr = Array.isArray(store.oftenData) ? store.oftenData : [];
  return arr.map((u: any) => storeUserToContact(u, '0'));
});

/** 群聊列表 */
const groupList = computed<GroupItem[]>(() => {
  // 【2026-08-08 防御】同上，避免加载未完成时 .map 抛 TypeError
  const arr = Array.isArray(store.groupChatList) ? store.groupChatList : [];
  return arr.map((g: any) => ({
    // 【2026-08-08 修复】保留原始 id（字符串/数字均可），避免全部变成 0 导致群聊选中异常
    id: g.id != null ? g.id : '',
    name: g.name || g.groupName || '',
    avatar: (g.name || g.groupName || '').charAt(0) || '群',
    avatarColor: getAvatarColor(g.name || g.groupName || ''),
    memberCount: g.memberCount || g.groupUserCount || 0,
    lastMessage: '',
    lastTime: '',
    ownerName: g.ownerName || '',
    type: (g.type || 'internal') as GroupItem['type'],
    pinned: Boolean(g.top || g.isTop),
    muted: false
  }));
});

/* ── Tab 定义 ── */
const tabs = computed(() => [
  { key: 'recent' as TabKey, label: '最近', icon: 'clock', count: recentContacts.value.length },
  { key: 'org' as TabKey, label: '组织', icon: 'grid', count: allContacts.value.filter(c => !c.isExternal).length },
  { key: 'group' as TabKey, label: '群', icon: 'message', count: groupList.value.length }
]);

/* ── 部门树操作 ── */
function toggleDept(node: DeptNode) {
  if (node.children) {
    node.expanded = !node.expanded;
  }
}

function selectDept(node: DeptNode | '') {
  clearSelection();
  if (node === '') {
    // 全部同事：清空部门筛选，走所有内部联系人
    activeDeptId.value = '';
    activeDeptUsers.value = [];
  } else {
    // 选中具体部门：直接扁平化点击的节点（含子部门），不依赖 id 二次定位
    activeDeptId.value = String(node.id);
    activeDeptUsers.value = flattenDeptUsers(node);
  }
}

/* ── 联系人操作 ── */
function selectContact(c: ContactItem) {
  selectedContact.value = c;
}
function clearSelection() {
  selectedContact.value = null;
}

/* ── 按选中部门展示成员 ── */
const activeDeptUsers = ref<ContactItem[]>([]);
const orgContacts = computed(() => {
  if (!activeDeptId.value) {
    return allContacts.value.filter(c => !c.isExternal);
  }
  return activeDeptUsers.value;
});

/* ── 按搜索词过滤（最近 + 组织 共用） ── */
const filteredContacts = computed(() => {
  const source = activeTab.value === 'org' ? orgContacts.value : recentContacts.value;
  let list = source;
  const kw = keyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter(
      c =>
        c.name.toLowerCase().includes(kw) ||
        c.pinyin.includes(kw) ||
        c.dept.toLowerCase().includes(kw) ||
        c.position.toLowerCase().includes(kw)
    );
  }
  if (activeTab.value === 'recent') {
    if (contactFilter.value === 'internal') list = list.filter(c => !c.isExternal);
    else if (contactFilter.value === 'external') list = list.filter(c => c.isExternal);
  }
  return list;
});

/* ── 拼音分组 ── */
const groupedContacts = computed(() => {
  const sorted = [...filteredContacts.value].sort((a, b) => a.pinyin.localeCompare(b.pinyin));
  const groups: { letter: string; items: ContactItem[] }[] = [];
  let cur = '';
  for (const c of sorted) {
    const l = (c.pinyin[0] || c.name[0] || '#').toUpperCase();
    if (l !== cur) {
      cur = l;
      groups.push({ letter: l, items: [c] });
    } else {
      groups[groups.length - 1].items.push(c);
    }
  }
  return groups;
});

/* ── 群聊搜索 ── */
const filteredGroups = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return groupList.value;
  return groupList.value.filter(g => g.name.toLowerCase().includes(kw));
});

/* ── 群类型映射 ── */
const groupTypeMap: Record<string, { label: string; color: string }> = {
  internal: { label: '内部群', color: 'rgb(var(--primary-color))' },
  external: { label: '外部群', color: '#ff9800' },
  project: { label: '项目群', color: '#3B82F6' }
};

/* ── 发消息：传递对象而非字符串 ── */
function handleChatUser(c: ContactItem) {
  emit('chat-user', {
    id: String(c.id),
    type: 'friend',
    username: c.name,
    avatar: c.avatar
  });
}

/**
 * 20260808-新增：进入群聊（从 Group Tab 点击群）
 * 与 handleChatUser 类似，但 type='group'，由 index.vue → im.startChat 走群聊分支。
 */
function enterGroup(g: GroupItem) {
  emit('open-group', {
    id: String(g.id),
    type: 'group',
    name: g.name,
    avatar: g.avatar
  });
}

/**
 * 20260808-新增：群聊创建成功
 *
 * 1. 后端已经在 CreateGroupDialog 里调 `store.dispatch('systemDesign/getGroupChatList')` 刷新群聊列表
 *    （CreateGroupDialog 第 376-377 行，window.$store），同时新群会话已由 sendMessage 自动建好。
 * 2. 关闭弹窗，向上 emit 'open-group'，由父组件 index.vue 负责切到聊天 Tab 并 selectSession。
 * 3. 兜底：父组件没接的话，本地也直接 emit 'chat-user' 走单聊通道，至少能进入聊天界面。
 */
async function handleCreateGroupSuccess(group: any) {
  createGroupVisible.value = false;
  if (!group) return;
  // 后端字段名兼容：groupId/id, groupName/name, avatar
  const groupId = String(group.id || group.groupId || '');
  const groupName = group.name || group.groupName || group.groupname || '新群聊';
  if (!groupId) return;
  // 通知父组件：这是一个群聊会话
  emit('open-group', {
    id: groupId,
    type: 'group',
    name: groupName,
    avatar: group.avatar || groupName.charAt(0)
  });
}
</script>

<template>
  <div class="wecom-contact">
    <!-- ═══ 左侧栏 ═══ -->
    <div class="contact-sidebar">
      <!-- 顶部 3 个 Tab -->
      <div class="contact-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="contact-tab"
          :class="{ active: activeTab === tab.key }"
          @click="
            activeTab = tab.key;
            clearSelection();
            activeDeptId = '';
            keyword = '';
          "
        >
          <WecomIcon :name="tab.icon" :size="14" />
          <span>{{ tab.label }}</span>
          <span v-if="tab.count" class="tab-count">{{ tab.count }}</span>
        </button>
      </div>

      <!-- ═══ 最近 Tab ═══ -->
      <template v-if="activeTab === 'recent'">
        <div class="filter-bar">
          <button class="filter-btn" :class="{ active: contactFilter === 'all' }" @click="contactFilter = 'all'">
            全部
          </button>
          <button
            class="filter-btn"
            :class="{ active: contactFilter === 'internal' }"
            @click="contactFilter = 'internal'"
          >
            内部
          </button>
          <button
            class="filter-btn"
            :class="{ active: contactFilter === 'external' }"
            @click="contactFilter = 'external'"
          >
            外部
          </button>
        </div>
        <div class="search-bar">
          <WecomIcon name="search" :size="14" color="#bbb" />
          <input v-model="keyword" type="text" placeholder="搜索" class="search-input" />
        </div>
        <div class="contact-list">
          <template v-if="filteredContacts.length">
            <div v-for="group in groupedContacts" :key="group.letter" class="contact-group">
              <div class="contact-group-label">{{ group.letter }}</div>
              <div
                v-for="c in group.items"
                :key="c.id"
                class="contact-item"
                :class="{ active: selectedContact?.id === c.id, external: c.isExternal }"
                role="button"
                tabindex="0"
                @click="selectContact(c)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="contact-avatar-wrap">
                  <div class="contact-avatar" :style="{ backgroundColor: c.avatarColor }">{{ c.avatar }}</div>
                  <span
                    class="contact-status"
                    :style="{ backgroundColor: statusMap[c.onlineStatus]?.color }"
                    :title="statusMap[c.onlineStatus]?.label"
                  ></span>
                  <span v-if="c.isExternal" class="external-badge">外</span>
                </div>
                <div class="contact-info">
                  <div class="contact-top">
                    <span class="contact-name">{{ c.name }}</span>
                    <span class="contact-dept">{{ c.dept.split('/').pop() || c.dept }}</span>
                  </div>
                  <div class="contact-bottom">
                    <span class="contact-position">{{ c.position }}</span>
                  </div>
                </div>
              </div>
            </div>
          </template>
          <div v-else class="empty-state">
            <WecomIcon name="user-circle" :size="28" color="#d0d4dc" />
            <p>{{ store.deptData.length === 0 ? '数据加载中...' : '暂无最近联系人' }}</p>
          </div>
        </div>
      </template>

      <!-- ═══ 组织 Tab ═══ -->
      <template v-if="activeTab === 'org'">
        <div class="org-content">
          <div class="search-bar">
            <WecomIcon name="search" :size="14" color="#bbb" />
            <input v-model="keyword" type="text" placeholder="搜索" class="search-input" />
          </div>
          <div class="dept-section">
            <div
              class="dept-header"
              role="button"
              tabindex="0"
              @click="showDeptTree = !showDeptTree"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <WecomIcon name="grid" :size="14" color="#888" />
              <span class="dept-title">组织架构</span>
              <span class="dept-toggle">{{ showDeptTree ? '收起' : '展开' }}</span>
            </div>
            <Transition name="dept-slide">
              <div v-if="showDeptTree" class="dept-tree">
                <div
                  class="dept-item"
                  :class="{ active: activeDeptId === '' }"
                  role="button"
                  tabindex="0"
                  @click="selectDept('')"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <WecomIcon name="users" :size="14" color="#888" />
                  <span class="dept-name">全部同事</span>
                  <span class="dept-count">{{ allContacts.filter(c => !c.isExternal).length }}</span>
                </div>
                <template v-for="dept in deptTree" :key="String(dept.id)">
                  <div
                    class="dept-item dept-parent"
                    :class="{ expanded: dept.expanded, active: activeDeptId === String(dept.id) }"
                    :title="`点击筛选 ${dept.name} 的成员`"
                    role="button"
                    tabindex="0"
                    @click="selectDept(dept)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <span
                      v-if="dept.children"
                      class="expand-icon"
                      role="button"
                      tabindex="0"
                      @click.stop="toggleDept(dept)"
                      @keydown.enter.prevent="$event.currentTarget?.click()"
                      @keydown.space.prevent="$event.currentTarget?.click()"
                    >
                      {{ dept.expanded ? '\u25BC' : '\u25B6' }}
                    </span>
                    <span v-else class="expand-placeholder"></span>
                    <WecomIcon name="building" :size="14" color="#888" />
                    <span class="dept-name">{{ dept.name }}</span>
                    <span class="dept-count">{{ dept.count }}</span>
                  </div>
                  <template v-if="dept.expanded && dept.children">
                    <template v-for="sub in dept.children" :key="String(sub.id)">
                      <div
                        class="dept-item dept-child"
                        :class="{ expanded: sub.expanded, active: activeDeptId === String(sub.id) }"
                        :title="`点击筛选 ${sub.name} 的成员`"
                        role="button"
                        tabindex="0"
                        @click="selectDept(sub)"
                        @keydown.enter.prevent="$event.currentTarget?.click()"
                        @keydown.space.prevent="$event.currentTarget?.click()"
                      >
                        <span
                          v-if="sub.children"
                          class="expand-icon"
                          role="button"
                          tabindex="0"
                          @click.stop="toggleDept(sub)"
                          @keydown.enter.prevent="$event.currentTarget?.click()"
                          @keydown.space.prevent="$event.currentTarget?.click()"
                        >
                          {{ sub.expanded ? '\u25BC' : '\u25B6' }}
                        </span>
                        <span v-else class="expand-placeholder"></span>
                        <WecomIcon name="folder" :size="13" color="#aaa" />
                        <span class="dept-name">{{ sub.name }}</span>
                        <span class="dept-count">{{ sub.count }}</span>
                      </div>
                      <template v-if="sub.expanded && sub.children">
                        <div
                          v-for="leaf in sub.children"
                          :key="String(leaf.id)"
                          class="dept-item dept-leaf"
                          :class="{ active: activeDeptId === String(leaf.id) }"
                          :title="`点击筛选 ${leaf.name} 的成员`"
                          role="button"
                          tabindex="0"
                          @click="selectDept(leaf)"
                          @keydown.enter.prevent="$event.currentTarget?.click()"
                          @keydown.space.prevent="$event.currentTarget?.click()"
                        >
                          <span class="expand-placeholder"></span>
                          <WecomIcon name="folder-open" :size="13" color="#aaa" />
                          <span class="dept-name">{{ leaf.name }}</span>
                          <span class="dept-count">{{ leaf.count }}</span>
                        </div>
                      </template>
                    </template>
                  </template>
                </template>
              </div>
            </Transition>
          </div>
        </div>
      </template>

      <!-- ═══ 群 Tab ═══ -->
      <template v-if="activeTab === 'group'">
        <div class="search-bar group-search-bar">
          <WecomIcon name="search" :size="14" color="#bbb" />
          <input v-model="keyword" type="text" placeholder="搜索群聊" class="search-input" />
          <button class="group-create-btn" title="新建群聊" @click="createGroupVisible = true">
            <WecomIcon name="plus" :size="14" color="rgb(var(--primary-color))" />
          </button>
        </div>
        <div class="contact-list">
          <template v-if="filteredGroups.length">
            <template v-if="filteredGroups.some(g => g.pinned)">
              <div class="contact-group-label">置顶群聊</div>
              <div
                v-for="g in filteredGroups.filter(g => g.pinned)"
                :key="g.id"
                class="group-item"
                @click="enterGroup(g)"
              >
                <div class="contact-avatar-wrap">
                  <div class="contact-avatar group-avatar" :style="{ backgroundColor: g.avatarColor }">
                    {{ g.avatar }}
                  </div>
                </div>
                <div class="contact-info">
                  <div class="contact-top">
                    <span class="contact-name">
                      {{ g.name }}
                      <span
                        class="group-badge"
                        :style="{ color: groupTypeMap[g.type]?.color, borderColor: groupTypeMap[g.type]?.color }"
                      >
                        {{ groupTypeMap[g.type]?.label }}
                      </span>
                    </span>
                    <span class="contact-time">{{ g.lastTime }}</span>
                  </div>
                  <div class="contact-bottom">
                    <span class="group-last">{{ g.muted ? '[' + g.memberCount + '人] ' : '' }}{{ g.lastMessage }}</span>
                    <span v-if="g.muted" class="muted-icon"><WecomIcon name="mute" :size="11" color="#ccc" /></span>
                  </div>
                </div>
              </div>
            </template>
            <div v-if="filteredGroups.some(g => !g.pinned)" class="contact-group-label">全部群聊</div>
            <div
              v-for="g in filteredGroups.filter(g => !g.pinned)"
              :key="g.id"
              class="group-item"
              @click="enterGroup(g)"
            >
              <div class="contact-avatar-wrap">
                <div class="contact-avatar group-avatar" :style="{ backgroundColor: g.avatarColor }">
                  {{ g.avatar }}
                </div>
              </div>
              <div class="contact-info">
                <div class="contact-top">
                  <span class="contact-name">
                    {{ g.name }}
                    <span
                      class="group-badge"
                      :style="{ color: groupTypeMap[g.type]?.color, borderColor: groupTypeMap[g.type]?.color }"
                    >
                      {{ groupTypeMap[g.type]?.label }}
                    </span>
                  </span>
                  <span class="contact-time">{{ g.lastTime }}</span>
                </div>
                <div class="contact-bottom">
                  <span class="group-last">{{ g.muted ? '[' + g.memberCount + '人] ' : '' }}{{ g.lastMessage }}</span>
                  <span v-if="g.muted" class="muted-icon"><WecomIcon name="mute" :size="11" color="#ccc" /></span>
                </div>
              </div>
            </div>
          </template>
          <div v-else class="empty-state">
            <WecomIcon name="message" :size="28" color="#d0d4dc" />
            <p>{{ store.groupChatList.length === 0 ? '数据加载中...' : '未找到匹配的群聊' }}</p>
            <button v-if="store.groupChatList.length > 0" class="empty-create-btn" @click="createGroupVisible = true">
              <WecomIcon name="plus" :size="12" color="rgb(var(--primary-color))" />
              新建一个
            </button>
          </div>
        </div>
      </template>
    </div>

    <!-- ═══ 右侧：详情卡片 ═══ -->
    <div class="contact-detail">
      <div v-if="!selectedContact && activeTab === 'org'" class="dept-list-panel">
        <div class="dept-list-header">
          <div class="dept-list-title">
            <WecomIcon name="users" :size="18" color="#888" />
            <h3>
              部门成员
              <span class="dept-list-count">{{ orgContacts.length }}人</span>
            </h3>
          </div>
        </div>
        <div class="dept-contact-list">
          <template v-if="orgContacts.length">
            <div
              v-for="c in orgContacts"
              :key="c.id"
              class="contact-item"
              role="button"
              tabindex="0"
              @click="selectContact(c)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="contact-avatar-wrap">
                <div class="contact-avatar" :style="{ backgroundColor: c.avatarColor }">{{ c.avatar }}</div>
                <span
                  class="contact-status"
                  :style="{ backgroundColor: statusMap[c.onlineStatus]?.color }"
                  :title="statusMap[c.onlineStatus]?.label"
                ></span>
              </div>
              <div class="contact-info">
                <div class="contact-top">
                  <span class="contact-name">{{ c.name }}</span>
                  <span class="contact-dept">{{ c.dept.split('/').pop() || c.dept }}</span>
                </div>
                <div class="contact-bottom">
                  <span class="contact-position">{{ c.position }}</span>
                </div>
              </div>
            </div>
          </template>
          <div v-else class="dept-empty">
            <WecomIcon name="search" :size="28" color="#d0d4dc" />
            <p>{{ keyword ? '未找到匹配的联系人' : '该部门暂无成员' }}</p>
          </div>
        </div>
      </div>

      <div v-else-if="!selectedContact" class="no-selection">
        <div class="no-select-icon-wrap"><WecomIcon name="user-circle" :size="48" color="#d0d4dc" /></div>
        <h3>选择一个联系人查看详情</h3>
        <p>从左侧列表选择联系人</p>
      </div>
      <div v-else class="contact-detail-body">
        <div class="detail-header">
          <div class="detail-avatar-lg" :style="{ backgroundColor: selectedContact.avatarColor }">
            {{ selectedContact.avatar }}
          </div>
          <h3 class="detail-name">{{ selectedContact.name }}</h3>
          <p class="detail-position">{{ selectedContact.position }}</p>
          <div class="detail-badges">
            <span
              class="detail-status"
              :style="{
                color: statusMap[selectedContact.onlineStatus]?.color,
                backgroundColor: statusMap[selectedContact.onlineStatus]?.color + '15'
              }"
            >
              {{ statusMap[selectedContact.onlineStatus]?.label }}
            </span>
            <span v-if="selectedContact.isExternal" class="external-tag">外部联系人</span>
          </div>
        </div>
        <div class="detail-section">
          <h4 class="section-title">基本信息</h4>
          <div class="info-grid">
            <div class="info-row">
              <span class="info-label">
                <WecomIcon name="building" :size="14" color="#888" />
                部门
              </span>
              <span class="info-value">{{ selectedContact.dept }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">
                <WecomIcon name="briefcase" :size="14" color="#888" />
                职位
              </span>
              <span class="info-value">{{ selectedContact.position }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">
                <WecomIcon name="phone" :size="14" color="#888" />
                手机号
              </span>
              <span class="info-value">{{ selectedContact.phone }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">
                <WecomIcon name="mail" :size="14" color="#888" />
                邮箱
              </span>
              <span class="info-value email">{{ selectedContact.email }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">
                <WecomIcon name="user" :size="14" color="#888" />
                企微号
              </span>
              <span class="info-value">@{{ selectedContact.wecomId }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">
                <WecomIcon name="users" :size="14" color="#888" />
                性别
              </span>
              <span class="info-value">
                {{ selectedContact.gender === 'male' ? '男' : selectedContact.gender === 'female' ? '女' : '未知' }}
              </span>
            </div>
            <div v-if="selectedContact.tags?.length" class="info-row">
              <span class="info-label">
                <WecomIcon name="tag" :size="14" color="#888" />
                标签
              </span>
              <div class="tag-list">
                <span v-for="tag in selectedContact.tags" :key="tag" class="tag-item">{{ tag }}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="detail-section">
          <h4 class="section-title">快捷操作</h4>
          <div class="action-grid">
            <button class="action-btn primary" @click="handleChatUser(selectedContact!)">
              <WecomIcon name="message" :size="20" color="#3B82F6" />
              <span class="action-text">发消息</span>
            </button>
            <button class="action-btn success">
              <WecomIcon name="phone" :size="20" color="rgb(var(--primary-color))" />
              <span class="action-text">语音通话</span>
            </button>
            <button class="action-btn danger">
              <WecomIcon name="video" :size="20" color="#EF4444" />
              <span class="action-text">视频通话</span>
            </button>
            <button class="action-btn purple">
              <WecomIcon name="mail" :size="20" color="#8B5CF6" />
              <span class="action-text">发邮件</span>
            </button>
          </div>
        </div>
        <div v-if="selectedContact.isExternal && selectedContact.companyName" class="detail-section">
          <h4 class="section-title">企业信息</h4>
          <div class="company-card">
            <WecomIcon name="factory" :size="18" color="#F59E0B" />
            <span class="company-name">{{ selectedContact.companyName }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 20260808-新增：新建群聊弹窗（复用浮动 IM 的 CreateGroupDialog） -->
    <CreateGroupDialog
      v-model:visible="createGroupVisible"
      v-model:show="createGroupVisible"
      @success="handleCreateGroupSuccess"
    />
  </div>
</template>

<style scoped>
/* ─── 主布局 ─── */
.wecom-contact {
  display: flex;
  height: 100%;
  border-radius: 12px;
  overflow: hidden;
}

/* ═══ 左侧栏 ═══ */
.contact-sidebar {
  width: 265px;
  min-width: 265px;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* Tab 切换：胶囊式分段控件，与工作台待办、消息页子 Tab 同一套样式 */
.contact-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  background: var(--fill-2);
  padding: 3px;
  margin: 6px 12px;
  border-radius: 9px;
  height: 30px;
  box-sizing: border-box;
  flex-shrink: 0;
}
.contact-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  flex: 1 1 0;
  min-width: 0;
  padding: 2px 4px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  cursor: pointer;
  border-radius: 6px;
  line-height: 1;
  height: 24px;
  box-sizing: border-box;
  transition:
    background 0.2s,
    color 0.2s;
}
.contact-tab:hover {
  color: rgb(var(--primary-color));
}
.contact-tab.active {
  background: rgb(var(--container-bg-color));
  color: rgb(var(--primary-color));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  font-weight: 600;
}
.contact-tab.active::after {
  display: none;
}
.tab-count {
  font-size: 10px;
  color: var(--text-3);
  font-weight: 500;
  min-width: 14px;
  text-align: center;
  padding: 0 4px;
  line-height: 14px;
  background: var(--fill-3);
  border-radius: 9px;
  flex-shrink: 0;
}
.contact-tab.active .tab-count {
  background: color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
  color: rgb(var(--primary-color));
}

/* 内部/外部筛选举 */
.filter-bar {
  display: flex;
  gap: 6px;
  padding: 8px 14px 2px;
}
.filter-btn {
  padding: 4px 14px;
  border: none;
  background: var(--fill-2);
  border-radius: 14px;
  font-size: 13px;
  color: var(--text-3);
  cursor: pointer;
  font-weight: 500;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.filter-btn:hover {
  background: #e8e9f0;
}
.filter-btn.active {
  background: color-mix(in srgb, rgb(var(--primary-color)) 10%, var(--mix-base));
  color: rgb(var(--primary-color));
  font-weight: 600;
}

/* 搜索栏 */
.search-bar {
  display: flex;
  align-items: center;
  margin: 8px 14px 4px;
  padding: 0 12px;
  height: 34px;
  background: var(--fill-2);
  border-radius: 10px;
  gap: 8px;
  flex-shrink: 0;
}
.search-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--text-1);
}
.search-input::placeholder {
  color: var(--text-4);
}

/* 20260808-新增：群聊 Tab 搜索栏右侧的"新建群聊"按钮 */
.group-search-bar {
  gap: 4px;
}
.group-create-btn {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid color-mix(in srgb, rgb(var(--primary-color)) 25%, transparent);
  background: color-mix(in srgb, rgb(var(--primary-color)) 6%, transparent);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.group-create-btn:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 15%, transparent);
  border-color: rgb(var(--primary-color));
}
.empty-create-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 12px;
  padding: 6px 14px;
  border: 1px solid color-mix(in srgb, rgb(var(--primary-color)) 30%, transparent);
  background: color-mix(in srgb, rgb(var(--primary-color)) 6%, transparent);
  color: rgb(var(--primary-color));
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.empty-create-btn:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 15%, transparent);
}

/* 组织 tab 内容区 */
.org-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  min-height: 0;
}
.org-content::-webkit-scrollbar {
  width: 4px;
}
.org-content::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}

/* 组织架构 */
.dept-section {
  flex-shrink: 0;
  border-bottom: 1px solid var(--line-color);
}
.dept-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  cursor: pointer;
  font-size: 12px;
  color: var(--text-3);
  transition: background 0.15s;
}
.dept-header:hover {
  background: var(--hover-bg-color);
}
.dept-title {
  flex: 1;
  font-weight: 600;
}
.dept-toggle {
  font-size: 11px;
  color: rgb(var(--primary-color));
}

.dept-tree {
  padding: 2px 10px 8px;
}
.dept-tree::-webkit-scrollbar {
  width: 3px;
}
.dept-tree::-webkit-scrollbar-thumb {
  background: #e0e0e0;
  border-radius: 2px;
}

.dept-item {
  display: flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 8px;
  cursor: pointer;
  gap: 6px;
  transition: background 0.15s;
  font-size: 13px;
}
.dept-item:hover {
  background: var(--hover-bg-color);
}
.dept-item.active {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, transparent);
  color: rgb(var(--primary-color));
  font-weight: 500;
}
.dept-item.active .dept-count {
  color: color-mix(in srgb, rgb(var(--primary-color)) 60%, transparent);
}

.expand-icon {
  font-size: 9px;
  color: var(--text-4);
  width: 12px;
  text-align: center;
  cursor: pointer;
  user-select: none;
  transition: color 0.15s;
}
.expand-icon:hover {
  color: rgb(var(--primary-color));
}
.expand-placeholder {
  width: 12px;
}
.dept-name {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dept-count {
  font-size: 11px;
  color: var(--text-4);
}
.dept-parent .dept-name {
  font-weight: 500;
}
.dept-child {
  padding-left: 22px;
}
.dept-leaf {
  padding-left: 40px;
}

.dept-slide-enter-active,
.dept-slide-leave-active {
  transition:
    transform 0.25s ease,
    opacity 0.25s ease,
    background-color 0.25s ease,
    border-color 0.25s ease,
    color 0.25s ease,
    box-shadow 0.25s ease;
  overflow: hidden;
}
.dept-slide-enter-from,
.dept-slide-leave-to {
  max-height: 0;
  opacity: 0;
}
.dept-slide-enter-to,
.dept-slide-leave-from {
  max-height: 260px;
  opacity: 1;
}

/* 联系人列表 */
.contact-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 8px 8px;
}
.contact-list::-webkit-scrollbar {
  width: 4px;
}
.contact-list::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}

.contact-group {
  margin-bottom: 2px;
}
.contact-group-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-4);
  padding: 10px 10px 4px;
  letter-spacing: 0.5px;
}

/* 联系人项 */
.contact-item,
.group-item {
  display: flex;
  align-items: center;
  padding: 9px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
  margin-bottom: 1px;
}
.contact-item:hover,
.group-item:hover {
  background: var(--hover-bg-color);
}
.contact-item.active {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
}
.contact-item.external:hover {
  background: var(--warn-soft);
}
.contact-item.external.active {
  background: var(--warn-soft-strong);
}

.contact-avatar-wrap {
  position: relative;
  margin-right: 12px;
  flex-shrink: 0;
}
.contact-avatar {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
}
.group-avatar {
  border-radius: 10px;
  font-size: 13px;
}
.contact-status {
  position: absolute;
  bottom: 1px;
  right: 1px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 2px solid #fff;
}
.external-badge {
  position: absolute;
  top: -2px;
  right: -4px;
  width: 16px;
  height: 16px;
  background: #ff9800;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.contact-info {
  flex: 1;
  min-width: 0;
}
.contact-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2px;
}
.contact-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
}
.contact-dept {
  font-size: 11px;
  color: var(--text-3);
}
.contact-bottom {
  display: flex;
  align-items: center;
  gap: 6px;
}
.contact-position {
  font-size: 13px;
  color: var(--text-3);
}
.contact-time {
  font-size: 11px;
  color: var(--text-4);
  flex-shrink: 0;
  margin-left: 6px;
}

/* 群聊项 */
.group-badge {
  font-size: 9px;
  font-weight: 600;
  padding: 0 6px;
  line-height: 16px;
  border-radius: 4px;
  border: 1px solid;
  margin-left: 6px;
  vertical-align: middle;
}
.group-last {
  font-size: 13px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
  min-width: 0;
}
.muted-icon {
  flex-shrink: 0;
  margin-left: 4px;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 0;
  color: var(--text-4);
}
.empty-state p {
  font-size: 13px;
  color: var(--text-4);
  margin-top: 8px;
}

/* ═══ 右侧详情 ═══ */
.contact-detail {
  flex: 1;
  background: #fafbfc;
  overflow-y: auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.contact-detail::-webkit-scrollbar {
  width: 5px;
}
.contact-detail::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}

/* 部门成员列表（右侧） */
.dept-list-header {
  padding: 20px 24px 12px;
  border-bottom: 1px solid var(--line-color);
  flex-shrink: 0;
}
.dept-list-title {
  display: flex;
  align-items: center;
  gap: 10px;
}
.dept-list-title h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.dept-list-count {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 400;
}
.dept-contact-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 16px;
}
.dept-contact-list::-webkit-scrollbar {
  width: 4px;
}
.dept-contact-list::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}
.dept-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 0;
  color: var(--text-4);
}
.dept-empty p {
  font-size: 13px;
  color: var(--text-4);
  margin-top: 8px;
}

.no-selection {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}
.no-select-icon-wrap {
  margin-bottom: 14px;
}
.no-selection h3 {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-3);
  margin-bottom: 6px;
}
.no-selection p {
  font-size: 13px;
  color: var(--text-4);
}

.detail-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 36px 24px 24px;
  background: linear-gradient(180deg, var(--surface-bg-color) 0%, #f8f9fd 100%);
  border-bottom: 1px solid var(--line-color);
}
.detail-avatar-lg {
  width: 72px;
  height: 72px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 28px;
  font-weight: 700;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  margin-bottom: 14px;
}
.detail-name {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 4px;
}
.detail-position {
  font-size: 13px;
  color: var(--text-3);
  margin: 0 0 10px;
}
.detail-badges {
  display: flex;
  gap: 8px;
  align-items: center;
}
.detail-status {
  font-size: 12px;
  font-weight: 500;
  padding: 3px 12px;
  border-radius: 12px;
}
.external-tag {
  font-size: 11px;
  padding: 2px 10px;
  background: #fff3e0;
  color: #ff9800;
  border-radius: 10px;
  font-weight: 500;
}

.detail-section {
  padding: 20px 24px;
}
.section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 14px;
  padding-left: 10px;
  border-left: 3px solid rgb(var(--primary-color));
}
.info-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.info-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px dashed var(--line-color);
}
.info-row:last-child {
  border-bottom: none;
}
.info-label {
  font-size: 13px;
  color: var(--text-3);
  white-space: nowrap;
  min-width: 90px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.info-value {
  font-size: 13px;
  color: var(--text-1);
  font-weight: 500;
}
.info-value.email {
  color: #3b82f6;
  cursor: pointer;
}
.tag-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.tag-item {
  font-size: 11px;
  padding: 2px 8px;
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
  color: rgb(var(--primary-color));
  border-radius: 6px;
  font-weight: 500;
}

.action-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
.action-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 8px;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
.action-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.action-btn.primary:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
}
.action-btn.success:hover {
  background: #e8fdf0;
}
.action-btn.danger:hover {
  background: var(--danger-soft);
}
.action-btn.purple:hover {
  background: #f3effd;
}
.action-text {
  font-size: 11px;
  color: var(--text-2);
  font-weight: 500;
}

.company-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
.company-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}
</style>
