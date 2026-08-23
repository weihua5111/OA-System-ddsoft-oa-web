<template>
  <div class="selector-demo">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>选择器组件示例</span>
          <el-button type="primary" link @click="resetAll">重置所有</el-button>
        </div>
      </template>

      <div class="demo-content">
        <!-- 用户选择器 -->
        <div class="demo-section">
          <div class="section-title">
            <span>1. 用户选择器</span>
            <el-tag type="primary" size="small">多选</el-tag>
          </div>
          <div class="section-desc">支持最近、组织、分组、收藏四个页签，可多选人员</div>
          <div class="section-control">
            <el-button type="primary" @click="openUserSelector">
              <el-icon><User /></el-icon>
              选择人员
            </el-button>
            <div v-if="selectedUsers.length > 0" class="selected-tags">
              <el-tag
                v-for="user in selectedUsers"
                :key="user.id"
                closable
                @close="removeUser(user.id)"
              >
                {{ user.name }}
              </el-tag>
            </div>
          </div>
        </div>

        <el-divider />

        <!-- 表单选择器 -->
        <div class="demo-section">
          <div class="section-title">
            <span>2. 表单选择器</span>
            <el-tag size="small">单选</el-tag>
          </div>
          <div class="section-desc">从表单列表中选择一个表单，支持搜索和分页</div>
          <div class="section-control">
            <el-button type="primary" @click="openFormSelector">
              <el-icon><Document /></el-icon>
              选择表单
            </el-button>
            <div v-if="selectedForm" class="selected-info">
              <el-tag type="success">
                {{ selectedForm.name }}
              </el-tag>
              <span class="info-text">编码: {{ selectedForm.code }}</span>
            </div>
          </div>
        </div>

        <el-divider />

        <!-- 角色选择器 -->
        <div class="demo-section">
          <div class="section-title">
            <span>3. 角色选择器</span>
            <el-tag size="small">单选</el-tag>
          </div>
          <div class="section-desc">从角色列表中选择一个角色</div>
          <div class="section-control">
            <el-button type="primary" @click="openRoleSelector">
              <el-icon><Key /></el-icon>
              选择角色
            </el-button>
            <div v-if="selectedRole" class="selected-info">
              <el-tag type="success">
                {{ selectedRole.name }}
              </el-tag>
              <span v-if="selectedRole.code" class="info-text">编码: {{ selectedRole.code }}</span>
            </div>
          </div>
        </div>

        <el-divider />

        <!-- 部门选择器 -->
        <div class="demo-section">
          <div class="section-title">
            <span>4. 部门选择器</span>
            <el-tag size="small">单选</el-tag>
          </div>
          <div class="section-desc">从组织架构树中选择一个部门</div>
          <div class="section-control">
            <el-button type="primary" @click="openDeptSelector">
              <el-icon><OfficeBuilding /></el-icon>
              选择部门
            </el-button>
            <div v-if="selectedDept" class="selected-info">
              <el-tag type="success">
                {{ selectedDept.name }}
              </el-tag>
              <span v-if="selectedDept.count" class="info-text">人数: {{ selectedDept.count }}</span>
            </div>
          </div>
        </div>

        <el-divider />

        <!-- 岗位选择器 -->
        <div class="demo-section">
          <div class="section-title">
            <span>5. 岗位选择器</span>
            <el-tag size="small">单选</el-tag>
          </div>
          <div class="section-desc">从岗位列表中选择一个岗位</div>
          <div class="section-control">
            <el-button type="primary" @click="openPositionSelector">
              <el-icon><Briefcase /></el-icon>
              选择岗位
            </el-button>
            <div v-if="selectedPosition" class="selected-info">
              <el-tag type="success">
                {{ selectedPosition.label }}
              </el-tag>
            </div>
          </div>
        </div>
      </div>
    </el-card>

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="10"
      @confirm="handleUserConfirm"
      @cancel="handleUserCancel"
    />

    <!-- 表单选择器 -->
    <FormSelector
      ref="formSelectorRef"
      @confirm="handleFormConfirm"
      @cancel="handleFormCancel"
    />

    <!-- 角色选择器 -->
    <RoleSelector
      ref="roleSelectorRef"
      @confirm="handleRoleConfirm"
      @cancel="handleRoleCancel"
    />

    <!-- 部门选择器 -->
    <DepartmentSelector
      ref="deptSelectorRef"
      @confirm="handleDeptConfirm"
      @cancel="handleDeptCancel"
    />

    <!-- 岗位选择器 -->
    <PositionSelector
      ref="positionSelectorRef"
      @confirm="handlePositionConfirm"
      @cancel="handlePositionCancel"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import {
  User,
  Document,
  Key,
  OfficeBuilding,
  Briefcase
} from "@element-plus/icons-vue";
import UserSelector from "@/views/design/components/UserSelector/index.vue";
import FormSelector from "@/views/design/components/FormSelector/index.vue";
import RoleSelector from "@/views/design/components/RoleSelector/index.vue";
import DepartmentSelector from "@/views/design/components/DepartmentSelector/index.vue";
import PositionSelector from "@/views/design/components/PositionSelector/index.vue";

defineOptions({ name: "SelectorDemoPage" });

// ==================== Refs ====================

const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const formSelectorRef = ref<InstanceType<typeof FormSelector> | null>(null);
const roleSelectorRef = ref<InstanceType<typeof RoleSelector> | null>(null);
const deptSelectorRef = ref<InstanceType<typeof DepartmentSelector> | null>(null);
const positionSelectorRef = ref<InstanceType<typeof PositionSelector> | null>(null);

// ==================== 选中数据 ====================

interface UserItem {
  id: string | number;
  name: string;
  account?: string;
  organize?: string;
  organizeId?: string;
  headIcon?: string;
  gender?: number;
  enabledMark?: number;
}

interface FormItem {
  id: string;
  name: string;
  code: string;
  version: number;
  createByName?: string;
  createTime?: string;
}

interface RoleItem {
  id: string | number;
  name: string;
  code?: string;
  status?: number;
}

interface DeptItem {
  id: string | number;
  name: string;
  parentId?: string | number;
  count?: number;
  children?: DeptItem[];
}

interface PositionItem {
  label: string;
  value: string;
}

const selectedUsers = ref<UserItem[]>([]);
const selectedForm = ref<FormItem | null>(null);
const selectedRole = ref<RoleItem | null>(null);
const selectedDept = ref<DeptItem | null>(null);
const selectedPosition = ref<PositionItem | null>(null);

// ==================== 打开选择器 ====================

function openUserSelector() {
  userSelectorRef.value?.show(selectedUsers.value);
}

function openFormSelector() {
  formSelectorRef.value?.show(selectedForm.value);
}

function openRoleSelector() {
  roleSelectorRef.value?.show(selectedRole.value);
}

function openDeptSelector() {
  deptSelectorRef.value?.show(selectedDept.value);
}

function openPositionSelector() {
  positionSelectorRef.value?.show(selectedPosition.value);
}

// ==================== 确认回调 ====================

function handleUserConfirm(users: UserItem[]) {
  selectedUsers.value = users;
  console.log("选中的用户:", users);
}

function handleUserCancel() {
  console.log("用户选择器取消");
}

function handleFormConfirm(form: FormItem) {
  selectedForm.value = form;
  console.log("选中的表单:", form);
}

function handleFormCancel() {
  console.log("表单选择器取消");
}

function handleRoleConfirm(role: RoleItem) {
  selectedRole.value = role;
  console.log("选中的角色:", role);
}

function handleRoleCancel() {
  console.log("角色选择器取消");
}

function handleDeptConfirm(dept: DeptItem) {
  selectedDept.value = dept;
  console.log("选中的部门:", dept);
}

function handleDeptCancel() {
  console.log("部门选择器取消");
}

function handlePositionConfirm(position: PositionItem) {
  selectedPosition.value = position;
  console.log("选中的岗位:", position);
}

function handlePositionCancel() {
  console.log("岗位选择器取消");
}

// ==================== 辅助方法 ====================

function removeUser(userId: string | number) {
  selectedUsers.value = selectedUsers.value.filter(u => u.id !== userId);
}

function resetAll() {
  selectedUsers.value = [];
  selectedForm.value = null;
  selectedRole.value = null;
  selectedDept.value = null;
  selectedPosition.value = null;
}
</script>

<style scoped lang="scss">
.selector-demo {
  padding: 20px;
  max-width: 900px;
  margin: 0 auto;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;

  span {
    font-size: 16px;
    font-weight: 600;
  }
}

.demo-content {
  padding: 8px 0;
}

.demo-section {
  padding: 12px 0;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}

.section-desc {
  font-size: 13px;
  color: #909399;
  margin-bottom: 12px;
}

.section-control {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1;
}

.selected-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.info-text {
  font-size: 12px;
  color: #909399;
}
</style>
