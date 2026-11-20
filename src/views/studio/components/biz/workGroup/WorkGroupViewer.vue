<!--
  20261006-chenweihua
  WorkGroupViewer — 工作小组
  我的小组/全部小组 Tab + 小组卡片（进度 + 成员进度）+ 创建小组
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 工作小组：Tab分组 + 卡片 + 创建
 * 成员进度条聚合为单一渲染函数，避免重复模板
 */
import { computed, reactive, ref, watch } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import Avatar from '../shared/Avatar.vue';

interface Member {
  name: string;
  role: string;
  completed: number;
  total: number;
}
interface Group {
  id: number;
  name: string;
  description: string;
  color: string;
  memberCount: number;
  taskCount: number;
  progress: number;
  members: Member[];
}
interface WorkGroupConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  groups?: Group[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: WorkGroupConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 620 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultGroups: Group[] = [
  {
    id: 1,
    name: 'CRM系统开发组',
    description: '负责CRM系统升级项目的开发工作',
    color: '#409EFF',
    memberCount: 5,
    taskCount: 23,
    progress: 65,
    members: [
      { name: '张三', role: '组长', completed: 8, total: 12 },
      { name: '李四', role: '开发', completed: 6, total: 10 },
      { name: '王五', role: '开发', completed: 5, total: 8 },
      { name: '赵六', role: '测试', completed: 3, total: 5 },
      { name: '钱七', role: 'UI', completed: 2, total: 3 }
    ]
  },
  {
    id: 2,
    name: '移动端APP组',
    description: '负责iOS和Android客户端开发',
    color: '#67C23A',
    memberCount: 4,
    taskCount: 18,
    progress: 40,
    members: [
      { name: '陈工', role: '组长', completed: 4, total: 8 },
      { name: '周工', role: 'iOS开发', completed: 3, total: 6 },
      { name: '吴工', role: 'Android', completed: 2, total: 5 },
      { name: '郑工', role: 'UI', completed: 1, total: 3 }
    ]
  },
  {
    id: 3,
    name: '数据中心迁移组',
    description: '负责数据中心迁移项目实施',
    color: '#E6A23C',
    memberCount: 3,
    taskCount: 12,
    progress: 55,
    members: [
      { name: '运维张', role: '组长', completed: 5, total: 8 },
      { name: '运维李', role: 'DBA', completed: 4, total: 6 },
      { name: '安全王', role: '安全', completed: 2, total: 4 }
    ]
  }
];

const tabs = [
  { id: 'my', name: '我的小组' },
  { id: 'all', name: '全部小组' }
];

const activeTab = ref('my');
const showCreate = ref(false);
const showMenu = ref(0);
const allGroups = ref<Group[]>(defaultGroups);
const groupForm = reactive({ name: '', description: '' });

watch(
  () => props.config?.groups,
  v => {
    if (v) allGroups.value = v;
  },
  { immediate: true }
);

const title = computed(() => props.config?.title || '工作小组');
// 2026-10-10 chenweihua：默认改为**不显示**。
// 原来 `builtinMore || { enabled: true }` 在 builtinMore 缺失时默认亮出「更多」，
// 而面板的「更多」开关初始就是未勾选 => 开关形同虚设（用户截图反馈）。
const more = computed<MoreAction>(() => props.config?.builtinMore || { enabled: false, text: '更多' });
const displayGroups = computed(() => (activeTab.value === 'my' ? allGroups.value.slice(0, 3) : allGroups.value));

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

function progressColor(percent: number) {
  if (percent >= 80) return '#67C23A';
  if (percent >= 50) return '#409EFF';
  return '#E6A23C';
}
function memberPercent(m: Member) {
  if (m.total === 0) return 0;
  return Math.round((m.completed / m.total) * 100);
}
function viewGroup(_g: Group) {
  // placeholder
}
function inviteMember(_g: Group) {
  // placeholder
}
function leaveGroup(g: Group) {
  allGroups.value = allGroups.value.filter(x => x.id !== g.id);
  showMenu.value = 0;
}
function createGroup() {
  if (!groupForm.name.trim()) return;
  allGroups.value.push({
    id: Date.now(),
    name: groupForm.name,
    description: groupForm.description || '暂无描述',
    color: '#9c27b0',
    memberCount: 0,
    taskCount: 0,
    progress: 0,
    members: []
  });
  showCreate.value = false;
  groupForm.name = '';
  groupForm.description = '';
}
function handleMoreClick(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="wg" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="more" @more="handleMoreClick" />
    <div class="wg__tabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="wg__tab"
        :class="{ 'is-active': activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        {{ tab.name }}
      </button>
      <button type="button" class="wg__create" @click="showCreate = true">＋ 创建</button>
    </div>
    <div class="wg__list">
      <div v-for="group in displayGroups" :key="group.id" class="wg__card">
        <div class="wg__card-head">
          <div class="wg__avatar" :style="{ background: group.color }">
            {{ group.name.charAt(0) }}
          </div>
          <div class="wg__card-info">
            <div class="wg__card-name">{{ group.name }}</div>
            <div class="wg__card-meta">{{ group.memberCount }}人 · {{ group.taskCount }}个任务</div>
          </div>
          <div class="wg__more" @click="showMenu = showMenu === group.id ? 0 : group.id">⋯</div>
        </div>
        <div v-if="showMenu === group.id" class="wg__menu" @click="showMenu = 0">
          <div @click="viewGroup(group)">查看详情</div>
          <div @click="inviteMember(group)">邀请成员</div>
          <div class="wg__danger" @click="leaveGroup(group)">退出小组</div>
        </div>
        <div class="wg__desc">{{ group.description }}</div>
        <div class="wg__progress-row">
          <span>整体进度</span>
          <div class="wg__bar">
            <div
              class="wg__bar-fill"
              :style="{ width: `${group.progress}%`, background: progressColor(group.progress) }"
            />
          </div>
          <span>{{ group.progress }}%</span>
        </div>
        <div class="wg__members">
          <div class="wg__members-title">成员进度</div>
          <div v-for="member in group.members" :key="member.name" class="wg__member">
            <Avatar :name="member.name" size="sm" />
            <div class="wg__member-detail">
              <span class="wg__member-name">{{ member.name }}</span>
              <span class="wg__member-role">{{ member.role }}</span>
            </div>
            <div class="wg__member-bar-wrap">
              <div class="wg__member-text">
                <span>{{ member.completed }}/{{ member.total }}</span>
                <span>{{ memberPercent(member) }}%</span>
              </div>
              <div class="wg__bar wg__bar--sm">
                <div
                  class="wg__bar-fill"
                  :style="{ width: `${memberPercent(member)}%`, background: progressColor(memberPercent(member)) }"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="!displayGroups.length" class="wg__empty">暂无小组</div>
    </div>

    <!-- 创建弹窗 -->
    <div v-if="showCreate" class="wg__modal" @click.self="showCreate = false">
      <div class="wg__modal-body">
        <h4>创建小组</h4>
        <input v-model="groupForm.name" placeholder="小组名称" />
        <textarea v-model="groupForm.description" rows="2" placeholder="小组描述"></textarea>
        <div class="wg__modal-actions">
          <button type="button" @click="showCreate = false">取消</button>
          <button type="button" class="wg__primary" @click="createGroup">创建</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wg {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.wg__tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.wg__tab {
  padding: 5px 14px;
  border: none;
  border-radius: 6px;
  background: none;
  font-size: 13px;
  color: #6b7280;
  cursor: pointer;
}
.wg__tab.is-active {
  background: #f3f1fa;
  color: #4a33b8;
  font-weight: 600;
}
.wg__create {
  margin-left: auto;
  padding: 5px 12px;
  border: none;
  border-radius: 6px;
  background: #4a33b8;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.wg__list {
  flex: 1;
  padding: 12px 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.wg__card {
  position: relative;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 10px;
  padding: 14px;
  transition: box-shadow 0.2s;
}
.wg__card:hover {
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
}
.wg__card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.wg__avatar {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: #fff;
  font-size: 17px;
  font-weight: 700;
  flex-shrink: 0;
}
.wg__card-info {
  flex: 1;
  min-width: 0;
}
.wg__card-name {
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}
.wg__card-meta {
  font-size: 12px;
  color: #9ca3af;
  margin-top: 2px;
}
.wg__more {
  padding: 0 8px;
  font-size: 18px;
  color: #9ca3af;
  cursor: pointer;
  user-select: none;
}
.wg__menu {
  position: absolute;
  top: 52px;
  right: 12px;
  z-index: 5;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
  padding: 4px 0;
}
.wg__menu div {
  padding: 8px 16px;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.wg__menu div:hover {
  background: #f9fafb;
}
.wg__danger {
  color: #dc2626;
}
.wg__desc {
  font-size: 13px;
  color: #6b7280;
  margin: 10px 0;
  line-height: 1.5;
}
.wg__progress-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #9ca3af;
}
.wg__bar {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: var(--fill-3, rgb(240, 241, 245));
  overflow: hidden;
}
.wg__bar--sm {
  height: 4px;
}
.wg__bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.3s;
}
.wg__members {
  border-top: 1px solid #f3f4f6;
  margin-top: 12px;
  padding-top: 10px;
}
.wg__members-title {
  font-size: 13px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 8px;
}
.wg__member {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.wg__member-detail {
  display: flex;
  flex-direction: column;
  min-width: 80px;
}
.wg__member-name {
  font-size: 13px;
  font-weight: 500;
}
.wg__member-role {
  font-size: 11px;
  color: #9ca3af;
}
.wg__member-bar-wrap {
  flex: 1;
}
.wg__member-text {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 3px;
}
.wg__empty {
  padding: 60px 0;
  text-align: center;
  color: #9ca3af;
}
.wg__modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.wg__modal-body {
  width: 320px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.wg__modal-body h4 {
  margin: 0;
}
.wg__modal-body input,
.wg__modal-body textarea {
  padding: 8px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
  resize: vertical;
}
.wg__modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.wg__modal-actions button {
  padding: 7px 16px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  cursor: pointer;
}
.wg__primary {
  background: #4a33b8 !important;
  color: #fff;
  border-color: #4a33b8 !important;
}
</style>
