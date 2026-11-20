<!--
  20261006-chenweihua
  ProjectPanel2Viewer — 项目表格
  搜索 + 表格（类型/优先级/状态/进度/成员/日期）+ 新建项目弹窗 + 分页
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface Member {
  name: string;
  color: string;
}
interface Project {
  id: number;
  name: string;
  description: string;
  type: 'development' | 'operation' | 'business';
  priority: 'high' | 'medium' | 'low';
  status: 'ongoing' | 'done' | 'paused';
  progress: number;
  startDate: string;
  endDate: string;
  members: Member[];
}
interface ProjectForm {
  name: string;
  description: string;
  type: Project['type'];
  priority: Project['priority'];
  status: Project['status'];
  progress: number;
  startDate: string;
  endDate: string;
}
interface ProjectPanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: ProjectPanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 760, height: 540 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const searchKeyword = ref('');
const currentPage = ref(1);
const pageSize = 6;
const showDialog = ref(false);
const editingId = ref<number | null>(null);
const projectForm = ref<ProjectForm>({
  name: '',
  description: '',
  type: 'development',
  priority: 'medium',
  status: 'ongoing',
  progress: 0,
  startDate: '',
  endDate: ''
});

const allProjects = ref<Project[]>([
  {
    id: 1,
    name: 'CRM系统升级',
    description: '重构客户关系管理系统',
    type: 'development',
    priority: 'high',
    status: 'ongoing',
    progress: 65,
    startDate: '2026-03-01',
    endDate: '2026-08-31',
    members: [
      { name: '张三', color: '#409EFF' },
      { name: '李四', color: '#67C23A' },
      { name: '王五', color: '#E6A23C' }
    ]
  },
  {
    id: 2,
    name: '移动端APP开发',
    description: '企业移动办公APP',
    type: 'development',
    priority: 'high',
    status: 'ongoing',
    progress: 42,
    startDate: '2026-02-15',
    endDate: '2026-10-30',
    members: [
      { name: '张三', color: '#409EFF' },
      { name: '李四', color: '#67C23A' }
    ]
  },
  {
    id: 3,
    name: '数据中心迁移',
    description: '业务系统迁移至新数据中心',
    type: 'operation',
    priority: 'high',
    status: 'ongoing',
    progress: 30,
    startDate: '2026-03-15',
    endDate: '2026-07-15',
    members: [
      { name: '赵六', color: '#909399' },
      { name: '钱七', color: '#F56C6C' }
    ]
  },
  {
    id: 4,
    name: '内部管理系统',
    description: '包含考勤、审批等模块',
    type: 'business',
    priority: 'medium',
    status: 'done',
    progress: 100,
    startDate: '2025-10-01',
    endDate: '2026-03-31',
    members: [
      { name: '张三', color: '#409EFF' },
      { name: '赵六', color: '#909399' }
    ]
  },
  {
    id: 5,
    name: '数据中台建设',
    description: '构建统一数据中台',
    type: 'operation',
    priority: 'medium',
    status: 'paused',
    progress: 55,
    startDate: '2026-01-10',
    endDate: '2026-09-30',
    members: [
      { name: '王五', color: '#E6A23C' },
      { name: '钱七', color: '#F56C6C' }
    ]
  },
  {
    id: 6,
    name: '智能客服系统',
    description: '基于AI的智能客服',
    type: 'business',
    priority: 'high',
    status: 'ongoing',
    progress: 20,
    startDate: '2026-04-01',
    endDate: '2026-12-31',
    members: [{ name: '李四', color: '#67C23A' }]
  },
  {
    id: 7,
    name: 'OA系统优化',
    description: '优化OA系统性能与体验',
    type: 'operation',
    priority: 'low',
    status: 'done',
    progress: 100,
    startDate: '2025-11-01',
    endDate: '2026-02-28',
    members: [
      { name: '张三', color: '#409EFF' },
      { name: '王五', color: '#E6A23C' }
    ]
  }
]);

const title = computed(() => props.config?.title || '项目列表');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

const filteredProjects = computed(() => {
  if (!searchKeyword.value) return allProjects.value;
  const kw = searchKeyword.value;
  return allProjects.value.filter(p => p.name.includes(kw) || p.description.includes(kw));
});
const pageCount = computed(() => Math.max(1, Math.ceil(filteredProjects.value.length / pageSize)));
const displayProjects = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return filteredProjects.value.slice(start, start + pageSize);
});

function typeText(t: string) {
  const map: Record<string, string> = { development: '研发', operation: '运维', business: '业务' };
  return map[t] || t;
}
function priorityText(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function statusText(s: string) {
  const map: Record<string, string> = { ongoing: '进行中', done: '已完成', paused: '已暂停' };
  return map[s] || s;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function openCreate() {
  editingId.value = null;
  projectForm.value = {
    name: '',
    description: '',
    type: 'development',
    priority: 'medium',
    status: 'ongoing',
    progress: 0,
    startDate: '',
    endDate: ''
  };
  showDialog.value = true;
}
function editProject(project: Project) {
  editingId.value = project.id;
  projectForm.value = {
    name: project.name,
    description: project.description,
    type: project.type,
    priority: project.priority,
    status: project.status,
    progress: project.progress,
    startDate: project.startDate,
    endDate: project.endDate
  };
  showDialog.value = true;
}
function saveProject() {
  if (!projectForm.value.name.trim()) return;
  if (editingId.value === null) {
    allProjects.value.push({ id: Date.now(), ...projectForm.value, members: [] });
  } else {
    const target = allProjects.value.find(p => p.id === editingId.value);
    if (target) Object.assign(target, projectForm.value);
  }
  showDialog.value = false;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="pp2" :style="rootStyle">
    <div class="pp2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="pp2__header-actions">
        <input v-model="searchKeyword" class="pp2__search" type="text" placeholder="搜索项目" />
        <button class="pp2__primary" type="button" @click="openCreate">新建项目</button>
      </div>
    </div>
    <div class="pp2__body">
      <div class="pp2__table">
        <div class="pp2__tr pp2__tr--head">
          <span class="pp2__th pp2__th--name">项目名称</span>
          <span class="pp2__th">类型</span>
          <span class="pp2__th">优先级</span>
          <span class="pp2__th">状态</span>
          <span class="pp2__th pp2__th--prog">进度</span>
          <span class="pp2__th">成员</span>
          <span class="pp2__th">起止日期</span>
          <span class="pp2__th">操作</span>
        </div>
        <div v-for="project in displayProjects" :key="project.id" class="pp2__tr">
          <span class="pp2__td pp2__td--name">
            <span class="pp2__name">{{ project.name }}</span>
            <span v-if="project.priority === 'high'" class="pp2__urgent">紧急</span>
          </span>
          <span class="pp2__td">
            <span class="pp2__type-tag" :class="`pp2__type-tag--${project.type}`">{{ typeText(project.type) }}</span>
          </span>
          <span class="pp2__td">
            <span class="pp2__priority" :class="`pp2__priority--${project.priority}`">
              {{ priorityText(project.priority) }}
            </span>
          </span>
          <span class="pp2__td">
            <span class="pp2__status" :class="`pp2__status--${project.status}`">{{ statusText(project.status) }}</span>
          </span>
          <span class="pp2__td pp2__td--prog">
            <div class="pp2__progress">
              <div class="pp2__progress-bar">
                <div class="pp2__progress-fill" :style="{ width: `${project.progress}%` }"></div>
              </div>
              <span class="pp2__progress-text">{{ project.progress }}%</span>
            </div>
          </span>
          <span class="pp2__td">
            <div class="pp2__members">
              <span
                v-for="(m, i) in project.members.slice(0, 3)"
                :key="i"
                class="pp2__avatar"
                :style="{ background: m.color, marginLeft: i > 0 ? '-7px' : '0' }"
              >
                {{ m.name[0] }}
              </span>
              <span v-if="project.members.length > 3" class="pp2__more-count">+{{ project.members.length - 3 }}</span>
            </div>
          </span>
          <span class="pp2__td pp2__td--date">
            <span :class="{ 'pp2__date--overdue': isOverdue(project.endDate) && project.status !== 'done' }">
              {{ project.endDate }}
            </span>
          </span>
          <span class="pp2__td">
            <button class="pp2__link" type="button" @click="editProject(project)">编辑</button>
          </span>
        </div>
        <div v-if="displayProjects.length === 0" class="pp2__empty">暂无项目</div>
      </div>
      <div class="pp2__pager">
        <button
          v-for="p in pageCount"
          :key="p"
          class="pp2__page"
          :class="{ 'pp2__page--active': currentPage === p }"
          type="button"
          @click="currentPage = p"
        >
          {{ p }}
        </button>
      </div>
    </div>

    <div v-if="showDialog" class="pp2__mask" @click.self="showDialog = false">
      <div class="pp2__dialog">
        <div class="pp2__dialog-header">
          <span>{{ editingId === null ? '新建项目' : '编辑项目' }}</span>
          <button class="pp2__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="pp2__form">
          <label class="pp2__field">
            <span class="pp2__field-label">项目名称</span>
            <input v-model="projectForm.name" class="pp2__input" type="text" placeholder="请输入项目名称" />
          </label>
          <label class="pp2__field">
            <span class="pp2__field-label">项目描述</span>
            <textarea
              v-model="projectForm.description"
              class="pp2__input pp2__textarea"
              rows="3"
              placeholder="请输入项目描述"
            />
          </label>
          <label class="pp2__field">
            <span class="pp2__field-label">项目类型</span>
            <select v-model="projectForm.type" class="pp2__input">
              <option value="development">研发</option>
              <option value="operation">运维</option>
              <option value="business">业务</option>
            </select>
          </label>
          <label class="pp2__field">
            <span class="pp2__field-label">优先级</span>
            <select v-model="projectForm.priority" class="pp2__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="pp2__field">
            <span class="pp2__field-label">项目状态</span>
            <select v-model="projectForm.status" class="pp2__input">
              <option value="ongoing">进行中</option>
              <option value="done">已完成</option>
              <option value="paused">已暂停</option>
            </select>
          </label>
          <label class="pp2__field">
            <span class="pp2__field-label">项目进度</span>
            <input v-model="projectForm.progress" class="pp2__input" type="range" min="0" max="100" step="5" />
            <span class="pp2__range-value">{{ projectForm.progress }}%</span>
          </label>
          <div class="pp2__row">
            <label class="pp2__field pp2__field--half">
              <span class="pp2__field-label">开始日期</span>
              <input v-model="projectForm.startDate" class="pp2__input" type="date" />
            </label>
            <label class="pp2__field pp2__field--half">
              <span class="pp2__field-label">截止日期</span>
              <input v-model="projectForm.endDate" class="pp2__input" type="date" />
            </label>
          </div>
        </div>
        <div class="pp2__dialog-footer">
          <button class="pp2__btn" type="button" @click="showDialog = false">取消</button>
          <button class="pp2__btn pp2__btn--primary" type="button" @click="saveProject">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pp2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.pp2__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
}
.pp2__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.pp2__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.pp2__search {
  width: 160px;
  padding: 5px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.pp2__search:focus {
  border-color: #409eff;
}
.pp2__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.pp2__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.pp2__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pp2__search {
  width: 180px;
  padding: 5px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.pp2__search:focus {
  border-color: #409eff;
}
.pp2__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.pp2__more {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.pp2__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.pp2__table {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
.pp2__tr {
  display: grid;
  grid-template-columns: 2fr 0.7fr 0.7fr 0.8fr 1.4fr 1.2fr 1.1fr 0.6fr;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.pp2__tr--head {
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  position: sticky;
  top: 0;
}
.pp2__th {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-3, rgb(136, 136, 136));
}
.pp2__th--name {
  text-align: left;
}
.pp2__td {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pp2__td--name {
  display: flex;
  align-items: center;
  gap: 6px;
}
.pp2__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pp2__urgent {
  padding: 0 6px;
  border-radius: 3px;
  background: #fef0f0;
  color: #f56c6c;
  font-size: 11px;
  flex-shrink: 0;
}
.pp2__type-tag {
  padding: 1px 8px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
}
.pp2__type-tag--development {
  background: #409eff;
}
.pp2__type-tag--operation {
  background: #67c23a;
}
.pp2__type-tag--business {
  background: #e6a23c;
}
.pp2__priority {
  font-size: 12px;
}
.pp2__priority--high {
  color: #f56c6c;
}
.pp2__priority--medium {
  color: #e6a23c;
}
.pp2__priority--low {
  color: var(--text-3, rgb(136, 136, 136));
}
.pp2__status {
  padding: 1px 8px;
  border-radius: 8px;
  font-size: 11px;
}
.pp2__status--ongoing {
  background: #ecf5ff;
  color: #409eff;
}
.pp2__status--done {
  background: #f0f9eb;
  color: #67c23a;
}
.pp2__status--paused {
  background: #f4f4f5;
  color: var(--text-3, rgb(136, 136, 136));
}
.pp2__td--prog {
}
.pp2__progress {
  display: flex;
  align-items: center;
  gap: 6px;
}
.pp2__progress-bar {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: #ebeef5;
  overflow: hidden;
}
.pp2__progress-fill {
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #409eff, #67c23a);
}
.pp2__progress-text {
  font-size: 11px;
  color: var(--text-2, rgb(102, 102, 102));
  min-width: 32px;
  text-align: right;
}
.pp2__members {
  display: flex;
  align-items: center;
}
.pp2__avatar {
  display: inline-flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 2px solid #fff;
  color: #fff;
  font-size: 11px;
}
.pp2__more-count {
  margin-left: 6px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.pp2__td--date {
}
.pp2__date--overdue {
  color: #f56c6c;
}
.pp2__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.pp2__empty {
  padding: 40px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.pp2__pager {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  padding-top: 10px;
}
.pp2__page {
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
.pp2__page--active {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
.pp2__empty {
  padding: 40px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.pp2__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.pp2__dialog {
  width: 480px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.pp2__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.pp2__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.pp2__form {
  padding: 16px;
  overflow-y: auto;
}
.pp2__field {
  display: block;
  margin-bottom: 14px;
}
.pp2__field--half {
  width: calc(50% - 6px);
  display: inline-block;
}
.pp2__row {
  display: flex;
  gap: 12px;
}
.pp2__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.pp2__input {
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
.pp2__input:focus {
  border-color: #409eff;
}
.pp2__input[type='range'] {
  padding: 0;
  accent-color: #409eff;
}
.pp2__range-value {
  display: inline-block;
  margin-top: 4px;
  font-size: 12px;
  color: #409eff;
}
.pp2__textarea {
  resize: none;
}
.pp2__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.pp2__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.pp2__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
