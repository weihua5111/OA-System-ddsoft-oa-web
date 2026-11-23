<script setup lang="ts">
import { computed, ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const activeTab = ref('company');
const keyword = ref('');

const navTabs = [
  {
    key: 'company',
    label: '企业通讯录',
    icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'
  },
  {
    key: 'external',
    label: '外部联系人',
    icon: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'
  },
  {
    key: 'groups',
    label: '我的群组',
    icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'
  }
];

const recentContacts = ref([
  { id: 1, name: '张明', avatar: '' },
  { id: 2, name: '李华', avatar: '' },
  { id: 3, name: '王芳', avatar: '' },
  { id: 4, name: '刘伟', avatar: '' },
  { id: 5, name: '陈静', avatar: '' }
]);

const departmentList = ref([
  { id: 1, name: '总经理办公室', count: 3, expanded: true },
  { id: 2, name: '技术研发部', count: 28, expanded: false },
  { id: 3, name: '市场营销部', count: 15, expanded: false },
  { id: 4, name: '财务部', count: 8, expanded: false },
  { id: 5, name: '人力资源部', count: 6, expanded: false }
]);

const companyContacts = ref([
  { id: 1, name: '张明', position: '技术总监', deptId: 2, color: '#409eff', online: true },
  { id: 2, name: '李华', position: '前端负责人', deptId: 2, color: '#67c23a', online: true },
  { id: 3, name: '王芳', position: '后端开发', deptId: 2, color: '#e6a23c', online: false },
  { id: 4, name: '刘伟', position: '测试工程师', deptId: 2, color: '#f56c6c', online: true },
  { id: 5, name: '陈静', position: '产品经理', deptId: 1, color: '#909399', online: true },
  { id: 6, name: '赵强', position: '市场总监', deptId: 3, color: '#c71585', online: false },
  { id: 7, name: '孙丽', position: '财务经理', deptId: 4, color: '#008b8b', online: true },
  { id: 8, name: '周杰', position: 'HR主管', deptId: 5, color: '#6b8e23', online: false }
]);

const externalContacts = ref([
  { id: 101, name: '李总', company: '某某科技公司', type: '客户' },
  { id: 102, name: '王总', company: '某某实业集团', type: '合作伙伴' },
  { id: 103, name: '张经理', company: '某某供应链', type: '供应商' }
]);

const groups = ref([
  { id: 1, name: '项目一组', memberCount: 12, avatar: '' },
  { id: 2, name: '项目二组', memberCount: 8, avatar: '' },
  { id: 3, name: '技术交流群', memberCount: 56, avatar: '' },
  { id: 4, name: '年会筹备组', memberCount: 15, avatar: '' }
]);

const getContactsByDept = (deptId: number) => {
  return companyContacts.value.filter(c => c.deptId === deptId);
};

const toggleDept = (deptId: number) => {
  const dept = departmentList.value.find(d => d.id === deptId);
  if (dept) {
    dept.expanded = !dept.expanded;
  }
};

const searchResults = computed(() => {
  if (!keyword.value) return [];
  const kw = keyword.value.toLowerCase();
  return companyContacts.value.filter(c => c.name.toLowerCase().includes(kw) || c.position.toLowerCase().includes(kw));
});

const handleContactClick = (contact: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleGroupClick = (group: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="address-book-panel-v3">
    <!-- 顶部导航 -->
    <div class="top-nav">
      <div class="nav-tabs">
        <div
          v-for="tab in navTabs"
          :key="tab.key"
          class="nav-tab"
          :class="{ active: activeTab === tab.key }"
          role="button"
          tabindex="0"
          @click="activeTab = tab.key"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <svg
            class="tab-icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            v-html="sanitizeRichTextHtml(tab.icon)"
          ></svg>
          <span>{{ tab.label }}</span>
        </div>
      </div>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section">
      <div class="search-wrapper">
        <svg
          class="search-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input v-model="keyword" type="text" placeholder="搜索联系人" class="search-input" />
      </div>
      <div v-if="!keyword" class="recent-contacts">
        <div class="section-label">最近联系</div>
        <div class="avatar-list">
          <div
            v-for="contact in recentContacts"
            :key="contact.id"
            class="avatar-item"
            role="button"
            tabindex="0"
            @click="handleContactClick(contact)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <ElAvatar :size="44" :src="contact.avatar" />
            <span class="avatar-name">{{ contact.name }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 联系人列表 -->
    <div v-if="!keyword" class="contacts-list">
      <!-- 企业通讯录 -->
      <div v-if="activeTab === 'company'" class="contact-section">
        <div class="section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          <span>企业通讯录</span>
          <span class="total-count">{{ companyContacts.length }}人</span>
        </div>
        <div v-for="dept in departmentList" :key="dept.id" class="dept-item">
          <div
            class="dept-header"
            role="button"
            tabindex="0"
            @click="toggleDept(dept.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="dept-left">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline v-if="dept.expanded" points="6 9 12 15 18 9" />
                <polyline v-else points="9 18 15 12 9 6" />
              </svg>
              <span class="dept-name">{{ dept.name }}</span>
            </div>
            <span class="dept-count">{{ dept.count }}人</span>
          </div>
          <div v-if="dept.expanded" class="dept-contacts">
            <div
              v-for="contact in getContactsByDept(dept.id)"
              :key="contact.id"
              class="contact-item"
              role="button"
              tabindex="0"
              @click="handleContactClick(contact)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <ElAvatar :size="40" :style="{ backgroundColor: contact.color }">
                {{ contact.name.charAt(0) }}
              </ElAvatar>
              <div class="contact-info">
                <div class="contact-name">{{ contact.name }}</div>
                <div class="contact-title">{{ contact.position }}</div>
              </div>
              <div class="contact-status" :class="contact.online ? 'online' : 'offline'">
                {{ contact.online ? '在线' : '离线' }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 外部联系人 -->
      <div v-if="activeTab === 'external'" class="contact-section">
        <div class="section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
          <span>外部联系人</span>
          <span class="total-count">{{ externalContacts.length }}人</span>
        </div>
        <div
          v-for="contact in externalContacts"
          :key="contact.id"
          class="contact-item"
          role="button"
          tabindex="0"
          @click="handleContactClick(contact)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <ElAvatar :size="40" :src="contact.avatar" />
          <div class="contact-info">
            <div class="contact-name">{{ contact.name }}</div>
            <div class="contact-title">{{ contact.company }}</div>
          </div>
          <div class="contact-company-tag">{{ contact.type }}</div>
        </div>
      </div>

      <!-- 群组 -->
      <div v-if="activeTab === 'groups'" class="contact-section">
        <div class="section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>我的群组</span>
          <span class="total-count">{{ groups.length }}个</span>
        </div>
        <div
          v-for="group in groups"
          :key="group.id"
          class="group-item"
          role="button"
          tabindex="0"
          @click="handleGroupClick(group)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="group-avatar">
            <img :src="group.avatar" :alt="group.name" />
          </div>
          <div class="group-info">
            <div class="group-name">{{ group.name }}</div>
            <div class="group-meta">{{ group.memberCount }}位成员</div>
          </div>
          <div class="group-arrow">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </div>
      </div>
    </div>

    <!-- 搜索结果 -->
    <div v-if="keyword" class="search-results">
      <div class="section-label">搜索结果</div>
      <div
        v-for="contact in searchResults"
        :key="contact.id"
        class="contact-item"
        role="button"
        tabindex="0"
        @click="handleContactClick(contact)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <ElAvatar :size="40" :style="{ backgroundColor: contact.color }">
          {{ contact.name.charAt(0) }}
        </ElAvatar>
        <div class="contact-info">
          <div class="contact-name">{{ contact.name }}</div>
          <div class="contact-title">{{ contact.dept || contact.company }}</div>
        </div>
      </div>
      <div v-if="searchResults.length === 0" class="no-results">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.35-4.35" />
          <line x1="8" y1="8" x2="14" y2="14" />
          <line x1="14" y1="8" x2="8" y2="14" />
        </svg>
        <p>未找到相关联系人</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.address-book-panel-v3 {
  width: 100%;
  height: 100%;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.top-nav {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 0 16px;
}

.nav-tabs {
  display: flex;
  gap: 24px;
}

.nav-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 14px 4px;
  font-size: 14px;
  color: #666;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
}

.nav-tab:hover {
  color: #409eff;
}

.nav-tab.active {
  color: #409eff;
  border-bottom-color: #409eff;
}

.tab-icon {
  width: 18px;
  height: 18px;
}

.search-section {
  padding: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  margin-bottom: 8px;
}

.search-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f5f5f5;
  border-radius: 20px;
  padding: 8px 16px;
}

.search-icon {
  color: #999;
}

.search-input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 14px;
}

.recent-contacts {
  margin-top: 16px;
}

.section-label {
  font-size: 13px;
  color: #999;
  margin-bottom: 12px;
}

.avatar-list {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.avatar-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  flex-shrink: 0;
}

.avatar-name {
  font-size: 12px;
  color: #666;
}

.contacts-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px 16px;
}

.contact-section {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  overflow: hidden;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.section-header svg {
  color: #409eff;
}

.total-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  color: #999;
}

.dept-item {
  border-bottom: 1px solid #f5f5f5;
}

.dept-item:last-child {
  border-bottom: none;
}

.dept-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.2s;
}

.dept-header:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}

.dept-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dept-left svg {
  color: #999;
  transition: transform 0.2s;
}

.dept-name {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}

.dept-count {
  font-size: 12px;
  color: #999;
}

.dept-contacts {
  padding: 0 16px 8px;
}

.contact-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  cursor: pointer;
  transition: background 0.2s;
  border-radius: 8px;
}

.contact-item:hover {
  background: #f5f5f5;
}

.contact-info {
  flex: 1;
}

.contact-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.contact-title {
  font-size: 12px;
  color: #999;
}

.contact-status {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
}

.contact-status.online {
  background: #f0f9f0;
  color: #52c41a;
}

.contact-status.offline {
  background: #f5f5f5;
  color: #999;
}

.group-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.2s;
}

.group-item:hover {
  background: #f5f5f5;
}

.group-avatar {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  overflow: hidden;
  background: #e6f7ff;
}

.group-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.group-info {
  flex: 1;
}

.group-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.group-meta {
  font-size: 12px;
  color: #999;
}

.group-arrow {
  color: #ccc;
}

.search-results {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}

.search-results .contact-section {
  padding: 12px;
}

.no-results {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  color: #999;
}

.no-results svg {
  margin-bottom: 12px;
}

.no-results p {
  font-size: 14px;
}
</style>
