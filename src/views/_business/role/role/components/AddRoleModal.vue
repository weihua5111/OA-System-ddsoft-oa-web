<template>
  <NModal
    :show="show"
    preset="dialog"
    :title="isEdit ? '编辑角色' : '新建角色'"
    :style="{ width: '100%', maxWidth: '900px' }"
    :mask-closable="false"
    positive-text="保存"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleClose"
    @update:show="(val) => emit('update:show', val)"
  >
    <NForm
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="100"
    >
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="部门" path="officeName">
            <NSpace align="center">
              <NInput v-model:value="formData.officeName" readonly placeholder="请选择部门" />
              <NButton @click="handleSelectDept">选择</NButton>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="角色名称" path="name">
            <NInput v-model:value="formData.name" placeholder="请输入角色名称" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="英文名称" path="enname">
            <NInput v-model:value="formData.enname" placeholder="请输入英文名称" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="角色类型" path="roleType">
            <NSelect
              v-model:value="formData.roleType"
              :options="roleTypeOptions"
              placeholder="请选择角色类型"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="系统数据" path="sysData">
            <NRadioGroup v-model:value="formData.sysData">
              <NRadio :value="0">否</NRadio>
              <NRadio :value="1">是</NRadio>
            </NRadioGroup>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="是否可用" path="useable">
            <NRadioGroup v-model:value="formData.useable">
              <NRadio :value="0">否</NRadio>
              <NRadio :value="1">是</NRadio>
            </NRadioGroup>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="数据范围" path="dataScope">
            <NSelect
              v-model:value="formData.dataScope"
              :options="dataScopeOptions"
              placeholder="请选择数据范围"
            />
          </NFormItem>
        </NGi>
        <NGi :span="2">
          <NFormItem label="备注" path="remarks">
            <NInput
              v-model:value="formData.remarks"
              type="textarea"
              :rows="3"
              placeholder="请输入备注"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </NForm>

    <!-- 部门选择器 -->
    <DeptSelectorModal
      v-model:show="deptSelectorVisible"
      :limit="1"
      @confirm="handleDeptSelected"
    />
  </NModal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { NModal, NForm, NFormItem, NInput, NSelect, NRadioGroup, NRadio, NButton, NSpace, NGrid, NGi, NInputNumber, useMessage } from 'naive-ui';
import type { FormRules } from 'naive-ui';


;;;

import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import {  RoleInfo,  DataScope } from '@/service/api/system/role';

const props = defineProps<{
  show: boolean;
  editData?: RoleInfo | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const formRef = ref();

// 表单数据
const formData = ref({
  id: null as string | number | null,
  name: '',
  enname: '',
  officeId: null as string | number | null,
  officeName: '',
  roleType: RoleType.ASSIGNMENT,
  dataScope: DataScope.PERSONAL,
  sysData: 0,
  useable: 1,
  remarks: ''
});

// 部门选择器
const deptSelectorVisible = ref(false);

// 角色类型选项
const roleTypeOptions = [
  { label: '任务分配角色', value: RoleType.TASK_ALLOCATION },
  { label: '管理角色', value: RoleType.MANAGEMENT },
  { label: '普通角色', value: RoleType.NORMAL }
];

// 数据范围选项
const dataScopeOptions = [
  { label: '全部数据', value: DataScope.ALL_DATA },
  { label: '公司及以下数据', value: DataScope.COMPANY_FOLLOWING },
  { label: '公司数据', value: DataScope.COMPANY },
  { label: '部门及以下数据', value: DataScope.DEPT_FOLLOWING },
  { label: '部门数据', value: DataScope.DEPT },
  { label: '个人数据', value: DataScope.PERSONAL },
  { label: '按明细设置', value: DataScope.CUSTOM }
];

// 表单验证规则
const rules: FormRules = {
  name: { required: true, message: '请输入角色名称', trigger: 'blur' },
  enname: { required: true, message: '请输入英文名称', trigger: 'blur' }
};

// 是否编辑模式
const isEdit = computed(() => !!props.editData?.id);

// 监听显示状态
watch(() => props.show, (val) => {
  if (val) {
    initForm();
  }
});

// 初始化表单
function initForm() {
  if (props.editData) {
    formData.value = {
      id: props.editData.id || null,
      name: props.editData.name || '',
      enname: props.editData.enname || '',
      officeId: props.editData.officeId || null,
      officeName: props.editData.officeName || '',
      roleType: (props.editData.roleType as RoleType) || RoleType.TASK_ALLOCATION,
      dataScope: Number(props.editData.dataScope) || DataScope.PERSONAL,
      sysData: props.editData.sysData ?? 0,
      useable: props.editData.useable ?? 1,
      remarks: props.editData.remarks || ''
    };
  } else {
    resetForm();
  }
}

// 重置表单
function resetForm() {
  formData.value = {
    id: null,
    name: '',
    enname: '',
    officeId: null,
    officeName: '',
    roleType: RoleType.TASK_ALLOCATION,
    dataScope: DataScope.PERSONAL,
    sysData: 0,
    useable: 1,
    remarks: ''
  };
}

// 选择部门
function handleSelectDept() {
  deptSelectorVisible.value = true;
}

// 部门选择确认
function handleDeptSelected(depts: any[]) {
  if (depts.length > 0) {
    formData.value.officeId = depts[0].id || depts[0].key;
    formData.value.officeName = depts[0].title || depts[0].name;
  }
}

// 提交表单
async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  if (!formData.value.name?.trim()) {
    message.error('角色名称不能为空');
    return;
  }
  if (!formData.value.enname?.trim()) {
    message.error('英文名称不能为空');
    return;
  }

  try {
    const res = await fetchSaveRole(formData.value);
    if (res.code === 0) {
      message.success('保存成功');
      emit('success');
      handleClose();
    } else {
      message.error(res.msg || '保存失败');
    }
  } catch {
    message.error('保存失败');
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:show', false);
}
</script>

<style scoped lang="scss">
.n-form {
  padding: 16px 0;
}
</style>
