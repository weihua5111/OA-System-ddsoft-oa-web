<script setup lang="ts">
import { markRaw, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NBadge, NButton, NCard, NGi, NGrid, NIcon } from 'naive-ui';

const router = useRouter();

const activeNav = ref('college');
const userInfo = reactive({
  name: '管理员',
  role: '系统管理员',
  avatar: ''
});

const navMenu = ref([
  { key: 'college', label: '学院管理', icon: markRaw(SchoolIcon), count: 12 },
  { key: 'answer', label: '问答管理', icon: markRaw(ChatboxIcon), count: 45 },
  { key: 'wiki', label: '百科管理', icon: markRaw(BookIcon), count: 30 },
  { key: 'forum', label: '论坛管理', icon: markRaw(PeopleIcon), count: 60 }
]);

const stats = reactive({
  collegeCount: 12,
  answerCount: 45,
  wikiCount: 30,
  forumCount: 60
});

const handleNavChange = (key: string) => {
  activeNav.value = key;
  router.push(`/module/${key}`);
};
</script>

<template>
  <div class="module-container">
    <!-- 左侧导航 -->
    <div class="module-sidebar">
      <NCard class="sidebar-card">
        <!-- 用户信息 -->
        <div class="user-info">
          <NAvatar :src="userInfo.avatar" size="large" />
          <div class="user-text">
            <div class="user-name">{{ userInfo.name }}</div>
            <div class="user-role">{{ userInfo.role }}</div>
          </div>
        </div>

        <!-- 导航菜单 -->
        <div class="nav-menu">
          <div
            v-for="item in navMenu"
            :key="item.key"
            class="nav-item"
            :class="[{ active: activeNav === item.key }]"
            role="button"
            tabindex="0"
            @click="handleNavChange(item.key)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon size="20" aria-hidden="true"><component :is="item.icon" /></NIcon>
            <span>{{ item.label }}</span>
            <NBadge v-if="item.count > 0" :value="item.count" :max="99" />
          </div>
        </div>

        <!-- 设置入口 -->
        <div class="settings-link">
          <NIcon aria-hidden="true"><SettingsIcon /></NIcon>
          <span>系统设置</span>
        </div>
      </NCard>
    </div>

    <!-- 右侧内容 -->
    <div class="module-content">
      <!-- 统计概览 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stat-overview">
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#18a058" aria-hidden="true"><SchoolIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.collegeCount }}</div>
                <div class="stat-label">学院总数</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#2080f0" aria-hidden="true"><ChatboxIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.answerCount }}</div>
                <div class="stat-label">问答总数</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#f0a020" aria-hidden="true"><BookIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.wikiCount }}</div>
                <div class="stat-label">百科词条</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#d03050" aria-hidden="true"><PeopleIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.forumCount }}</div>
                <div class="stat-label">论坛帖子</div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 子模块内容 -->
      <div class="sub-module-content">
        <RouterView />
      </div>
    </div>
  </div>
</template>

<style scoped>
.module-container {
  display: flex;
  gap: 24px;
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.module-sidebar {
  width: 260px;
  flex-shrink: 0;
}

.sidebar-card {
  border-radius: 8px;
  position: sticky;
  top: 20px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 16px;
}

.user-name {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
}

.user-role {
  font-size: 12px;
  color: var(--text-3);
}

.nav-menu {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: var(--text-2);
  position: relative;
}

.nav-item:hover {
  background: var(--hover-bg-color);
}

.nav-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.nav-item span:first-of-type {
  flex: 1;
}

.settings-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  margin-top: 16px;
  border-top: 1px solid var(--line-color);
  color: var(--text-3);
  cursor: pointer;
  transition: color 0.3s;
}

.settings-link:hover {
  color: var(--text-2);
}

.module-content {
  flex: 1;
  min-width: 0;
}

.stat-overview {
  margin-bottom: 24px;
}

.stat-card {
  text-align: center;
}

.stat-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.stat-info {
  text-align: left;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-label {
  font-size: 14px;
  color: var(--text-2);
}

.sub-module-content {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  min-height: 400px;
  padding: 20px;
}
</style>
