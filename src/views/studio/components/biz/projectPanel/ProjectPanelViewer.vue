<!--
  20261006-chenweihua
  ProjectPanelViewer — 项目管理
  类型/状态筛选 + 项目卡片（进度条 + 成员头像组）+ 新建项目弹窗 + 详情弹窗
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
  startDate: string;
  endDate: string;
}
interface ProjectPanelConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: ProjectPanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 720, height: 560 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const types = [
  { key: 'development', label: '研发' },
  { key: 'operation', label: '运维' },
  { key: 'business', label: '业务' }
] as const;

const typeFilter = ref<(typeof types)[number]['key'] | ''>('');
const statusFilter = ref('');
const showDialog = ref(false);
const showDetail = ref(false);
const editingId = ref<number | null>(null);
const currentProject = ref<Project | null>(null);
const projectForm = ref<ProjectForm>({
  name: '',
  description: '',
  type: 'development',
  priority: 'medium',
  startDate: '',
  endDate: ''
});

const allProjects = ref<Project[]>([
  {
    id: 1,
    name: 'CRM系统升级',
    description: '重构客户关系管理系统，提升数据处理能力和用户体验',
    type: 'development',
    priority: 'high',
    status: 'ongoing',
    progress: 65,
    startDate: '2026-03-01',
    endDate: '2026-08-31',
    members: [
      { name: '张三', color: '#409EFF' },
      { name: '李四', color: '#67C23A' },
      { name: '王五', color: '#E6A23C' },
      { name: '赵六', color: '#909399' }
    ]
  },
  {
    id: 2,
    name: '移动端APP开发',
    description: '开发企业移动办公APP，支持iOS和Android双平台',
    type: 'development',
    priority: 'high',
    status: 'ongoing',
    progress: 42,
    startDate: '2026-02-15',
    endDate: '2026-10-30',
    members: [
      { name: '张三', color: '#409EFF' },
      { name: '李四', color: '#67C23A' },
      { name: '王五', color: '#E6A23C' }
    ]
  },
  {
    id: 3,
    name: '数据中心迁移',
    description: '将现有业务系统迁移至新的数据中心',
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
    description: '企业内部的综合管理系统，包含考勤、审批等功能',
    type: 'business',
    priority: 'medium',
    status: 'done',
    progress: 100,
    startDate: '2025-10-01',
    endDate: '2026-03-31',
    members: [
      { name: '张三', color: '#409EFF' },
      { name: '赵六', color: '#909399' },
      { name: '王五', color: '#E6A23C' }
    ]
  }
]);

const title = computed(() => props.config?.title || '项目管理');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#f5f7fa'
}));

const displayProjects = computed(() => {
  let result = [...allProjects.value];
  if (typeFilter.value) result = result.filter(p => p.type === typeFilter.value);
  if (statusFilter.value) result = result.filter(p => p.status === statusFilter.value);
  return result;
});

function typeText(t: string) {
  const map: Record<string, string> = { development: '研发', operation: '运维', business: '业务' };
  return map[t] || t;
}
function statusText(s: string) {
  const map: Record<string, string> = { ongoing: '进行中', done: '已完成', paused: '已暂停' };
  return map[s] || s;
}
function openCreate() {
  editingId.value = null;
  projectForm.value = {
    name: '',
    description: '',
    type: 'development',
    priority: 'medium',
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
    startDate: project.startDate,
    endDate: project.endDate
  };
  showDialog.value = true;
}
function openDetail(project: Project) {
  currentProject.value = project;
  showDetail.value = true;
}
function saveProject() {
  if (!projectForm.value.name.trim()) return;
  if (editingId.value === null) {
    allProjects.value.push({
      id: Date.now(),
      ...projectForm.value,
      status:
        projectForm.value.endDate && projectForm.value.endDate < new Date().toISOString().slice(0, 10)
          ? 'done'
          : 'ongoing',
      progress: 0,
      members: []
    });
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
  <div class="pp" :style="rootStyle">
    <div class="pp__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="pp__header-actions">
        <button class="pp__primary" type="button" @click="openCreate">新建项目</button>
      </div>
    </div>
    <div class="pp__body">
      <div class="pp__filters">
        <div class="pp__types">
          <button
            v-for="t in types"
            :key="t.key"
            class="pp__type-btn"
            :class="{ 'pp__type-btn--active': typeFilter === t.key }"
            type="button"
            @click="typeFilter = t.key"
          >
            {{ t.label }}
          </button>
        </div>
        <select v-model="statusFilter" class="pp__select">
          <option value="">全部状态</option>
          <option value="ongoing">进行中</option>
          <option value="done">已完成</option>
          <option value="paused">已暂停</option>
        </select>
      </div>
      <div class="pp__grid">
        <div v-for="project in displayProjects" :key="project.id" class="pp__card">
          <div class="pp__card-head">
            <span class="pp__type-tag" :class="`pp__type-tag--${project.type}`">{{ typeText(project.type) }}</span>
            <span v-if="project.priority === 'high'" class="pp__urgent">紧急</span>
          </div>
          <div class="pp__card-title">{{ project.name }}</div>
          <div class="pp__card-desc">{{ project.description }}</div>
          <div class="pp__progress">
            <div class="pp__progress-bar">
              <div class="pp__progress-fill" :style="{ width: `${project.progress}%` }"></div>
            </div>
            <span class="pp__progress-text">{{ project.progress }}%</span>
          </div>
          <div class="pp__card-meta">
            <span class="pp__dates">{{ project.startDate }} ~ {{ project.endDate }}</span>
          </div>
          <div class="pp__card-foot">
            <div class="pp__members">
              <span
                v-for="(m, i) in project.members.slice(0, 4)"
                :key="i"
                class="pp__avatar"
                :style="{ background: m.color, marginLeft: i > 0 ? '-7px' : '0' }"
              >
                {{ m.name[0] }}
              </span>
              <span v-if="project.members.length > 4" class="pp__more-count">+{{ project.members.length - 4 }}</span>
            </div>
            <div class="pp__actions">
              <button class="pp__link" type="button" @click="openDetail(project)">详情</button>
              <button class="pp__link" type="button" @click="editProject(project)">编辑</button>
            </div>
          </div>
          <div class="pp__status" :class="`pp__status--${project.status}`">{{ statusText(project.status) }}</div>
        </div>
        <div v-if="displayProjects.length === 0" class="pp__empty">暂无项目</div>
      </div>
    </div>

    <div v-if="showDialog" class="pp__mask" @click.self="showDialog = false">
      <div class="pp__dialog">
        <div class="pp__dialog-header">
          <span>{{ editingId === null ? '新建项目' : '编辑项目' }}</span>
          <button class="pp__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="pp__form">
          <label class="pp__field">
            <span class="pp__field-label">项目名称</span>
            <input v-model="projectForm.name" class="pp__input" type="text" placeholder="请输入项目名称" />
          </label>
          <label class="pp__field">
            <span class="pp__field-label">项目描述</span>
            <textarea
              v-model="projectForm.description"
              class="pp__input pp__textarea"
              rows="3"
              placeholder="请输入项目描述"
            />
          </label>
          <label class="pp__field">
            <span class="pp__field-label">项目类型</span>
            <select v-model="projectForm.type" class="pp__input">
              <option value="development">研发</option>
              <option value="operation">运维</option>
              <option value="business">业务</option>
            </select>
          </label>
          <label class="pp__field">
            <span class="pp__field-label">优先级</span>
            <select v-model="projectForm.priority" class="pp__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <div class="pp__row">
            <label class="pp__field pp__field--half">
              <span class="pp__field-label">开始日期</span>
              <input v-model="projectForm.startDate" class="pp__input" type="date" />
            </label>
            <label class="pp__field pp__field--half">
              <span class="pp__field-label">截止日期</span>
              <input v-model="projectForm.endDate" class="pp__input" type="date" />
            </label>
          </div>
        </div>
        <div class="pp__dialog-footer">
          <button class="pp__btn" type="button" @click="showDialog = false">取消</button>
          <button class="pp__btn pp__btn--primary" type="button" @click="saveProject">保存</button>
        </div>
      </div>
    </div>

    <div v-if="showDetail && currentProject" class="pp__mask" @click.self="showDetail = false">
      <div class="pp__dialog">
        <div class="pp__dialog-header">
          <span>项目详情</span>
          <button class="pp__close" type="button" @click="showDetail = false">×</button>
        </div>
        <div class="pp__detail">
          <div class="pp__detail-head">
            <h3 class="pp__detail-title">{{ currentProject.name }}</h3>
            <div class="pp__detail-tags">
              <span class="pp__type-tag" :class="`pp__type-tag--${currentProject.type}`">
                {{ typeText(currentProject.type) }}
              </span>
              <span v-if="currentProject.priority === 'high'" class="pp__urgent">紧急</span>
            </div>
          </div>
          <p class="pp__detail-desc">{{ currentProject.description }}</p>
          <div class="pp__detail-grid">
            <div class="pp__detail-item">
              <span class="pp__detail-label">项目状态</span>
              <span class="pp__status" :class="`pp__status--${currentProject.status}`">
                {{ statusText(currentProject.status) }}
              </span>
            </div>
            <div class="pp__detail-item">
              <span class="pp__detail-label">开始日期</span>
              <span>{{ currentProject.startDate }}</span>
            </div>
            <div class="pp__detail-item">
              <span class="pp__detail-label">截止日期</span>
              <span>{{ currentProject.endDate }}</span>
            </div>
            <div class="pp__detail-item">
              <span class="pp__detail-label">项目进度</span>
              <div class="pp__progress">
                <div class="pp__progress-bar">
                  <div class="pp__progress-fill" :style="{ width: `${currentProject.progress}%` }"></div>
                </div>
                <span class="pp__progress-text">{{ currentProject.progress }}%</span>
              </div>
            </div>
          </div>
          <div class="pp__detail-members">
            <span class="pp__detail-label">项目成员</span>
            <div class="pp__member-list">
              <div v-for="m in currentProject.members" :key="m.name" class="pp__member-item">
                <span class="pp__avatar pp__avatar--lg" :style="{ background: m.color }">{{ m.name[0] }}</span>
                <span>{{ m.name }}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="pp__dialog-footer">
          <button class="pp__btn" type="button" @click="showDetail = false">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pp {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.pp__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
}
.pp__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.pp__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.pp__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.pp__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.pp__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pp__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.pp__more {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.pp__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.pp__filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.pp__types {
  display: flex;
  gap: 4px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 6px;
  padding: 3px;
}
.pp__type-btn {
  padding: 4px 14px;
  border: none;
  border-radius: 4px;
  background: transparent;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.pp__type-btn--active {
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #409eff;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.pp__select {
  padding: 5px 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  background: rgb(var(--container-bg-color, 255 255 255));
  outline: none;
}
.pp__grid {
  flex: 1;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
  align-content: start;
}
.pp__card {
  position: relative;
  padding: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pp__card:hover {
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.1);
}
.pp__card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.pp__type-tag {
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
}
.pp__type-tag--development {
  background: #409eff;
}
.pp__type-tag--operation {
  background: #67c23a;
}
.pp__type-tag--business {
  background: #e6a23c;
}
.pp__urgent {
  padding: 2px 6px;
  border-radius: 3px;
  background: #fef0f0;
  color: #f56c6c;
  font-size: 11px;
}
.pp__card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.pp__card-desc {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.pp__progress {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pp__progress-bar {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: #ebeef5;
  overflow: hidden;
}
.pp__progress-fill {
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #409eff, #67c23a);
  transition: width 0.3s;
}
.pp__progress-text {
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  min-width: 36px;
  text-align: right;
}
.pp__card-meta {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.pp__card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.pp__members {
  display: flex;
  align-items: center;
}
.pp__avatar {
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
.pp__avatar--lg {
  width: 32px;
  height: 32px;
  font-size: 13px;
  border: none;
}
.pp__more-count {
  margin-left: 6px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.pp__actions {
  display: flex;
  gap: 4px;
}
.pp__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.pp__status {
  position: absolute;
  top: 14px;
  right: 14px;
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 3px;
}
.pp__status--ongoing {
  background: #ecf5ff;
  color: #409eff;
}
.pp__status--done {
  background: #f0f9eb;
  color: #67c23a;
}
.pp__status--paused {
  background: #f4f4f5;
  color: var(--text-3, rgb(136, 136, 136));
}
.pp__empty {
  grid-column: 1 / -1;
  padding: 48px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.pp__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.pp__dialog {
  width: 500px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.pp__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.pp__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.pp__form {
  padding: 16px;
  overflow-y: auto;
}
.pp__field {
  display: block;
  margin-bottom: 14px;
}
.pp__field--half {
  width: calc(50% - 6px);
  display: inline-block;
}
.pp__row {
  display: flex;
  gap: 12px;
}
.pp__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.pp__input {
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
.pp__input:focus {
  border-color: #409eff;
}
.pp__textarea {
  resize: none;
}
.pp__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.pp__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.pp__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
.pp__detail {
  padding: 16px;
  overflow-y: auto;
}
.pp__detail-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
.pp__detail-title {
  margin: 0;
  font-size: 18px;
  color: var(--text-1, rgb(26, 26, 26));
}
.pp__detail-tags {
  display: flex;
  gap: 6px;
}
.pp__detail-desc {
  margin: 0 0 16px;
  font-size: 13px;
  color: #666;
  line-height: 1.6;
}
.pp__detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.pp__detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}
.pp__detail-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.pp__detail-members {
}
.pp__member-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
}
.pp__member-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}
</style>
