<script setup lang="ts">
/**
 * 部门配置
 * 真实调用 /system/deptScopeSetting；删除原 mock + TODO + Promise.resolve。
 */
import { computed, onMounted, reactive, ref } from 'vue';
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
import { useAppStore } from '@/store/modules/app';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import { $t } from '@/locales';
import { localizeDeep } from '@/views/wecom/utils/localize';

defineOptions({ name: 'DepartmentSetting' });

const message = useMessage();
const appStore = useAppStore();
const lang = computed<'zh' | 'en'>(() => (appStore.locale === 'en-US' ? 'en' : 'zh'));
const loading = ref(false);
const saving = ref(false);

const defaultDepartment = reactive({ selectedDeptId: '', selectedDeptName: '' });

interface DeptPermissionRow extends DeptScopeSettingItem {}
const deptPermissionList = ref<DeptPermissionRow[]>([]);

const deptSelectorVisible = ref(false);
const currentSelectType = ref<'default' | 'permission'>('default');
const currentPermissionIndex = ref(0);

const _permissionLevelOptions = [
  { label: { zh: '本部门', en: 'This Department' }, value: '1' },
  { label: { zh: '本部门及下级', en: 'This Department and Subordinates' }, value: '2' },
  { label: { zh: '全部部门', en: 'All Departments' }, value: '3' }
];

const permissionLevelOptions = computed(() => localizeDeep(_permissionLevelOptions, lang.value));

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
    message.warning($t('page.personalSetting.departmentSetting.pleaseSelectDefaultDept'));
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
    message.success($t('common.saveSuccess'));
  } catch (e) {
    console.error(e);
    message.error($t('common.saveFailed'));
  } finally {
    saving.value = false;
  }
}

async function onSaveDeptPermission(index: number) {
  const item = deptPermissionList.value[index];
  if (!item.deptId) {
    message.warning($t('page.personalSetting.departmentSetting.pleaseSelectDept'));
    return;
  }
  saving.value = true;
  try {
    await deptScopeSettingApi.save(item);
    message.success($t('common.saveSuccess'));
  } catch (e) {
    console.error(e);
    message.error($t('common.saveFailed'));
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
    message.success($t('page.personalSetting.departmentSetting.deleted'));
  } catch (e) {
    console.error(e);
    message.error($t('common.deleteFailed'));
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
  <NCard :title="$t('page.personalSetting.departmentSetting.title')" :bordered="false" class="dept-setting-card">
    <NSpin :show="loading">
      <NAlert
        :title="$t('page.personalSetting.departmentSetting.defaultTitle')"
        type="info"
        :show-icon="true"
        style="margin-bottom: 24px"
      >
        <NForm label-placement="left" label-width="120">
          <NFormItem :label="$t('page.personalSetting.departmentSetting.defaultSelectDept')">
            <NInput
              :value="defaultDepartment.selectedDeptName"
              :placeholder="$t('page.personalSetting.departmentSetting.selectDefaultDeptPlaceholder')"
              readonly
              style="width: 300px"
              @click="openDefaultDeptSelector"
            >
              <template #suffix>
                <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
              </template>
            </NInput>
            <NButton type="primary" size="small" :loading="saving" style="margin-left: 16px" @click="onSaveDefaultDept">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NForm>
      </NAlert>

      <NDivider />

      <div class="section-header">
        <span class="section-title">{{ $t('page.personalSetting.departmentSetting.deptPermissionConfig') }}</span>
        <NButton type="primary" size="small" @click="addDeptPermission">
          <template #icon>
            <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
          </template>
          {{ $t('page.personalSetting.departmentSetting.addDeptPermission') }}
        </NButton>
      </div>

      <div v-if="deptPermissionList.length === 0" class="empty-state">
        <NEmpty :description="$t('page.personalSetting.departmentSetting.noConfig')">
          <template #extra>
            <NButton type="primary" size="small" @click="addDeptPermission">
              {{ $t('page.personalSetting.departmentSetting.addConfig') }}
            </NButton>
          </template>
        </NEmpty>
      </div>

      <div v-else class="permission-list">
        <div v-for="(item, index) in deptPermissionList" :key="item.id ?? index" class="permission-item">
          <NGrid :cols="4" :x-gap="16" :y-gap="12">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.departmentSetting.dept')" label-placement="top">
                <NInput
                  :value="item.deptName"
                  :placeholder="$t('page.personalSetting.departmentSetting.selectDeptPlaceholder')"
                  readonly
                  @click="openPermissionDeptSelector(index)"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.departmentSetting.permissionLevel')" label-placement="top">
                <NSelect v-model:value="item.permissionLevel" :options="permissionLevelOptions" placeholder="请选择" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.departmentSetting.enableStatus')" label-placement="top">
                <NSwitch v-model:value="item.isEnabled" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('common.operate')" label-placement="top">
                <NSpace>
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveDeptPermission(index)">
                    {{ $t('common.save') }}
                  </NButton>
                  <NPopconfirm @positive-click="onDeleteDeptPermission(index)">
                    <template #trigger>
                      <NButton type="error" size="small">{{ $t('common.delete') }}</NButton>
                    </template>
                    <template #default>
                      <span>{{ $t('page.personalSetting.departmentSetting.confirmDeleteConfig') }}</span>
                    </template>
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
