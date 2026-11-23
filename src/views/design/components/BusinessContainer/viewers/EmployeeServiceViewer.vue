<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString();
}

// 用户信息
const userName = ref('张经理');
const userRole = ref('技术研发部 - 高级工程师');

// 当前时间
const currentTime = ref('');
const currentDate = ref('');
let timer: any = null;

const updateTime = () => {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  currentDate.value = now.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });
};

// 问候语
const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 12) return '上午好';
  if (hour < 18) return '下午好';
  return '晚上好';
});

// 导航
const navItems = [
  { key: 'home', label: '首页', icon: '🏠' },
  { key: 'attendance', label: '考勤', icon: '⏰' },
  { key: 'salary', label: '薪资', icon: '💰' },
  { key: 'leave', label: '请假', icon: '📝' },
  { key: 'training', label: '培训', icon: '🎓' },
  { key: 'service', label: '服务大厅', icon: '🏛️' },
  { key: 'hr', label: '人力资源', icon: '👥' },
  { key: 'notice', label: '通知', icon: '📢' },
  { key: 'help', label: '帮助', icon: '❓' },
  { key: 'knowledge', label: '知识库', icon: '📚' }
];
const activeNav = ref('home');

// 统计数据
const stats = ref({
  pendingTasks: 5,
  notifications: 3,
  leaveDays: 12
});

// 快捷服务
const quickServices = [
  { icon: '📋', name: '费用报销', desc: '提交各类费用报销申请', bgColor: '#e6f7ff' },
  { icon: '📧', name: '证明申请', desc: '在职证明、收入证明等', bgColor: '#f6ffed' },
  { icon: '💳', name: '工资查询', desc: '查看工资条及明细', bgColor: '#fff7e6' },
  { icon: '📦', name: '物品领用', desc: '办公用品、福利物资领用', bgColor: '#fff0f0' },
  { icon: '🔧', name: '设备报修', desc: '办公设备故障报修', bgColor: '#f9f0ff' },
  { icon: '🚗', name: '公务用车', desc: '公务出行用车申请', bgColor: '#fff9e6' }
];

const handleServiceClick = (service: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 考勤打卡
const isClockIn = ref(false);
const clockStatus = computed(() => (isClockIn.value ? '已上班打卡' : '未上班打卡'));
const clockRecords = ref({
  checkIn: '--:--',
  checkOut: '--:--'
});

const handleClock = () => {
  const now = new Date();
  const time = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });

  if (!isClockIn.value) {
    clockRecords.value.checkIn = time;
    isClockIn.value = true;
  } else {
    clockRecords.value.checkOut = time;
    isClockIn.value = false;
  }
};

// 待办事项
const pendingTodos = ref([
  {
    id: 1,
    title: '完成季度工作报告',
    type: '工作任务',
    deadline: '今天 18:00',
    priority: 'high',
    priorityText: '紧急'
  },
  {
    id: 2,
    title: '审批部门请假申请（3份）',
    type: '审批流程',
    deadline: '今天 17:00',
    priority: 'medium',
    priorityText: '重要'
  },
  {
    id: 3,
    title: '参加项目评审会议',
    type: '会议通知',
    deadline: '明天 10:00',
    priority: 'medium',
    priorityText: '重要'
  },
  { id: 4, title: '更新系统用户权限', type: '系统维护', deadline: '明天 12:00', priority: 'low', priorityText: '普通' }
]);

const completeTodo = (id: number) => {
  pendingTodos.value = pendingTodos.value.filter(t => t.id !== id);
};

const handleTodoClick = (todo: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 公告通知
const notices = ref([
  { type: 'important', tagText: '重要', title: '关于2024年度调薪方案的通知', date: '2024-04-20' },
  { type: 'normal', tagText: '公告', title: '公司端午节放假安排', date: '2024-04-18' },
  { type: 'normal', tagText: '公告', title: '新版OA系统上线通知', date: '2024-04-15' },
  { type: 'normal', tagText: '公告', title: '员工体检安排通知', date: '2024-04-10' }
]);

// 考勤记录
const attendanceStartDate = ref('');
const attendanceEndDate = ref('');
const attendanceStats = ref({
  normal: 18,
  late: 1,
  early: 0,
  absent: 0
});

const attendanceRecords = ref([
  {
    date: '2024-04-23',
    checkIn: '08:55',
    checkOut: '18:10',
    workHours: '9h 15m',
    status: '正常',
    statusClass: 'normal'
  },
  {
    date: '2024-04-22',
    checkIn: '08:58',
    checkOut: '18:05',
    workHours: '9h 7m',
    status: '正常',
    statusClass: 'normal'
  },
  { date: '2024-04-21', checkIn: '09:12', checkOut: '18:00', workHours: '8h 48m', status: '迟到', statusClass: 'late' },
  {
    date: '2024-04-20',
    checkIn: '08:50',
    checkOut: '17:30',
    workHours: '8h 40m',
    status: '早退',
    statusClass: 'early'
  },
  {
    date: '2024-04-19',
    checkIn: '08:52',
    checkOut: '18:08',
    workHours: '9h 16m',
    status: '正常',
    statusClass: 'normal'
  }
]);

// 薪资数据
const selectedMonth = ref('2024-04');
const salaryData = ref({
  baseSalary: 15000,
  positionSalary: 5000,
  bonus: 3000,
  overtimePay: 1500,
  totalIncome: 24500,
  pension: 1800,
  medical: 600,
  unemployment: 150,
  housingFund: 1800,
  tax: 2200,
  totalDeduction: 6550,
  actualSalary: 17950
});

// 请假
const showLeaveForm = ref(false);
const leaveBalance = ref({
  annual: 10,
  sick: 30,
  personal: 5,
  marriage: 0
});

const leaveRecords = ref([
  { type: '年假', startDate: '2024-04-15', endDate: '2024-04-19', days: 5, status: '已通过', statusClass: 'approved' },
  { type: '事假', startDate: '2024-03-20', endDate: '2024-03-20', days: 1, status: '已通过', statusClass: 'approved' },
  { type: '病假', startDate: '2024-02-10', endDate: '2024-02-12', days: 3, status: '已通过', statusClass: 'approved' }
]);

// 培训课程
const trainingCourses = ref([
  {
    icon: '💼',
    title: '新员工入职培训',
    desc: '了解公司文化、规章制度、工作流程',
    hours: 8,
    progress: 100,
    bgColor: '#e6f7ff'
  },
  { icon: '🔒', title: '信息安全培训', desc: '学习信息安全知识和操作规范', hours: 4, progress: 60, bgColor: '#f6ffed' },
  {
    icon: '📊',
    title: '数据分析基础',
    desc: '掌握数据分析的基本方法和工具',
    hours: 16,
    progress: 35,
    bgColor: '#fff7e6'
  },
  {
    icon: '🎯',
    title: '项目管理实战',
    desc: '学习项目管理最佳实践和方法论',
    hours: 12,
    progress: 0,
    bgColor: '#fff0f0'
  }
]);

// 服务大厅
const serviceCategories = ref([
  {
    name: '行政办公',
    items: [
      { icon: '📎', name: '用章申请', bgColor: '#e6f7ff' },
      { icon: '📨', name: '快递收发', bgColor: '#f6ffed' },
      { icon: '🔑', name: '门禁权限', bgColor: '#fff7e6' },
      { icon: '🅿️', name: '停车登记', bgColor: '#fff0f0' }
    ]
  },
  {
    name: 'IT服务',
    items: [
      { icon: '💻', name: '电脑领用', bgColor: '#f9f0ff' },
      { icon: '📶', name: '网络申请', bgColor: '#fff9e6' },
      { icon: '📱', name: '设备借用', bgColor: '#e6f7ff' },
      { icon: '🔧', name: '故障报修', bgColor: '#f6ffed' }
    ]
  },
  {
    name: '人事服务',
    items: [
      { icon: '📝', name: '证明申请', bgColor: '#fff7e6' },
      { icon: '📋', name: '资料更新', bgColor: '#fff0f0' },
      { icon: '🎓', name: '职称评定', bgColor: '#f9f0ff' },
      { icon: '📈', name: '绩效考核', bgColor: '#fff9e6' }
    ]
  }
]);

const handleServiceItem = (item: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 人力资源
const hrItems = ref([
  { icon: '👤', name: '个人信息', desc: '查看和修改个人信息' },
  { icon: '📞', name: '通讯录', desc: '公司部门及员工通讯录' },
  { icon: '📁', name: '合同管理', desc: '劳动合同及相关协议' },
  { icon: '🏥', name: '社保公积金', desc: '社保公积金查询与办理' },
  { icon: '🎁', name: '员工福利', desc: '福利政策及申请' },
  { icon: '🏆', name: '荣誉墙', desc: '员工荣誉与表彰' }
]);

const handleHrItem = (item: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 通知公告
const fullNotices = ref([
  {
    type: 'important',
    tagText: '重要',
    title: '关于2024年度调薪方案的通知',
    content: '经公司研究决定，现对全体员工进行年度薪资调整，具体方案请查看附件。请各部门于4月25日前完成确认。',
    department: '人力资源部',
    publishDate: '2024-04-20'
  },
  {
    type: 'normal',
    tagText: '公告',
    title: '公司端午节放假安排',
    content: '根据国家法定节假日安排，公司端午节放假时间为6月10日至6月12日，共3天。6月13日（周四）正常上班。',
    department: '行政部',
    publishDate: '2024-04-18'
  },
  {
    type: 'normal',
    tagText: '公告',
    title: '新版OA系统上线通知',
    content:
      '新版OA系统已完成测试，将于4月25日正式上线。新版本增加了移动端支持、流程优化等功能，欢迎大家使用并提出宝贵意见。',
    department: '信息中心',
    publishDate: '2024-04-15'
  }
]);

// 帮助中心
const helpSearch = ref('');
const helpCategories = ref([
  {
    name: '账号与登录',
    questions: ['如何修改登录密码？', '忘记密码怎么办？', '如何绑定手机号？']
  },
  {
    name: '考勤相关',
    questions: ['忘记打卡怎么办？', '如何申请补卡？', '加班如何认定？']
  },
  {
    name: '请假审批',
    questions: ['请假流程是什么？', '年假如何计算？', '如何取消请假申请？']
  },
  {
    name: '费用报销',
    questions: ['报销标准是什么？', '如何提交报销单？', '报销多久到账？']
  }
]);

// 知识库
const knowledgeDocs = ref([
  { title: '公司介绍与企业文化', category: '入职指南', date: '2024-01-01' },
  { title: '行政办公流程规范', category: '制度文件', date: '2024-02-15' },
  { title: 'IT设备使用指南', category: '操作手册', date: '2024-03-01' },
  { title: '财务报销制度', category: '制度文件', date: '2024-03-10' },
  { title: '绩效考核说明', category: '人力资源', date: '2024-03-15' },
  { title: '信息安全规范', category: '安全培训', date: '2024-03-20' }
]);

const openDoc = (doc: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

onMounted(() => {
  updateTime();
  timer = setInterval(updateTime, 1000);
});

onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
  }
});
</script>

<template>
  <div class="employee-service-viewer">
    <!-- 头部区域 -->
    <div class="service-header">
      <div class="header-container">
        <div class="logo-section">
          <img src="@/assets/logo/logo.png" alt="logo" class="logo-img" />
          <div class="logo-text">
            <h1>集团员工服务平台</h1>
          </div>
        </div>
        <div class="header-right">
          <div class="date-display">
            <span class="current-date">{{ currentDate }}</span>
            <span class="current-time">{{ currentTime }}</span>
          </div>
          <div class="user-profile">
            <img src="@/assets/avatar/default.png" alt="avatar" class="user-avatar" />
            <div class="user-info">
              <span class="user-name">{{ userName }}</span>
              <span class="user-role">{{ userRole }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 导航栏 -->
    <div class="service-nav">
      <div class="nav-container">
        <button
          v-for="item in navItems"
          :key="item.key"
          class="nav-item"
          :class="{ active: activeNav === item.key }"
          @click="activeNav = item.key"
        >
          <span class="nav-icon">{{ item.icon }}</span>
          <span class="nav-label">{{ item.label }}</span>
        </button>
      </div>
    </div>

    <!-- 主内容区域 -->
    <div class="main-container">
      <!-- 首页 -->
      <div v-if="activeNav === 'home'" class="home-content">
        <!-- 欢迎横幅 -->
        <div class="hero-section">
          <div class="hero-content">
            <div class="hero-greeting">{{ greeting }}，{{ userName }}</div>
            <p class="hero-desc">欢迎使用集团员工自助服务平台，一站式办理员工日常事务</p>
            <div class="hero-actions">
              <button class="btn-primary">
                <span>进入服务大厅</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
              <button class="btn-secondary">了解新功能</button>
            </div>
          </div>
          <div class="hero-stats">
            <div class="stat-item">
              <span class="stat-value">{{ stats.pendingTasks }}</span>
              <span class="stat-label">待办事项</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ stats.notifications }}</span>
              <span class="stat-label">未读通知</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ stats.leaveDays }}</span>
              <span class="stat-label">剩余假期</span>
            </div>
          </div>
        </div>

        <!-- 快捷服务 -->
        <div class="quick-services">
          <h3 class="section-title">快捷服务</h3>
          <div class="service-grid">
            <div
              v-for="(service, index) in quickServices"
              :key="index"
              class="service-card"
              role="button"
              tabindex="0"
              @click="handleServiceClick(service)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="service-icon" :style="{ backgroundColor: service.bgColor }">
                <span>{{ service.icon }}</span>
              </div>
              <div class="service-info">
                <div class="service-name">{{ service.name }}</div>
                <div class="service-desc">{{ service.desc }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 考勤打卡 -->
        <div class="attendance-section">
          <h3 class="section-title">考勤打卡</h3>
          <div class="clock-card">
            <div class="clock-info">
              <div class="clock-time">{{ currentTime }}</div>
              <p class="clock-status">{{ clockStatus }}</p>
            </div>
            <div class="clock-actions">
              <button
                class="btn-clock"
                :class="{ 'btn-clock-in': !isClockIn, 'btn-clock-out': isClockIn }"
                @click="handleClock"
              >
                {{ isClockIn ? '下班打卡' : '上班打卡' }}
              </button>
              <p class="clock-time-record">
                <span>上班：{{ clockRecords.checkIn }}</span>
                <span>下班：{{ clockRecords.checkOut }}</span>
              </p>
            </div>
          </div>
        </div>

        <!-- 待办事项 -->
        <div class="todo-section">
          <h3 class="section-title">待办事项</h3>
          <div class="todo-list">
            <div
              v-for="(todo, index) in pendingTodos"
              :key="index"
              class="todo-item"
              role="button"
              tabindex="0"
              @click="handleTodoClick(todo)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div
                class="todo-check"
                role="button"
                tabindex="0"
                @click.stop="completeTodo(todo.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10" />
                </svg>
              </div>
              <div class="todo-content">
                <div class="todo-title">{{ todo.title }}</div>
                <div class="todo-meta">
                  <span class="todo-type">{{ todo.type }}</span>
                  <span class="todo-deadline">{{ todo.deadline }}</span>
                </div>
              </div>
              <span class="todo-priority" :class="todo.priority">{{ todo.priorityText }}</span>
            </div>
          </div>
        </div>

        <!-- 公告通知 -->
        <div class="notice-section">
          <h3 class="section-title">公告通知</h3>
          <div class="notice-list">
            <div v-for="(notice, index) in notices" :key="index" class="notice-item">
              <span class="notice-tag" :class="notice.type">{{ notice.tagText }}</span>
              <span class="notice-title">{{ notice.title }}</span>
              <span class="notice-date">{{ notice.date }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 考勤 -->
      <div v-if="activeNav === 'attendance'" class="attendance-content">
        <div class="content-header">
          <h3>考勤记录</h3>
          <div class="date-range">
            <input v-model="attendanceStartDate" type="date" />
            <span>至</span>
            <input v-model="attendanceEndDate" type="date" />
            <button class="btn-query">查询</button>
          </div>
        </div>
        <div class="attendance-summary">
          <div class="summary-card">
            <div class="summary-icon normal">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div class="summary-info">
              <p class="summary-value">{{ attendanceStats.normal }}</p>
              <p class="summary-label">正常出勤</p>
            </div>
          </div>
          <div class="summary-card">
            <div class="summary-icon late">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div class="summary-info">
              <p class="summary-value">{{ attendanceStats.late }}</p>
              <p class="summary-label">迟到</p>
            </div>
          </div>
          <div class="summary-card">
            <div class="summary-icon early">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div class="summary-info">
              <p class="summary-value">{{ attendanceStats.early }}</p>
              <p class="summary-label">早退</p>
            </div>
          </div>
          <div class="summary-card">
            <div class="summary-icon absent">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
            </div>
            <div class="summary-info">
              <p class="summary-value">{{ attendanceStats.absent }}</p>
              <p class="summary-label">缺勤</p>
            </div>
          </div>
        </div>
        <div class="attendance-table">
          <table>
            <thead>
              <tr>
                <th>日期</th>
                <th>上班打卡</th>
                <th>下班打卡</th>
                <th>工作时长</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(record, index) in attendanceRecords" :key="index">
                <td>{{ record.date }}</td>
                <td>{{ record.checkIn }}</td>
                <td>{{ record.checkOut }}</td>
                <td>{{ record.workHours }}</td>
                <td>
                  <span class="status-tag" :class="record.statusClass">{{ record.status }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 薪资 -->
      <div v-if="activeNav === 'salary'" class="salary-content">
        <div class="content-header">
          <h3>工资查询</h3>
          <div class="salary-month">
            <select v-model="selectedMonth">
              <option value="2024-04">2024年4月</option>
              <option value="2024-03">2024年3月</option>
              <option value="2024-02">2024年2月</option>
              <option value="2024-01">2024年1月</option>
            </select>
          </div>
        </div>
        <div class="salary-card">
          <div class="salary-header">
            <span class="salary-month-label">{{ selectedMonth }} 工资条</span>
            <span class="salary-status">已发放</span>
          </div>
          <div class="salary-amount">
            <span class="amount-label">实发工资</span>
            <span class="amount-value">¥{{ formatNumber(salaryData.actualSalary) }}</span>
          </div>
          <div class="salary-details">
            <div class="detail-section">
              <h4>收入</h4>
              <div class="detail-row">
                <span class="detail-label">基本工资</span>
                <span class="detail-value">¥{{ formatNumber(salaryData.baseSalary) }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">岗位工资</span>
                <span class="detail-value">¥{{ formatNumber(salaryData.positionSalary) }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">绩效奖金</span>
                <span class="detail-value">¥{{ formatNumber(salaryData.bonus) }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">加班费</span>
                <span class="detail-value">¥{{ formatNumber(salaryData.overtimePay) }}</span>
              </div>
              <div class="detail-row highlight">
                <span class="detail-label">收入合计</span>
                <span class="detail-value">¥{{ formatNumber(salaryData.totalIncome) }}</span>
              </div>
            </div>
            <div class="detail-section">
              <h4>扣除</h4>
              <div class="detail-row">
                <span class="detail-label">养老保险</span>
                <span class="detail-value">-¥{{ formatNumber(salaryData.pension) }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">医疗保险</span>
                <span class="detail-value">-¥{{ formatNumber(salaryData.medical) }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">失业保险</span>
                <span class="detail-value">-¥{{ formatNumber(salaryData.unemployment) }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">住房公积金</span>
                <span class="detail-value">-¥{{ formatNumber(salaryData.housingFund) }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">个人所得税</span>
                <span class="detail-value">-¥{{ formatNumber(salaryData.tax) }}</span>
              </div>
              <div class="detail-row highlight">
                <span class="detail-label">扣除合计</span>
                <span class="detail-value">-¥{{ formatNumber(salaryData.totalDeduction) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 请假 -->
      <div v-if="activeNav === 'leave'" class="leave-content">
        <div class="content-header">
          <h3>请假申请</h3>
          <button class="btn-primary" @click="showLeaveForm = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            新建申请
          </button>
        </div>
        <div class="leave-balance">
          <h4>假期余额</h4>
          <div class="balance-grid">
            <div class="balance-item">
              <span class="balance-value">{{ leaveBalance.annual }}</span>
              <span class="balance-label">年假</span>
            </div>
            <div class="balance-item">
              <span class="balance-value">{{ leaveBalance.sick }}</span>
              <span class="balance-label">病假</span>
            </div>
            <div class="balance-item">
              <span class="balance-value">{{ leaveBalance.personal }}</span>
              <span class="balance-label">事假</span>
            </div>
            <div class="balance-item">
              <span class="balance-value">{{ leaveBalance.marriage }}</span>
              <span class="balance-label">婚假</span>
            </div>
          </div>
        </div>
        <div class="leave-records">
          <h4>请假记录</h4>
          <div class="records-table">
            <table>
              <thead>
                <tr>
                  <th>请假类型</th>
                  <th>开始日期</th>
                  <th>结束日期</th>
                  <th>天数</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(record, index) in leaveRecords" :key="index">
                  <td>{{ record.type }}</td>
                  <td>{{ record.startDate }}</td>
                  <td>{{ record.endDate }}</td>
                  <td>{{ record.days }}天</td>
                  <td>
                    <span class="status-tag" :class="record.statusClass">{{ record.status }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- 培训 -->
      <div v-if="activeNav === 'training'" class="training-content">
        <div class="content-header">
          <h3>培训学习</h3>
        </div>
        <div class="training-grid">
          <div v-for="(course, index) in trainingCourses" :key="index" class="course-card">
            <div class="course-cover" :style="{ backgroundColor: course.bgColor }">
              <span class="course-icon">{{ course.icon }}</span>
            </div>
            <div class="course-info">
              <h4 class="course-title">{{ course.title }}</h4>
              <p class="course-desc">{{ course.desc }}</p>
              <div class="course-meta">
                <span class="course-hours">{{ course.hours }}课时</span>
                <span class="course-progress">
                  <div class="progress-bar">
                    <div class="progress-fill" :style="{ width: course.progress + '%' }"></div>
                  </div>
                  {{ course.progress }}%
                </span>
              </div>
              <button class="btn-study">继续学习</button>
            </div>
          </div>
        </div>
      </div>

      <!-- 服务大厅 -->
      <div v-if="activeNav === 'service'" class="service-hall-content">
        <div class="content-header">
          <h3>行政服务大厅</h3>
        </div>
        <div class="hall-categories">
          <div v-for="(category, index) in serviceCategories" :key="index" class="category-section">
            <h4 class="category-title">{{ category.name }}</h4>
            <div class="category-items">
              <div
                v-for="item in category.items"
                :key="item.name"
                class="hall-item"
                role="button"
                tabindex="0"
                @click="handleServiceItem(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="item-icon" :style="{ backgroundColor: item.bgColor }">
                  <span>{{ item.icon }}</span>
                </div>
                <span class="item-name">{{ item.name }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 人力资源 -->
      <div v-if="activeNav === 'hr'" class="hr-content">
        <div class="content-header">
          <h3>人力资源</h3>
        </div>
        <div class="hr-grid">
          <div
            v-for="(item, index) in hrItems"
            :key="index"
            class="hr-card"
            role="button"
            tabindex="0"
            @click="handleHrItem(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="hr-icon">
              <span>{{ item.icon }}</span>
            </div>
            <div class="hr-info">
              <div class="hr-name">{{ item.name }}</div>
              <div class="hr-desc">{{ item.desc }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 通知公告 -->
      <div v-if="activeNav === 'notice'" class="notice-content">
        <div class="content-header">
          <h3>通知公告</h3>
        </div>
        <div class="notice-full-list">
          <div v-for="(notice, index) in fullNotices" :key="index" class="notice-full-item">
            <span class="notice-full-tag" :class="notice.type">{{ notice.tagText }}</span>
            <div class="notice-full-content">
              <div class="notice-full-title">{{ notice.title }}</div>
              <div class="notice-full-text">{{ notice.content }}</div>
              <div class="notice-full-meta">
                <span>发布部门：{{ notice.department }}</span>
                <span>发布时间：{{ notice.publishDate }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 帮助中心 -->
      <div v-if="activeNav === 'help'" class="help-content">
        <div class="content-header">
          <h3>帮助中心</h3>
        </div>
        <div class="help-search">
          <input v-model="helpSearch" type="text" placeholder="搜索帮助内容..." />
          <button class="btn-search">搜索</button>
        </div>
        <div class="help-categories">
          <div v-for="(category, index) in helpCategories" :key="index" class="help-category">
            <h4>{{ category.name }}</h4>
            <div class="help-questions">
              <div v-for="q in category.questions" :key="q" class="help-question">
                {{ q }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 知识库 -->
      <div v-if="activeNav === 'knowledge'" class="knowledge-content">
        <div class="content-header">
          <h3>知识库</h3>
        </div>
        <div class="knowledge-grid">
          <div
            v-for="(doc, index) in knowledgeDocs"
            :key="index"
            class="knowledge-card"
            role="button"
            tabindex="0"
            @click="openDoc(doc)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="doc-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <div class="doc-info">
              <div class="doc-title">{{ doc.title }}</div>
              <div class="doc-meta">{{ doc.category }} | {{ doc.date }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.employee-service-viewer {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

/* 头部区域 */
.service-header {
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.header-container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 16px 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.logo-section {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-img {
  width: 40px;
  height: 40px;
}

.logo-text {
  h1 {
    font-size: 20px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.header-right {
  display: flex;
  align-items: center;
  gap: 32px;
}

.date-display {
  display: flex;
  flex-direction: column;
  align-items: flex-end;

  .current-date {
    font-size: 13px;
    color: #666;
  }

  .current-time {
    font-size: 18px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  background: #f5f5f5;
}

.user-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
}

.user-info {
  display: flex;
  flex-direction: column;

  .user-name {
    font-size: 14px;
    font-weight: 500;
    color: var(--text-1, rgb(26, 26, 26));
  }

  .user-role {
    font-size: 12px;
    color: #999;
  }
}

/* 导航栏 */
.service-nav {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(10px);
}

.nav-container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 32px;
  display: flex;
  gap: 8px;
  overflow-x: auto;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 20px;
  border: none;
  background: none;
  cursor: pointer;
  font-size: 14px;
  color: #666;
  white-space: nowrap;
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
.main-container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 24px 32px;
}

/* 首页内容 */
.home-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* 欢迎横幅 */
.hero-section {
  background: rgba(255, 255, 255, 0.95);
  padding: 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.hero-content {
  max-width: 500px;
}

.hero-greeting {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}

.hero-desc {
  font-size: 15px;
  color: #666;
  margin-bottom: 24px;
}

.hero-actions {
  display: flex;
  gap: 12px;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  border: none;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 16px rgba(102, 126, 234, 0.4);
  }
}

.btn-secondary {
  padding: 12px 24px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #667eea;
  border: 1px solid #667eea;
  font-size: 14px;
  cursor: pointer;

  &:hover {
    background: #f5f0ff;
  }
}

.hero-stats {
  display: flex;
  gap: 40px;
}

.stat-item {
  text-align: center;

  .stat-value {
    display: block;
    font-size: 32px;
    font-weight: 700;
    color: #667eea;
    margin-bottom: 4px;
  }

  .stat-label {
    font-size: 13px;
    color: #999;
  }
}

/* 通用标题样式 */
.section-title {
  font-size: 18px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid #fff;
}

/* 快捷服务 */
.quick-services {
  background: rgba(255, 255, 255, 0.95);
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.service-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 16px;
}

.service-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 20px 12px;
  background: var(--fill-2, rgb(247, 248, 250));
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  }
}

.service-icon {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
}

.service-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.service-desc {
  font-size: 12px;
  color: #999;
  text-align: center;
}

/* 考勤打卡 */
.attendance-section {
  background: rgba(255, 255, 255, 0.95);
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.clock-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.clock-info {
  color: #fff;

  .clock-time {
    font-size: 36px;
    font-weight: 600;
    margin-bottom: 8px;
  }

  .clock-status {
    font-size: 14px;
    opacity: 0.9;
  }
}

.btn-clock {
  padding: 16px 48px;
  border: none;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;

  &.btn-clock-in {
    background: rgb(var(--container-bg-color, 255 255 255));
    color: #667eea;

    &:hover {
      transform: scale(1.05);
      box-shadow: 0 4px 16px rgba(255, 255, 255, 0.3);
    }
  }

  &.btn-clock-out {
    background: rgba(255, 255, 255, 0.2);
    color: #fff;

    &:hover {
      background: rgba(255, 255, 255, 0.3);
    }
  }
}

.clock-time-record {
  margin-top: 12px;
  display: flex;
  justify-content: center;
  gap: 24px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
}

/* 待办事项 */
.todo-section {
  background: rgba(255, 255, 255, 0.95);
  padding: 24px;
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
  background: var(--fill-2, rgb(247, 248, 250));
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: var(--fill-3, rgb(240, 241, 245));
  }
}

.todo-check {
  color: #d9d9d9;
  cursor: pointer;

  &:hover {
    color: #52c41a;
  }
}

.todo-content {
  flex: 1;
}

.todo-title {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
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

.todo-priority {
  padding: 4px 10px;
  font-size: 12px;

  &.high {
    background: #fff1f0;
    color: #f5222d;
  }

  &.medium {
    background: #fff7e6;
    color: #fa8c16;
  }

  &.low {
    background: #f5f5f5;
    color: #999;
  }
}

/* 公告通知 */
.notice-section {
  background: rgba(255, 255, 255, 0.95);
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.notice-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--fill-2, rgb(247, 248, 250));
}

.notice-tag {
  padding: 4px 8px;
  font-size: 12px;

  &.important {
    background: #fff1f0;
    color: #f5222d;
  }

  &.normal {
    background: #f5f5f5;
    color: #666;
  }
}

.notice-title {
  flex: 1;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}

.notice-date {
  font-size: 12px;
  color: #999;
}

/* 内容头部 */
.content-header {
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

.btn-query {
  padding: 8px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #667eea;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;

  &:hover {
    background: #f5f0ff;
  }
}

/* 考勤内容 */
.attendance-content {
  .date-range {
    display: flex;
    align-items: center;
    gap: 12px;

    input {
      padding: 8px 12px;
      border: none;
      border-radius: 6px;
      font-size: 14px;
    }
  }
}

.attendance-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.summary-card {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.summary-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;

  &.normal {
    background: #f6ffed;
    color: #52c41a;
  }
  &.late {
    background: #fff7e6;
    color: #fa8c16;
  }
  &.early {
    background: #fff7e6;
    color: #fa8c16;
  }
  &.absent {
    background: #fff1f0;
    color: #f5222d;
  }
}

.summary-info {
  .summary-value {
    font-size: 28px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }

  .summary-label {
    font-size: 13px;
    color: #999;
  }
}

.attendance-table {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  table {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      padding: 14px 20px;
      text-align: left;
      border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
    }

    th {
      background: var(--fill-2, rgb(247, 248, 250));
      font-size: 13px;
      color: #666;
    }

    td {
      font-size: 14px;
      color: var(--text-1, rgb(26, 26, 26));
    }
  }
}

.status-tag {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;

  &.normal {
    background: #f6ffed;
    color: #52c41a;
  }
  &.late {
    background: #fff7e6;
    color: #fa8c16;
  }
  &.early {
    background: #fff7e6;
    color: #fa8c16;
  }
  &.approved {
    background: #f6ffed;
    color: #52c41a;
  }
}

/* 薪资内容 */
.salary-content {
  .salary-month {
    select {
      padding: 8px 16px;
      border: none;
      border-radius: 6px;
      font-size: 14px;
    }
  }
}

.salary-card {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.salary-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;

  .salary-month-label {
    font-size: 16px;
  }

  .salary-status {
    padding: 4px 12px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 12px;
    font-size: 12px;
  }
}

.salary-amount {
  text-align: center;
  padding: 32px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .amount-label {
    display: block;
    font-size: 14px;
    color: #999;
    margin-bottom: 8px;
  }

  .amount-value {
    font-size: 40px;
    font-weight: 700;
    color: #f5222d;
  }
}

.salary-details {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 24px;
  padding: 24px;
}

.detail-section {
  h4 {
    font-size: 15px;
    color: var(--text-1, rgb(26, 26, 26));
    margin-bottom: 16px;
    padding-bottom: 8px;
    border-bottom: 2px solid #667eea;
  }
}

.detail-row {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  font-size: 14px;

  .detail-label {
    color: #666;
  }

  .detail-value {
    color: var(--text-1, rgb(26, 26, 26));
  }

  &.highlight {
    border-top: 1px dashed var(--line-color, rgba(0, 0, 0, 0.08));
    margin-top: 8px;
    padding-top: 16px;
    font-weight: 600;

    .detail-value {
      color: #f5222d;
    }
  }
}

/* 请假内容 */
.leave-content {
  .btn-primary {
    svg {
      margin-right: 4px;
    }
  }
}

.leave-balance {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  h4 {
    font-size: 16px;
    color: var(--text-1, rgb(26, 26, 26));
    margin-bottom: 16px;
  }
}

.balance-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.balance-item {
  text-align: center;
  padding: 20px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 12px;

  .balance-value {
    display: block;
    font-size: 28px;
    font-weight: 600;
    color: #667eea;
    margin-bottom: 4px;
  }

  .balance-label {
    font-size: 13px;
    color: #999;
  }
}

.leave-records {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  h4 {
    font-size: 16px;
    color: var(--text-1, rgb(26, 26, 26));
    margin-bottom: 16px;
  }
}

.records-table {
  table {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      padding: 12px 16px;
      text-align: left;
      border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
    }

    th {
      background: var(--fill-2, rgb(247, 248, 250));
      font-size: 13px;
      color: #666;
    }

    td {
      font-size: 14px;
      color: var(--text-1, rgb(26, 26, 26));
    }
  }
}

/* 培训内容 */
.training-content {
}

.training-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.course-card {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  display: flex;
}

.course-cover {
  width: 120px;
  display: flex;
  align-items: center;
  justify-content: center;

  .course-icon {
    font-size: 48px;
  }
}

.course-info {
  flex: 1;
  padding: 20px;
}

.course-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 8px;
}

.course-desc {
  font-size: 13px;
  color: #666;
  margin-bottom: 12px;
}

.course-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;

  .course-hours {
    font-size: 12px;
    color: #999;
  }

  .course-progress {
    flex: 1;
    font-size: 12px;
    color: #666;
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.progress-bar {
  flex: 1;
  height: 6px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 3px;
  overflow: hidden;

  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #667eea, #764ba2);
    border-radius: 3px;
  }
}

.btn-study {
  width: 100%;
  padding: 10px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;

  &:hover {
    opacity: 0.9;
  }
}

/* 服务大厅内容 */
.service-hall-content {
}

.hall-categories {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.category-section {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.category-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid #667eea;
}

.category-items {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.hall-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  }
}

.item-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.item-name {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}

/* 人力资源内容 */
.hr-content {
}

.hr-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.hr-card {
  display: flex;
  align-items: center;
  gap: 16px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  }
}

.hr-icon {
  width: 48px;
  height: 48px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.hr-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}

.hr-desc {
  font-size: 13px;
  color: #999;
}

/* 通知公告内容 */
.notice-content {
}

.notice-full-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.notice-full-item {
  display: flex;
  gap: 16px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.notice-full-tag {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  height: fit-content;

  &.important {
    background: #fff1f0;
    color: #f5222d;
  }

  &.normal {
    background: #f5f5f5;
    color: #666;
  }
}

.notice-full-content {
  flex: 1;
}

.notice-full-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 8px;
}

.notice-full-text {
  font-size: 14px;
  color: #666;
  margin-bottom: 12px;
  line-height: 1.6;
}

.notice-full-meta {
  display: flex;
  gap: 24px;
  font-size: 12px;
  color: #999;
}

/* 帮助中心内容 */
.help-content {
}

.help-search {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;

  input {
    flex: 1;
    padding: 12px 16px;
    background: rgba(255, 255, 255, 0.95);
    border: none;
    border-radius: 8px;
    font-size: 14px;
  }

  .btn-search {
    padding: 12px 24px;
    background: rgb(var(--container-bg-color, 255 255 255));
    color: #667eea;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    cursor: pointer;
  }
}

.help-categories {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.help-category {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  h4 {
    font-size: 15px;
    color: var(--text-1, rgb(26, 26, 26));
    margin-bottom: 12px;
  }
}

.help-questions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.help-question {
  padding: 10px 12px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 6px;
  font-size: 13px;
  color: #666;
  cursor: pointer;

  &:hover {
    background: var(--fill-3, rgb(240, 241, 245));
    color: #667eea;
  }
}

/* 知识库内容 */
.knowledge-content {
}

.knowledge-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.knowledge-card {
  display: flex;
  align-items: center;
  gap: 16px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  }
}

.doc-icon {
  color: #667eea;
}

.doc-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}

.doc-meta {
  font-size: 12px;
  color: #999;
}
</style>
