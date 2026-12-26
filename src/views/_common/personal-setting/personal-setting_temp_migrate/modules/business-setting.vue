<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NPopconfirm,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({
  name: 'BusinessSetting'
});

const loading = ref(false);
const saving = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector>>();
const userSelectorType = ref('');
const userSelectorIndex = ref(0);

// 薪资配置
const wageData = reactive({
  wageMaintainList: [] as any[],
  wageMonitorList: [] as any[]
});

// 合同配置
const contractData = reactive({
  contractMaintainList: [] as any[],
  contractMonitorList: [] as any[]
});

// 人事档案
const personData = reactive({
  recordMaintainList: [] as any[],
  recordMonitorList: [] as any[]
});

// 实习配置
const internData = reactive({
  internMaintainList: [] as any[],
  internMonitorList: [] as any[]
});

// 人员选择器配置
const selectorData = reactive({
  userSelectorType: 'default', // default | all | company
  companyList: [] as any[]
});

// 通讯录权限
const addressData = reactive({
  dataLevel: 3,
  deptUserName: '',
  deptUserId: '',
  companyUserName: '',
  companyUserId: '',
  organizationUserName: '',
  organizationUserId: ''
});

// 信息系统配置
const infoData = reactive({
  homepageThematicType: '1',
  columnId: '',
  articleType: '1',
  specialType: '1'
});

const selectorOptions = [
  { label: '默认（当前用户）', value: 'default' },
  { label: '全部', value: 'all' },
  { label: '指定公司', value: 'company' }
];

const thematicOptions = [
  { label: '轮播图', value: '1' },
  { label: '应用列表', value: '2' }
];

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    if (!error && data) {
      // 系统配置为后端动态 JSON，按本页消费的业务设置字段在边界收窄
      const config = data as unknown as Record<string, any>;
      if (config.wageMaintainList) wageData.wageMaintainList = config.wageMaintainList;
      if (config.wageMonitorList) wageData.wageMonitorList = config.wageMonitorList;
      if (config.contractMaintainList) contractData.contractMaintainList = config.contractMaintainList;
      if (config.contractMonitorList) contractData.contractMonitorList = config.contractMonitorList;
      if (config.recordMaintainList) personData.recordMaintainList = config.recordMaintainList;
      if (config.recordMonitorList) personData.recordMonitorList = config.recordMonitorList;
      if (config.internMaintainList) internData.internMaintainList = config.internMaintainList;
      if (config.internMonitorList) internData.internMonitorList = config.internMonitorList;
      if (config.dataLevel !== undefined) addressData.dataLevel = Number(config.dataLevel);
      if (config.deptUserName) addressData.deptUserName = config.deptUserName;
      if (config.deptUserId) addressData.deptUserId = config.deptUserId;
      if (config.companyUserName) addressData.companyUserName = config.companyUserName;
      if (config.companyUserId) addressData.companyUserId = config.companyUserId;
      if (config.organizationUserName) addressData.organizationUserName = config.organizationUserName;
      if (config.organizationUserId) addressData.organizationUserId = config.organizationUserId;
      if (config.homepageThematicType) infoData.homepageThematicType = config.homepageThematicType;
      if (config.columnId) infoData.columnId = config.columnId;
      if (config.articleType) infoData.articleType = config.articleType;
      if (config.specialType) infoData.specialType = config.specialType;
    }
  } finally {
    loading.value = false;
  }
}

function openUserSelector(type: string, list: any[]) {
  userSelectorType.value = type;
  userSelectorIndex.value = 0;
  // design 版 UserSelector 仅暴露 show(users)，预选人员通过参数传入
  userSelectorRef.value?.show(list);
}

function userSelectorCallback(users: any[]) {
  const list = users.map((u: any) => ({ id: u.id, name: u.name, userName: u.name, photo: u.photo }));
  switch (userSelectorType.value) {
    case 'wageMaintain':
      wageData.wageMaintainList = list;
      break;
    case 'wageMonitor':
      wageData.wageMonitorList = list;
      break;
    case 'contractMaintain':
      contractData.contractMaintainList = list;
      break;
    case 'contractMonitor':
      contractData.contractMonitorList = list;
      break;
    case 'recordMaintain':
      personData.recordMaintainList = list;
      break;
    case 'recordMonitor':
      personData.recordMonitorList = list;
      break;
    case 'internMaintain':
      internData.internMaintainList = list;
      break;
    case 'internMonitor':
      internData.internMonitorList = list;
      break;
  }
}

async function handleSaveWage() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      wageMaintainList: wageData.wageMaintainList,
      wageMonitorList: wageData.wageMonitorList
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveContract() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      contractMaintainList: contractData.contractMaintainList,
      contractMonitorList: contractData.contractMonitorList
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSavePerson() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      recordMaintainList: personData.recordMaintainList,
      recordMonitorList: personData.recordMonitorList
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveIntern() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      internMaintainList: internData.internMaintainList,
      internMonitorList: internData.internMonitorList
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveSelector() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      userSelectorType: selectorData.userSelectorType,
      companyList: selectorData.companyList
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveAddress() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      dataLevel: addressData.dataLevel,
      deptUserName: addressData.deptUserName,
      deptUserId: addressData.deptUserId,
      companyUserName: addressData.companyUserName,
      companyUserId: addressData.companyUserId,
      organizationUserName: addressData.organizationUserName,
      organizationUserId: addressData.organizationUserId
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveInfo() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig(infoData);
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
    <NTabs type="line" animated>
      <NTabPane :tab="$t('page.personalSetting.business.wageConfig')" name="wage">
        <NCard :bordered="false" size="small">
          <NGrid :cols="1" :y-gap="24">
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.wageMaintain') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in wageData.wageMaintainList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('wageMaintain', wageData.wageMaintainList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSaveWage">{{ $t('common.save') }}</NButton>
            </NGi>
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.wageMonitor') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in wageData.wageMonitorList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('wageMonitor', wageData.wageMonitorList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSaveWage">{{ $t('common.save') }}</NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.business.contractConfig')" name="contract">
        <NCard :bordered="false" size="small">
          <NGrid :cols="1" :y-gap="24">
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.contractMaintain') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in contractData.contractMaintainList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('contractMaintain', contractData.contractMaintainList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSaveContract">{{ $t('common.save') }}</NButton>
            </NGi>
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.contractMonitor') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in contractData.contractMonitorList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('contractMonitor', contractData.contractMonitorList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSaveContract">{{ $t('common.save') }}</NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.business.personConfig')" name="person">
        <NCard :bordered="false" size="small">
          <NGrid :cols="1" :y-gap="24">
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.recordMaintain') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in personData.recordMaintainList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('recordMaintain', personData.recordMaintainList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSavePerson">{{ $t('common.save') }}</NButton>
            </NGi>
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.recordMonitor') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in personData.recordMonitorList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('recordMonitor', personData.recordMonitorList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSavePerson">{{ $t('common.save') }}</NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.business.internConfig')" name="intern">
        <NCard :bordered="false" size="small">
          <NGrid :cols="1" :y-gap="24">
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.internMaintain') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in internData.internMaintainList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('internMaintain', internData.internMaintainList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSaveIntern">{{ $t('common.save') }}</NButton>
            </NGi>
            <NGi>
              <div class="mb-8px font-500">{{ $t('page.personalSetting.business.internMonitor') }}</div>
              <div class="mb-16px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in internData.internMonitorList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('internMonitor', internData.internMonitorList)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
              <NButton type="primary" @click="handleSaveIntern">{{ $t('common.save') }}</NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.business.userSelector')" name="selector">
        <NCard :bordered="false" size="small">
          <NForm :label-width="140">
            <NFormItem :label="$t('page.personalSetting.business.selectorType')">
              <NSelect v-model:value="selectorData.userSelectorType" :options="selectorOptions" class="w-300px" />
              <NButton type="primary" class="ml-12px" @click="handleSaveSelector">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.business.addressPermission')" name="address">
        <NCard :bordered="false" size="small">
          <NForm :label-width="140" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.business.defaultPermission')">
              <NSelect
                v-model:value="addressData.dataLevel"
                :options="[
                  { label: $t('page.personalSetting.business.level1Company'), value: 0 },
                  { label: $t('page.personalSetting.business.level2Company'), value: 1 },
                  { label: $t('page.personalSetting.business.level3Company'), value: 2 },
                  { label: $t('page.personalSetting.business.all'), value: 3 },
                  { label: $t('page.personalSetting.business.deptOnly'), value: 4 }
                ]"
                class="w-200px"
              />
              <NButton type="primary" class="ml-12px" @click="handleSaveAddress">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.business.viewDeptOnly')">
              <NInput v-model:value="addressData.deptUserName" readonly class="w-300px" />
              <NButton class="ml-12px" @click="openUserSelector('deptUser', [])">
                {{ $t('common.select') }}
              </NButton>
              <NButton type="primary" class="ml-12px" @click="handleSaveAddress">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.business.viewCompanyOnly')">
              <NInput v-model:value="addressData.companyUserName" readonly class="w-300px" />
              <NButton class="ml-12px" @click="openUserSelector('companyUser', [])">
                {{ $t('common.select') }}
              </NButton>
              <NButton type="primary" class="ml-12px" @click="handleSaveAddress">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.business.viewAllOrg')">
              <NInput v-model:value="addressData.organizationUserName" readonly class="w-300px" />
              <NButton class="ml-12px" @click="openUserSelector('organizationUser', [])">
                {{ $t('common.select') }}
              </NButton>
              <NButton type="primary" class="ml-12px" @click="handleSaveAddress">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.business.infoSystem')" name="info">
        <NCard :bordered="false" size="small">
          <NForm :label-width="140" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.business.homepageTheme')">
              <NSelect v-model:value="infoData.homepageThematicType" :options="thematicOptions" class="w-200px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.business.articleType')">
              <NSelect
                v-model:value="infoData.articleType"
                :options="[
                  { label: '列表', value: '1' },
                  { label: '卡片', value: '2' }
                ]"
                class="w-200px"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.business.specialType')">
              <NSelect
                v-model:value="infoData.specialType"
                :options="[
                  { label: '默认', value: '1' },
                  { label: '特殊', value: '2' }
                ]"
                class="w-200px"
              />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" @click="handleSaveInfo">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>
    </NTabs>
  </NSpin>

  <UserSelector ref="userSelectorRef" :limit="0" @ok="userSelectorCallback" />
</template>
