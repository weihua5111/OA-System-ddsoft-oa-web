<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
import { $t } from '@/locales';

defineOptions({
  name: 'InterfaceSetting'
});

const loading = ref(false);
const saving = ref(false);
const testing = ref(false);
const testResult = ref('');
const testResultVisible = ref(false);

interface InterfaceItem {
  id?: string | number;
  type: string;
  name: string;
  content: string;
  showConnectConfigModal?: boolean;
  sqlConfigName: {
    database?: string;
    host?: string;
    port?: string;
    username?: string;
    password?: string;
    databaseName?: string;
  };
  result?: string;
}

const dataSourceOptions = [
  { label: '接口端', value: '1' },
  { label: 'SQL端', value: '2' }
];

const interfaceList = ref<InterfaceItem[]>([{ type: '1', name: '', content: '', sqlConfigName: {} }]);

const columns: DataTableColumns<InterfaceItem> = [
  { title: $t('page.personalSetting.interface.name'), key: 'name', align: 'center' },
  { title: $t('page.personalSetting.interface.type'), key: 'typeName', align: 'center' },
  { title: $t('page.personalSetting.interface.content'), key: 'content', align: 'center', ellipsis: true },
  { title: $t('page.personalSetting.interface.result'), key: 'result', align: 'center', ellipsis: true },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 180,
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', onClick: () => handleSave(row) },
          { default: () => $t('common.save') }
        ),
        h(
          NButton,
          { size: 'small', onClick: () => handleTest(row) },
          { default: () => $t('page.personalSetting.interface.test') }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ]);
    }
  }
];

async function loadData() {
  loading.value = true;
  try {
    const res = await request<any>({ url: '/system/interface/list', method: 'get' });
    if (res.data && res.data.length > 0) {
      interfaceList.value = res.data.map((item: any) => ({
        ...item,
        showConnectConfigModal: false,
        sqlConfigName: item.sqlConfigName
          ? typeof item.sqlConfigName === 'string'
            ? JSON.parse(item.sqlConfigName)
            : item.sqlConfigName
          : {}
      }));
    }
  } catch {
  } finally {
    loading.value = false;
  }
}

function addInterface() {
  interfaceList.value.push({ type: '1', name: '', content: '', sqlConfigName: {} });
}

function copyInterface(index: number) {
  const item = interfaceList.value[index];
  interfaceList.value.push({ ...item, id: undefined, result: undefined });
}

function handleDelete(item: InterfaceItem) {
  const index = interfaceList.value.indexOf(item);
  if (index > -1) interfaceList.value.splice(index, 1);
}

async function handleSave(item: InterfaceItem) {
  saving.value = true;
  try {
    const res = await request<boolean>({
      url: '/system/interface/save',
      method: 'post',
      data: {
        ...item,
        sqlConfigName: typeof item.sqlConfigName === 'object' ? JSON.stringify(item.sqlConfigName) : item.sqlConfigName
      }
    });
    if (!res.error) {
      window.$message?.success($t('common.saveSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleTest(item: InterfaceItem) {
  testing.value = true;
  testResult.value = '';
  try {
    const res = await request<any>({
      url: '/system/interface/test',
      method: 'post',
      data: item
    });
    if (!res.error) {
      testResult.value = res.data || $t('page.personalSetting.interface.testSuccess');
      testResultVisible.value = true;
    }
  } finally {
    testing.value = false;
  }
}

function clearResult(index: number) {
  interfaceList.value[index].result = '';
}

function getTypeName(type: string) {
  return dataSourceOptions.find(o => o.value === type)?.label || type;
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <NSpace align="center">
          <span class="text-16px font-500">{{ $t('page.personalSetting.interface.title') }}</span>
          <NButton size="small" @click="addInterface">
            <span class="i-ant-design-plus-outlined" />
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>

      <NAlert type="info" class="mb-16px">
        {{ $t('page.personalSetting.interface.tip') }}
      </NAlert>

      <div v-for="(item, index) in interfaceList" :key="index" class="border-radius-8px mb-16px border p-16px">
        <NGrid :cols="4" :x-gap="12" :y-gap="12" class="items-center">
          <NGi>
            <NSelect v-model:value="item.type" :options="dataSourceOptions" class="w-150px" />
          </NGi>
          <NGi>
            <NInput
              v-model:value="item.name"
              :placeholder="$t('page.personalSetting.interface.namePlaceholder')"
              class="w-150px"
            />
          </NGi>
          <NGi class="col-span-2">
            <NInput
              v-if="item.type === '1'"
              v-model:value="item.content"
              :placeholder="$t('page.personalSetting.interface.urlPlaceholder')"
              class="w-300px"
            />
            <template v-else>
              <NInput
                v-model="(item.sqlConfigName as any).database"
                :placeholder="$t('page.personalSetting.interface.dbConfig')"
                readonly
                class="w-150px"
                @click="item.showConnectConfigModal = true"
              />
              <NInput
                v-model:value="item.content"
                :placeholder="$t('page.personalSetting.interface.sqlPlaceholder')"
                class="ml-8px w-150px"
              />
            </template>
          </NGi>
        </NGrid>
        <div class="mt-12px flex items-center gap-8px">
          <NButton size="small" type="primary" :loading="saving" @click="handleSave(item)">
            {{ $t('common.save') }}
          </NButton>
          <NButton size="small" :loading="testing" @click="handleTest(item)">
            {{ $t('page.personalSetting.interface.test') }}
          </NButton>
          <NButton size="small" @click="copyInterface(index)">
            <span class="i-ant-design-copy-outlined" />
          </NButton>
          <NButton v-if="interfaceList.length > 1" size="small" type="error" @click="handleDelete(item)">
            <span class="i-ant-design-minus-outlined" />
          </NButton>
          <span v-if="item.result" class="ml-8px text-12px text-gray">
            {{ $t('page.personalSetting.interface.result') }}: {{ item.result }}
          </span>
        </div>
      </div>
    </NCard>

    <NModal v-model:show="testResultVisible" preset="dialog" :title="$t('page.personalSetting.interface.testResult')">
      <div class="p-8px">
        <pre class="whitespace-pre-wrap text-12px">{{ testResult }}</pre>
      </div>
    </NModal>
  </NSpin>
</template>
