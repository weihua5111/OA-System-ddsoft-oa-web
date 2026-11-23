<script setup lang="ts">
/**
 * 快捷应用组件（完整版）
 * j前端参考: QuickApplication.vue
 *
 * 功能说明：
 * 1. 可配置的快捷应用入口
 * 2. 支持自定义应用
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NIcon, NPopover, useMessage } from 'naive-ui';
// 20261120-Vue3 修正：AddOutline 仅在接口里以 typeof 形式作类型引用（icon: typeof AddOutline），
// 按 @typescript-eslint/consistent-type-imports 拆成 type import；其余为值引用。
import type { AddOutline } from '@vicons/ionicons5';
import {
  AnalyticsOutline,
  CalendarOutline,
  DocumentOutline,
  EllipsisVerticalOutline,
  FolderOutline,
  PeopleOutline,
  SettingsOutline
} from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

interface QuickApp {
  key: string;
  name: string;
  icon: typeof AddOutline;
  path: string;
  description: string;
  color: string;
}

const showMore = ref(false);

const apps: QuickApp[] = [
  {
    key: 'project',
    name: '项目管理',
    icon: FolderOutline,
    path: '/project',
    description: '管理项目进度和任务',
    color: '#0088fe'
  },
  {
    key: 'task',
    name: '任务中心',
    icon: TaskOutline,
    path: '/task',
    description: '查看和管理任务',
    color: '#18a058'
  },
  {
    key: 'document',
    name: '文档管理',
    icon: DocumentOutline,
    path: '/document',
    description: '文档资料管理',
    color: '#f0a020'
  },
  {
    key: 'calendar',
    name: '日程管理',
    icon: CalendarOutline,
    path: '/calendar',
    description: '日程安排管理',
    color: '#d03050'
  }
];

const moreApps: QuickApp[] = [
  {
    key: 'team',
    name: '团队协作',
    icon: PeopleOutline,
    path: '/team',
    description: '团队成员管理',
    color: '#7c3aed'
  },
  {
    key: 'message',
    name: '消息中心',
    icon: ChatOutline,
    path: '/im',
    description: '即时消息沟通',
    color: '#0088fe'
  },
  {
    key: 'statistics',
    name: '数据统计',
    icon: AnalyticsOutline,
    path: '/statistics',
    description: '数据统计分析',
    color: '#18a058'
  },
  {
    key: 'settings',
    name: '系统设置',
    icon: SettingsOutline,
    path: '/settings',
    description: '系统配置管理',
    color: '#666'
  }
];

/**
 * 点击应用
 */
function handleAppClick(app: QuickApp) {
  if (app.path === '/apps' || app.key === 'more') {
    router.push('/service/index');
    return;
  }
  router.push(app.path);
}

onMounted(() => {
  // 加载应用配置
});
</script>

<template>
  <div class="quick-application">
    <!-- 主要应用 -->
    <div class="app-grid">
      <div
        v-for="app in apps"
        :key="app.key"
        class="app-item"
        role="button"
        tabindex="0"
        @click="handleAppClick(app)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        >
        <div class="app-icon" :style="{ backgroundColor: app.color + '15', color: app.color }">
          <NIcon :component="app.icon" :size="28" aria-hidden="true" />
        </div>
        <div class="app-name">{{ app.name }}</div>
      </div>

      <!-- 更多应用 -->
      <NPopover trigger="hover" placement="bottom" :show-arrow="false">
        <template #trigger>
          <div class="app-item more-item">
            <div class="app-icon more-icon">
              <NIcon :component="EllipsisVerticalOutline" :size="28" aria-hidden="true" />
            </div>
            <div class="app-name">更多</div>
          </div>
        </template>
        <div class="more-apps">
          <div
            v-for="app in moreApps"
            :key="app.key"
            class="more-app-item"
            role="button"
            tabindex="0"
            @click="handleAppClick(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            >
            <div class="more-icon-wrap" :style="{ backgroundColor: app.color + '15', color: app.color }">
              <NIcon :component="app.icon" :size="18" aria-hidden="true" />
            </div>
            <span>{{ app.name }}</span>
          </div>
        </div>
      </NPopover>
    </div>
  </div>
</template>

<style scoped>
.quick-application {
  width: 100%;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.app-item:hover {
  background: var(--hover-bg-color);
}

.app-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}

.more-icon {
  background: var(--hover-bg-color);
  color: var(--text-2);
}

.app-item:hover .more-icon {
  background: var(--hover-bg-color);
}

.app-name {
  font-size: 13px;
  color: var(--text-1);
  text-align: center;
}

.more-apps {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  padding: 8px;
}

.more-app-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s;
}

.more-app-item:hover {
  background: var(--hover-bg-color);
}

.more-icon-wrap {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.more-app-item span {
  font-size: 13px;
  color: var(--text-1);
}

@media (max-width: 768px) {
  .app-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
