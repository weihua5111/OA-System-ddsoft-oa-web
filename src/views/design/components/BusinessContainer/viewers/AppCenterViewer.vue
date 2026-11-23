<script setup lang="ts">
import { computed, ref } from 'vue';

// 用户信息
const userName = ref('张明');
const userDept = ref('技术研发部');
const pendingTasks = ref(5);
const unreadMsgs = ref(3);

// 主题设置
const showThemePanel = ref(false);
const currentTheme = ref('#1890ff');
const isDarkMode = ref(false);

const themeColors = [
  { value: '#1890ff', name: '科技蓝' },
  { value: '#52c41a', name: '活力绿' },
  { value: '#fa8c16', name: '阳光橙' },
  { value: '#f5222d', name: '警示红' },
  { value: '#722ed1', name: '神秘紫' },
  { value: '#eb2f96', name: '少女粉' }
];

const setTheme = (color: string) => {
  currentTheme.value = color;
};

// 导航
const navTabs = [
  { key: 'home', label: '首页', icon: '🏠' },
  { key: 'apps', label: '应用', icon: '📦' },
  { key: 'messages', label: '消息', icon: '💬' },
  { key: 'todo', label: '待办', icon: '📝' }
];
const activeNav = ref('home');

// 快捷入口
const quickAccess = [
  { icon: '📊', name: '数据报表', bgColor: '#e6f7ff' },
  { icon: '💰', name: '费用报销', bgColor: '#fff7e6' },
  { icon: '📅', name: '日程管理', bgColor: '#f6ffed' },
  { icon: '📋', name: '考勤打卡', bgColor: '#fff0f0' },
  { icon: '🎓', name: '培训学习', bgColor: '#f9f0ff' },
  { icon: '🏥', name: '医疗福利', bgColor: '#fff9e6' }
];

const handleAccess = (item: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 待办事项
const pendingTodos = ref([
  { id: 1, title: '完成季度工作报告', type: '工作任务', deadline: '今天 18:00' },
  { id: 2, title: '审批请假申请（3份）', type: '审批流程', deadline: '今天 17:00' },
  { id: 3, title: '参加项目评审会议', type: '会议通知', deadline: '明天 10:00' },
  { id: 4, title: '更新系统用户权限', type: '系统维护', deadline: '明天 12:00' }
]);

const completeTodo = (id: number) => {
  pendingTodos.value = pendingTodos.value.filter(t => t.id !== id);
};

// 最近使用
const recentApps = ref([
  {
    id: 1,
    name: 'OA审批',
    icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="8" fill="%231890ff"/><text x="24" y="32" text-anchor="middle" font-size="24" fill="white" font-weight="bold">OA</text></svg>'
  },
  {
    id: 2,
    name: '考勤系统',
    icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="8" fill="%2352c41a"/><text x="24" y="32" text-anchor="middle" font-size="24" fill="white" font-weight="bold">考</text></svg>'
  },
  {
    id: 3,
    name: '工资查询',
    icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="8" fill="%23fa8c16"/><text x="24" y="32" text-anchor="middle" font-size="24" fill="white" font-weight="bold">薪</text></svg>'
  },
  {
    id: 4,
    name: '会议室预定',
    icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="8" fill="%23722ed1"/><text x="24" y="32" text-anchor="middle" font-size="24" fill="white" font-weight="bold">会</text></svg>'
  }
]);

const openApp = (app: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 应用分类
const appSearch = ref('');
const appCategories = ref([
  {
    name: '办公协作',
    apps: [
      { id: 1, icon: '📧', name: '邮件系统', desc: '企业邮箱收发', bgColor: '#e6f7ff' },
      { id: 2, icon: '💬', name: '企业IM', desc: '即时通讯工具', bgColor: '#f6ffed' },
      { id: 3, icon: '📹', name: '视频会议', desc: '远程会议协作', bgColor: '#fff7e6' },
      { id: 4, icon: '📁', name: '云盘', desc: '文件存储共享', bgColor: '#fff0f0' }
    ]
  },
  {
    name: '人力资源',
    apps: [
      { id: 5, icon: '👤', name: '员工管理', desc: '员工信息维护', bgColor: '#f9f0ff' },
      { id: 6, icon: '📈', name: '绩效管理', desc: '绩效考核评估', bgColor: '#e6f7ff' },
      { id: 7, icon: '🎓', name: '培训管理', desc: '培训计划实施', bgColor: '#fff9e6' },
      { id: 8, icon: '📋', name: '考勤管理', desc: '考勤记录统计', bgColor: '#f6ffed' }
    ]
  },
  {
    name: '财务相关',
    apps: [
      { id: 9, icon: '💵', name: '费用报销', desc: '报销申请审批', bgColor: '#fff7e6' },
      { id: 10, icon: '💳', name: '工资查询', desc: '工资条查看', bgColor: '#e6f7ff' },
      { id: 11, icon: '📊', name: '财务报表', desc: '财务数据统计', bgColor: '#f5f5f5' },
      { id: 12, icon: '💰', name: '预算管理', desc: '预算编制控制', bgColor: '#fff0f0' }
    ]
  }
]);

// 消息中心
const showMsgModal = ref(false);
const activeMsgTab = ref('all');
const messageTabs = [
  { key: 'all', label: '全部', count: null },
  { key: 'system', label: '系统通知', count: 2 },
  { key: 'workflow', label: '审批通知', count: 1 },
  { key: 'info', label: '资讯动态', count: null }
];

const messages = ref([
  {
    id: 1,
    type: 'system',
    icon: '🔔',
    title: '系统更新通知',
    content: '系统将于本周六凌晨进行版本升级，届时服务将暂时不可用。',
    time: '10分钟前'
  },
  {
    id: 2,
    type: 'system',
    icon: '⚠️',
    title: '密码安全提醒',
    content: '您的账号密码已使用超过90天，建议及时修改。',
    time: '1小时前'
  },
  {
    id: 3,
    type: 'workflow',
    icon: '📝',
    title: '请假申请已通过',
    content: '您的请假申请（申请单号：QJ-2024-0425）已通过审批。',
    time: '2小时前'
  },
  {
    id: 4,
    type: 'info',
    icon: '📢',
    title: '公司新闻更新',
    content: '2024年度优秀员工评选活动正式开始，欢迎大家积极参与投票。',
    time: '昨天'
  }
]);

const filteredMessages = computed(() => {
  if (activeMsgTab.value === 'all') return messages.value;
  return messages.value.filter(m => m.type === activeMsgTab.value);
});

const markAsRead = (id: number) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 系统消息弹窗
const systemMessages = ref([
  { title: '欢迎使用员工自助服务平台', time: '2024-04-23 09:00' },
  { title: '您有1份审批文件待处理', time: '2024-04-23 10:30' },
  { title: '系统将于今晚进行维护', time: '2024-04-22 18:00' }
]);

// 待办中心
const showNewTodo = ref(false);
const activeTodoFilter = ref('all');
const todoFilters = [
  { key: 'all', label: '全部' },
  { key: 'today', label: '今日' },
  { key: 'week', label: '本周' },
  { key: 'completed', label: '已完成' }
];

const todos = ref([
  { id: 1, title: '完成季度工作报告', type: '工作任务', deadline: '今天 18:00', priority: 'high', completed: false },
  {
    id: 2,
    title: '审批请假申请（3份）',
    type: '审批流程',
    deadline: '今天 17:00',
    priority: 'medium',
    completed: false
  },
  { id: 3, title: '参加项目评审会议', type: '会议通知', deadline: '明天 10:00', priority: 'medium', completed: false },
  { id: 4, title: '更新系统用户权限', type: '系统维护', deadline: '明天 12:00', priority: 'low', completed: false },
  { id: 5, title: '完成代码评审', type: '工作任务', deadline: '本周五', priority: 'medium', completed: true }
]);

const filteredTodos = computed(() => {
  if (activeTodoFilter.value === 'completed') {
    return todos.value.filter(t => t.completed);
  }
  return todos.value.filter(t => !t.completed);
});

const toggleTodoComplete = (id: number) => {
  const todo = todos.value.find(t => t.id === id);
  if (todo) {
    todo.completed = !todo.completed;
  }
};

// 用户菜单
const showUserMenu = ref(false);
</script>

<template>
  <div class="app-center-viewer">
    <!-- 头部区域 -->
    <div class="app-header">
      <div class="header-left">
        <div class="logo-section">
          <img src="@/assets/logo/logo.png" alt="logo" class="logo-img" />
          <span class="logo-text">员工应用中心</span>
        </div>
      </div>
      <div class="header-right">
        <!-- 主题设置悬浮按钮 -->
        <div
          class="theme-switch-float"
          title="主题设置"
          role="button"
          tabindex="0"
          @click="showThemePanel = !showThemePanel"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" />
            <path
              d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
            />
          </svg>
        </div>
        <!-- 消息按钮 -->
        <div
          class="header-icon"
          title="消息中心"
          role="button"
          tabindex="0"
          @click="showMsgModal = true"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span class="badge">3</span>
        </div>
        <!-- 用户信息 -->
        <div class="user-section">
          <img src="@/assets/avatar/default.png" alt="avatar" class="user-avatar" />
          <div class="user-info">
            <span class="user-name">{{ userName }}</span>
            <span class="user-dept">{{ userDept }}</span>
          </div>
          <div
            class="user-dropdown"
            role="button"
            tabindex="0"
            @click="showUserMenu = !showUserMenu"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>
      </div>
    </div>

    <!-- 主题设置面板 -->
    <div v-if="showThemePanel" class="theme-panel">
      <div class="theme-header">
        <h3>主题设置</h3>
        <button class="close-btn" @click="showThemePanel = false">×</button>
      </div>
      <div class="theme-body">
        <div class="theme-section">
          <h4>主题颜色</h4>
          <div class="color-grid">
            <div
              v-for="color in themeColors"
              :key="color.value"
              class="color-item"
              :class="{ active: currentTheme === color.value }"
              :style="{ backgroundColor: color.value }"
              role="button"
              tabindex="0"
              @click="setTheme(color.value)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            ></div>
          </div>
        </div>
        <div class="theme-section">
          <h4>深色模式</h4>
          <div class="switch-row">
            <span>开启深色模式</span>
            <div
              class="switch"
              :class="{ active: isDarkMode }"
              role="button"
              tabindex="0"
              @click="isDarkMode = !isDarkMode"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="switch-thumb"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 导航栏 -->
    <div class="nav-bar">
      <div class="nav-container">
        <button
          v-for="tab in navTabs"
          :key="tab.key"
          class="nav-tab"
          :class="{ active: activeNav === tab.key }"
          @click="activeNav = tab.key"
        >
          <span class="tab-icon">{{ tab.icon }}</span>
          <span class="tab-label">{{ tab.label }}</span>
        </button>
      </div>
    </div>

    <!-- 主内容区域 -->
    <div class="main-content">
      <!-- 首页 -->
      <div v-if="activeNav === 'home'" class="home-view">
        <!-- 欢迎横幅 -->
        <div class="welcome-banner">
          <div class="banner-left">
            <h2>下午好，{{ userName }}</h2>
            <p>
              您有
              <span class="highlight">{{ pendingTasks }}</span>
              项待办任务，
              <span class="highlight">{{ unreadMsgs }}</span>
              条未读消息
            </p>
          </div>
          <div class="banner-right">
            <div class="weather-widget">
              <span class="weather-icon">☀️</span>
              <span class="weather-temp">26°C</span>
              <span class="weather-desc">晴</span>
            </div>
          </div>
        </div>

        <!-- 快捷入口 -->
        <div class="quick-access">
          <h3 class="section-title">快捷入口</h3>
          <div class="access-grid">
            <div
              v-for="(item, index) in quickAccess"
              :key="index"
              class="access-card"
              role="button"
              tabindex="0"
              @click="handleAccess(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="access-icon" :style="{ backgroundColor: item.bgColor }">
                <span>{{ item.icon }}</span>
              </div>
              <span class="access-name">{{ item.name }}</span>
            </div>
          </div>
        </div>

        <!-- 待办事项 -->
        <div class="todo-section">
          <div class="section-header">
            <h3 class="section-title">待办事项</h3>
            <button class="more-btn" @click="activeNav = 'todo'">查看更多</button>
          </div>
          <div class="todo-list">
            <div v-for="(todo, index) in pendingTodos" :key="index" class="todo-item">
              <div
                class="todo-checkbox"
                role="button"
                tabindex="0"
                @click="completeTodo(todo.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10" />
                </svg>
              </div>
              <div class="todo-content">
                <div class="todo-title">{{ todo.title }}</div>
                <div class="todo-meta">
                  <span class="todo-type">{{ todo.type }}</span>
                  <span class="todo-time">{{ todo.deadline }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 最近使用 -->
        <div class="recent-section">
          <h3 class="section-title">最近使用</h3>
          <div class="recent-grid">
            <div
              v-for="(app, index) in recentApps"
              :key="index"
              class="recent-app"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="app-icon-wrapper">
                <img :src="app.icon" :alt="app.name" class="app-icon" />
              </div>
              <span class="app-name">{{ app.name }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 应用 -->
      <div v-if="activeNav === 'apps'" class="apps-view">
        <div class="apps-header">
          <h3>我的应用</h3>
          <div class="apps-search">
            <input v-model="appSearch" type="text" placeholder="搜索应用..." />
          </div>
        </div>
        <div class="apps-categories">
          <div v-for="category in appCategories" :key="category.name" class="app-category">
            <h4 class="category-title">{{ category.name }}</h4>
            <div class="category-apps">
              <div
                v-for="app in category.apps"
                :key="app.id"
                class="app-card"
                role="button"
                tabindex="0"
                @click="openApp(app)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="app-icon-large" :style="{ backgroundColor: app.bgColor }">
                  <span>{{ app.icon }}</span>
                </div>
                <div class="app-info">
                  <div class="app-name-large">{{ app.name }}</div>
                  <div class="app-desc">{{ app.desc }}</div>
                </div>
                <button class="open-btn">打开</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 消息 -->
      <div v-if="activeNav === 'messages'" class="messages-view">
        <div class="messages-header">
          <h3>消息中心</h3>
          <div class="message-tabs">
            <button
              v-for="tab in messageTabs"
              :key="tab.key"
              class="msg-tab"
              :class="{ active: activeMsgTab === tab.key }"
              @click="activeMsgTab = tab.key"
            >
              {{ tab.label }}
              <span v-if="tab.count" class="msg-count">{{ tab.count }}</span>
            </button>
          </div>
        </div>
        <div class="message-list">
          <div v-for="(msg, index) in filteredMessages" :key="index" class="message-item">
            <div class="msg-icon" :class="msg.type">
              <span>{{ msg.icon }}</span>
            </div>
            <div class="msg-content">
              <div class="msg-title">{{ msg.title }}</div>
              <div class="msg-text">{{ msg.content }}</div>
              <div class="msg-time">{{ msg.time }}</div>
            </div>
            <div class="msg-actions">
              <button class="action-btn">查看</button>
              <button class="action-btn" @click="markAsRead(msg.id)">标记已读</button>
            </div>
          </div>
        </div>
      </div>

      <!-- 待办 -->
      <div v-if="activeNav === 'todo'" class="todo-view">
        <div class="todo-header">
          <h3>我的待办</h3>
          <button class="btn-new-todo" @click="showNewTodo = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            新建待办
          </button>
        </div>
        <div class="todo-filters">
          <button
            v-for="filter in todoFilters"
            :key="filter.key"
            class="filter-btn"
            :class="{ active: activeTodoFilter === filter.key }"
            @click="activeTodoFilter = filter.key"
          >
            {{ filter.label }}
          </button>
        </div>
        <div class="todo-full-list">
          <div v-for="(todo, index) in filteredTodos" :key="index" class="todo-full-item">
            <div
              class="todo-check"
              role="button"
              tabindex="0"
              @click="toggleTodoComplete(todo.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <svg
                v-if="todo.completed"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="#52c41a"
                stroke="#52c41a"
                stroke-width="2"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d9d9d9" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
              </svg>
            </div>
            <div class="todo-full-content" :class="{ completed: todo.completed }">
              <div class="todo-full-title">{{ todo.title }}</div>
              <div class="todo-full-meta">
                <span class="todo-full-type">{{ todo.type }}</span>
                <span class="todo-full-date">{{ todo.deadline }}</span>
                <span v-if="todo.priority === 'high'" class="priority-tag high">紧急</span>
                <span v-else-if="todo.priority === 'medium'" class="priority-tag medium">重要</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 消息弹窗 -->
    <div
      v-if="showMsgModal"
      class="msg-modal"
      role="button"
      tabindex="0"
      @click.self="showMsgModal = false"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="msg-modal-content">
        <div class="msg-modal-header">
          <h3>系统消息</h3>
          <button class="modal-close" @click="showMsgModal = false">×</button>
        </div>
        <div class="msg-modal-body">
          <div v-for="(msg, index) in systemMessages" :key="index" class="msg-modal-item">
            <div class="msg-modal-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>
            <div class="msg-modal-text">
              <div class="msg-modal-title">{{ msg.title }}</div>
              <div class="msg-modal-time">{{ msg.time }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.app-center-viewer {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

/* 头部区域 */
.app-header {
  background: rgba(255, 255, 255, 0.95);
  padding: 12px 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.header-left {
  display: flex;
  align-items: center;
}

.logo-section {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-img {
  width: 36px;
  height: 36px;
}

.logo-text {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.theme-switch-float {
  width: 36px;
  height: 36px;
  background: #f5f5f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #666;
  transition: all 0.2s;

  &:hover {
    background: #e8e8e8;
    color: #1890ff;
  }
}

.header-icon {
  width: 36px;
  height: 36px;
  background: #f5f5f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #666;
  position: relative;
  transition: all 0.2s;

  &:hover {
    background: #e8e8e8;
    color: #1890ff;
  }

  .badge {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 18px;
    height: 18px;
    background: #f5222d;
    color: #fff;
    font-size: 11px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.user-section {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 12px;
  background: #f5f5f5;
  border-radius: 20px;
  cursor: pointer;

  &:hover {
    background: #e8e8e8;
  }
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.user-dept {
  font-size: 12px;
  color: #999;
}

.user-dropdown {
  color: #999;
}

/* 主题设置面板 */
.theme-panel {
  position: fixed;
  top: 70px;
  right: 32px;
  width: 280px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
  z-index: 100;
}

.theme-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #f0f0f0;

  h3 {
    font-size: 16px;
    font-weight: 600;
    color: #333;
  }
}

.close-btn {
  width: 28px;
  height: 28px;
  border: none;
  background: #f5f5f5;
  border-radius: 50%;
  font-size: 18px;
  cursor: pointer;
  color: #666;

  &:hover {
    background: #e8e8e8;
  }
}

.theme-body {
  padding: 16px;
}

.theme-section {
  margin-bottom: 20px;

  &:last-child {
    margin-bottom: 0;
  }

  h4 {
    font-size: 13px;
    color: #666;
    margin-bottom: 12px;
  }
}

.color-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}

.color-item {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
  transition: all 0.2s;

  &:hover,
  &.active {
    transform: scale(1.1);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  }
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;

  span {
    font-size: 14px;
    color: #333;
  }
}

.switch {
  width: 44px;
  height: 24px;
  background: #d9d9d9;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;

  &.active {
    background: #1890ff;

    .switch-thumb {
      left: 22px;
    }
  }
}

.switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  background: #fff;
  border-radius: 50%;
  transition: left 0.2s;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

/* 导航栏 */
.nav-bar {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(10px);
  padding: 0 32px;
}

.nav-container {
  display: flex;
  gap: 8px;
}

.nav-tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  border: none;
  background: none;
  cursor: pointer;
  font-size: 15px;
  color: #666;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;

  &:hover {
    color: #667eea;
  }

  &.active {
    color: #667eea;
    border-bottom-color: #667eea;
  }
}

/* 主内容区域 */
.main-content {
  padding: 24px 32px;
}

/* 首页 */
.home-view {
  max-width: 1200px;
  margin: 0 auto;
}

.welcome-banner {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  h2 {
    font-size: 24px;
    font-weight: 600;
    color: #333;
    margin-bottom: 8px;
  }

  p {
    font-size: 14px;
    color: #666;
  }

  .highlight {
    color: #667eea;
    font-weight: 600;
  }
}

.weather-widget {
  display: flex;
  align-items: center;
  gap: 8px;

  .weather-icon {
    font-size: 32px;
  }

  .weather-temp {
    font-size: 24px;
    font-weight: 600;
    color: #333;
  }

  .weather-desc {
    font-size: 14px;
    color: #666;
  }
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid #667eea;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  .section-title {
    margin-bottom: 0;
  }
}

.more-btn {
  padding: 6px 16px;
  background: #f5f5f5;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  color: #666;
  cursor: pointer;

  &:hover {
    background: #e8e8e8;
    color: #667eea;
  }
}

/* 快捷入口 */
.quick-access {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.access-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 16px;
}

.access-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 20px 12px;
  background: #fafafa;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  }
}

.access-icon {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
}

.access-name {
  font-size: 14px;
  color: #333;
}

/* 待办事项 */
.todo-section {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.todo-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: #fafafa;
  border-radius: 10px;
  transition: all 0.2s;

  &:hover {
    background: #f0f0f0;
  }
}

.todo-checkbox {
  width: 20px;
  height: 20px;
  cursor: pointer;
  color: #d9d9d9;

  &:hover {
    color: #52c41a;
  }
}

.todo-content {
  flex: 1;
}

.todo-title {
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
}

.todo-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #999;
}

.todo-type {
  color: #667eea;
}

/* 最近使用 */
.recent-section {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.recent-grid {
  display: flex;
  gap: 16px;
}

.recent-app {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  background: #fafafa;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  }
}

.app-icon-wrapper {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  overflow: hidden;
}

.app-icon {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.app-name {
  font-size: 13px;
  color: #333;
}

/* 应用视图 */
.apps-view {
  max-width: 1000px;
  margin: 0 auto;
}

.apps-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;

  h3 {
    font-size: 20px;
    font-weight: 600;
    color: #fff;
  }
}

.apps-search {
  input {
    width: 240px;
    padding: 10px 16px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    outline: none;
  }
}

.apps-categories {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.app-category {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.category-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid #667eea;
}

.category-apps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.app-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: #fafafa;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  }
}

.app-icon-large {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  flex-shrink: 0;
}

.app-info {
  flex: 1;
  min-width: 0;
}

.app-name-large {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 2px;
}

.app-desc {
  font-size: 12px;
  color: #999;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.open-btn {
  padding: 6px 12px;
  background: #667eea;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;

  &:hover {
    background: #5a70e0;
  }
}

/* 消息视图 */
.messages-view {
  max-width: 900px;
  margin: 0 auto;
}

.messages-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;

  h3 {
    font-size: 20px;
    font-weight: 600;
    color: #fff;
  }
}

.message-tabs {
  display: flex;
  gap: 8px;
}

.msg-tab {
  padding: 8px 16px;
  background: rgba(255, 255, 255, 0.2);
  border: none;
  border-radius: 8px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;

  &:hover,
  &.active {
    background: rgba(255, 255, 255, 0.3);
    color: #fff;
  }
}

.msg-count {
  padding: 2px 6px;
  background: #f5222d;
  border-radius: 10px;
  font-size: 11px;
}

.message-list {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.message-item {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 20px;
  border-bottom: 1px solid #f0f0f0;

  &:last-child {
    border-bottom: none;
  }
}

.msg-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;

  &.system {
    background: #e6f7ff;
  }
  &.workflow {
    background: #f6ffed;
  }
  &.info {
    background: #fff7e6;
  }
}

.msg-content {
  flex: 1;
}

.msg-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.msg-text {
  font-size: 13px;
  color: #666;
  margin-bottom: 8px;
}

.msg-time {
  font-size: 12px;
  color: #999;
}

.msg-actions {
  display: flex;
  gap: 8px;
}

.action-btn {
  padding: 6px 12px;
  background: #f5f5f5;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  color: #666;
  cursor: pointer;

  &:hover {
    background: #e8e8e8;
    color: #667eea;
  }
}

/* 待办视图 */
.todo-view {
  max-width: 800px;
  margin: 0 auto;
}

.todo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;

  h3 {
    font-size: 20px;
    font-weight: 600;
    color: #fff;
  }
}

.btn-new-todo {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: #fff;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  color: #667eea;
  cursor: pointer;

  &:hover {
    background: #f0f0f0;
  }
}

.todo-filters {
  display: flex;
  gap: 8px;
  margin-bottom: 24px;
}

.filter-btn {
  padding: 8px 16px;
  background: rgba(255, 255, 255, 0.2);
  border: none;
  border-radius: 8px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
  cursor: pointer;
  transition: all 0.2s;

  &:hover,
  &.active {
    background: rgba(255, 255, 255, 0.3);
    color: #fff;
  }
}

.todo-full-list {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.todo-full-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border-bottom: 1px solid #f0f0f0;

  &:last-child {
    border-bottom: none;
  }
}

.todo-check {
  cursor: pointer;
  flex-shrink: 0;
}

.todo-full-content {
  flex: 1;

  &.completed {
    .todo-full-title {
      text-decoration: line-through;
      color: #999;
    }
  }
}

.todo-full-title {
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
}

.todo-full-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}

.priority-tag {
  padding: 2px 6px;
  border-radius: 4px;

  &.high {
    background: #fff1f0;
    color: #f5222d;
  }

  &.medium {
    background: #fff7e6;
    color: #fa8c16;
  }
}

/* 消息弹窗 */
.msg-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: flex-end;
  align-items: flex-start;
  padding: 70px 32px 0 0;
  z-index: 1000;
}

.msg-modal-content {
  width: 360px;
  background: #fff;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
}

.msg-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);

  h3 {
    font-size: 16px;
    font-weight: 600;
    color: #fff;
  }
}

.modal-close {
  width: 28px;
  height: 28px;
  border: none;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  font-size: 18px;
  color: #fff;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.3);
  }
}

.msg-modal-body {
  padding: 8px 0;
  max-height: 400px;
  overflow-y: auto;
}

.msg-modal-item {
  display: flex;
  gap: 12px;
  padding: 12px 20px;
  transition: background 0.2s;

  &:hover {
    background: #f5f5f5;
  }
}

.msg-modal-icon {
  color: #667eea;
  flex-shrink: 0;
}

.msg-modal-title {
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
}

.msg-modal-time {
  font-size: 12px;
  color: #999;
}
</style>
