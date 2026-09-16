<script setup lang="ts">
/**
 * AI 项目主页（/ai-project）
 * 新建项目后进入该项目专属设计编辑器 /design/editor/:projectId，设计数据按项目隔离。
 */
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { FormRules } from 'naive-ui';
import { preloadDesignerData, preloadDesignerModule, stashDesignerDataForNewWindow } from '@/utils/preload';
import { preloadDesignModules } from '@/router/guard/design';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import RoleSelector from '@/views/design/components/RoleSelector/index.vue';
import {
  DESIGN_PROJECT_LAYOUT_MAP,
  DESIGN_PROJECT_LAYOUT_OPTIONS,
  type DesignProjectItem,
  type DesignProjectPayload,
  createDesignProject,
  deleteDesignProject,
  getDesignProjectList,
  updateDesignProject
} from '@/views/design/api/designProject';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';

defineOptions({ name: 'AiProject' });

const message = useMessage();
const router = useRouter();

// ========== 选择器数据类型 ==========
interface DeptItem {
  id: string | number;
  name: string;
  parentId?: string | number;
  count?: number;
  children?: DeptItem[];
}
interface UserItem {
  id: string | number;
  name: string;
  account?: string;
  organize?: string;
  organizeId?: string;
  headIcon?: string;
}
interface RoleItem {
  id: string | number;
  name: string;
  code?: string;
  status?: number;
}

// ========== 项目弹窗（新建 / 编辑复用） ==========
const visible = ref(false);
const confirmLoading = ref(false);
const formRef = ref<any>(null);
/** 弹窗标题 */
const modalTitle = ref('新建项目');
/** 当前编辑的项目 ID，为 null 表示新建 */
const editingId = ref<string | null>(null);

interface ProjectForm {
  name: string;
  description: string;
  layoutMode: string;
  departments: DeptItem[];
  users: UserItem[];
  role: RoleItem | null;
  maintainers: UserItem[];
}

const formData = reactive<ProjectForm>({
  name: '',
  description: '',
  layoutMode: 'sider',
  departments: [],
  users: [],
  role: null,
  maintainers: []
});

const rules: FormRules = {
  name: [{ required: true, message: '请输入项目名称', trigger: 'blur' }]
};

// ========== 选择器实例与事件 ==========
const deptSelectorRef = ref<InstanceType<typeof DepartmentSelector> | null>(null);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const roleSelectorRef = ref<InstanceType<typeof RoleSelector> | null>(null);
const maintainerSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openDeptSelector() {
  deptSelectorRef.value?.show(formData.departments);
}
function handleDeptConfirm(depts: DeptItem[]) {
  formData.departments = depts;
}

function openUserSelector() {
  userSelectorRef.value?.show(formData.users);
}
function handleUserConfirm(users: UserItem[]) {
  formData.users = users;
}

function openRoleSelector() {
  roleSelectorRef.value?.show(formData.role || undefined);
}
function handleRoleConfirm(role: RoleItem) {
  formData.role = role;
}

function openMaintainerSelector() {
  maintainerSelectorRef.value?.show(formData.maintainers);
}
function handleMaintainerConfirm(users: UserItem[]) {
  formData.maintainers = users;
}

function removeDept(item: DeptItem) {
  formData.departments = formData.departments.filter(d => String(d.id) !== String(item.id));
}
function removeUser(list: 'users' | 'maintainers', item: UserItem) {
  formData[list] = formData[list].filter(u => String(u.id) !== String(item.id));
}
function removeRole() {
  formData.role = null;
}

// ========== 项目列表 ==========
/** id/name 基础选择项（编辑回填时复用 DeptItem/UserItem/RoleItem 结构） */
interface PairItem {
  id: string | number;
  name: string;
}

interface ProjectItem {
  id: string;
  name: string;
  description: string;
  departments: PairItem[];
  users: PairItem[];
  roles: PairItem[];
  maintainers: PairItem[];
  layoutMode: string;
  layoutModeLabel: string;
  createTime: string;
}

const projectList = ref<ProjectItem[]>([]);
const listLoading = ref(false);

/** 解析后端存储的 [{id,name}] JSON 字符串为 id/name 数组（编辑回填需保留 id） */
function parsePairs(json?: string): PairItem[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return [];
    return arr.map((it: any) => ({ id: it?.id, name: it?.name ?? String(it) })).filter((it: PairItem) => it && it.name);
  } catch {
    return [];
  }
}

/** 时间字段格式化为 yyyy-MM-dd HH:mm:ss */
function formatTime(value?: string): string {
  if (!value) return '-';
  return value.replace('T', ' ').slice(0, 19);
}

/** 拼接选择项名称为展示文本（悬停浮层展示用） */
function joinNames(list: PairItem[]): string {
  return list.map(d => d.name).join('、') || '-';
}

/** 从后端加载我的项目列表 */
async function loadProjects() {
  listLoading.value = true;
  try {
    const res: any = await getDesignProjectList();
    // R.fail(code=500) 会被 intercept 直接返回、不 reject，必须显式判断 code
    if (!isBizSuccess(res)) {
      message.error(bizErrorMessage(res, '加载项目列表失败'));
      return;
    }
    const list: DesignProjectItem[] = Array.isArray(res?.data) ? res.data : [];
    projectList.value = list.map(it => {
      const layoutMode = it.layoutMode || 'sider';
      return {
        id: it.id,
        name: it.name,
        description: it.description || '',
        departments: parsePairs(it.department),
        users: parsePairs(it.users),
        roles: parsePairs(it.roles),
        maintainers: parsePairs(it.maintainers),
        layoutMode,
        layoutModeLabel: DESIGN_PROJECT_LAYOUT_MAP[layoutMode] || '左侧菜单模式',
        createTime: formatTime(it.createTime)
      };
    });
  } catch (e: any) {
    // 业务失败已由请求封装提示，此处仅兜底网络/异常
    if (!e?._responseData) {
      message.error(e?.message || '加载项目列表失败');
    }
  } finally {
    listLoading.value = false;
  }
}

/**
 * 20260913-chenweihua-打开项目设计器。
 * 默认同标签 router.push：复用当前 SPA 暖机态。
 * Ctrl、Meta、中键：先确保预取再写入 sessionStorage，再新窗口打开，保证子窗口可命中数据。
 */
function openEditor(project: ProjectItem, e?: MouseEvent) {
  const path = `/design/editor/${project.id}`;
  if (e && (e.ctrlKey || e.metaKey || e.button === 1)) {
    void openEditorInNewWindow(project.id, path);
    return;
  }
  // 未悬停预取时，导航同时拉数，争取与路由切换重叠
  void preloadDesignerModule();
  void preloadDesignerData(project.id);
  router.push(path);
}

/** 20260913-chenweihua-新窗口：await 预取 → sessionStorage 交接 → open */
async function openEditorInNewWindow(projectId: string, path: string) {
  await preloadDesignerData(projectId);
  stashDesignerDataForNewWindow(projectId);
  window.open(router.resolve(path).href, '_blank');
}

/** 20260913-chenweihua-悬停时暖机：注册设计器 + 按项目预取画板数据，点击后同标签可直接命中 */
function warmEditor(projectId: string) {
  preloadDesignModules();
  // 2026-09-16 chenweihua：同时暖 Editor chunk（computer/fabric 等），缩短首次点进编辑器等待
  void preloadDesignerModule();
  void preloadDesignerData(projectId);
}

function openModal() {
  editingId.value = null;
  modalTitle.value = '新建项目';
  resetForm();
  visible.value = true;
}

/** 打开编辑弹窗并回填项目数据 */
function openEdit(project: ProjectItem) {
  editingId.value = project.id;
  modalTitle.value = '编辑项目';
  Object.assign(formData, {
    name: project.name,
    description: project.description,
    layoutMode: project.layoutMode || 'sider',
    departments: project.departments.map(d => ({ id: d.id, name: d.name })),
    users: project.users.map(u => ({ id: u.id, name: u.name })),
    role: project.roles.length ? { id: project.roles[0].id, name: project.roles[0].name } : null,
    maintainers: project.maintainers.map(u => ({ id: u.id, name: u.name }))
  });
  formRef.value?.restoreValidation();
  visible.value = true;
}

function resetForm() {
  Object.assign(formData, {
    name: '',
    description: '',
    layoutMode: 'sider',
    departments: [],
    users: [],
    role: null,
    maintainers: []
  });
  formRef.value?.restoreValidation();
}

function handleCancel() {
  visible.value = false;
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  confirmLoading.value = true;
  try {
    // 选择器返回对象，后端以 JSON 字符串 {id,name} 数组存储
    const payload: DesignProjectPayload = {
      name: formData.name,
      description: formData.description || undefined,
      department: JSON.stringify(formData.departments.map(d => ({ id: d.id, name: d.name }))),
      users: JSON.stringify(formData.users.map(u => ({ id: u.id, name: u.name }))),
      roles: formData.role ? JSON.stringify([{ id: formData.role.id, name: formData.role.name }]) : undefined,
      maintainers: JSON.stringify(formData.maintainers.map(u => ({ id: u.id, name: u.name }))),
      layoutMode: formData.layoutMode
    };
    // 编辑模式走更新接口，新建模式走新增接口
    const res: any = editingId.value
      ? await updateDesignProject({ ...payload, id: editingId.value })
      : await createDesignProject(payload);
    // R.fail(code=500) 会被 intercept 直接返回、不 reject，必须显式判断 code
    if (!isBizSuccess(res)) {
      message.error(bizErrorMessage(res, editingId.value ? '更新项目失败' : '创建项目失败'));
      return;
    }
    const project = res?.data;
    message.success(editingId.value ? '项目更新成功' : '项目创建成功');
    visible.value = false;
    // 20260913-chenweihua-新建成功后同标签进入专属设计器（与列表打开策略一致，避免冷启动）
    if (!editingId.value && project?.id) {
      preloadDesignModules();
      void preloadDesignerModule();
      void preloadDesignerData(project.id);
      router.push(`/design/editor/${project.id}`);
    }
    loadProjects();
  } catch (e: any) {
    // 业务失败已由请求封装提示，此处仅兜底网络/异常
    if (!e?._responseData) {
      message.error(e?.message || (editingId.value ? '更新项目失败，请稍后重试' : '创建项目失败，请稍后重试'));
    }
  } finally {
    confirmLoading.value = false;
  }
}

/** 删除项目（后端软删除并级联软删除该项目下页面） */
async function handleDelete(project: ProjectItem) {
  try {
    const res: any = await deleteDesignProject(project.id);
    // R.fail(code=500) 会被 intercept 直接返回、不 reject，必须显式判断 code
    if (!isBizSuccess(res)) {
      message.error(bizErrorMessage(res, '删除项目失败'));
      return;
    }
    message.success('项目已删除');
    loadProjects();
  } catch (e: any) {
    // 业务失败已由请求封装提示，此处仅兜底网络/异常
    if (!e?._responseData) {
      message.error(e?.message || '删除项目失败，请稍后重试');
    }
  }
}

onMounted(() => {
  loadProjects();
  // 20260913-chenweihua-进入列表页即空闲注册设计器，点击时 ensureDesignLoaded 可短路
  preloadDesignModules();
});
</script>

<template>
  <div class="ai-project-page">
    <!-- 我的项目 -->
    <div class="section-header">
      <h2 class="section-title">我的项目</h2>
      <NButton type="primary" class="create-btn" @click="openModal">
        <template #icon>
          <i class="btn-icon i-material-symbols:add"></i>
        </template>
        新建项目
      </NButton>
    </div>

    <div class="my-project-content">
      <NSpin :show="listLoading">
        <template v-if="projectList.length === 0">
          <div class="empty-state">
            <div class="empty-folder">
              <i class="folder-icon i-material-symbols:folder-open-outline"></i>
            </div>
            <div class="empty-title">创建你的第一个项目</div>
            <div class="empty-desc">共享团队上下文，让成员与 AI 协同共创</div>
          </div>
        </template>
        <template v-else>
          <NGrid :cols="4" :x-gap="16" :y-gap="16" class="project-grid">
            <template v-for="project in projectList" :key="project.id">
              <NGi v-if="project">
                <NCard
                  hoverable
                  class="project-card"
                  @click="openEditor(project, $event)"
                  @click.middle.prevent="openEditor(project, $event)"
                  @mouseenter="warmEditor(project.id)"
                >
                  <NTooltip trigger="hover" placement="bottom" :show-arrow="false">
                    <template #trigger>
                      <div class="project-card-main">
                        <div class="project-name">{{ project.name }}</div>
                        <div class="project-desc">{{ project.description || '暂无说明' }}</div>
                      </div>
                    </template>
                    <!-- 悬停展示完整配置信息，卡片默认仅展示名称与说明 -->
                    <div class="project-hover-info">
                      <div class="hover-row">
                        <span class="hover-label">布局模式</span>
                        <span class="hover-value">{{ project.layoutModeLabel }}</span>
                      </div>
                      <div class="hover-row">
                        <span class="hover-label">使用部门</span>
                        <span class="hover-value">{{ joinNames(project.departments) }}</span>
                      </div>
                      <div class="hover-row">
                        <span class="hover-label">使用人员</span>
                        <span class="hover-value">{{ joinNames(project.users) }}</span>
                      </div>
                      <div class="hover-row">
                        <span class="hover-label">使用角色</span>
                        <span class="hover-value">{{ joinNames(project.roles) }}</span>
                      </div>
                      <div class="hover-row">
                        <span class="hover-label">维护人员</span>
                        <span class="hover-value">{{ joinNames(project.maintainers) }}</span>
                      </div>
                    </div>
                  </NTooltip>
                  <div class="project-footer">
                    <div class="project-time">创建于 {{ project.createTime }}</div>
                    <div class="project-actions" @click.stop>
                      <NButton size="tiny" quaternary type="primary" @click="openEdit(project)">编辑</NButton>
                      <NPopconfirm @positive-click="handleDelete(project)">
                        <template #trigger>
                          <NButton size="tiny" quaternary type="error">删除</NButton>
                        </template>
                        确认删除项目「{{ project.name }}」？删除后该项目下页面也将一并删除。
                      </NPopconfirm>
                    </div>
                  </div>
                </NCard>
              </NGi>
            </template>
          </NGrid>
        </template>
      </NSpin>
    </div>

    <!-- 新建项目弹窗 -->
    <NModal
      v-model:show="visible"
      preset="card"
      :title="modalTitle"
      :style="{ width: '720px', maxHeight: '85vh' }"
      :mask-closable="false"
      :closable="true"
      :bordered="false"
    >
      <NForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="100"
        class="project-form"
      >
        <NFormItem label="项目名称" path="name">
          <NInput v-model:value="formData.name" placeholder="请输入项目名称" />
        </NFormItem>
        <NFormItem label="项目说明">
          <NInput v-model:value="formData.description" type="textarea" :rows="3" placeholder="请输入项目说明" />
        </NFormItem>
        <NFormItem label="布局模式">
          <NRadioGroup v-model:value="formData.layoutMode" class="layout-radio-group">
            <NRadio v-for="opt in DESIGN_PROJECT_LAYOUT_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="使用部门">
          <div class="selector-field">
            <NButton quaternary type="primary" size="small" @click="openDeptSelector">
              <template #icon>
                <i class="field-icon i-material-symbols:add"></i>
              </template>
              选择部门
            </NButton>
            <div v-if="formData.departments.length" class="selected-wrap">
              <template v-for="dept in formData.departments" :key="String(dept.id)">
                <NTag v-if="dept" closable type="info" :bordered="false" @close="removeDept(dept)">
                  {{ dept.name }}
                </NTag>
              </template>
            </div>
            <span v-else class="field-placeholder">请选择使用部门</span>
          </div>
        </NFormItem>
        <NFormItem label="使用人员">
          <div class="selector-field">
            <NButton quaternary type="primary" size="small" @click="openUserSelector">
              <template #icon>
                <i class="field-icon i-material-symbols:add"></i>
              </template>
              选择人员
            </NButton>
            <div v-if="formData.users.length" class="selected-wrap">
              <template v-for="user in formData.users" :key="String(user.id)">
                <NTag v-if="user" closable type="info" :bordered="false" @close="removeUser('users', user)">
                  {{ user.name }}
                </NTag>
              </template>
            </div>
            <span v-else class="field-placeholder">请选择使用人员</span>
          </div>
        </NFormItem>
        <NFormItem label="使用角色">
          <div class="selector-field">
            <NButton quaternary type="primary" size="small" @click="openRoleSelector">
              <template #icon>
                <i class="field-icon i-material-symbols:add"></i>
              </template>
              选择角色
            </NButton>
            <div v-if="formData.role" class="selected-wrap">
              <NTag closable type="info" :bordered="false" @close="removeRole">
                {{ formData.role.name }}
              </NTag>
            </div>
            <span v-else class="field-placeholder">请选择使用角色</span>
          </div>
        </NFormItem>
        <NFormItem label="维护人员">
          <div class="selector-field">
            <NButton quaternary type="primary" size="small" @click="openMaintainerSelector">
              <template #icon>
                <i class="field-icon i-material-symbols:add"></i>
              </template>
              选择人员
            </NButton>
            <div v-if="formData.maintainers.length" class="selected-wrap">
              <template v-for="user in formData.maintainers" :key="String(user.id)">
                <NTag v-if="user" closable type="info" :bordered="false" @close="removeUser('maintainers', user)">
                  {{ user.name }}
                </NTag>
              </template>
            </div>
            <span v-else class="field-placeholder">请选择维护人员</span>
          </div>
        </NFormItem>
      </NForm>

      <!-- 部门 / 人员 / 角色选择器（来自选择器组件使用指南） -->
      <DepartmentSelector ref="deptSelectorRef" :multiple="true" @confirm="handleDeptConfirm" />
      <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserConfirm" />
      <RoleSelector ref="roleSelectorRef" @confirm="handleRoleConfirm" />
      <UserSelector ref="maintainerSelectorRef" :limit="0" @confirm="handleMaintainerConfirm" />

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" :loading="confirmLoading" @click="handleSubmit">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.ai-project-page {
  min-height: 100vh;
  padding: 24px 32px 48px;
  background: rgb(var(--container-bg-color));
  box-sizing: border-box;
}

.create-btn {
  height: 36px;
  padding: 0 18px;
  font-size: 14px;
  border-radius: 6px;
  flex-shrink: 0;
  white-space: nowrap;
}

.btn-icon {
  font-size: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  gap: 16px;
}

.section-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--n-text-color-1);
  min-width: 0;
}

.my-project-content {
  min-height: 220px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 0;
}

.empty-folder {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--n-action-color);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.folder-icon {
  font-size: 28px;
  color: var(--n-text-color-3);
}

.empty-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--n-text-color-1);
  margin-bottom: 8px;
}

.empty-desc {
  font-size: 13px;
  color: var(--n-text-color-3);
}

.project-grid {
  margin-top: 8px;
}

.project-card {
  border-radius: 8px;
  cursor: pointer;
  overflow: hidden;
}

/* 固定卡片内容高度，说明文字长短不一时所有卡片高度保持一致 */
.project-card :deep(.n-card__content) {
  padding: 12px 16px;
  height: 132px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.project-card-main {
  display: flex;
  flex-direction: column;
}

.project-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--n-text-color-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-desc {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-top: 6px;
  /* 固定两行高度，短说明也占两行，保证卡片内容垂直对齐一致 */
  height: 40px;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-all;
}

.project-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
}

.project-time {
  font-size: 12px;
  color: var(--n-text-color-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

/* 悬停浮层：展示布局模式、部门、人员等完整配置信息 */
.project-hover-info {
  padding: 4px 0;
}

.hover-row {
  display: flex;
  align-items: flex-start;
  font-size: 13px;
  line-height: 22px;
}

.hover-label {
  color: var(--n-text-color-3);
  margin-right: 8px;
  flex-shrink: 0;
}

.hover-value {
  color: var(--n-text-color-1);
  word-break: break-all;
}

.project-form {
  padding: 8px 4px 0;
}

.project-form :deep(.n-form-item) {
  margin-bottom: 18px;
}

/* 布局模式单选：6 个选项横向排列，空间不足自动换行 */
.layout-radio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  align-items: center;
}

.selector-field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 32px;
}

.field-icon {
  font-size: 16px;
  color: rgb(var(--primary-color));
}

.selected-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.field-placeholder {
  font-size: 13px;
  color: var(--n-text-color-3);
}
</style>
