<script setup lang="ts">
import { computed, ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString();
}

// 计算属性 - 替换模板中的方法调用
const activeEmployeeCount = computed(() => employees.value.filter(e => e.status === '在职').length);
const validContractCount = computed(() => contracts.value.filter(c => c.status === '有效').length);
const pendingLeaveCount = computed(() => leaves.value.filter(l => l.status === '待审批').length);
const pendingOvertimeCount = computed(() => overtimes.value.filter(o => o.status === '待审批').length);
const pendingResignationCount = computed(() => resignations.value.filter(r => r.status === '待审批').length);
const expiringContractCount = computed(() => contracts.value.filter(c => c.status === '即将到期').length);
const recruitingPositionCount = computed(() => recruitments.value.filter(r => r.status === '招聘中').length);
const trialEmployeeCount = computed(() => employees.value.filter(e => e.status === '试用期').length);
const leftEmployeeCount = computed(() => employees.value.filter(e => e.status === '离职').length);
const normalAttendanceCount = computed(() => attendances.value.filter(a => a.status === '正常').length);
const lateAttendanceCount = computed(() => attendances.value.filter(a => a.status === '迟到').length);
const absentAttendanceCount = computed(() => attendances.value.filter(a => a.status === '缺勤').length);
const expiredContractCount = computed(() => contracts.value.filter(c => c.status === '已过期').length);
const pendingReviewContractCount = computed(() => contracts.value.filter(c => c.status === '待审核').length);

const selectedMenu = ref('dashboard');

const menuItems = [
  {
    key: 'dashboard',
    label: '数据控制台',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>'
  },
  {
    key: 'employees',
    label: '员工管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
  },
  {
    key: 'departments',
    label: '部门管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'
  },
  {
    key: 'positions',
    label: '职位管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>'
  },
  {
    key: 'attendance',
    label: '考勤管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
  },
  {
    key: 'leave',
    label: '请假管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>'
  },
  {
    key: 'overtime',
    label: '加班管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>'
  },
  {
    key: 'salary',
    label: '薪资管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>'
  },
  {
    key: 'training',
    label: '培训管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>'
  },
  {
    key: 'performance',
    label: '绩效评估',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
  },
  {
    key: 'contract',
    label: '合同管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>'
  },
  {
    key: 'resignation',
    label: '离职管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="18" y1="8" x2="23" y2="13"/><line x1="23" y1="8" x2="18" y2="13"/></svg>'
  },
  {
    key: 'recruitment',
    label: '招聘管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>'
  },
  {
    key: 'benefits',
    label: '福利管理',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>'
  },
  {
    key: 'system',
    label: '系统设置',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
  }
];

const otherModuleKeys = [
  'departments',
  'positions',
  'leave',
  'overtime',
  'performance',
  'resignation',
  'benefits',
  'system'
];
const showOtherModules = computed(() => otherModuleKeys.includes(selectedMenu.value));

const getCurrentMenuIcon = () => menuItems.find(m => m.key === selectedMenu.value)?.icon || '';
const getCurrentMenuLabel = () => menuItems.find(m => m.key === selectedMenu.value)?.label || '';

// 数据
const employees = ref([
  {
    id: 1,
    name: '张三',
    employeeId: 'EMP001',
    departmentId: 1,
    positionId: 1,
    gender: '男',
    employeeType: '全职',
    hireDate: '2020-01-01',
    status: '在职'
  },
  {
    id: 2,
    name: '李四',
    employeeId: 'EMP002',
    departmentId: 2,
    positionId: 2,
    gender: '女',
    employeeType: '全职',
    hireDate: '2021-02-02',
    status: '在职'
  },
  {
    id: 3,
    name: '王五',
    employeeId: 'EMP003',
    departmentId: 3,
    positionId: 3,
    gender: '男',
    employeeType: '试用',
    hireDate: '2024-03-01',
    status: '试用期'
  },
  {
    id: 4,
    name: '赵六',
    employeeId: 'EMP004',
    departmentId: 1,
    positionId: 4,
    gender: '女',
    employeeType: '全职',
    hireDate: '2019-06-15',
    status: '在职'
  },
  {
    id: 5,
    name: '孙七',
    employeeId: 'EMP005',
    departmentId: 4,
    positionId: 5,
    gender: '男',
    employeeType: '外包',
    hireDate: '2023-09-01',
    status: '在职'
  }
]);

const departments = ref([
  { id: 1, name: '技术部' },
  { id: 2, name: '市场部' },
  { id: 3, name: '人力资源部' },
  { id: 4, name: '运营部' }
]);

const positions = ref([
  { id: 1, name: '高级工程师' },
  { id: 2, name: '市场经理' },
  { id: 3, name: 'HR专员' },
  { id: 4, name: '前端开发' },
  { id: 5, name: '运营专员' }
]);

const attendances = ref([
  { id: 1, employeeId: 1, date: '2024-04-22', status: '正常', checkIn: '09:00', checkOut: '18:00', note: '' },
  { id: 2, employeeId: 2, date: '2024-04-22', status: '迟到', checkIn: '09:25', checkOut: '18:30', note: '交通堵塞' },
  { id: 3, employeeId: 3, date: '2024-04-22', status: '正常', checkIn: '08:55', checkOut: '18:10', note: '' },
  { id: 4, employeeId: 4, date: '2024-04-22', status: '正常', checkIn: '09:05', checkOut: '18:00', note: '' },
  { id: 5, employeeId: 5, date: '2024-04-22', status: '缺勤', checkIn: '-', checkOut: '-', note: '请假' }
]);

const salaries = ref([
  { id: 1, employeeId: 1, basicSalary: 15000, performanceSalary: 5000, bonus: 2000, deduction: 1000 },
  { id: 2, employeeId: 2, basicSalary: 12000, performanceSalary: 4000, bonus: 1500, deduction: 800 },
  { id: 3, employeeId: 3, basicSalary: 8000, performanceSalary: 2000, bonus: 0, deduction: 500 },
  { id: 4, employeeId: 4, basicSalary: 13000, performanceSalary: 4500, bonus: 1800, deduction: 900 },
  { id: 5, employeeId: 5, basicSalary: 10000, performanceSalary: 3000, bonus: 1000, deduction: 600 }
]);

const contracts = ref([
  {
    id: 1,
    employeeName: '张三',
    type: '劳动合同',
    period: '3年',
    signDate: '2020-01-01',
    expireDate: '2023-01-01',
    status: '有效'
  },
  {
    id: 2,
    employeeName: '李四',
    type: '劳动合同',
    period: '1年',
    signDate: '2023-02-02',
    expireDate: '2024-02-02',
    status: '即将到期'
  },
  {
    id: 3,
    employeeName: '孙七',
    type: '劳务合同',
    period: '2年',
    signDate: '2023-09-01',
    expireDate: '2025-09-01',
    status: '有效'
  },
  {
    id: 4,
    employeeName: '赵六',
    type: '劳动合同',
    period: '5年',
    signDate: '2019-06-15',
    expireDate: '2024-06-15',
    status: '即将到期'
  },
  {
    id: 5,
    employeeName: '王五',
    type: '实习协议',
    period: '6个月',
    signDate: '2024-03-01',
    expireDate: '2024-09-01',
    status: '有效'
  }
]);

const recruitments = ref([
  {
    id: 1,
    position: '前端开发工程师',
    department: '技术部',
    salary: '15K-25K',
    count: 2,
    resumes: 28,
    screening: 12,
    status: '招聘中'
  },
  {
    id: 2,
    position: '产品经理',
    department: '产品部',
    salary: '20K-35K',
    count: 1,
    resumes: 15,
    screening: 5,
    status: '招聘中'
  },
  {
    id: 3,
    position: '市场专员',
    department: '市场部',
    salary: '8K-12K',
    count: 3,
    resumes: 42,
    screening: 20,
    status: '招聘中'
  }
]);

const trainings = ref([
  {
    id: 1,
    name: '新员工入职培训',
    type: '入职培训',
    startDate: '2024-04-01',
    endDate: '2024-04-03',
    description: '帮助新员工快速融入团队，了解公司文化与制度'
  },
  {
    id: 2,
    name: '技术技能提升培训',
    type: '技能培训',
    startDate: '2024-04-10',
    endDate: '2024-04-12',
    description: '提升团队技术能力，掌握最新技术栈'
  },
  {
    id: 3,
    name: '管理能力培训',
    type: '管理培训',
    startDate: '2024-04-15',
    endDate: '2024-04-17',
    description: '培养中层管理者的领导力和决策能力'
  }
]);

const leaves = ref([{ id: 1, employeeId: 5, status: '待审批', type: '年假', days: 3 }]);

const overtimes = ref([{ id: 1, employeeId: 1, status: '待审批', hours: 4, date: '2024-04-21' }]);

const resignations = ref([{ id: 1, employeeId: 0, status: '待审批', reason: '个人发展' }]);

const attendanceRate = ref(98.5);

// 辅助函数
const getDeptName = id => departments.value.find(d => d.id === id)?.name || '-';
const getPosName = id => positions.value.find(p => p.id === id)?.name || '-';
const getEmpName = id => employees.value.find(e => e.id === id)?.name || '-';
const getEmpDept = id => employees.value.find(e => e.id === id)?.departmentId || 0;
const getTypeTag = emp => {
  if (emp.employeeType === '全职') return 'success';
  if (emp.employeeType === '试用' || emp.employeeType === '实习') return 'warning';
  return 'info';
};
const getStatusTag = status => {
  if (status === '在职' || status === '有效' || status === '正常' || status === '招聘中') return 'success';
  if (status === '试用期' || status === '即将到期' || status === '迟到') return 'warning';
  if (status === '离职' || status === '已过期' || status === '缺勤') return 'danger';
  return 'default';
};
</script>

<template>
  <div class="hr-management">
    <header class="hr-header">
      <div class="header-left">
        <div class="header-logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </div>
        <div class="header-title">
          <h1>人事管理系统</h1>
          <span>Human Resources Management</span>
        </div>
      </div>
      <div class="header-actions">
        <div class="header-icon-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </div>
        <div class="header-admin">
          <span>管理员</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </div>
    </header>

    <div class="hr-container">
      <!-- 侧边导航 -->
      <aside class="hr-sidebar">
        <div class="menu-list">
          <div
            v-for="item in menuItems"
            :key="item.key"
            class="menu-item"
            :class="[{ active: selectedMenu === item.key }]"
            role="button"
            tabindex="0"
            @click="selectedMenu = item.key"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="menu-icon" v-html="sanitizeRichTextHtml(item.icon)"></div>
            <span class="menu-text">{{ item.label }}</span>
          </div>
        </div>
      </aside>

      <!-- 主内容区 -->
      <main class="hr-content">
        <!-- 数据控制台 -->
        <div v-if="selectedMenu === 'dashboard'" class="dashboard">
          <div class="page-header">
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
              </svg>
              数据控制台
            </h2>
          </div>

          <!-- 核心指标 -->
          <div class="stat-grid-4">
            <div class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #165dff 0%, #4080ff 100%)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ employees.length }}</div>
                <div class="stat-label">员工总数</div>
                <div class="stat-trend up">+12% 本月</div>
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #18a058 0%, #36ad6a 100%)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ activeEmployeeCount }}</div>
                <div class="stat-label">在职员工</div>
                <div class="stat-trend up">+5% 本月</div>
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #722ed1 0%, #9254de 100%)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ validContractCount }}</div>
                <div class="stat-label">有效合同</div>
                <div class="stat-trend neutral">本月无变动</div>
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-icon" style="background: linear-gradient(135deg, #f0a020 0%, #f5b956 100%)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                  <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
              </div>
              <div class="stat-info">
                <div class="stat-value">¥850K</div>
                <div class="stat-label">本月薪资总额</div>
                <div class="stat-trend down">-3% vs上月</div>
              </div>
            </div>
          </div>

          <!-- 快捷统计 -->
          <div class="section">
            <h3 class="section-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              今日概况
            </h3>
            <div class="mini-stat-grid">
              <div class="mini-stat">
                <div class="mini-value">{{ attendanceRate }}%</div>
                <div class="mini-label">考勤率</div>
              </div>
              <div class="mini-stat">
                <div class="mini-value">{{ pendingLeaveCount }}</div>
                <div class="mini-label">待审批请假</div>
              </div>
              <div class="mini-stat">
                <div class="mini-value">{{ pendingOvertimeCount }}</div>
                <div class="mini-label">待审批加班</div>
              </div>
              <div class="mini-stat">
                <div class="mini-value">{{ pendingResignationCount }}</div>
                <div class="mini-label">待审批离职</div>
              </div>
              <div class="mini-stat">
                <div class="mini-value">{{ expiringContractCount }}</div>
                <div class="mini-label">合同到期预警</div>
              </div>
              <div class="mini-stat">
                <div class="mini-value">{{ recruitingPositionCount }}</div>
                <div class="mini-label">招聘中职位</div>
              </div>
            </div>
          </div>

          <!-- 图表区域 -->
          <div class="section">
            <h3 class="section-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                <path d="M22 12A10 10 0 0 0 12 2v10z" />
              </svg>
              分布统计
            </h3>
            <div class="chart-grid-2">
              <div class="chart-card">
                <div class="chart-title">员工部门分布</div>
                <div class="pie-wrapper">
                  <div class="pie-chart">
                    <div class="pie-seg" style="--p: 40; --c: #165dff"></div>
                    <div class="pie-seg" style="--p: 30; --c: #18a058; --o: 40"></div>
                    <div class="pie-seg" style="--p: 20; --c: #f0a020; --o: 70"></div>
                    <div class="pie-seg" style="--p: 10; --c: #722ed1; --o: 90"></div>
                  </div>
                </div>
                <div class="chart-legend">
                  <div class="leg-item">
                    <span class="leg-dot" style="background: #165dff"></span>
                    技术部 (40%)
                  </div>
                  <div class="leg-item">
                    <span class="leg-dot" style="background: #18a058"></span>
                    市场部 (30%)
                  </div>
                  <div class="leg-item">
                    <span class="leg-dot" style="background: #f0a020"></span>
                    人力资源部 (20%)
                  </div>
                  <div class="leg-item">
                    <span class="leg-dot" style="background: #722ed1"></span>
                    其他 (10%)
                  </div>
                </div>
              </div>
              <div class="chart-card">
                <div class="chart-title">合同类型分布</div>
                <div class="pie-wrapper">
                  <div class="pie-chart">
                    <div class="pie-seg" style="--p: 50; --c: #165dff"></div>
                    <div class="pie-seg" style="--p: 30; --c: #18a058; --o: 50"></div>
                    <div class="pie-seg" style="--p: 20; --c: #f0a020; --o: 80"></div>
                  </div>
                </div>
                <div class="chart-legend">
                  <div class="leg-item">
                    <span class="leg-dot" style="background: #165dff"></span>
                    劳动合同 (50%)
                  </div>
                  <div class="leg-item">
                    <span class="leg-dot" style="background: #18a058"></span>
                    实习协议 (30%)
                  </div>
                  <div class="leg-item">
                    <span class="leg-dot" style="background: #f0a020"></span>
                    劳务合同 (20%)
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 考勤趋势 -->
          <div class="section">
            <h3 class="section-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              本月考勤趋势
            </h3>
            <div class="bar-chart">
              <div class="bar-item">
                <div class="bar" style="height: 85%; background: #18a058"></div>
                <div class="bar-label">周一</div>
              </div>
              <div class="bar-item">
                <div class="bar" style="height: 92%; background: #18a058"></div>
                <div class="bar-label">周二</div>
              </div>
              <div class="bar-item">
                <div class="bar" style="height: 78%; background: #f0a020"></div>
                <div class="bar-label">周三</div>
              </div>
              <div class="bar-item">
                <div class="bar" style="height: 95%; background: #18a058"></div>
                <div class="bar-label">周四</div>
              </div>
              <div class="bar-item">
                <div class="bar" style="height: 88%; background: #18a058"></div>
                <div class="bar-label">周五</div>
              </div>
            </div>
            <div class="chart-summary">
              <span class="sum-item">
                <span class="dot" style="background: #18a058"></span>
                正常
              </span>
              <span class="sum-item">
                <span class="dot" style="background: #f0a020"></span>
                异常
              </span>
            </div>
          </div>

          <!-- 薪资构成 -->
          <div class="section">
            <h3 class="section-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                <line x1="1" y1="10" x2="23" y2="10" />
              </svg>
              薪资构成分析
            </h3>
            <div class="hbar-chart">
              <div class="hbar-row">
                <span class="hbar-label">基本工资</span>
                <div class="hbar-bar"><div class="hbar-fill" style="width: 60%; background: #165dff"></div></div>
                <span class="hbar-val">¥18,000</span>
              </div>
              <div class="hbar-row">
                <span class="hbar-label">绩效工资</span>
                <div class="hbar-bar"><div class="hbar-fill" style="width: 25%; background: #18a058"></div></div>
                <span class="hbar-val">¥7,500</span>
              </div>
              <div class="hbar-row">
                <span class="hbar-label">加班费</span>
                <div class="hbar-bar"><div class="hbar-fill" style="width: 8%; background: #f0a020"></div></div>
                <span class="hbar-val">¥2,400</span>
              </div>
              <div class="hbar-row">
                <span class="hbar-label">奖金</span>
                <div class="hbar-bar"><div class="hbar-fill" style="width: 5%; background: #722ed1"></div></div>
                <span class="hbar-val">¥1,500</span>
              </div>
              <div class="hbar-row">
                <span class="hbar-label">社保公积金</span>
                <div class="hbar-bar"><div class="hbar-fill" style="width: 15%; background: #d03050"></div></div>
                <span class="hbar-val">-¥4,500</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 员工管理 -->
        <div v-if="selectedMenu === 'employees'" class="employees">
          <div class="page-header">
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              员工管理
            </h2>
            <div class="page-actions">
              <button class="btn btn-primary">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                新增
              </button>
            </div>
          </div>

          <div class="emp-stats">
            <div class="emp-stat">
              <span class="emp-stat-num" style="color: #165dff">{{ employees.length }}</span>
              <span class="emp-stat-label">总员工数</span>
            </div>
            <div class="emp-stat">
              <span class="emp-stat-num" style="color: #18a058">{{ activeEmployeeCount }}</span>
              <span class="emp-stat-label">在职</span>
            </div>
            <div class="emp-stat">
              <span class="emp-stat-num" style="color: #f0a020">{{ trialEmployeeCount }}</span>
              <span class="emp-stat-label">试用期</span>
            </div>
            <div class="emp-stat">
              <span class="emp-stat-num" style="color: #d03050">{{ leftEmployeeCount }}</span>
              <span class="emp-stat-label">离职</span>
            </div>
          </div>

          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>姓名</th>
                  <th>工号</th>
                  <th>类型</th>
                  <th>部门</th>
                  <th>职位</th>
                  <th>性别</th>
                  <th>入职日期</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="emp in employees" :key="emp.id">
                  <td class="emp-name">{{ emp.name }}</td>
                  <td>{{ emp.employeeId }}</td>
                  <td>
                    <span class="tag" :class="['tag-' + getTypeTag(emp)]">{{ emp.employeeType || '全职' }}</span>
                  </td>
                  <td>{{ getDeptName(emp.departmentId) }}</td>
                  <td>{{ getPosName(emp.positionId) }}</td>
                  <td>{{ emp.gender }}</td>
                  <td>{{ emp.hireDate }}</td>
                  <td>
                    <span class="tag" :class="['status-' + getStatusTag(emp.status)]">{{ emp.status }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 考勤管理 -->
        <div v-if="selectedMenu === 'attendance'" class="attendance">
          <div class="page-header">
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              考勤管理
            </h2>
          </div>

          <div class="attendance-summary">
            <div class="att-card">
              <div class="att-value" style="color: #18a058">{{ attendanceRate }}%</div>
              <div class="att-label">今日考勤率</div>
            </div>
            <div class="att-card">
              <div class="att-value" style="color: #165dff">{{ normalAttendanceCount }}</div>
              <div class="att-label">正常</div>
            </div>
            <div class="att-card">
              <div class="att-value" style="color: #f0a020">{{ lateAttendanceCount }}</div>
              <div class="att-label">迟到</div>
            </div>
            <div class="att-card">
              <div class="att-value" style="color: #d03050">{{ absentAttendanceCount }}</div>
              <div class="att-label">缺勤</div>
            </div>
          </div>

          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>姓名</th>
                  <th>部门</th>
                  <th>上班打卡</th>
                  <th>下班打卡</th>
                  <th>状态</th>
                  <th>备注</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="att in attendances" :key="att.id">
                  <td>{{ att.date }}</td>
                  <td class="emp-name">{{ getEmpName(att.employeeId) }}</td>
                  <td>{{ getDeptName(getEmpDept(att.employeeId)) }}</td>
                  <td>{{ att.checkIn }}</td>
                  <td>{{ att.checkOut }}</td>
                  <td>
                    <span class="tag" :class="['status-' + getStatusTag(att.status)]">{{ att.status }}</span>
                  </td>
                  <td class="text-muted">{{ att.note || '-' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 薪资管理 -->
        <div v-if="selectedMenu === 'salary'" class="salary">
          <div class="page-header">
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                <line x1="1" y1="10" x2="23" y2="10" />
              </svg>
              薪资管理
            </h2>
          </div>

          <div class="salary-summary">
            <div class="sal-card">
              <div class="sal-label">本月薪资总额</div>
              <div class="sal-value">¥850,000</div>
              <div class="sal-compare">较上月 -3%</div>
            </div>
            <div class="sal-card">
              <div class="sal-label">人均薪资</div>
              <div class="sal-value">¥21,250</div>
              <div class="sal-compare">较上月 +2%</div>
            </div>
            <div class="sal-card">
              <div class="sal-label">最高薪资</div>
              <div class="sal-value">¥45,000</div>
              <div class="sal-compare">技术部-张工</div>
            </div>
            <div class="sal-card">
              <div class="sal-label">最低薪资</div>
              <div class="sal-value">¥8,000</div>
              <div class="sal-compare">试用期-王五</div>
            </div>
          </div>

          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>姓名</th>
                  <th>部门</th>
                  <th>基本工资</th>
                  <th>绩效工资</th>
                  <th>奖金</th>
                  <th>扣除</th>
                  <th>实发</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="sal in salaries" :key="sal.id">
                  <td class="emp-name">{{ getEmpName(sal.employeeId) }}</td>
                  <td>{{ getDeptName(getEmpDept(sal.employeeId)) }}</td>
                  <td>¥{{ formatNumber(sal.basicSalary) }}</td>
                  <td>¥{{ formatNumber(sal.performanceSalary) }}</td>
                  <td style="color: #18a058">+¥{{ formatNumber(sal.bonus) }}</td>
                  <td style="color: #d03050">-¥{{ formatNumber(sal.deduction) }}</td>
                  <td style="color: #165dff; font-weight: 600">
                    ¥{{ formatNumber(sal.basicSalary + sal.performanceSalary + sal.bonus - sal.deduction) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 招聘管理 -->
        <div v-if="selectedMenu === 'recruitment'" class="recruitment">
          <div class="page-header">
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
              招聘管理
            </h2>
          </div>

          <div class="recruit-summary">
            <div v-for="rec in recruitments" :key="rec.id" class="rec-card">
              <div class="rec-header">
                <span class="rec-title">{{ rec.position }}</span>
                <span class="tag" :class="['status-' + getStatusTag(rec.status)]">{{ rec.status }}</span>
              </div>
              <div class="rec-info">
                <span>{{ rec.department }}</span>
                <span>{{ rec.salary }}</span>
                <span>{{ rec.count }}人</span>
              </div>
              <div class="rec-progress">
                <div class="rec-progress-label">
                  <span>简历筛选</span>
                  <span>{{ rec.screening }}/{{ rec.resumes }}</span>
                </div>
                <div class="rec-bar">
                  <div class="rec-fill" :style="{ width: (rec.screening / rec.resumes) * 100 + '%' }"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 合同管理 -->
        <div v-if="selectedMenu === 'contract'" class="contract">
          <div class="page-header">
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              合同管理
            </h2>
          </div>

          <div class="contract-stats">
            <div class="ct-stat">
              <span class="ct-num" style="color: #18a058">{{ validContractCount }}</span>
              <span class="ct-label">有效合同</span>
            </div>
            <div class="ct-stat">
              <span class="ct-num" style="color: #f0a020">{{ expiringContractCount }}</span>
              <span class="ct-label">即将到期</span>
            </div>
            <div class="ct-stat">
              <span class="ct-num" style="color: #d03050">{{ expiredContractCount }}</span>
              <span class="ct-label">已过期</span>
            </div>
            <div class="ct-stat">
              <span class="ct-num" style="color: #722ed1">{{ pendingReviewContractCount }}</span>
              <span class="ct-label">待审核</span>
            </div>
          </div>

          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>员工</th>
                  <th>合同类型</th>
                  <th>合同期限</th>
                  <th>签订日期</th>
                  <th>到期日期</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ct in contracts" :key="ct.id">
                  <td class="emp-name">{{ ct.employeeName }}</td>
                  <td>{{ ct.type }}</td>
                  <td>{{ ct.period }}</td>
                  <td>{{ ct.signDate }}</td>
                  <td>{{ ct.expireDate }}</td>
                  <td>
                    <span class="tag" :class="['status-' + getStatusTag(ct.status)]">{{ ct.status }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 培训管理 -->
        <div v-if="selectedMenu === 'training'" class="training">
          <div class="page-header">
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
              培训管理
            </h2>
          </div>

          <div class="training-list">
            <div v-for="t in trainings" :key="t.id" class="train-card">
              <div class="train-type">{{ t.type }}</div>
              <div class="train-name">{{ t.name }}</div>
              <div class="train-date">{{ t.startDate }} 至 {{ t.endDate }}</div>
              <div class="train-desc">{{ t.description }}</div>
            </div>
          </div>
        </div>

        <!-- 其他模块 - 统一占位视图 -->
        <div v-if="showOtherModules" class="other-module">
          <div class="page-header">
            <h2>
              <div class="page-icon" v-html="sanitizeRichTextHtml(getCurrentMenuIcon())"></div>
              {{ getCurrentMenuLabel() }}
            </h2>
          </div>
          <div class="placeholder-view">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <line x1="3" y1="9" x2="21" y2="9" />
              <line x1="9" y1="21" x2="9" y2="9" />
            </svg>
            <p>{{ getCurrentMenuLabel() }}模块</p>
            <span>功能开发中...</span>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
.hr-management {
  width: 100%;
  min-height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  background: var(--fill-3, rgb(240, 241, 245));
  display: flex;
  flex-direction: column;
}

/* 头部 */
.hr-header {
  background: linear-gradient(135deg, #722ed1 0%, #9254de 100%);
  color: #fff;
  padding: 0 24px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(114, 46, 209, 0.3);
}
.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.header-logo {
  width: 36px;
  height: 36px;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
}
.header-logo svg {
  width: 20px;
  height: 20px;
  color: #fff;
}
.header-title h1 {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
}
.header-title span {
  font-size: 11px;
  opacity: 0.75;
  letter-spacing: 0.5px;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}
.header-icon-btn {
  width: 36px;
  height: 36px;
  background: rgba(255, 255, 255, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
}
.header-icon-btn:hover {
  background: rgba(255, 255, 255, 0.25);
}
.header-icon-btn svg {
  width: 18px;
  height: 18px;
  color: #fff;
}
.header-admin {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  background: rgba(255, 255, 255, 0.15);
  padding: 6px 12px;
  cursor: pointer;
  transition: background 0.2s;
}
.header-admin:hover {
  background: rgba(255, 255, 255, 0.25);
}
.header-admin svg {
  width: 14px;
  height: 14px;
}

/* 容器 */
.hr-container {
  display: flex;
  flex: 1;
  overflow: hidden;
}

/* 侧边栏 */
.hr-sidebar {
  width: 200px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-right: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  overflow-y: auto;
  flex-shrink: 0;
}
.menu-list {
  padding: 8px 0;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  cursor: pointer;
  transition: all 0.2s;
  color: #595959;
  font-size: 13px;
  border-left: 3px solid transparent;
}
.menu-item:hover {
  background: #f5f0ff;
  color: #722ed1;
}
.menu-item.active {
  background: #f5f0ff;
  color: #722ed1;
  border-left-color: #722ed1;
  font-weight: 500;
}
.menu-icon {
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.menu-icon :deep(svg) {
  width: 18px;
  height: 18px;
}
.menu-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 内容区 */
.hr-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
.page-header h2 {
  font-size: 18px;
  font-weight: 600;
  color: #262626;
  display: flex;
  align-items: center;
  gap: 8px;
}
.page-icon {
  display: flex;
  align-items: center;
}
.page-icon :deep(svg) {
  width: 20px;
  height: 20px;
}
.page-actions {
  display: flex;
  gap: 10px;
}

/* 按钮 */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}
.btn svg {
  flex-shrink: 0;
}
.btn-primary {
  background: linear-gradient(135deg, #722ed1 0%, #9254de 100%);
  color: #fff;
}
.btn-primary:hover {
  background: linear-gradient(135deg, #9254de 0%, #722ed1 100%);
  box-shadow: 0 4px 12px rgba(114, 46, 209, 0.35);
}

/* 数据控制台 */
.stat-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}
.stat-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  transition: box-shadow 0.2s;
}
.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.stat-icon {
  width: 52px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}
.stat-icon svg {
  color: #fff;
}
.stat-info {
  flex: 1;
  min-width: 0;
}
.stat-value {
  font-size: 26px;
  font-weight: 700;
  color: #262626;
  line-height: 1.2;
}
.stat-label {
  font-size: 13px;
  color: #8c8c8c;
  margin-top: 2px;
}
.stat-trend {
  font-size: 12px;
  margin-top: 4px;
  font-weight: 500;
}
.stat-trend.up {
  color: #18a058;
}
.stat-trend.down {
  color: #d03050;
}
.stat-trend.neutral {
  color: #8c8c8c;
}

/* 快捷统计 */
.mini-stat-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px;
}
.mini-stat {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 14px 12px;
  text-align: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
.mini-value {
  font-size: 22px;
  font-weight: 700;
  color: #262626;
}
.mini-label {
  font-size: 12px;
  color: #8c8c8c;
  margin-top: 4px;
}

/* 图表区域 */
.section {
  margin-bottom: 20px;
}
.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #262626;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.chart-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}
.chart-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.chart-title {
  font-size: 13px;
  font-weight: 600;
  color: #595959;
  margin-bottom: 12px;
}
.pie-wrapper {
  display: flex;
  justify-content: center;
  margin-bottom: 12px;
}
.pie-chart {
  width: 100px;
  height: 100px;
  border-radius: 50%;
  position: relative;
  background: var(--fill-3, rgb(240, 241, 245));
}
.pie-seg {
  position: absolute;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: conic-gradient(
    var(--c) var(--p),
    #f0f0f0 var(--p),
    #f0f0f0 calc(var(--p) + var(--o)),
    var(--c) calc(var(--p) + var(--o)),
    var(--c) calc(var(--p) + var(--o) + var(--p))
  );
}
.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.leg-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #595959;
}
.leg-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* 柱状图 */
.bar-chart {
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  height: 120px;
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.bar-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex: 1;
}
.bar {
  width: 36px;
  min-height: 4px;
}
.bar-label {
  font-size: 11px;
  color: #8c8c8c;
}
.chart-summary {
  display: flex;
  gap: 16px;
  margin-top: 10px;
}
.sum-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #595959;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

/* 薪资横向条形图 */
.hbar-chart {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.hbar-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.hbar-row:last-child {
  margin-bottom: 0;
}
.hbar-label {
  width: 80px;
  font-size: 13px;
  color: #595959;
  text-align: right;
  flex-shrink: 0;
}
.hbar-bar {
  flex: 1;
  height: 16px;
  background: var(--fill-3, rgb(240, 241, 245));
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  transition: width 0.3s;
}
.hbar-val {
  width: 80px;
  font-size: 13px;
  font-weight: 600;
  color: #262626;
  flex-shrink: 0;
}

/* 员工管理 */
.emp-stats {
  display: flex;
  gap: 20px;
  margin-bottom: 16px;
}
.emp-stat {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 12px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
.emp-stat-num {
  font-size: 24px;
  font-weight: 700;
}
.emp-stat-label {
  font-size: 12px;
  color: #8c8c8c;
  margin-top: 2px;
}

/* 表格 */
.table-wrapper {
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  overflow: hidden;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
}
.data-table thead {
  background: var(--fill-2, rgb(247, 248, 250));
}
.data-table th {
  padding: 12px 16px;
  font-size: 12px;
  font-weight: 600;
  color: #595959;
  text-align: left;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  white-space: nowrap;
}
.data-table td {
  padding: 12px 16px;
  font-size: 13px;
  color: #262626;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.data-table tbody tr:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.data-table tbody tr:last-child td {
  border-bottom: none;
}
.emp-name {
  font-weight: 500;
  color: #262626;
}
.text-muted {
  color: #8c8c8c;
}

/* 标签 */
.tag {
  display: inline-block;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}
.tag-success,
.status-success {
  background: #f6ffed;
  color: #52c41a;
}
.tag-warning,
.status-warning {
  background: #fffbe6;
  color: #faad14;
}
.tag-danger,
.status-danger {
  background: #fff2f0;
  color: #ff4d4f;
}
.tag-info,
.status-info {
  background: #f0f5ff;
  color: #1890ff;
}
.tag-default {
  background: #f5f5f5;
  color: #595959;
}

/* 考勤 */
.attendance-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}
.att-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  text-align: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.att-value {
  font-size: 28px;
  font-weight: 700;
}
.att-label {
  font-size: 13px;
  color: #8c8c8c;
  margin-top: 4px;
}

/* 薪资 */
.salary-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}
.sal-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.sal-label {
  font-size: 12px;
  color: #8c8c8c;
  margin-bottom: 8px;
}
.sal-value {
  font-size: 22px;
  font-weight: 700;
  color: #262626;
}
.sal-compare {
  font-size: 12px;
  color: #8c8c8c;
  margin-top: 4px;
}

/* 招聘 */
.recruit-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.rec-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.rec-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.rec-title {
  font-size: 14px;
  font-weight: 600;
  color: #262626;
}
.rec-info {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #8c8c8c;
  margin-bottom: 12px;
}
.rec-progress-label {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #8c8c8c;
  margin-bottom: 6px;
}
.rec-bar {
  height: 6px;
  background: var(--fill-3, rgb(240, 241, 245));
  overflow: hidden;
}
.rec-fill {
  height: 100%;
  background: linear-gradient(90deg, #722ed1, #9254de);
}

/* 合同 */
.contract-stats {
  display: flex;
  gap: 20px;
  margin-bottom: 16px;
}
.ct-stat {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 12px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
.ct-num {
  font-size: 24px;
  font-weight: 700;
}
.ct-label {
  font-size: 12px;
  color: #8c8c8c;
  margin-top: 2px;
}

/* 培训 */
.training-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.train-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.train-type {
  font-size: 11px;
  color: #fff;
  background: linear-gradient(135deg, #722ed1, #9254de);
  padding: 3px 10px;
  display: inline-block;
  margin-bottom: 8px;
}
.train-name {
  font-size: 14px;
  font-weight: 600;
  color: #262626;
  margin-bottom: 6px;
}
.train-date {
  font-size: 12px;
  color: #8c8c8c;
  margin-bottom: 6px;
}
.train-desc {
  font-size: 12px;
  color: #595959;
  line-height: 1.5;
}

/* 占位视图 */
.other-module .placeholder-view {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 60px;
  text-align: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  color: #8c8c8c;
}
.other-module .placeholder-view svg {
  margin-bottom: 16px;
  opacity: 0.4;
}
.other-module .placeholder-view p {
  font-size: 16px;
  font-weight: 600;
  color: #595959;
  margin-bottom: 4px;
}
.other-module .placeholder-view span {
  font-size: 13px;
  color: #8c8c8c;
}
</style>
