<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInput,
  NSwitch,
  NButton,
  NDataTable,
  NSpace,
  NTag,
  NSpin,
  NModal,
  NPopconfirm
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { $t } from '@/locales';
import {
  fetchGetDemoModeConfig,
  fetchEnableDemoMode,
  fetchDisableDemoMode,
  fetchGetDemoUsers,
  fetchAddDemoUser
} from '@/service/api/system/personal-setting';

defineOptions({
  name: 'DemoModeSetting'
});

const loading = ref(false);
const saving = ref(false);
const demoEnabled = ref(false);
const demoUsers = ref<defs.flowengine.DemoUser[]>([]);
const modalVisible = ref(false);

const modalForm = reactive({
  userName: '',
  password: '',
  name: ''
});

const columns: DataTableColumns<defs.flowengine.DemoUser> = [
  { title: $t('page.personalSetting.demo.userName'), key: 'userName', align: 'center' },
  { title: $t('page.personalSetting.demo.password'), key: 'password', align: 'center' },
  { title: $t('page.personalSetting.demo.name'), key: 'name', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: (row) => {
      return h(NSpace, { size: 'small' }, () => [
        h(NButton, {
          size: 'small',
          type: 'error',
          onClick: () => handleDeleteDemoUser(row.id!)
        }, { default: () => $t('common.delete') })
      ]);
    }
  }
];

import { h } from 'vue';

async function loadData() {
  loading.value = true;
  try {
    const [configRes, usersRes] = await Promise.all([
      fetchGetDemoModeConfig(),
      fetchGetDemoUsers()
    ]);

    if (configRes.data) {
      demoEnabled.value = configRes.data.enabled || false;
    }
    if (usersRes.data) {
      demoUsers.value = usersRes.data;
    }
  } finally {
    loading.value = false;
  }
}

async function handleToggleDemoMode() {
  saving.value = true;
  try {
    const api = demoEnabled.value ? fetchEnableDemoMode : fetchDisableDemoMode;
    const { error } = await api();
    if (!error) {
      window.$message?.success($t('common.operationSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleAddDemoUser() {
  if (!modalForm.userName || !modalForm.password) {
    window.$message?.warning($t('page.personalSetting.demo.fillRequiredFields'));
    return;
  }

  saving.value = true;
  try {
    const { error } = await fetchAddDemoUser(modalForm);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
      modalVisible.value = false;
      Object.assign(modalForm, { userName: '', password: '', name: '' });
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleDeleteDemoUser(id: string | number) {
  saving.value = true;
  try {
    const { error } = await fetchDeleteDemoUser(id);
    if (!error) {
      window.$message?.success($t('common.deleteSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

import { fetchDeleteDemoUser } from '@/service/api/system/personal-setting';

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.demo.modeSwitch') }}</span>
      </template>
      <NGrid :cols="1" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.demo.enableDemo')">
            <NSwitch
              v-model:value="demoEnabled"
              :loading="saving"
              @update:value="handleToggleDemoMode"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NAlert :title="$t('page.personalSetting.demo.modeTip')" type="info">
            {{ $t('page.personalSetting.demo.modeTipContent') }}
          </NAlert>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small">
      <template #header>
        <div class="flex justify-between items-center">
          <span class="text-16px font-500">{{ $t('page.personalSetting.demo.userList') }}</span>
          <NButton type="primary" size="small" @click="modalVisible = true">
            <template #icon>
              <span class="i-ant-design-plus-outlined" />
            </template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>
      <NDataTable
        :columns="columns"
        :data="demoUsers"
        :bordered="false"
        size="small"
      />
    </NCard>

    <NModal
      v-model:show="modalVisible"
      :title="$t('page.personalSetting.demo.addUser')"
      preset="card"
      style="width: 500px"
    >
      <NForm :model="modalForm" label-placement="left" label-width="100">
        <NFormItem :label="$t('page.personalSetting.demo.userName')" required>
          <NInput v-model:value="modalForm.userName" />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.demo.password')" required>
          <NInput v-model:value="modalForm.password" type="password" show-password-on="click" />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.demo.name')">
          <NInput v-model:value="modalForm.name" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="saving" @click="handleAddDemoUser">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </NSpin>
</template>
