<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NButton,
  NSpace,
  NSpin,
  NAlert
} from 'naive-ui';
import { $t } from '@/locales';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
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
      if (data.dataLevel !== undefined) addressData.dataLevel = Number(data.dataLevel);
      if (data.deptUserName) addressData.deptUserName = data.deptUserName;
      if (data.deptUserId) addressData.deptUserId = data.deptUserId;
      if (data.deptUserList) addressData.deptUserList = data.deptUserList || [];
      if (data.companyUserName) addressData.companyUserName = data.companyUserName;
      if (data.companyUserId) addressData.companyUserId = data.companyUserId;
      if (data.companyUserList) addressData.companyUserList = data.companyUserList || [];
      if (data.organizationUserName) addressData.organizationUserName = data.organizationUserName;
      if (data.organizationUserId) addressData.organizationUserId = data.organizationUserId;
      if (data.organizationUserList) addressData.organizationUserList = data.organizationUserList || [];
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
  userSelectorRef.value?.open({ multiple: true, selectedList: list });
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
          <NSelect
            v-model:value="addressData.dataLevel"
            :options="dataLevelOptions"
            class="w-200px"
          />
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
            <NInput
              v-model:value="addressData.deptUserName"
              readonly
              class="w-400px"
            />
            <NButton class="ml-12px" @click="openUserSelector('dept')">
              {{ $t('common.select') }}
            </NButton>
            <NButton type="primary" class="ml-12px" @click="handleSaveDept" :loading="saving">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.addressConfig.viewCompanyOnly')" :label-width="160">
            <NInput
              v-model:value="addressData.companyUserName"
              readonly
              class="w-400px"
            />
            <NButton class="ml-12px" @click="openUserSelector('company')">
              {{ $t('common.select') }}
            </NButton>
            <NButton type="primary" class="ml-12px" @click="handleSaveCompany" :loading="saving">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.addressConfig.viewAllOrg')" :label-width="160">
            <NInput
              v-model:value="addressData.organizationUserName"
              readonly
              class="w-400px"
            />
            <NButton class="ml-12px" @click="openUserSelector('organization')">
              {{ $t('common.select') }}
            </NButton>
            <NButton type="primary" class="ml-12px" @click="handleSaveOrganization" :loading="saving">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>
  </NSpin>

  <UserSelector
    ref="userSelectorRef"
    :limit="0"
    @ok="userSelectorCallback"
  />
</template>
