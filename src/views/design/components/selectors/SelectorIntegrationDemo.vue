<template>
  <div class="selector-integration-demo">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>Vue 2 Options API 中集成 Element Plus 选择器示例</span>
        </div>
      </template>

      <!-- 用户选择器 -->
      <div class="demo-section">
        <h4>用户选择器</h4>
        <el-button type="primary" @click="openUserSelector">
          选择人员 (limit={{ userLimitNum }})
        </el-button>
        <div v-if="selectedUsers.length > 0" class="result">
          已选：<el-tag v-for="u in selectedUsers" :key="u.id" closable @close="removeUser(u.id)">
            {{ u.name }}
          </el-tag>
        </div>
      </div>

      <!-- 表单选择器 -->
      <div class="demo-section">
        <h4>表单选择器</h4>
        <el-button type="primary" @click="openFormSelector">选择表单</el-button>
        <div v-if="selectedForm" class="result">
          已选：<el-tag type="success">{{ selectedForm.name }}</el-tag>
        </div>
      </div>

      <!-- 角色选择器 -->
      <div class="demo-section">
        <h4>角色选择器</h4>
        <el-button type="primary" @click="openRoleSelector">选择角色</el-button>
        <div v-if="selectedRole" class="result">
          已选：<el-tag type="success">{{ selectedRole.name }}</el-tag>
        </div>
      </div>

      <!-- 部门选择器 -->
      <div class="demo-section">
        <h4>部门选择器</h4>
        <el-button type="primary" @click="openDeptSelector">选择部门</el-button>
        <div v-if="selectedDept" class="result">
          已选：<el-tag type="success">{{ selectedDept.name }}</el-tag>
        </div>
      </div>

      <!-- 岗位选择器 -->
      <div class="demo-section">
        <h4>岗位选择器</h4>
        <el-button type="primary" @click="openPositionSelector">选择岗位</el-button>
        <div v-if="selectedPosition" class="result">
          已选：<el-tag type="success">{{ selectedPosition.label }}</el-tag>
        </div>
      </div>
    </el-card>

    <!-- ========== Element Plus 选择器组件 ========== -->
    <UserSelector
      ref="userSelectorRef"
      :limit="userLimitNum"
      @confirm="handleUserConfirm"
      @cancel="handleCancel('user')"
    />

    <FormSelector
      ref="formSelectorRef"
      @confirm="handleFormConfirm"
      @cancel="handleCancel('form')"
    />

    <RoleSelector
      ref="roleSelectorRef"
      @confirm="handleRoleConfirm"
      @cancel="handleCancel('role')"
    />

    <DepartmentSelector
      ref="deptSelectorRef"
      @confirm="handleDeptConfirm"
      @cancel="handleCancel('dept')"
    />

    <PositionSelector
      ref="positionSelectorRef"
      @confirm="handlePositionConfirm"
      @cancel="handleCancel('position')"
    />
  </div>
</template>

<script>
/**
 * Vue 2 Options API 中集成 Element Plus 选择器示例
 *
 * 该示例展示如何在 Vue 2 Options API 组件中：
 * 1. 导入 Element Plus 选择器组件
 * 2. 注册组件
 * 3. 使用 ref 调用组件方法
 * 4. 适配回调函数
 *
 * 对于 ProcessDefSet.vue 这类大型 Vue 2 组件，
 * 建议使用适配器模式（Adapter Pattern）来桥接新旧组件。
 */
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import FormSelector from '@/views/design/components/FormSelector/index.vue';
import RoleSelector from '@/views/design/components/RoleSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import PositionSelector from '@/views/design/components/PositionSelector/index.vue';

export default {
  name: 'SelectorIntegrationDemo',

  // ========== 1. 注册组件 ==========
  components: {
    UserSelector,
    FormSelector,
    RoleSelector,
    DepartmentSelector,
    PositionSelector,
  },

  // ========== 2. 数据 ==========
  data() {
    return {
      // 选择器限制
      userLimitNum: 0, // 0 表示不限制

      // 选中数据
      selectedUsers: [],
      selectedForm: null,
      selectedRole: null,
      selectedDept: null,
      selectedPosition: null,
    };
  },

  // ========== 3. 方法 ==========
  methods: {
    // ========== 打开选择器 ==========

    openUserSelector() {
      // 直接调用组件暴露的方法
      this.$refs.userSelectorRef?.show(this.selectedUsers);
    },

    openFormSelector() {
      this.$refs.formSelectorRef?.show(this.selectedForm);
    },

    openRoleSelector() {
      this.$refs.roleSelectorRef?.show(this.selectedRole);
    },

    openDeptSelector() {
      this.$refs.deptSelectorRef?.show(this.selectedDept);
    },

    openPositionSelector() {
      this.$refs.positionSelectorRef?.show(this.selectedPosition);
    },

    // ========== 确认回调 ==========

    handleUserConfirm(users) {
      // 新组件返回的用户格式可能与原有格式不同
      // 需要适配字段名
      this.selectedUsers = users.map(user => ({
        id: user.id,
        name: user.name,
        // 适配字段名：原组件可能使用 loginame
        loginame: user.account || user.loginame || user.userName,
        // 适配字段名：原组件可能使用 photo
        photo: user.photo || user.headIcon,
      }));
      console.log('用户选择结果（适配后）:', this.selectedUsers);
    },

    handleFormConfirm(form) {
      // 表单选择器返回的是单个表单对象
      this.selectedForm = {
        id: form.id,
        name: form.name,
        code: form.code,
        version: form.version,
      };
      console.log('表单选择结果:', this.selectedForm);
    },

    handleRoleConfirm(role) {
      // 角色选择器返回的是单个角色对象
      this.selectedRole = {
        id: role.id,
        name: role.name,
        code: role.code,
      };
      console.log('角色选择结果:', this.selectedRole);
    },

    handleDeptConfirm(dept) {
      // 部门选择器返回的是单个部门对象
      // 需要适配字段名（与 ProcessDefSet.vue 的 setSelectDept 兼容）
      this.selectedDept = {
        id: dept.id,
        // 原组件使用 title，这里适配
        title: dept.name,
        name: dept.name,
      };
      console.log('部门选择结果:', this.selectedDept);
    },

    handlePositionConfirm(position) {
      // 岗位选择器返回的是单个岗位对象
      this.selectedPosition = {
        value: position.value,
        label: position.label,
      };
      console.log('岗位选择结果:', this.selectedPosition);
    },

    // ========== 取消回调 ==========

    handleCancel(type) {
      console.log(`${type} 选择器已取消`);
    },

    // ========== 辅助方法 ==========

    removeUser(userId) {
      this.selectedUsers = this.selectedUsers.filter(u => u.id !== userId);
    },
  },
};
</script>

<style scoped>
.selector-integration-demo {
  padding: 20px;
}

.card-header {
  font-size: 16px;
  font-weight: 600;
}

.demo-section {
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #ebeef5;
}

.demo-section:last-child {
  border-bottom: none;
}

.demo-section h4 {
  margin-bottom: 12px;
  color: #303133;
}

.result {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
