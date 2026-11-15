<script setup lang="ts">
// 20261115-chenweihua：考试外壳左侧导航（品牌区 + 分组导航 + 待办徽标 + 演示页脚）。
// 依赖：demo/store(db/canAccess/currentRole/resetDemo)、demo/mode。被依赖：exam-shell。
// 约束：菜单按角色矩阵收敛；徽标取数据层实时口径；仅演示态显示重置入口。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { EXAM_ROLE_LABEL } from '@/types/api/exam';
import { canAccess, currentRole, db, resetDemo } from '../demo/store';
import { demoMode } from '../demo/mode';

interface NavItem {
  key: string;
  path: string;
  label: string;
  icon: string;
  badge?: number;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const route = useRoute();
const router = useRouter();

const pendingReview = computed(() => db.questions.filter(q => q.status === 'pending').length);
const pendingGrading = computed(() => db.gradingTasks.filter(t => t.status === 'pending').length);
const pendingAppeal = computed(
  () => db.scores.filter(s => s.appeal && (s.appeal.status === 'pending' || s.appeal.status === 'reviewing')).length
);
const ongoingCount = computed(() => db.sessions.filter(s => s.status === 'ongoing').length);
const unpublished = computed(() => db.scores.filter(s => s.status === 'unpublished' && !s.disqualified).length);

const groups = computed<NavGroup[]>(() => {
  const all: NavGroup[] = [
    {
      title: '概览',
      items: [{ key: 'dashboard', path: '/exam/dashboard', label: '工作台', icon: 'grid' }]
    },
    {
      title: '考前准备',
      items: [
        { key: 'questions', path: '/exam/questions', label: '题库管理', icon: 'book', badge: pendingReview.value },
        { key: 'papers', path: '/exam/papers', label: '试卷管理', icon: 'file' },
        { key: 'exams', path: '/exam/exams', label: '考试管理', icon: 'calendar' },
        { key: 'candidates', path: '/exam/candidates', label: '考生管理', icon: 'users' }
      ]
    },
    {
      title: '考中与考后',
      items: [
        { key: 'monitor', path: '/exam/monitor', label: '监考中心', icon: 'eye', badge: ongoingCount.value },
        { key: 'grading', path: '/exam/grading', label: '阅卷中心', icon: 'pen', badge: pendingGrading.value },
        {
          key: 'scores',
          path: '/exam/scores',
          label: '成绩管理',
          icon: 'award',
          badge: pendingAppeal.value || unpublished.value
        },
        { key: 'analytics', path: '/exam/analytics', label: '统计分析', icon: 'chart' },
        { key: 'certificates', path: '/exam/certificates', label: '证书管理', icon: 'cert' }
      ]
    },
    {
      title: '考生视角',
      items: [
        { key: 'my-exams', path: '/exam/my-exams', label: '我的考试', icon: 'play' },
        { key: 'my-scores', path: '/exam/my-scores', label: '我的成绩', icon: 'award' },
        { key: 'my-certs', path: '/exam/my-certs', label: '我的证书', icon: 'cert' }
      ]
    },
    {
      title: '系统',
      items: [
        { key: 'settings', path: '/exam/settings', label: '考试设置', icon: 'gear' },
        { key: 'logs', path: '/exam/logs', label: '操作日志', icon: 'list' }
      ]
    }
  ];
  return all.map(g => ({ ...g, items: g.items.filter(it => canAccess(it.key)) })).filter(g => g.items.length > 0);
});

const isActive = (path: string): boolean => route.path === path || route.path.startsWith(`${path}/`);
function go(path: string): void {
  router.push(path);
}

const icons: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
  calendar: 'M8 2v4M16 2v4M3 8h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  users:
    'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  pen: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  award: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  cert: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12',
  play: 'M5 3l14 9-14 9V3z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'
};
</script>

<template>
  <aside class="ex-side">
    <div class="brand">
      <div class="brand-mark">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="rgb(var(--primary-color))" stroke-width="2">
          <path d="M22 10L12 5 2 10l10 5 10-5zM6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5M22 10v6" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>考试管理</strong>
        <span>Exam · 全生命周期</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="g in groups" :key="g.title" class="nav-group">
        <div class="nav-title">{{ g.title }}</div>
        <button
          v-for="it in g.items"
          :key="it.key"
          class="nav-item"
          :class="{ active: isActive(it.path) }"
          @click="go(it.path)"
        >
          <svg
            class="nav-ico"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="icons[it.icon]" />
          </svg>
          <span class="nav-label">{{ it.label }}</span>
          <span v-if="it.badge" class="nav-badge">{{ it.badge > 99 ? '99+' : it.badge }}</span>
        </button>
      </div>
    </nav>

    <div class="side-foot">
      <div class="role-line">当前视角：{{ EXAM_ROLE_LABEL[currentRole] }}</div>
      <button v-if="demoMode" class="reset-btn" @click="resetDemo">重置演示数据</button>
    </div>
  </aside>
</template>

<style scoped>
.ex-side {
  width: 216px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  margin-right: 12px;
  overflow: hidden;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--ex-primary-soft);
  display: grid;
  place-items: center;
  flex: 0 0 auto;
}
.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand-text strong {
  font-size: 14px;
  font-weight: 600;
  color: var(--ex-text);
}
.brand-text span {
  font-size: 11px;
  color: var(--ex-faint);
}
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}
.nav-group + .nav-group {
  margin-top: 8px;
}
.nav-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--ex-faint);
  padding: 6px 10px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ex-text-2);
  font-size: 13px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
  text-align: left;
}
.nav-item:hover {
  background: var(--ex-fill);
}
.nav-item.active {
  background: var(--ex-primary-soft);
  color: var(--ex-primary);
  font-weight: 500;
}
.nav-ico {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nav-badge {
  flex: 0 0 auto;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 4px;
  background: rgb(var(--error-color) / 0.12);
  color: rgb(var(--error-color));
  font-size: 11px;
  font-weight: 600;
  display: grid;
  place-items: center;
}
.side-foot {
  padding: 12px 16px;
  border-top: 1px solid var(--ex-border-soft);
}
.role-line {
  font-size: 11px;
  color: var(--ex-faint);
  margin-bottom: 8px;
}
.reset-btn {
  width: 100%;
  padding: 6px 0;
  border: 1px solid var(--ex-border);
  border-radius: 4px;
  background: transparent;
  color: var(--ex-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease;
}
.reset-btn:hover {
  border-color: var(--ex-primary);
  color: var(--ex-primary);
}
</style>
