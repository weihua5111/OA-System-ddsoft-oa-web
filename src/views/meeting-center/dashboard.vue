<script setup lang="ts">
// 20261218-chenweihua：会议中心工作台（行动优先布局 + 统计分析内嵌：KPI / 今日安排 / 待办 / 统计图表）。
// 依赖：demo/store、demo/data、demo/theme、McPage/McChart。被依赖：路由 meeting-center_dashboard。
// 约束：所有数值取 store 现有实体推导，不在页面另写死结果；原「统计分析」页已并入本页（路由 statistics 重定向至此）。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import McPage from './components/McPage.vue';
import McStatCard from './components/McStatCard.vue';
import McChart from './components/McChart.vue';
import McIcon from './components/McIcon.vue';
import { db, stats } from './demo/source';
import { TODAY } from './demo/data';
import {
  type TagType,
  meetingStatusColor,
  meetingStatusLabel,
  palette,
  taskStatusLabel,
  typeColor
} from './demo/theme';
import type { ChartDatum } from './demo/types';

defineOptions({ name: 'MeetingCenterDashboard' });

const router = useRouter();

const today = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
});

const todayMeetings = computed(() =>
  db.meetings.filter(m => m.date === TODAY && m.status !== 'cancelled').sort((a, b) => a.start.localeCompare(b.start))
);

const pendingTasks = computed(() =>
  db.meetings
    .flatMap(m => m.tasks.map(t => ({ ...t, meetingTitle: m.title })))
    .filter(t => t.status === 'todo' || t.status === 'doing')
    .sort((a, b) => a.due.localeCompare(b.due))
);

/* ---------- 统计分析（原 statistics.vue 内容，口径保持不变） ---------- */

const statusDist = computed<ChartDatum[]>(() => {
  const labels: Record<string, string> = {
    draft: '草稿',
    published: '已发布',
    ongoing: '进行中',
    completed: '已完成',
    archived: '已归档',
    cancelled: '已取消'
  };
  const colors: Record<string, string> = {
    draft: palette.amber,
    published: palette.blue,
    ongoing: palette.green,
    completed: palette.teal,
    archived: palette.violet,
    cancelled: palette.red
  };
  return ['draft', 'published', 'ongoing', 'completed', 'archived', 'cancelled']
    .map(k => ({
      label: labels[k],
      value: db.meetings.filter(m => m.status === k).length,
      color: colors[k]
    }))
    .filter(d => d.value > 0);
});

const typeDist = computed<ChartDatum[]>(() => {
  const map = new Map<string, number>();
  db.meetings.forEach(m => map.set(m.type, (map.get(m.type) || 0) + 1));
  return [...map.entries()].map(([label, value]) => ({ label, value, color: typeColor[label] || palette.teal }));
});

/** 会议室预定热度：全部有效预定（不含已取消/已释放） */
const roomUtilization = computed<ChartDatum[]>(() =>
  db.rooms
    .filter(r => r.status === 'enabled')
    .map(r => ({
      label: r.name,
      value: db.reservations.filter(v => v.roomId === r.id && v.status !== 'cancelled' && v.status !== 'released')
        .length,
      color: palette.blue
    }))
);

/** 今日会议室占用：仅统计今日有效预定 */
const roomLoad = computed<ChartDatum[]>(() =>
  db.rooms
    .filter(r => r.status === 'enabled')
    .slice(0, 6)
    .map(r => ({
      label: r.name,
      value: db.reservations.filter(v => v.roomId === r.id && v.date === TODAY && v.status !== 'cancelled').length,
      color: palette.teal
    }))
);

const deptTasks = computed<ChartDatum[]>(() => {
  const map = new Map<string, number>();
  db.meetings
    .flatMap(m => m.tasks)
    .forEach(t => {
      if (t.dept) map.set(t.dept, (map.get(t.dept) || 0) + 1);
    });
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value]) => ({ label, value, color: palette.teal }));
});

const taskTotal = computed(() => db.meetings.flatMap(m => m.tasks).length);
const closeRate = computed(() => {
  if (!taskTotal.value) return 0;
  const done = db.meetings.flatMap(m => m.tasks).filter(t => t.status === 'done').length;
  return Math.round((done / taskTotal.value) * 100);
});

function go(path: string): void {
  router.push(path);
}
function goDetail(id: string): void {
  router.push(`/meeting-center/detail/${id}`);
}

function tagType(map: Record<string, TagType>, key: string): TagType {
  return map[key] || 'default';
}
</script>

<template>
  <McPage title="工作台" :desc="`今天是${today}；今日安排、待办与统计分析一屏总览，点条目直达详情`">
    <template #actions>
      <NButton size="small" @click="go('/meeting-center/reservation')">预定会议室</NButton>
      <NButton size="small" type="primary" @click="go('/meeting-center/meeting')">会议管理</NButton>
    </template>

    <div class="kpi-grid">
      <McStatCard
        icon="calendar"
        tone="primary"
        label="今日会议"
        :value="stats.today"
        :sub="`进行中 ${stats.ongoing} 场 · 累计 ${stats.total} 场`"
      />
      <McStatCard
        icon="room"
        tone="success"
        label="可用会议室"
        :value="stats.roomsEnabled"
        :sub="`共 ${stats.rooms} 间 · 今日占用 ${stats.todayReservations}`"
      />
      <McStatCard
        icon="check"
        tone="warning"
        label="待办任务"
        :value="stats.pendingTasks"
        :sub="`逾期 ${stats.overdueTasks} 项`"
      />
      <McStatCard
        icon="signin"
        tone="info"
        label="累计签到"
        :value="stats.signins"
        :sub="`已完成会议 ${stats.completed} 场`"
      />
      <McStatCard
        icon="chart"
        tone="primary"
        label="任务闭环率"
        :value="`${closeRate}%`"
        :sub="`共交办 ${taskTotal} 项`"
      />
    </div>

    <div class="dash-grid">
      <div class="dash-main">
        <section class="mc-panel">
          <div class="mc-panel-head">
            <h3 class="mc-panel-title">统计分析</h3>
            <span class="mc-panel-extra">口径均来自当前演示实体；任务闭环率 = 已完成 / 全部交办任务</span>
          </div>
          <div class="panel-body stats-grid">
            <div class="stat-card">
              <div class="stat-head">
                <strong>会议状态分布</strong>
                <span>按会议数</span>
              </div>
              <McChart type="donut" :data="statusDist" :height="200" />
            </div>
            <div class="stat-card">
              <div class="stat-head">
                <strong>会议类型分布</strong>
                <span>按会议数</span>
              </div>
              <McChart type="donut" :data="typeDist" :height="200" />
            </div>
            <div class="stat-card">
              <div class="stat-head">
                <strong>会议室预定热度</strong>
                <span>按有效预定量</span>
              </div>
              <McChart type="bars" :data="roomUtilization" :height="220" unit=" 笔" />
            </div>
            <div class="stat-card">
              <div class="stat-head">
                <strong>部门任务分布</strong>
                <span>按任务数 Top 6</span>
              </div>
              <McChart type="bars" :data="deptTasks" :height="220" unit=" 项" />
            </div>
            <div class="stat-card span-2">
              <div class="stat-head">
                <strong>今日会议室占用</strong>
                <span>{{ TODAY }} · 按预定笔数</span>
              </div>
              <McChart type="bars" :data="roomLoad" :height="180" unit=" 场" />
            </div>
          </div>
        </section>
      </div>

      <aside class="dash-side">
        <section class="mc-panel">
          <div class="mc-panel-head">
            <h3 class="mc-panel-title">今日会议安排</h3>
            <span class="mc-panel-extra">{{ TODAY }} · 按开始时间排序</span>
          </div>
          <div class="panel-body">
            <div v-if="!todayMeetings.length" class="empty">今日暂无会议安排</div>
            <div v-for="m in todayMeetings" :key="m.id" class="meeting-row" @click="goDetail(m.id)">
              <div class="time-col">
                <strong>{{ m.start }}</strong>
                <span>{{ m.end }}</span>
              </div>
              <div class="meeting-main">
                <div class="meeting-title">
                  <span class="mc-link">{{ m.title }}</span>
                  <NTag size="small" :type="tagType(meetingStatusColor, m.status)" :bordered="false">
                    {{ meetingStatusLabel[m.status] }}
                  </NTag>
                </div>
                <div class="meeting-meta mc-muted">
                  {{ db.rooms.find(r => r.id === m.roomId)?.name || '待定会议室' }} · 主持 {{ m.host }} ·
                  {{ m.participants.length }} 人
                </div>
              </div>
              <div class="meeting-act">
                <NButton size="tiny" tertiary @click.stop="go(`/meeting-center/execute?meetingId=${m.id}`)">
                  执行
                </NButton>
              </div>
            </div>
          </div>
        </section>

        <section class="mc-panel">
          <div class="mc-panel-head">
            <h3 class="mc-panel-title">待办与临期</h3>
            <span class="mc-panel-extra">按截止日</span>
          </div>
          <div class="panel-body">
            <div v-if="!pendingTasks.length" class="empty">暂无待办任务</div>
            <div v-for="t in pendingTasks.slice(0, 6)" :key="t.id" class="task-row" @click="goDetail(t.meetingId)">
              <div class="task-title mc-link">{{ t.title }}</div>
              <div class="task-meta">
                <span class="mc-muted">{{ t.assignee }} · {{ taskStatusLabel[t.status] }}</span>
                <span :class="{ overdue: t.due < TODAY }">{{ t.due }}</span>
              </div>
            </div>
          </div>
        </section>

        <section class="mc-panel">
          <div class="mc-panel-head">
            <h3 class="mc-panel-title">快捷入口</h3>
            <span class="mc-panel-extra">常用功能直达</span>
          </div>
          <div class="panel-body quick">
            <button type="button" class="quick-tile tone-primary" @click="go('/meeting-center/room')">
              <span class="quick-icon"><McIcon name="room" :size="18" /></span>
              <span class="quick-body">
                <strong>会议室台账</strong>
                <em>会议室与图库维护</em>
              </span>
              <span class="quick-arrow">→</span>
            </button>
            <button type="button" class="quick-tile tone-info" @click="go('/meeting-center/execute')">
              <span class="quick-icon"><McIcon name="signin" :size="18" /></span>
              <span class="quick-body">
                <strong>会议执行 / 签到</strong>
                <em>进行中会议与扫码签到</em>
              </span>
              <span class="quick-arrow">→</span>
            </button>
            <button type="button" class="quick-tile tone-warning" @click="go('/meeting-center/task')">
              <span class="quick-icon"><McIcon name="check" :size="18" /></span>
              <span class="quick-body">
                <strong>任务闭环</strong>
                <em>交办任务跟踪与催办</em>
              </span>
              <span class="quick-arrow">→</span>
            </button>
            <button type="button" class="quick-tile tone-success" @click="go('/meeting-center/archive')">
              <span class="quick-icon"><McIcon name="archive" :size="18" /></span>
              <span class="quick-body">
                <strong>归档检索</strong>
                <em>历史会议与纪要查询</em>
              </span>
              <span class="quick-arrow">→</span>
            </button>
          </div>
        </section>
      </aside>
    </div>
  </McPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}
.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 12px;
}
.dash-main,
.dash-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.panel-body {
  padding: 12px 16px 16px;
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.stat-card {
  min-width: 0;
  padding: 12px 14px 10px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 10px;
  background: var(--mc-hover);
}
.stat-card.span-2 {
  grid-column: span 2;
}
.stat-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.stat-head strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--mc-text);
}
.stat-head span {
  font-size: 11px;
  color: var(--mc-faint);
}
.empty {
  padding: 28px 0;
  text-align: center;
  font-size: 12px;
  color: var(--mc-faint);
}
.meeting-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-bottom: 1px solid var(--mc-border-soft);
  cursor: pointer;
}
.meeting-row:last-child {
  border-bottom: 0;
}
.time-col {
  display: flex;
  flex: 0 0 48px;
  flex-direction: column;
  align-items: flex-start;
}
.time-col strong {
  font-size: 14px;
  color: var(--mc-text);
}
.time-col span {
  font-size: 11px;
  color: var(--mc-faint);
}
.meeting-main {
  flex: 1;
  min-width: 0;
}
.meeting-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.meeting-meta {
  font-size: 12px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.meeting-act {
  flex: 0 0 auto;
}
.task-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--mc-border-soft);
  cursor: pointer;
}
.task-row:last-child {
  border-bottom: 0;
}
.task-title {
  font-size: 13px;
  margin-bottom: 4px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.task-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--mc-muted);
}
.overdue {
  color: var(--mc-error);
}
.quick {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.quick-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 10px;
  background: linear-gradient(135deg, var(--tone-soft), transparent 72%), var(--mc-surface);
  color: var(--mc-text);
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease,
    border-color 0.16s ease;
}
.quick-tile::after {
  content: '';
  position: absolute;
  top: -20px;
  right: -20px;
  width: 62px;
  height: 62px;
  border-radius: 50%;
  background: var(--tone-soft);
  pointer-events: none;
}
.quick-tile:hover {
  transform: translateY(-2px);
  border-color: var(--tone-border);
  box-shadow: 0 6px 16px rgb(var(--base-text-color) / 0.08);
}
.quick-tile:active {
  transform: translateY(0);
}
.quick-icon {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--tone-soft);
  color: var(--tone);
}
.quick-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.quick-body strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--mc-text);
}
.quick-body em {
  font-style: normal;
  font-size: 11px;
  line-height: 1.4;
  color: var(--mc-faint);
}
.quick-arrow {
  position: absolute;
  right: 10px;
  bottom: 9px;
  z-index: 1;
  font-size: 13px;
  color: var(--tone);
  opacity: 0.55;
  transition:
    transform 0.16s ease,
    opacity 0.16s ease;
}
.quick-tile:hover .quick-arrow {
  transform: translateX(3px);
  opacity: 1;
}
.quick-tile.tone-primary {
  --tone: rgb(var(--primary-color));
  --tone-soft: rgb(var(--primary-color) / 0.12);
  --tone-border: rgb(var(--primary-color) / 0.3);
}
.quick-tile.tone-info {
  --tone: rgb(var(--info-color));
  --tone-soft: rgb(var(--info-color) / 0.12);
  --tone-border: rgb(var(--info-color) / 0.3);
}
.quick-tile.tone-success {
  --tone: rgb(var(--success-color));
  --tone-soft: rgb(var(--success-color) / 0.13);
  --tone-border: rgb(var(--success-color) / 0.32);
}
.quick-tile.tone-warning {
  --tone: rgb(var(--warning-color));
  --tone-soft: rgb(var(--warning-color) / 0.14);
  --tone-border: rgb(var(--warning-color) / 0.34);
}
@media (max-width: 1280px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .dash-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .stats-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .stat-card.span-2 {
    grid-column: span 1;
  }
}
</style>
