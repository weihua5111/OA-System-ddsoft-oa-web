<!--
  20261006-chenweihua
  ConferencePanel2Viewer — 会议列表
  搜索 + 状态/类型筛选 + 表格 + 分页 + 创建/详情弹窗
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface Participant {
  name: string;
  color: string;
}
interface Meeting {
  id: number;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  organizer: string;
  status: 'upcoming' | 'ongoing' | 'ended';
  type: 'regular' | 'review' | 'training' | 'discussion';
  important: boolean;
  description: string;
  participants: Participant[];
}
interface MeetingForm {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  type: Meeting['type'];
  important: boolean;
  description: string;
}
interface ConferencePanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: ConferencePanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 760, height: 540 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const statuses = [
  { key: 'all', label: '全部' },
  { key: 'upcoming', label: '即将开始' },
  { key: 'ongoing', label: '进行中' },
  { key: 'ended', label: '已结束' }
] as const;

const searchKeyword = ref('');
const statusFilter = ref<(typeof statuses)[number]['key']>('all');
const typeFilter = ref('');
const currentPage = ref(1);
const pageSize = 6;
const showCreate = ref(false);
const showDetail = ref(false);
const currentMeeting = ref<Meeting | null>(null);
const meetingForm = ref<MeetingForm>({
  title: '',
  date: '',
  startTime: '',
  endTime: '',
  location: '',
  type: 'regular',
  important: false,
  description: ''
});

const allMeetings = ref<Meeting[]>([
  {
    id: 1,
    title: '产品迭代周例会',
    date: '2026-04-28',
    startTime: '09:00',
    endTime: '10:00',
    location: '会议室A',
    organizer: '张经理',
    status: 'ongoing',
    type: 'regular',
    important: false,
    description: '讨论本周产品迭代进度和下周计划',
    participants: [
      { name: '张经理', color: '#409EFF' },
      { name: '李工', color: '#67C23A' },
      { name: '王工', color: '#E6A23C' },
      { name: '赵工', color: '#909399' }
    ]
  },
  {
    id: 2,
    title: '技术方案评审会',
    date: '2026-04-28',
    startTime: '14:00',
    endTime: '15:30',
    location: '会议室B',
    organizer: '陈架构',
    status: 'upcoming',
    type: 'review',
    important: true,
    description: '评审微服务改造技术方案',
    participants: [
      { name: '陈架构', color: '#409EFF' },
      { name: '刘工', color: '#67C23A' },
      { name: '孙工', color: '#E6A23C' }
    ]
  },
  {
    id: 3,
    title: '新员工入职培训',
    date: '2026-04-29',
    startTime: '10:00',
    endTime: '12:00',
    location: '培训中心',
    organizer: 'HR小王',
    status: 'upcoming',
    type: 'training',
    important: false,
    description: '4月新员工入职培训课程',
    participants: [
      { name: 'HR小王', color: '#409EFF' },
      { name: '培训师', color: '#67C23A' }
    ]
  },
  {
    id: 4,
    title: '市场策略讨论会',
    date: '2026-04-30',
    startTime: '15:00',
    endTime: '16:30',
    location: '会议室C',
    organizer: '市场总监',
    status: 'upcoming',
    type: 'discussion',
    important: true,
    description: '讨论Q2市场营销策略',
    participants: [
      { name: '市场总监', color: '#409EFF' },
      { name: '推广经理', color: '#67C23A' },
      { name: '运营经理', color: '#E6A23C' },
      { name: '策划主管', color: '#909399' }
    ]
  },
  {
    id: 5,
    title: '项目进度汇报',
    date: '2026-04-25',
    startTime: '09:00',
    endTime: '10:00',
    location: '会议室A',
    organizer: '项目经理',
    status: 'ended',
    type: 'regular',
    important: false,
    description: '汇报项目当前进度',
    participants: [
      { name: '项目经理', color: '#409EFF' },
      { name: '开发组', color: '#67C23A' }
    ]
  },
  {
    id: 6,
    title: '代码规范评审',
    date: '2026-04-26',
    startTime: '14:00',
    endTime: '15:00',
    location: '会议室B',
    organizer: '技术总监',
    status: 'ended',
    type: 'review',
    important: false,
    description: '评审代码规范文档',
    participants: [
      { name: '技术总监', color: '#409EFF' },
      { name: '开发组', color: '#67C23A' }
    ]
  },
  {
    id: 7,
    title: '季度总结大会',
    date: '2026-05-02',
    startTime: '10:00',
    endTime: '12:00',
    location: '大会议室',
    organizer: '总经理',
    status: 'upcoming',
    type: 'regular',
    important: true,
    description: '季度工作总结与规划',
    participants: [
      { name: '总经理', color: '#409EFF' },
      { name: '各部门主管', color: '#67C23A' }
    ]
  }
]);

const title = computed(() => props.config?.title || '会议列表');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

const filteredMeetings = computed(() => {
  let result = [...allMeetings.value];
  if (searchKeyword.value) {
    result = result.filter(m => m.title.includes(searchKeyword.value) || m.organizer.includes(searchKeyword.value));
  }
  if (statusFilter.value !== 'all') result = result.filter(m => m.status === statusFilter.value);
  if (typeFilter.value) result = result.filter(m => m.type === typeFilter.value);
  return result;
});
const pageCount = computed(() => Math.max(1, Math.ceil(filteredMeetings.value.length / pageSize)));
const displayMeetings = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return filteredMeetings.value.slice(start, start + pageSize);
});

function statusText(s: string) {
  const map: Record<string, string> = { upcoming: '即将开始', ongoing: '进行中', ended: '已结束' };
  return map[s] || s;
}
function typeText(t: string) {
  const map: Record<string, string> = { regular: '例会', review: '评审会', training: '培训', discussion: '讨论会' };
  return map[t] || t;
}
function joinMeeting(_m: Meeting) {
  /* 预留：加入会议入口 */
}
function openCreate() {
  meetingForm.value = {
    title: '',
    date: '',
    startTime: '',
    endTime: '',
    location: '',
    type: 'regular',
    important: false,
    description: ''
  };
  showCreate.value = true;
}
function openDetail(m: Meeting) {
  currentMeeting.value = m;
  showDetail.value = true;
}
function createMeeting() {
  if (!meetingForm.value.title.trim() || !meetingForm.value.date) return;
  allMeetings.value.push({
    id: Date.now(),
    ...meetingForm.value,
    organizer: '当前用户',
    status: 'upcoming',
    participants: []
  });
  showCreate.value = false;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="cf2" :style="rootStyle">
    <div class="cf2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="cf2__header-actions">
        <input v-model="searchKeyword" class="cf2__search" type="text" placeholder="搜索会议" />
        <button class="cf2__primary" type="button" @click="openCreate">新建会议</button>
      </div>
    </div>
    <div class="cf2__body">
      <div class="cf2__filters">
        <div class="cf2__status-tabs">
          <button
            v-for="s in statuses"
            :key="s.key"
            class="cf2__status-btn"
            :class="{ 'cf2__status-btn--active': statusFilter === s.key }"
            type="button"
            @click="statusFilter = s.key"
          >
            {{ s.label }}
          </button>
        </div>
        <select v-model="typeFilter" class="cf2__select">
          <option value="">全部类型</option>
          <option value="regular">例会</option>
          <option value="review">评审会</option>
          <option value="training">培训</option>
          <option value="discussion">讨论会</option>
        </select>
      </div>
      <div class="cf2__table">
        <div class="cf2__tr cf2__tr--head">
          <span class="cf2__th cf2__th--theme">会议主题</span>
          <span class="cf2__th">时间</span>
          <span class="cf2__th">地点</span>
          <span class="cf2__th">主持人</span>
          <span class="cf2__th">状态</span>
          <span class="cf2__th">参会人</span>
          <span class="cf2__th">操作</span>
        </div>
        <div v-for="m in displayMeetings" :key="m.id" class="cf2__tr">
          <span class="cf2__td cf2__td--theme">
            <span class="cf2__theme">{{ m.title }}</span>
            <span v-if="m.important" class="cf2__important">重要</span>
          </span>
          <span class="cf2__td">
            <div class="cf2__time-cell">{{ m.date }}</div>
            <div class="cf2__time-range">{{ m.startTime }} - {{ m.endTime }}</div>
          </span>
          <span class="cf2__td">{{ m.location }}</span>
          <span class="cf2__td">{{ m.organizer }}</span>
          <span class="cf2__td">
            <span class="cf2__status" :class="`cf2__status--${m.status}`">{{ statusText(m.status) }}</span>
          </span>
          <span class="cf2__td">
            <div class="cf2__members">
              <span
                v-for="(p, i) in m.participants.slice(0, 3)"
                :key="i"
                class="cf2__avatar"
                :style="{ background: p.color, marginLeft: i > 0 ? '-7px' : '0' }"
              >
                {{ p.name[0] }}
              </span>
              <span v-if="m.participants.length > 3" class="cf2__more-count">+{{ m.participants.length - 3 }}</span>
            </div>
          </span>
          <span class="cf2__td">
            <button class="cf2__link" type="button" @click="openDetail(m)">查看</button>
            <button
              v-if="m.status === 'upcoming' || m.status === 'ongoing'"
              class="cf2__link cf2__link--primary"
              type="button"
              @click="joinMeeting(m)"
            >
              {{ m.status === 'ongoing' ? '进入' : '加入' }}
            </button>
          </span>
        </div>
        <div v-if="displayMeetings.length === 0" class="cf2__empty">暂无会议</div>
      </div>
      <div class="cf2__pager">
        <button
          v-for="p in pageCount"
          :key="p"
          class="cf2__page"
          :class="{ 'cf2__page--active': currentPage === p }"
          type="button"
          @click="currentPage = p"
        >
          {{ p }}
        </button>
      </div>
    </div>

    <div v-if="showCreate" class="cf2__mask" @click.self="showCreate = false">
      <div class="cf2__dialog">
        <div class="cf2__dialog-header">
          <span>创建会议</span>
          <button class="cf2__close" type="button" @click="showCreate = false">×</button>
        </div>
        <div class="cf2__form">
          <label class="cf2__field">
            <span class="cf2__field-label">会议主题</span>
            <input v-model="meetingForm.title" class="cf2__input" type="text" placeholder="请输入会议主题" />
          </label>
          <label class="cf2__field">
            <span class="cf2__field-label">会议日期</span>
            <input v-model="meetingForm.date" class="cf2__input" type="date" />
          </label>
          <div class="cf2__row">
            <label class="cf2__field cf2__field--half">
              <span class="cf2__field-label">开始时间</span>
              <input v-model="meetingForm.startTime" class="cf2__input" type="time" />
            </label>
            <label class="cf2__field cf2__field--half">
              <span class="cf2__field-label">结束时间</span>
              <input v-model="meetingForm.endTime" class="cf2__input" type="time" />
            </label>
          </div>
          <label class="cf2__field">
            <span class="cf2__field-label">会议地点</span>
            <input v-model="meetingForm.location" class="cf2__input" type="text" placeholder="请输入会议地点" />
          </label>
          <label class="cf2__field">
            <span class="cf2__field-label">会议类型</span>
            <select v-model="meetingForm.type" class="cf2__input">
              <option value="regular">例会</option>
              <option value="review">评审会</option>
              <option value="training">培训</option>
              <option value="discussion">讨论会</option>
            </select>
          </label>
          <label class="cf2__field cf2__field--check">
            <input v-model="meetingForm.important" class="cf2__checkbox" type="checkbox" />
            重要会议
          </label>
          <label class="cf2__field">
            <span class="cf2__field-label">会议说明</span>
            <textarea
              v-model="meetingForm.description"
              class="cf2__input cf2__textarea"
              rows="3"
              placeholder="请输入会议说明"
            />
          </label>
        </div>
        <div class="cf2__dialog-footer">
          <button class="cf2__btn" type="button" @click="showCreate = false">取消</button>
          <button class="cf2__btn cf2__btn--primary" type="button" @click="createMeeting">创建</button>
        </div>
      </div>
    </div>

    <div v-if="showDetail && currentMeeting" class="cf2__mask" @click.self="showDetail = false">
      <div class="cf2__dialog">
        <div class="cf2__dialog-header">
          <span>会议详情</span>
          <button class="cf2__close" type="button" @click="showDetail = false">×</button>
        </div>
        <div class="cf2__detail">
          <div class="cf2__detail-head">
            <h3 class="cf2__detail-title">{{ currentMeeting.title }}</h3>
            <span v-if="currentMeeting.important" class="cf2__important">重要会议</span>
          </div>
          <div class="cf2__detail-grid">
            <div class="cf2__detail-item">
              <span class="cf2__detail-label">日期时间</span>
              <span>{{ currentMeeting.date }} {{ currentMeeting.startTime }} - {{ currentMeeting.endTime }}</span>
            </div>
            <div class="cf2__detail-item">
              <span class="cf2__detail-label">会议地点</span>
              <span>{{ currentMeeting.location }}</span>
            </div>
            <div class="cf2__detail-item">
              <span class="cf2__detail-label">主持人</span>
              <span>{{ currentMeeting.organizer }}</span>
            </div>
            <div class="cf2__detail-item">
              <span class="cf2__detail-label">会议类型</span>
              <span>{{ typeText(currentMeeting.type) }}</span>
            </div>
          </div>
          <div v-if="currentMeeting.description" class="cf2__detail-desc">
            <span class="cf2__detail-label">会议说明</span>
            <p>{{ currentMeeting.description }}</p>
          </div>
          <div class="cf2__detail-members">
            <span class="cf2__detail-label">参会人员</span>
            <div class="cf2__member-list">
              <div v-for="p in currentMeeting.participants" :key="p.name" class="cf2__member-item">
                <span class="cf2__avatar cf2__avatar--lg" :style="{ background: p.color }">{{ p.name[0] }}</span>
                <span>{{ p.name }}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="cf2__dialog-footer">
          <button class="cf2__btn" type="button" @click="showDetail = false">关闭</button>
          <button
            v-if="currentMeeting.status === 'upcoming' || currentMeeting.status === 'ongoing'"
            class="cf2__btn cf2__btn--primary"
            type="button"
            @click="showDetail = false"
          >
            {{ currentMeeting.status === 'ongoing' ? '进入会议' : '加入会议' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cf2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.cf2__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  gap: 8px;
}
.cf2__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.cf2__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 16px;
  flex-shrink: 0;
}
.cf2__search {
  width: 160px;
  padding: 5px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.cf2__search:focus {
  border-color: #409eff;
}
.cf2__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.cf2__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.cf2__filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.cf2__status-tabs {
  display: flex;
  gap: 4px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 6px;
  padding: 3px;
}
.cf2__status-btn {
  padding: 4px 12px;
  border: none;
  border-radius: 4px;
  background: transparent;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.cf2__status-btn--active {
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #409eff;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.cf2__select {
  padding: 5px 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  background: rgb(var(--container-bg-color, 255 255 255));
  outline: none;
}
.cf2__table {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
.cf2__tr {
  display: grid;
  grid-template-columns: 2fr 1.1fr 0.9fr 0.8fr 0.8fr 1fr 0.9fr;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.cf2__tr--head {
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  position: sticky;
  top: 0;
}
.cf2__th {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-3, rgb(136, 136, 136));
}
.cf2__th--theme {
  text-align: left;
}
.cf2__td {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cf2__td--theme {
  display: flex;
  align-items: center;
  gap: 6px;
}
.cf2__theme {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cf2__important {
  padding: 0 6px;
  border-radius: 3px;
  background: #fef0f0;
  color: #f56c6c;
  font-size: 11px;
  flex-shrink: 0;
}
.cf2__time-cell {
  font-size: 13px;
}
.cf2__time-range {
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 11px;
}
.cf2__status {
  padding: 1px 8px;
  border-radius: 8px;
  font-size: 11px;
}
.cf2__status--upcoming {
  background: #ecf5ff;
  color: #409eff;
}
.cf2__status--ongoing {
  background: #f0f9eb;
  color: #67c23a;
}
.cf2__status--ended {
  background: #f4f4f5;
  color: var(--text-3, rgb(136, 136, 136));
}
.cf2__members {
  display: flex;
  align-items: center;
}
.cf2__avatar {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 2px solid #fff;
  color: #fff;
  font-size: 10px;
}
.cf2__avatar--lg {
  width: 30px;
  height: 30px;
  font-size: 12px;
  border: none;
}
.cf2__more-count {
  margin-left: 5px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.cf2__link {
  border: none;
  background: none;
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 12px;
  cursor: pointer;
  margin-right: 6px;
}
.cf2__link--primary {
  color: #409eff;
}
.cf2__empty {
  padding: 40px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.cf2__pager {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  padding-top: 10px;
}
.cf2__page {
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.cf2__page--active {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
.cf2__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.cf2__dialog {
  width: 500px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.cf2__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.cf2__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.cf2__form {
  padding: 16px;
  overflow-y: auto;
}
.cf2__field {
  display: block;
  margin-bottom: 14px;
}
.cf2__field--half {
  width: calc(50% - 6px);
  display: inline-block;
}
.cf2__row {
  display: flex;
  gap: 12px;
}
.cf2__field--check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  cursor: pointer;
}
.cf2__checkbox {
  width: 16px;
  height: 16px;
  accent-color: #409eff;
}
.cf2__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.cf2__input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  box-sizing: border-box;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: inherit;
}
.cf2__input:focus {
  border-color: #409eff;
}
.cf2__textarea {
  resize: none;
}
.cf2__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.cf2__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.cf2__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
.cf2__detail {
  padding: 16px;
  overflow-y: auto;
}
.cf2__detail-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.cf2__detail-title {
  margin: 0;
  font-size: 18px;
  color: var(--text-1, rgb(26, 26, 26));
}
.cf2__detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 14px;
}
.cf2__detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}
.cf2__detail-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.cf2__detail-desc {
  margin-bottom: 14px;
}
.cf2__detail-desc p {
  margin: 6px 0 0;
  font-size: 13px;
  color: #666;
  line-height: 1.6;
}
.cf2__detail-members {
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding-top: 12px;
}
.cf2__member-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
}
.cf2__member-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}
</style>
