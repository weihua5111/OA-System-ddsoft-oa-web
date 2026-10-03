<script setup lang="ts">
/**
 * 部门配置
 * 真实调用 /system/deptScopeSetting；删除原 mock + TODO + Promise.resolve。
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  useMessage
} from 'naive-ui';
import { AddCircleOutline, BusinessOutline } from '@vicons/ionicons5';
import { type DeptScopeSettingItem, deptScopeSettingApi } from '@/service/api/system/personal-setting';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';

defineOptions({ name: 'DepartmentSetting' });

const message = useMessage();
const loading = ref(false);
const saving = ref(false);

const defaultDepartment = reactive({ selectedDeptId: '', selectedDeptName: '' });

interface DeptPermissionRow extends DeptScopeSettingItem {}
const deptPermissionList = ref<DeptPermissionRow[]>([]);

const deptSelectorVisible = ref(false);
const currentSelectType = ref<'default' | 'permission'>('default');
const currentPermissionIndex = ref(0);

const permissionLevelOptions = [
  { label: '本部门', value: '1' },
  { label: '本部门及下级', value: '2' },
  { label: '全部部门', value: '3' }
];

function openDefaultDeptSelector() {
  currentSelectType.value = 'default';
  deptSelectorVisible.value = true;
}
function openPermissionDeptSelector(index: number) {
  currentSelectType.value = 'permission';
  currentPermissionIndex.value = index;
  deptSelectorVisible.value = true;
}
function onDeptConfirm(depts: Array<{ key: string | number; title: string }>) {
  if (depts?.length) {
    const dept = depts[0];
    if (currentSelectType.value === 'default') {
      defaultDepartment.selectedDeptId = String(dept.key);
      defaultDepartment.selectedDeptName = dept.title;
    } else {
      const i = currentPermissionIndex.value;
      deptPermissionList.value[i].deptId = dept.key as any;
      deptPermissionList.value[i].deptName = dept.title;
    }
  }
  deptSelectorVisible.value = false;
}
function addDeptPermission() {
  deptPermissionList.value.push({
    scopeType: 'permission',
    deptId: '',
    deptName: '',
    permissionLevel: '1',
    isEnabled: '1',
    sort: 0
  });
}
function deleteDeptPermission(index: number) {
  deptPermissionList.value.splice(index, 1);
}

async function onSaveDefaultDept() {
  if (!defaultDepartment.selectedDeptId) {
    message.warning('请选择默认部门');
    return;
  }
  saving.value = true;
  try {
    await deptScopeSettingApi.save({
      scopeType: 'default',
      deptId: defaultDepartment.selectedDeptId as any,
      deptName: defaultDepartment.selectedDeptName,
      isDefault: '1',
      isEnabled: '1'
    });
    message.success('保存成功');
  } catch (e) {
    console.error(e);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveDeptPermission(index: number) {
  const item = deptPermissionList.value[index];
  if (!item.deptId) {
    message.warning('请选择部门');
    return;
  }
  saving.value = true;
  try {
    await deptScopeSettingApi.save(item);
    message.success('保存成功');
  } catch (e) {
    console.error(e);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onDeleteDeptPermission(index: number) {
  const item = deptPermissionList.value[index];
  if (!item.id) {
    deptPermissionList.value.splice(index, 1);
    return;
  }
  saving.value = true;
  try {
    await deptScopeSettingApi.delete(item.id);
    deptPermissionList.value.splice(index, 1);
    message.success('已删除');
  } catch (e) {
    console.error(e);
    message.error('删除失败');
  } finally {
    saving.value = false;
  }
}

async function loadData() {
  loading.value = true;
  try {
    const defaults = await deptScopeSettingApi.list('default');
    const permissions = await deptScopeSettingApi.list('permission');
    const d = defaults.data?.[0];
    if (d) {
      defaultDepartment.selectedDeptId = String(d.deptId ?? '');
      defaultDepartment.selectedDeptName = d.deptName ?? '';
    }
    deptPermissionList.value = (permissions.data || []) as DeptPermissionRow[];
  } catch (e) {
    console.error('加载部门配置失败', e);
  } finally {
    loading.value = false;
  }
}

onMounted(loadData);
</script>

<template>
  <NCard title="部门配置" :bordered="false" class="dept-setting-card">
    <NSpin :show="loading">
      <NAlert title="默认部门设置" type="info" :show-icon="true" style="margin-bottom: 24px">
        <NForm label-placement="left" label-width="120">
          <NFormItem label="默认选择部门">
            <NInput
              :value="defaultDepartment.selectedDeptName"
              placeholder="点击选择默认部门"
              readonly
              style="width: 300px"
              @click="openDefaultDeptSelector"
            >
              <template #suffix>
                <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
              </template>
            </NInput>
            <NButton type="primary" size="small" :loading="saving" style="margin-left: 16px" @click="onSaveDefaultDept">
              保存
            </NButton>
          </NFormItem>
        </NForm>
      </NAlert>

      <NDivider />

      <div class="section-header">
        <span class="section-title">部门权限配置</span>
        <NButton type="primary" size="small" @click="addDeptPermission">
          <template #icon>
            <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
          </template>
          添加部门权限
        </NButton>
      </div>

      <div v-if="deptPermissionList.length === 0" class="empty-state">
        <NEmpty description="暂无部门权限配置">
          <template #extra>
            <NButton type="primary" size="small" @click="addDeptPermission">添加配置</NButton>
          </template>
        </NEmpty>
      </div>

      <div v-else class="permission-list">
        <div v-for="(item, index) in deptPermissionList" :key="item.id ?? index" class="permission-item">
          <NGrid :cols="4" :x-gap="16" :y-gap="12">
            <NGi>
              <NFormItem label="部门" label-placement="top">
                <NInput
                  :value="item.deptName"
                  placeholder="点击选择部门"
                  readonly
                  @click="openPermissionDeptSelector(index)"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="权限级别" label-placement="top">
                <NSelect v-model:value="item.permissionLevel" :options="permissionLevelOptions" placeholder="请选择" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="启用状态" label-placement="top">
                <NSwitch v-model:value="item.isEnabled" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="操作" label-placement="top">
                <NSpace>
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveDeptPermission(index)">
                    保存
                  </NButton>
                  <NPopconfirm @positive-click="onDeleteDeptPermission(index)">
                    <template #trigger>
                      <NButton type="error" size="small">删除</NButton>
                    </template>
                    <template #default><span>确定删除该配置吗？</span></template>
                  </NPopconfirm>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </div>
      </div>

      <DeptSelectorModal v-model:visible="deptSelectorVisible" :single="true" @confirm="onDeptConfirm" />
    </NSpin>
  </NCard>
</template>

<style scoped>
.dept-setting-card {
  max-width: 1200px;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.section-title {
  font-size: 16px;
  font-weight: 600;
}
.empty-state {
  padding: 40px 0;
  text-align: center;
}
.permission-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.permission-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border: 1px solid var(--n-border-color);
}
</style>
