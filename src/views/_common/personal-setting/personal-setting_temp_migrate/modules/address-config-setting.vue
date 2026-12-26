<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { NAlert, NButton, NCard, NForm, NFormItem, NGi, NGrid, NInput, NSelect, NSpace, NSpin } from 'naive-ui';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({
  name: 'AddressConfigSetting'
});

const loading = ref(false);
const saving = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector>>();
const userSelectorType = ref('');

const addressData = reactive({
  dataLevel: 3,
  deptUserName: '',
  deptUserId: '',
  deptUserList: [] as any[],
  companyUserName: '',
  companyUserId: '',
  companyUserList: [] as any[],
  organizationUserName: '',
  organizationUserId: '',
  organizationUserList: [] as any[]
});

const dataLevelOptions = [
  { label: '仅一级公司', value: 0 },
  { label: '仅二级公司', value: 1 },
  { label: '仅三级公司', value: 2 },
  { label: '全部', value: 3 },
  { label: '仅本部门', value: 4 }
];

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    if (!error && data) {
      // 系统配置为后端动态 JSON，按本页消费的通讯录权限字段在边界收窄
      const config = data as unknown as {
        dataLevel?: number | string;
        deptUserName?: string;
        deptUserId?: string;
        deptUserList?: any[];
        companyUserName?: string;
        companyUserId?: string;
        companyUserList?: any[];
        organizationUserName?: string;
        organizationUserId?: string;
        organizationUserList?: any[];
      };
      if (config.dataLevel !== undefined) addressData.dataLevel = Number(config.dataLevel);
      if (config.deptUserName) addressData.deptUserName = config.deptUserName;
      if (config.deptUserId) addressData.deptUserId = config.deptUserId;
      if (config.deptUserList) addressData.deptUserList = config.deptUserList || [];
      if (config.companyUserName) addressData.companyUserName = config.companyUserName;
      if (config.companyUserId) addressData.companyUserId = config.companyUserId;
      if (config.companyUserList) addressData.companyUserList = config.companyUserList || [];
      if (config.organizationUserName) addressData.organizationUserName = config.organizationUserName;
      if (config.organizationUserId) addressData.organizationUserId = config.organizationUserId;
      if (config.organizationUserList) addressData.organizationUserList = config.organizationUserList || [];
    }
  } finally {
    loading.value = false;
  }
}

function openUserSelector(type: string) {
  userSelectorType.value = type;
  let list: any[] = [];
  if (type === 'dept') list = addressData.deptUserList;
  else if (type === 'company') list = addressData.companyUserList;
  else if (type === 'organization') list = addressData.organizationUserList;
  // design 版 UserSelector 仅暴露 show(users)，多选能力由 :limit="0" 承载，预选人员通过参数传入
  userSelectorRef.value?.show(list);
}

function userSelectorCallback(users: any[]) {
  const list = users.map((u: any) => ({ id: u.id, name: u.name, userName: u.name, photo: u.photo }));
  const names = list.map((u: any) => u.name).join('，');
  if (userSelectorType.value === 'dept') {
    addressData.deptUserList = list;
    addressData.deptUserName = names;
    addressData.deptUserId = list.map((u: any) => u.id).join(',');
  } else if (userSelectorType.value === 'company') {
    addressData.companyUserList = list;
    addressData.companyUserName = names;
    addressData.companyUserId = list.map((u: any) => u.id).join(',');
  } else if (userSelectorType.value === 'organization') {
    addressData.organizationUserList = list;
    addressData.organizationUserName = names;
    addressData.organizationUserId = list.map((u: any) => u.id).join(',');
  }
}

async function handleSaveDataLevel() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({ dataLevel: addressData.dataLevel });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveDept() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      deptUserName: addressData.deptUserName,
      deptUserId: addressData.deptUserId
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveCompany() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      companyUserName: addressData.companyUserName,
      companyUserId: addressData.companyUserId
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveOrganization() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      organizationUserName: addressData.organizationUserName,
      organizationUserId: addressData.organizationUserId
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.addressConfig.title') }}</span>
      </template>
      <NAlert type="info" class="mb-16px">
        {{ $t('page.personalSetting.addressConfig.tip') }}
      </NAlert>

      <NForm :label-width="140" :y-gap="16">
        <NFormItem :label="$t('page.personalSetting.addressConfig.defaultPermission')">
          <NSelect v-model:value="addressData.dataLevel" :options="dataLevelOptions" class="w-200px" />
          <NButton type="primary" class="ml-12px" @click="handleSaveDataLevel">
            {{ $t('common.save') }}
          </NButton>
        </NFormItem>
      </NForm>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.addressConfig.viewSettings') }}</span>
      </template>

      <NGrid :cols="1" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.addressConfig.viewDeptOnly')" :label-width="160">
            <NInput v-model:value="addressData.deptUserName" readonly class="w-400px" />
            <NButton class="ml-12px" @click="openUserSelector('dept')">
              {{ $t('common.select') }}
            </NButton>
            <NButton type="primary" class="ml-12px" :loading="saving" @click="handleSaveDept">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.addressConfig.viewCompanyOnly')" :label-width="160">
            <NInput v-model:value="addressData.companyUserName" readonly class="w-400px" />
            <NButton class="ml-12px" @click="openUserSelector('company')">
              {{ $t('common.select') }}
            </NButton>
            <NButton type="primary" class="ml-12px" :loading="saving" @click="handleSaveCompany">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.addressConfig.viewAllOrg')" :label-width="160">
            <NInput v-model:value="addressData.organizationUserName" readonly class="w-400px" />
            <NButton class="ml-12px" @click="openUserSelector('organization')">
              {{ $t('common.select') }}
            </NButton>
            <NButton type="primary" class="ml-12px" :loading="saving" @click="handleSaveOrganization">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>
  </NSpin>

  <UserSelector ref="userSelectorRef" :limit="0" @ok="userSelectorCallback" />
</template>
