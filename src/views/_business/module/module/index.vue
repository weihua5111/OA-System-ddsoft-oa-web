<template>
  <div class="module-container">
    <!-- 左侧导航 -->
    <div class="module-sidebar">
      <n-card class="sidebar-card">
        <!-- 用户信息 -->
        <div class="user-info">
          <n-avatar :src="userInfo.avatar" size="large" />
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
            :class="['nav-item', { active: activeNav === item.key }]"
            @click="handleNavChange(item.key)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="20" aria-hidden="true"><component :is="item.icon" /></n-icon>
            <span>{{ item.label }}</span>
            <n-badge :value="item.count" :max="99" v-if="item.count > 0" />
          </div>
        </div>

        <!-- 设置入口 -->
        <div class="settings-link">
          <n-icon aria-hidden="true"><settings-icon /></n-icon>
          <span>系统设置</span>
        </div>
      </n-card>
    </div>

    <!-- 右侧内容 -->
    <div class="module-content">
      <!-- 统计概览 -->
      <n-grid :cols="4" :x-gap="16" :y-gap="16" class="stat-overview">
        <n-gi>
          <n-card class="stat-card" hoverable>
            <div class="stat-content">
              <n-icon size="32" color="#18a058" aria-hidden="true"><school-icon /></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.collegeCount }}</div>
                <div class="stat-label">学院总数</div>
              </div>
            </div>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card class="stat-card" hoverable>
            <div class="stat-content">
              <n-icon size="32" color="#2080f0" aria-hidden="true"><chatbox-icon /></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.answerCount }}</div>
                <div class="stat-label">问答总数</div>
              </div>
            </div>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card class="stat-card" hoverable>
            <div class="stat-content">
              <n-icon size="32" color="#f0a020" aria-hidden="true"><book-icon /></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.wikiCount }}</div>
                <div class="stat-label">百科词条</div>
              </div>
            </div>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card class="stat-card" hoverable>
            <div class="stat-content">
              <n-icon size="32" color="#d03050" aria-hidden="true"><people-icon /></n-icon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.forumCount }}</div>
                <div class="stat-label">论坛帖子</div>
              </div>
            </div>
          </n-card>
        </n-gi>
      </n-grid>

      <!-- 子模块内容 -->
      <div class="sub-module-content">
        <router-view />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, markRaw } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard, NIcon, NAvatar, NBadge, NGrid, NGi, NButton
} from 'naive-ui';
;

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
  border-bottom: 1px solid #eee;
  margin-bottom: 16px;
}

.user-name {
  font-size: 16px;
  font-weight: 500;
  color: #333;
}

.user-role {
  font-size: 12px;
  color: #999;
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
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  color: #666;
  position: relative;
}

.nav-item:hover {
  background: var(--hover-bg-color);
}

.nav-item.active {
  background: #e6f4ff;
  color: #1890ff;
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
  border-top: 1px solid #eee;
  color: #999;
  cursor: pointer;
  transition: color 0.3s;
}

.settings-link:hover {
  color: #666;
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
  color: #333;
}

.stat-label {
  font-size: 14px;
  color: #666;
}

.sub-module-content {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  min-height: 400px;
  padding: 20px;
}
</style>
