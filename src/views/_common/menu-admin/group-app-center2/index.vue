<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
const tab = ref('app');
const msgTab = ref('all');
const todoTab = ref('all');
const themeMode = ref('light');
const customColor = ref('#2D5BFF');
const round = ref('medium');
const showMsgModal = ref(false); // 消息弹窗控制
// 标签角标数据
const tabBadge = ref({
  home: 3, // 首页角标数量
  app: 2, // 应用角标数量
  msg: 8, // 消息角标数量
  todo: 12 // 待办角标数量
});
// 悬浮按钮拖动逻辑
// 开始拖动
// 拖动中
// 结束拖动
// 监听全局鼠标事件
const onMouseUp = () => {};
onMounted(() => {
  window.addEventListener('mouseup', onMouseUp);
  // 初始化主题和颜色
  const t = localStorage.getItem('theme_mode') || 'light';
  const c = localStorage.getItem('custom_color') || '#2D5BFF';
  themeMode.value = t;
  customColor.value = c;
});
onBeforeUnmount(() => {
  window.removeEventListener('mouseup', onMouseUp);
});
const radiusMap = ref({ small: '8px', medium: '12px', large: '16px' });
const cardStyle = computed(() => ({
  background: themeMode.value === 'dark' ? '#1e1e1e' : '#fff',
  borderColor: themeMode.value === 'dark' ? '#333' : '#E5E6EB',
  borderRadius: radiusMap.value[round.value]
}));
function setTheme(mode) {
  themeMode.value = mode;
  localStorage.setItem('theme_mode', mode);
}
function handleColorChange() {
  localStorage.setItem('custom_color', customColor.value);
}
// 数据列表
const quickApps = ref([
  { id: 1, name: 'OA 办公', desc: '审批', color: '#2D5BFF' },
  { id: 2, name: '财务系统', desc: '报销', color: '#00B42A' },
  { id: 3, name: '考勤打卡', desc: '请假', color: '#FF7D00' },
  { id: 4, name: '人力资源', desc: '招聘', color: '#7B61FF' }
]);
const todoMiniList = ref([
  { id: 1, title: '合同审批', source: 'OA系统' },
  { id: 2, title: '请假申请', source: 'HR系统' },
  { id: 3, title: '采购审核', source: '采购系统' }
]);
const msgMiniList = ref([
  { id: 1, title: '审批待处理', source: 'OA系统' },
  { id: 2, title: '入职通知', source: 'HR系统' },
  { id: 3, title: '合同已签署', source: '法务系统' }
]);
const msgFullList = ref([
  {
    id: 1,
    title: '合同审批提醒',
    desc: '请尽快处理XX科技合同审批流程',
    source: 'OA系统',
    time: '1小时前',
    isNew: true
  },
  { id: 2, title: '请假申请通知', desc: '张三提交了新的请假申请', source: 'HR系统', time: '2小时前', isNew: true },
  { id: 3, title: '采购订单创建', desc: '采购订单PO-20260406已创建', source: '采购系统', time: '3小时前', isNew: true }
]);
const todoFullList = ref([
  {
    id: 1,
    title: '合同审批单-20260401',
    type: '合同',
    source: 'OA系统',
    userName: '张三',
    time: '2026-04-06',
    tagColor: '#E8F3FF'
  },
  {
    id: 2,
    title: '员工请假申请',
    type: '请假',
    source: 'HR系统',
    userName: '李四',
    time: '2026-04-06',
    tagColor: '#E6FFEA'
  },
  {
    id: 3,
    title: '采购订单审核',
    type: '采购',
    source: '采购系统',
    userName: '王五',
    time: '2026-04-06',
    tagColor: '#FFF3E0'
  }
]);
const hotApps = ref([
  { id: 1, name: 'OA 办公', desc: '日常审批、公文流转', color: '#2D5BFF' },
  { id: 2, name: '企业邮箱', desc: '内部邮件、消息通知', color: '#00B42A' },
  { id: 3, name: '考勤打卡', desc: '上下班打卡、请假管理', color: '#FF7D00' },
  { id: 1, name: 'OA 办公', desc: '日常审批、公文流转', color: '#2D5BFF' },
  { id: 2, name: '企业邮箱', desc: '内部邮件、消息通知', color: '#00B42A' },
  { id: 3, name: '考勤打卡', desc: '上下班打卡、请假管理', color: '#FF7D00' }
]);
const allApps = ref([
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' },
  { id: 10, name: '人力资源HR', desc: '员工、薪酬、招聘', color: '#2D5BFF' },
  { id: 11, name: '财务系统', desc: '报销、对账、报表', color: '#00B42A' },
  { id: 12, name: '项目管理', desc: '任务、协作、进度', color: '#FF7D00' }
]);
const recent = ref([
  { id: 1, name: 'OA 办公', color: '#2D5BFF' },
  { id: 2, name: '财务系统', color: '#00B42A' }
]);
const todoData = ref({ todo: 12, done: 86, cc: 5 });
</script>

<template>
  <div class="app-center" :class="themeMode">
    <!-- 可拖动的主题设置悬浮按钮 -->
    <div
      v-if="false"
      ref="dragRef"
      class="theme-switch-float"
      role="button"
      tabindex="0"
      @click="showThemePanel = !showThemePanel"
      @mousedown="startDrag"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="3"></circle>
        <path
          d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"
        ></path>
      </svg>
    </div>
    <!-- 主题设置面板 -->
    <div v-if="false" class="theme-panel" :class="{ show: showThemePanel }">
      <div class="theme-header">主题设置</div>
      <div class="theme-item">
        <label>模式</label>
        <div class="theme-modes">
          <div
            class="mode-item"
            :class="{ act: themeMode === 'light' }"
            role="button"
            tabindex="0"
            @click="setTheme('light')"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            ☀️ 浅色
          </div>
          <div
            class="mode-item"
            :class="{ act: themeMode === 'dark' }"
            role="button"
            tabindex="0"
            @click="setTheme('dark')"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            🌙 深色
          </div>
        </div>
      </div>
      <div class="theme-item">
        <label>主题色</label>
        <div class="color-picker-row">
          <input v-model="customColor" type="color" class="color-picker" @change="handleColorChange" />
          <span class="color-value">{{ customColor }}</span>
        </div>
      </div>
      <div class="theme-item">
        <label>圆角风格</label>
        <div class="radius-options">
          <div
            class="r-item"
            :class="{ act: round === 'small' }"
            role="button"
            tabindex="0"
            @click="round = 'small'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            小
          </div>
          <div
            class="r-item"
            :class="{ act: round === 'medium' }"
            role="button"
            tabindex="0"
            @click="round = 'medium'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            中
          </div>
          <div
            class="r-item"
            :class="{ act: round === 'large' }"
            role="button"
            tabindex="0"
            @click="round = 'large'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            大
          </div>
        </div>
      </div>
    </div>
    <!-- 消息弹窗 -->
    <div
      class="msg-modal-overlay"
      :class="{ show: showMsgModal }"
      role="button"
      tabindex="0"
      @click="showMsgModal = false"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <div class="msg-modal" :style="cardStyle" @click.stop>
        <div class="msg-modal-header">
          <h3>系统消息</h3>
          <button class="msg-close" @click="showMsgModal = false">✕</button>
        </div>
        <div class="msg-modal-body">
          <div class="msg-item" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
            <div class="msg-title">合同审批待处理</div>
            <div class="msg-time">10分钟前</div>
          </div>
          <div class="msg-item" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
            <div class="msg-title">请假申请已通过</div>
            <div class="msg-time">35分钟前</div>
          </div>
          <div class="msg-item" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
            <div class="msg-title">系统将于凌晨2点维护</div>
            <div class="msg-time">2小时前</div>
          </div>
        </div>
      </div>
    </div>
    <!-- 顶部导航 -->
    <header
      class="header"
      :style="{
        background: themeMode === 'dark' ? '#1a1a1a' : '#fff',
        borderColor: themeMode === 'dark' ? '#333' : '#E5E6EB'
      }"
    >
      <div class="header-left"></div>
      <div class="header-center">
        <div class="segment" :style="{ background: themeMode === 'dark' ? '#2a2a2a' : '#F5F7FA' }">
          <!-- 首页标签 - 带角标 -->
          <div
            class="seg-item"
            :class="{ active: tab === 'home' }"
            role="button"
            tabindex="0"
            @click="tab = 'home'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            首页
            <div v-if="tabBadge.home > 0" class="seg-badge">{{ tabBadge.home }}</div>
          </div>
          <!-- 应用标签 - 带角标 -->
          <div
            class="seg-item"
            :class="{ active: tab === 'app' }"
            role="button"
            tabindex="0"
            @click="tab = 'app'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            应用
            <div v-if="tabBadge.app > 0" class="seg-badge">{{ tabBadge.app }}</div>
          </div>
          <!-- 消息标签 - 带角标 -->
          <div
            class="seg-item"
            :class="{ active: tab === 'msg' }"
            role="button"
            tabindex="0"
            @click="tab = 'msg'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            消息
            <div v-if="tabBadge.msg > 0" class="seg-badge">{{ tabBadge.msg }}</div>
          </div>
          <!-- 待办标签 - 带角标 -->
          <div
            class="seg-item"
            :class="{ active: tab === 'todo' }"
            role="button"
            tabindex="0"
            @click="tab = 'todo'"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            待办
            <div v-if="tabBadge.todo > 0" class="seg-badge">{{ tabBadge.todo }}</div>
          </div>
        </div>
      </div>
      <div class="header-right">
        <span :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }"></span>
      </div>
    </header>
    <div class="body" :class="{ 'with-right': tab === 'app' }">
      <aside
        v-if="tab === 'app'"
        class="sidebar"
        :style="{
          background: themeMode === 'dark' ? '#161616' : '#fff',
          borderColor: themeMode === 'dark' ? '#333' : '#E5E6EB'
        }"
      >
        <div class="menu">
          <div
            class="menu-item active"
            :style="{
              background: themeMode === 'dark' ? '#2a2a2a' : '#E8F3FF',
              color: themeMode === 'dark' ? '#fff' : customColor
            }"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
            <span>全部应用</span>
          </div>
          <div class="menu-item" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10 a2 2 0 0 1 2 2z" />
            </svg>
            <span>我的收藏</span>
          </div>
          <div class="menu-item" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>最近使用</span>
          </div>
        </div>
        <div class="cate">
          <div class="cate-title" :style="{ color: themeMode === 'dark' ? '#999' : '#86909C' }">我的应用</div>
          <div
            class="cate-item active"
            :style="{
              background: themeMode === 'dark' ? '#2a2a2a' : '#E8F3FF',
              color: themeMode === 'dark' ? '#fff' : customColor
            }"
          >
            全部
          </div>
          <div class="cate-item" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">办公协同</div>
          <div class="cate-item" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">业务系统</div>
          <div class="cate-item" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">数据中心</div>
          <div class="cate-item" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">管理平台</div>
        </div>
      </aside>
      <main class="content" :style="tab !== 'app' ? { width: '100%' } : ''">
        <!-- 首页 -->
        <div v-if="tab === 'home'">
          <div class="panel">
            <div class="stats-wrapper">
              <div class="home-stats">
                <div class="stat-card" :style="cardStyle">
                  <div class="stat-num" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">12</div>
                  <div class="stat-label" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">待办事项</div>
                </div>
                <div class="stat-card" :style="cardStyle">
                  <div class="stat-num" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">86</div>
                  <div class="stat-label" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">已办事项</div>
                </div>
                <div class="stat-card" :style="cardStyle">
                  <div class="stat-num" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">24</div>
                  <div class="stat-label" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">抄送消息</div>
                </div>
                <div class="stat-card" :style="cardStyle">
                  <div class="stat-num" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">6.2w</div>
                  <div class="stat-label" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">本月报销</div>
                </div>
              </div>
            </div>
            <div class="home-grid">
              <div class="home-card" :style="cardStyle">
                <div class="section-title">常用应用</div>
                <div class="app-grid" style="margin-top: 10px">
                  <div v-for="app in quickApps" :key="app.id" class="app-item" :style="cardStyle">
                    <div class="app-icon" :style="{ background: app.color }"></div>
                    <div class="info">
                      <div class="name" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                        {{ app.name }}
                      </div>
                      <div class="desc" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">
                        {{ app.desc }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="home-card" :style="cardStyle">
                <div class="section-title">待办提醒</div>
                <div class="simple-list">
                  <div v-for="item in todoMiniList" :key="item.id" class="simple-item">
                    <span class="text" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                      {{ item.title }}
                    </span>
                    <span class="meta" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">
                      来源：{{ item.source }}
                    </span>
                  </div>
                </div>
              </div>
              <div class="home-card" :style="cardStyle">
                <div class="section-title">最新消息</div>
                <div class="simple-list">
                  <div v-for="item in msgMiniList" :key="item.id" class="simple-item">
                    <span class="text" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                      {{ item.title }}
                    </span>
                    <span class="meta" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">
                      来源：{{ item.source }}
                    </span>
                  </div>
                </div>
              </div>
              <div class="home-card" :style="cardStyle">
                <div class="section-title">集团公告</div>
                <div class="simple-list">
                  <div
                    v-for="(item, idx) in ['系统升级维护通知', '新员工入职培训安排', '五一假期值班安排']"
                    :key="idx"
                    class="simple-item"
                  >
                    <span class="text" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">{{ item }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <!-- 应用页面 -->
        <div v-if="tab === 'app'">
          <div class="panel">
            <div class="panel-head">
              <h2 :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">常用应用</h2>
              <p :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">一键进入高频系统</p>
            </div>
            <div class="app-grid">
              <div v-for="item in hotApps" :key="item.id" class="app-item" :style="cardStyle">
                <div class="app-icon" :style="{ background: item.color }"></div>
                <div class="info">
                  <div class="name" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">{{ item.name }}</div>
                  <div class="desc" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">{{ item.desc }}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="panel" style="margin-top: 40px">
            <div class="panel-head">
              <h2 :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">全部应用</h2>
              <p :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">集团全业务系统入口</p>
            </div>
            <div class="app-grid">
              <div v-for="item in allApps" :key="item.id" class="app-item" :style="cardStyle">
                <div class="app-icon" :style="{ background: item.color }"></div>
                <div class="info">
                  <div class="name" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">{{ item.name }}</div>
                  <div class="desc" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">{{ item.desc }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <!-- 消息页面 -->
        <div v-if="tab === 'msg'">
          <div class="panel">
            <div class="msg-tabs">
              <div
                class="mt"
                :class="{ act: msgTab === 'all' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'all'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                全部
              </div>
              <div
                class="mt"
                :class="{ act: msgTab === 'notice' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'notice'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                公告
              </div>
              <div
                class="mt"
                :class="{ act: msgTab === 'approve' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'approve'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                审批
              </div>
              <div
                class="mt"
                :class="{ act: msgTab === 'notify' }"
                role="button"
                tabindex="0"
                @click="msgTab = 'notify'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                通知
              </div>
            </div>
            <div class="msg-list">
              <div v-for="item in msgFullList" :key="item.id" class="msg-item" :style="cardStyle">
                <div class="msg-content">
                  <div class="msg-title" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                    {{ item.title }}
                  </div>
                  <div class="msg-desc" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">
                    {{ item.desc }}
                  </div>
                  <div class="msg-bottom">
                    <span
                      class="msg-source-badge"
                      :style="{
                        background: themeMode === 'dark' ? '#333' : '#F5F7FA',
                        color: themeMode === 'dark' ? '#ccc' : '#86909C'
                      }"
                    >
                      来源：{{ item.source }}
                    </span>
                    <span class="msg-time" :style="{ color: themeMode === 'dark' ? '#777' : '#C9CDD4' }">
                      {{ item.time }}
                    </span>
                  </div>
                </div>
                <div v-if="item.isNew" class="msg-badge">新</div>
              </div>
            </div>
          </div>
        </div>
        <!-- 待办页面 -->
        <div v-if="tab === 'todo'">
          <div class="panel">
            <div class="todo-stats">
              <div
                class="ts"
                :class="{ act: todoTab === 'all' }"
                role="button"
                tabindex="0"
                @click="todoTab = 'all'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                全部(12)
              </div>
              <div
                class="ts"
                :class="{ act: todoTab === 'me' }"
                role="button"
                tabindex="0"
                @click="todoTab = 'me'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                待我审批(8)
              </div>
              <div
                class="ts"
                :class="{ act: todoTab === 'cc' }"
                role="button"
                tabindex="0"
                @click="todoTab = 'cc'"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                抄送我(4)
              </div>
            </div>
            <div class="todo-table">
              <div
                class="todo-head"
                :style="{
                  background: themeMode === 'dark' ? '#242424' : '#F9FAFB',
                  color: themeMode === 'dark' ? '#aaa' : '#86909C'
                }"
              >
                <div>标题</div>
                <div>类型</div>
                <div>来源系统</div>
                <div>发起人</div>
                <div>时间</div>
                <div>操作</div>
              </div>
              <div v-for="item in todoFullList" :key="item.id" class="todo-row" :style="cardStyle">
                <div :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">{{ item.title }}</div>
                <div>
                  <span class="tag" :style="{ background: item.tagColor, color: '#333' }">
                    {{ item.type }}
                  </span>
                </div>
                <div class="source-text" :style="{ color: customColor }">{{ item.source }}</div>
                <div :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">{{ item.userName }}</div>
                <div :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">{{ item.time }}</div>
                <div class="todo-action">
                  <button class="btn-pri" :style="{ background: customColor }">处理</button>
                  <button class="btn-view">查看</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <aside
        v-if="tab === 'app'"
        class="right"
        :style="{
          background: themeMode === 'dark' ? '#161616' : '#fff',
          borderColor: themeMode === 'dark' ? '#333' : '#E5E6EB'
        }"
      >
        <div class="right-box" :style="{ background: themeMode === 'dark' ? '#222' : '#F9FAFB' }">
          <div class="box-title" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">我的待办</div>
          <div class="todo-grid">
            <div class="todo-card" :style="cardStyle">
              <div class="todo-num blue" :style="{ color: customColor }">{{ todoData.todo }}</div>
              <div class="todo-label" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">待办</div>
            </div>
            <div class="todo-card" :style="cardStyle">
              <div class="todo-num green" :style="{ color: '#00B42A' }">{{ todoData.done }}</div>
              <div class="todo-label" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">已办</div>
            </div>
            <div class="todo-card" :style="cardStyle">
              <div class="todo-num orange" :style="{ color: '#FF7D00' }">{{ todoData.cc }}</div>
              <div class="todo-label" :style="{ color: themeMode === 'dark' ? '#aaa' : '#86909C' }">抄送我</div>
            </div>
          </div>
        </div>
        <div
          class="right-box"
          style="margin-top: 20px"
          :style="{ background: themeMode === 'dark' ? '#222' : '#F9FAFB' }"
        >
          <div class="box-title" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">最近访问</div>
          <div class="recent-list">
            <div v-for="item in recent" :key="item.id" class="recent-item" :style="cardStyle">
              <div class="recent-icon" :style="{ background: item.color }"></div>
              <div class="recent-name" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">
                {{ item.name }}
              </div>
            </div>
          </div>
        </div>
        <div
          class="right-box"
          style="margin-top: 20px"
          :style="{ background: themeMode === 'dark' ? '#222' : '#F9FAFB' }"
        >
          <div class="box-title" :style="{ color: themeMode === 'dark' ? '#fff' : '#1D2129' }">集团公告</div>
          <div class="notice" :style="{ color: themeMode === 'dark' ? '#ccc' : '#4E5969' }">
            <div>2026 年度系统升级通知</div>
            <div>新增「数据大屏」应用</div>
            <div>权限中心 4/10 维护公告</div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.app-center {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--surface-bg-color);
  overflow: hidden;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}
.app-center.dark {
  background: #121212;
}
/* 消息弹窗遮罩 */
.msg-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 998;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}
.msg-modal-overlay.show {
  opacity: 1;
  pointer-events: auto;
}
/* 弹窗内容 */
.msg-modal {
  width: 360px;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
}
.msg-modal-header {
  padding: 14px 16px;
  border-bottom: 1px solid #e5e6eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.dark .msg-modal-header {
  border-color: #333;
}
.msg-modal-header h3 {
  font-size: 16px;
  font-weight: 500;
}
.msg-close {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  color: inherit;
}
.msg-modal-body {
  padding: 12px;
  overflow-y: auto;
}
.msg-item {
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 8px;
  background: rgba(0, 0, 0, 0.03);
}
.dark .msg-item {
  background: rgba(255, 255, 255, 0.05);
}
.msg-item .msg-title {
  font-size: 14px;
  margin-bottom: 4px;
}
.msg-item .msg-time {
  font-size: 12px;
  color: var(--text-3);
}
/* 主题面板 */
`n.theme-switch-float:hover {
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
}
`n.theme-panel.show {
  transform: translateY(0);
  opacity: 1;
  pointer-events: all;
}
`n.theme-header {
  font-weight: 500;
  margin-bottom: 12px;
}
.theme-item {
  margin-bottom: 12px;
}
.theme-item label {
  display: block;
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 6px;
}
.theme-modes,
.radius-options {
  display: flex;
  gap: 8px;
}
.mode-item,
.r-item {
  flex: 1;
  text-align: center;
  padding: 6px 0;
  border-radius: 6px;
  font-size: 13px;
  background: #f2f2f2;
  cursor: pointer;
}
.dark .mode-item,
.dark .r-item {
  background: #2a2a2a;
}
.mode-item.act,
.r-item.act {
  background: #2d5bff;
  color: #fff;
}
/* 颜色选择器 */
.color-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.color-picker {
  width: 40px;
  height: 32px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
.color-value {
  font-size: 12px;
  color: var(--text-2);
}
.dark .color-value {
  color: var(--text-4);
}
/* 头部 */
.header {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  flex-shrink: 0;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  margin: 0 24px;
}
.header-center {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
}
.segment {
  display: flex;
  border-radius: 8px;
  padding: 4px;
  width: 380px;
}
.seg-item {
  flex: 1;
  text-align: center;
  padding: 6px 0;
  font-size: 14px;
  color: #4e5969;
  border-radius: 6px;
  cursor: pointer;
  position: relative; /* 为角标定位 */
}
.dark .seg-item {
  color: var(--text-4);
}
.seg-item.active {
  background: rgb(var(--container-bg-color));
  color: #2d5bff;
  font-weight: 500;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.06);
}
.dark .seg-item.active {
  background: #333;
  color: #fff;
}
/* 标签角标样式 */
.seg-badge {
  position: absolute;
  top: 2px;
  right: 20px;
  min-width: 16px;
  height: 16px;
  background: #f53f3f;
  color: #fff;
  font-size: 10px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
}
.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}
/* 主体布局 */
.body {
  flex: 1;
  display: flex;
  overflow: hidden;
  width: 100%;
  max-width: 1587px;
  margin: 0 auto;
  padding: 0 24px 24px;
}
.body.with-right {
  max-width: 1440px;
}
.sidebar {
  width: 220px;
  border-right: 1px solid #e5e6eb;
  padding: 20px 0;
  overflow-y: auto;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  margin-top: 16px;
  border-radius: 8px;
}
.content {
  flex: 1;
  padding: 16px 32px;
  overflow-y: auto;
}
.right {
  width: 340px;
  border-left: 1px solid #e5e6eb;
  padding: 20px 16px;
  overflow-y: auto;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  margin-top: 16px;
  border-radius: 8px;
}
/* 面板 */
.panel {
  max-width: 1440px;
  margin: 0 auto 24px;
}
.panel-head {
  margin-bottom: 16px;
}
.panel-head h2 {
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 4px;
}
.panel-head p {
  font-size: 13px;
}
/* 应用宫格 */
.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px;
}
.app-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border: 1px solid #e5e6eb;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.app-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06);
}
.app-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  flex-shrink: 0;
}
.info {
  flex: 1;
}
.name {
  font-size: 14px;
  font-weight: 500;
}
.desc {
  font-size: 12px;
  margin-top: 2px;
}
/* 首页统计 */
.stats-wrapper {
  max-width: 1440px;
  margin: 0 auto;
}
.home-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}
.stat-card {
  position: relative;
  padding: 18px 16px 18px 68px;
  border: 1px solid #e5e6eb;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  border-radius: 12px;
  min-height: 97px;
}
.stat-card::before {
  content: '';
  position: absolute;
  left: 16px;
  top: 50%;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  transform: translateY(-50%);
  box-shadow: 0 6px 14px rgba(59, 130, 246, 0.22);
  background: linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%);
}
.stat-card:nth-child(2)::before {
  background: linear-gradient(135deg, #34d399 0%, #10b981 100%);
  box-shadow: 0 6px 14px rgba(16, 185, 129, 0.22);
}
.stat-card:nth-child(3)::before {
  background: linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%);
  box-shadow: 0 6px 14px rgba(139, 92, 246, 0.22);
}
.stat-card:nth-child(4)::before {
  background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
  box-shadow: 0 6px 14px rgba(245, 158, 11, 0.22);
}
.stat-card::after {
  content: '';
  position: absolute;
  left: 27px;
  top: 50%;
  width: 15px;
  height: 15px;
  border-radius: 5px;
  transform: translateY(-50%) rotate(45deg);
  background: rgba(255, 255, 255, 0.92);
}
.stat-num {
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 4px;
}
.stat-label {
  font-size: 13px;
}
/* 首页网格卡片 */
.home-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  max-width: 1440px;
  margin: 0 auto;
}
.home-card {
  padding: 18px;
  border: 1px solid #e5e6eb;
}
.app-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
/* 简约标题样式 */
.section-title {
  font-size: 14px;
  font-weight: 500;
  color: #1d2129;
  margin-bottom: 12px;
  position: relative;
  padding-left: 8px;
}
.dark .section-title {
  color: #fff;
}
.section-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 14px;
  background: #2d5bff;
  border-radius: 2px;
}
/* 统一行高列表 */
.simple-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.simple-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  padding: 4px 0;
}
.simple-item .text {
  font-weight: 400;
}
.simple-item .meta {
  font-size: 12px;
  white-space: nowrap;
}
/* 消息页面 */
.msg-tabs {
  display: flex;
  gap: 20px;
  margin-bottom: 16px;
  font-size: 14px;
}
.mt {
  color: var(--text-3);
  cursor: pointer;
}
.dark .mt {
  color: #aaa;
}
.mt.act {
  color: #2d5bff;
  font-weight: 500;
}
.msg-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.msg-item {
  padding: 14px;
  border: 1px solid #e5e6eb;
  position: relative;
}
.msg-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 6px;
}
.msg-desc {
  font-size: 13px;
  margin-bottom: 8px;
}
.msg-bottom {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}
.msg-source-badge {
  padding: 2px 6px;
  border-radius: 5px;
}
.msg-badge {
  position: absolute;
  right: 14px;
  top: 14px;
  background: #f53f3f;
  color: #fff;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 5px;
}
/* 待办页面 */
.todo-stats {
  display: flex;
  gap: 20px;
  margin-bottom: 16px;
  font-size: 14px;
}
.ts {
  color: var(--text-3);
  cursor: pointer;
}
.dark .ts {
  color: #aaa;
}
.ts.act {
  color: #2d5bff;
  font-weight: 500;
}
.todo-head {
  display: grid;
  grid-template-columns: 3fr 1fr 1.2fr 1fr 1fr 1.2fr;
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 13px;
  margin-bottom: 8px;
}
.todo-row {
  display: grid;
  grid-template-columns: 3fr 1fr 1.2fr 1fr 1fr 1.2fr;
  padding: 14px 16px;
  border: 1px solid #e5e6eb;
  align-items: center;
  margin-bottom: 8px;
  font-size: 14px;
}
.tag {
  padding: 4px 8px;
  border-radius: 5px;
  font-size: 12px;
}
.source-text {
  font-weight: 500;
}
.todo-action {
  display: flex;
  gap: 8px;
}
.btn-pri {
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 13px;
  cursor: pointer;
}
.btn-view {
  border: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  color: #4e5969;
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 13px;
  cursor: pointer;
}
.btn-view:hover {
  border-color: #c0c6cf;
  color: #1d2129;
}
.dark .btn-view {
  background: #272727;
  border-color: #444;
  color: var(--text-4);
}
/* 右侧面板 */
.right-box {
  border-radius: 12px;
  padding: 16px;
}
.box-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 12px;
}
.todo-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.todo-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 12px 8px;
  border: 1px solid #e5e6eb;
  aspect-ratio: 1/1;
}
.todo-num {
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 4px;
}
.todo-label {
  font-size: 12px;
}
.recent-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.recent-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid #e5e6eb;
}
.recent-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  flex-shrink: 0;
}
.recent-name {
  font-size: 13px;
  font-weight: 500;
}
.notice {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}
/* 菜单 */
.menu {
  padding: 0 12px;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 14px;
  margin-bottom: 4px;
}
.cate {
  padding: 20px 12px 0;
}
.cate-title {
  font-size: 12px;
  padding: 0 12px 8px;
}
.cate-item {
  padding: 8px 12px;
  font-size: 14px;
  border-radius: 6px;
}
</style>
