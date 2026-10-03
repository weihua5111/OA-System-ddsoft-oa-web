<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchDeleteCompanyConfig,
  fetchGetAppVersion,
  fetchGetApplicationList,
  fetchGetCarouselList,
  fetchGetCompanyConfig,
  fetchGetHomePageConfig,
  fetchGetMenuTypeList,
  fetchGetOrderSetting,
  fetchGetPaymentConfig,
  fetchGetRegisterSettings,
  fetchGetWeiboConfig,
  fetchSaveAppVersion,
  fetchSaveCompanyConfig,
  fetchSaveHomePageConfig,
  fetchSaveOrderSetting,
  fetchSavePaymentConfig,
  fetchSaveRegisterSettings,
  fetchSaveWeiboConfig,
  fetchSetDefaultMenu
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'BasicsSetting'
});

const message = useMessage();
const loading = ref(false);
const saving = ref(false);

// ========== 基础设置数据 ==========
interface HomeLogo {
  filePath?: string;
  mobileFilepath?: string;
  userList?: string;
  deptList?: string;
  roleList?: string;
}

interface NavigationItem {
  id?: string | number;
  itemName?: string;
  itemLink?: string;
  itemFlag?: boolean;
  sortOrder?: number;
}

const configData = reactive<any>({
  homeLogoList: [{ filePath: '', mobileFilepath: '' }],
  navigationItemList: [{ itemName: '', itemLink: '', itemFlag: true, sortOrder: 1 }],
  isEnableWatermark: '0',
  watermarkType: 'visible',
  invisibleWatermarkMode: 1,
  watermarkTransparent: 'rgba(0,0,0,0.1)',
  watermarkShowContent: [] as string[],
  maxConcurrentLogins: 3,
  defaultHomeLayout: '/HomeTop',
  loginRedirectRoute: ''
});

const menuTypeList = ref<{ id: string | number; name: string; choose?: string }[]>([]);
const selectedDefaultMenuId = ref<string | number>('');

const watermarkTypeOptions = [
  { label: '可见水印', value: 'visible' },
  { label: '隐藏水印', value: 'invisible' }
];

const invisibleModeOptions = [
  { label: '极低透明度', value: 1 },
  { label: 'Canvas区域', value: 2 },
  { label: '混合模式', value: 3 }
];

const layoutOptions = [
  { label: '顶部菜单布局', value: '/HomeTop' },
  { label: '左侧菜单布局', value: '/panelHomeLeft' },
  { label: '顶部+左侧菜单布局', value: '/panelHomeTopLeft' },
  { label: '经典标准首页布局', value: '/panelHome' },
  { label: '自定义首页布局', value: '/layoutHome' }
];

// ========== 注册设置数据 ==========
const registerData = reactive<any>({
  registrationAndMobileLogin: false,
  isLoginPageShowRegister: false,
  displayBoundPhone: false,
  displayUnbindPhone: false,
  defaultRegistrationMethod: [],
  defaultSelectedRole: '',
  defaultSelectedDepartment: '',
  url: '',
  wxAppId: '',
  wxAppSecret: '',
  wxCallBack: ''
});

// ========== APP版本数据 ==========
const appVersion = reactive<any>({
  appVersion: 1,
  appUpdateContent: '',
  appFileAddress: '',
  pcVersion: 1,
  pcUpdateContent: '',
  pcFileAddress: ''
});

// ========== 支付配置数据 ==========
const paymentData = reactive<any>({
  zfbPayType: 0,
  zfbAppId: '',
  zfbPrivateKey: '',
  zfbGateWay: '',
  zfbReturnUrl: '',
  zfbPublicKey: '',
  wxMerchanId: '',
  wxSecretKey: '',
  wxPrivateKeyString: '',
  wxMerchantSerialNumber: '',
  wxApiv3Key: '',
  wxGateWay: '',
  bank: '',
  accountName: '',
  accountNumber: '',
  mailbox: ''
});

const zfbPayTypeOptions = [
  { label: '当面付', value: 0 },
  { label: '网站扫码付', value: 1 }
];

// ========== 公司配置数据 ==========
const companyConfigList = ref<any[]>([]);

const companyColumns: DataTableColumns<any> = [
  { title: '公司名称', key: 'companyName', width: 150 },
  { title: 'ID', key: 'generateId', width: 200 },
  { title: 'KEY', key: 'generateKey', width: 200 },
  {
    title: '组织同步',
    key: 'organizationStructureSwitch',
    width: 80,
    render: row => (row.organizationStructureSwitch === '1' ? '开' : '关')
  },
  { title: '用户同步', key: 'userSwitch', width: 80, render: row => (row.userSwitch === '1' ? '开' : '关') },
  { title: '角色同步', key: 'roleSwitch', width: 80, render: row => (row.roleSwitch === '1' ? '开' : '关') },
  { title: '消息推送', key: 'messageSwitch', width: 80, render: row => (row.messageSwitch === '1' ? '开' : '关') },
  { title: '单点登录', key: 'loginSwitch', width: 80, render: row => (row.loginSwitch === '1' ? '开' : '关') },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: (row, index) =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', onClick: () => handleSaveCompany(row) },
          { default: () => '保存' }
        ),
        h(
          NButton,
          { size: 'small', type: 'error', onClick: () => handleDeleteCompany(index, row.id) },
          { default: () => '删除' }
        )
      ])
  }
];

function addCompanyConfig() {
  companyConfigList.value.push({
    companyName: '',
    organizationStructureSwitch: '0',
    userSwitch: '0',
    roleSwitch: '0',
    messageSwitch: '0',
    loginSwitch: '0'
  });
}

// ========== 订单广告数据 ==========
const carouseData = reactive<any>({
  carouselUpper: '',
  carouselBelow: 'top',
  applicationList: [],
  applicationName: '',
  dynamicData: ''
});

const carouselList = ref<any[]>([]);
const applicationList = ref<any[]>([]);

const carouselPositionOptions = [
  { label: '轮播图上', value: 'top' },
  { label: '轮播图下', value: 'bottom' }
];

// ========== 微博默认关注数据 ==========
const weiboList = ref<any[]>([
  {
    userList: [],
    deptList: [],
    roleList: [],
    beingFollowedUserList: [],
    beingFollowedDeptList: [],
    beingFollowedRoleList: []
  }
]);

// ========== 数据加载 ==========
async function loadData() {
  loading.value = true;
  try {
    const [
      configRes,
      menuRes,
      registerRes,
      versionRes,
      paymentRes,
      companyRes,
      orderRes,
      weiboRes,
      carouselDataRes,
      appDataRes
    ] = await Promise.allSettled([
      fetchGetHomePageConfig(),
      fetchGetMenuTypeList(),
      fetchGetRegisterSettings(),
      fetchGetAppVersion(),
      fetchGetPaymentConfig(),
      fetchGetCompanyConfig(),
      fetchGetOrderSetting(),
      fetchGetWeiboConfig(),
      fetchGetCarouselList({ pageNo: 1, pageSize: 99 }),
      fetchGetApplicationList()
    ]);

    if (configRes.status === 'fulfilled' && configRes.value.data) {
      Object.assign(configData, configRes.value.data);
      if (configRes.value.data.watermarkShowContent) {
        try {
          configData.watermarkShowContent = JSON.parse(configRes.value.data.watermarkShowContent);
        } catch {
          configData.watermarkShowContent = [];
        }
      }
    }

    if (menuRes.status === 'fulfilled' && menuRes.value.data) {
      menuTypeList.value = menuRes.value.data;
      const defaultMenu = menuRes.value.data.find((item: any) => item.choose === '1');
      if (defaultMenu) {
        selectedDefaultMenuId.value = defaultMenu.id;
      }
    }

    if (registerRes.status === 'fulfilled' && registerRes.value.data) {
      Object.assign(registerData, registerRes.value.data);
      if (registerRes.value.data.defaultRegistrationMethod) {
        registerData.defaultRegistrationMethod = registerRes.value.data.defaultRegistrationMethod.split(',');
      }
    }

    if (versionRes.status === 'fulfilled' && versionRes.value.data) {
      Object.assign(appVersion, versionRes.value.data);
    }

    if (paymentRes.status === 'fulfilled' && paymentRes.value.data) {
      Object.assign(paymentData, paymentRes.value.data);
    }

    if (companyRes.status === 'fulfilled' && companyRes.value.data) {
      companyConfigList.value = companyRes.value.data;
    }

    if (orderRes.status === 'fulfilled' && orderRes.value.data) {
      Object.assign(carouseData, orderRes.value.data);
      if (orderRes.value.data.applicationList) {
        try {
          carouseData.applicationList = JSON.parse(orderRes.value.data.applicationList);
        } catch {
          carouseData.applicationList = [];
        }
      }
    }

    if (weiboRes.status === 'fulfilled' && weiboRes.value.data) {
      weiboList.value = weiboRes.value.data;
    }

    if (carouselDataRes.status === 'fulfilled' && carouselDataRes.value.data) {
      carouselList.value = carouselDataRes.value.data;
    }

    if (appDataRes.status === 'fulfilled' && appDataRes.value.data) {
      applicationList.value = appDataRes.value.data;
    }
  } finally {
    loading.value = false;
  }
}

// ========== 保存方法 ==========
async function handleSaveBasics() {
  saving.value = true;
  try {
    const submitData = {
      ...configData,
      watermarkShowContent: JSON.stringify(configData.watermarkShowContent)
    };
    const { error } = await fetchSaveHomePageConfig(submitData);
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleDefaultMenuChange() {
  if (!selectedDefaultMenuId.value) return;
  saving.value = true;
  try {
    const { error } = await fetchSetDefaultMenu(selectedDefaultMenuId.value);
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveRegister() {
  saving.value = true;
  try {
    const submitData = {
      ...registerData,
      defaultRegistrationMethod: registerData.defaultRegistrationMethod.join(',')
    };
    const { error } = await fetchSaveRegisterSettings(submitData);
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveAppVersion() {
  saving.value = true;
  try {
    const { error } = await fetchSaveAppVersion(appVersion);
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSavePayment() {
  saving.value = true;
  try {
    const { error } = await fetchSavePaymentConfig(paymentData);
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveCompany(row: any) {
  saving.value = true;
  try {
    const { error } = await fetchSaveCompanyConfig(row);
    if (!error) {
      message.success($t('common.saveSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleDeleteCompany(index: number, id?: string | number) {
  if (!id) {
    companyConfigList.value.splice(index, 1);
    return;
  }
  saving.value = true;
  try {
    const { error } = await fetchDeleteCompanyConfig(id);
    if (!error) {
      message.success($t('common.deleteSuccess'));
      companyConfigList.value.splice(index, 1);
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveOrderSetting() {
  saving.value = true;
  try {
    const submitData = {
      ...carouseData,
      applicationList: JSON.stringify(carouseData.applicationList)
    };
    const { error } = await fetchSaveOrderSetting(submitData);
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveWeibo(row: any) {
  saving.value = true;
  try {
    const { error } = await fetchSaveWeiboConfig(row);
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

// ========== 导航配置 ==========
function addNavigationItem() {
  configData.navigationItemList?.push({
    itemName: '',
    itemLink: '',
    itemFlag: true,
    sortOrder: (configData.navigationItemList?.length || 0) + 1
  });
}

function removeNavigationItem(index: number) {
  configData.navigationItemList?.splice(index, 1);
}

// ========== Logo配置 ==========
function addHomeLogoList() {
  configData.homeLogoList?.push({ filePath: '', mobileFilepath: '' });
}

function removeHomeLogoList(index: number) {
  configData.homeLogoList?.splice(index, 1);
}

// ========== 微博配置 ==========
function addWeiboList() {
  weiboList.value.push({
    userList: [],
    deptList: [],
    roleList: [],
    beingFollowedUserList: [],
    beingFollowedDeptList: [],
    beingFollowedRoleList: []
  });
}

function removeWeiboList(index: number) {
  weiboList.value.splice(index, 1);
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NTabs type="line" animated>
      <!-- 基础设置 -->
      <NTabPane name="basics" :tab="$t('page.personalSetting.basics.basicSettings')">
        <!-- 首页Logo设置 -->
        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.basics.homeLogo') }}</span>
          </template>
          <div
            v-for="(item, index) in configData.homeLogoList"
            :key="index"
            class="border-radius-8px mb-12px border p-12px"
          >
            <NGrid :cols="4" :x-gap="16" :y-gap="12">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.basics.homeLogo')">
                  <NInput v-model:value="item.filePath" class="w-200px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.basics.mobileLogo')">
                  <NInput v-model:value="item.mobileFilepath" class="w-200px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NSpace>
                  <NButton size="small" @click="addHomeLogoList">
                    <template #icon><span class="i-ant-design-plus-outlined" /></template>
                  </NButton>
                  <NButton
                    v-if="configData.homeLogoList?.length > 1"
                    size="small"
                    type="error"
                    @click="removeHomeLogoList(index)"
                  >
                    <template #icon><span class="i-ant-design-minus-outlined" /></template>
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </div>
        </NCard>

        <!-- 导航配置项 -->
        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.basics.navigationConfig') }}</span>
          </template>
          <div v-for="(item, index) in configData.navigationItemList" :key="index" class="mb-12px">
            <NGrid :cols="4" :x-gap="16" :y-gap="8">
              <NGi>
                <NSwitch v-model:value="item.itemFlag" />
              </NGi>
              <NGi>
                <NInput v-model:value="item.itemName" :placeholder="$t('page.personalSetting.basics.configName')" />
              </NGi>
              <NGi>
                <NInput v-model:value="item.itemLink" :placeholder="$t('page.personalSetting.basics.linkUrl')" />
              </NGi>
              <NGi>
                <NSpace>
                  <NButton size="small" @click="addNavigationItem">
                    <template #icon><span class="i-ant-design-plus-outlined" /></template>
                  </NButton>
                  <NButton
                    v-if="configData.navigationItemList?.length > 1"
                    size="small"
                    type="error"
                    @click="removeNavigationItem(index)"
                  >
                    <template #icon><span class="i-ant-design-minus-outlined" /></template>
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </div>
        </NCard>

        <!-- 系统设置 -->
        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.basics.systemSettings') }}</span>
          </template>
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.defaultPassword')">
                <NInput v-model:value="configData.defaultPassword" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.forceModify')">
                <NSelect
                  v-model:value="configData.forceModifyFlag"
                  :options="[
                    { label: '是', value: '1' },
                    { label: '否', value: '0' }
                  ]"
                  class="w-120px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.concurrentLogin')">
                <NInputNumber v-model:value="configData.maxConcurrentLogins" :min="1" :max="10" class="w-100px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.defaultMenu')">
                <NSelect
                  v-model:value="selectedDefaultMenuId"
                  :options="menuTypeList.map(m => ({ label: m.name, value: m.id }))"
                  class="w-200px"
                  @update:value="handleDefaultMenuChange"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.defaultLayout')">
                <NSelect v-model:value="configData.defaultHomeLayout" :options="layoutOptions" class="w-200px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.defaultHome')">
                <NInput
                  v-model:value="configData.loginRedirectRoute"
                  :placeholder="$t('page.personalSetting.basics.defaultHomePlaceholder')"
                />
              </NFormItem>
            </NGi>
          </NGrid>
          <div class="mt-16px">
            <NButton type="primary" :loading="saving" @click="handleSaveBasics">
              {{ $t('common.save') }}
            </NButton>
          </div>
        </NCard>

        <!-- 水印设置 -->
        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.basics.watermark') }}</span>
          </template>
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.enableWatermark')">
                <NSelect
                  v-model:value="configData.isEnableWatermark"
                  :options="[
                    { label: '关闭', value: '0' },
                    { label: '启用', value: '1' }
                  ]"
                  class="w-120px"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="configData.isEnableWatermark === '1'">
              <NFormItem :label="$t('page.personalSetting.basics.watermarkType')">
                <NSelect v-model:value="configData.watermarkType" :options="watermarkTypeOptions" class="w-150px" />
              </NFormItem>
            </NGi>
            <NGi v-if="configData.watermarkType === 'invisible'">
              <NFormItem :label="$t('page.personalSetting.basics.invisibleMode')">
                <NSelect
                  v-model:value="configData.invisibleWatermarkMode"
                  :options="invisibleModeOptions"
                  class="w-150px"
                />
              </NFormItem>
            </NGi>
            <NGi v-if="configData.watermarkType === 'visible'">
              <NFormItem :label="$t('page.personalSetting.basics.watermarkColor')">
                <NColorPicker v-model:value="configData.watermarkTransparent" :show-alpha="true" />
              </NFormItem>
            </NGi>
            <NGi v-if="configData.isEnableWatermark === '1'">
              <NFormItem :label="$t('page.personalSetting.basics.watermarkContent')">
                <NSelect
                  v-model:value="configData.watermarkShowContent"
                  multiple
                  :options="[
                    { label: '姓名', value: 'name' },
                    { label: '部门', value: 'dept' },
                    { label: '工号', value: 'no' },
                    { label: '公司', value: 'company' },
                    { label: '手机', value: 'phone' }
                  ]"
                  class="w-200px"
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NCard>

        <!-- APP版本设置 -->
        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.basics.appVersion') }}</span>
          </template>
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.appVersion')">
                <NInputNumber v-model:value="appVersion.appVersion" :min="0" :step="0.1" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.pcVersion')">
                <NInputNumber v-model:value="appVersion.pcVersion" :min="0" :step="0.1" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.appUpdateContent')">
                <NInput v-model:value="appVersion.appUpdateContent" type="textarea" :rows="2" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.pcUpdateContent')">
                <NInput v-model:value="appVersion.pcUpdateContent" type="textarea" :rows="2" />
              </NFormItem>
            </NGi>
          </NGrid>
          <div class="mt-16px">
            <NButton type="primary" :loading="saving" @click="handleSaveAppVersion">
              {{ $t('common.save') }}
            </NButton>
          </div>
        </NCard>
      </NTabPane>

      <!-- 登录页面设置 -->
      <NTabPane name="login" :tab="$t('page.personalSetting.basics.loginPage')">
        <NCard :bordered="false" size="small">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.registerMobileIntegration')">
                <NSwitch v-model:value="registerData.registrationAndMobileLogin" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.showRegister')">
                <NSwitch v-model:value="registerData.isLoginPageShowRegister" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.displayBoundPhone')">
                <NSwitch v-model:value="registerData.displayBoundPhone" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.displayUnbindPhone')">
                <NSwitch v-model:value="registerData.displayUnbindPhone" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.defaultRegMethod')">
                <NSelect
                  v-model:value="registerData.defaultRegistrationMethod"
                  multiple
                  :options="[
                    { label: '手机', value: 'phone' },
                    { label: '微信', value: 'wechat' }
                  ]"
                  class="w-200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.redirectUrl')">
                <NInput v-model:value="registerData.url" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxAppId')">
                <NInput v-model:value="registerData.wxAppId" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxAppSecret')">
                <NInput v-model:value="registerData.wxAppSecret" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxCallBack')">
                <NInput v-model:value="registerData.wxCallBack" />
              </NFormItem>
            </NGi>
          </NGrid>
          <div class="mt-16px">
            <NButton type="primary" :loading="saving" @click="handleSaveRegister">
              {{ $t('common.save') }}
            </NButton>
          </div>
        </NCard>
      </NTabPane>

      <!-- 支付配置 -->
      <NTabPane name="payment" :tab="$t('page.personalSetting.basics.paymentConfig')">
        <NCard :bordered="false" size="small">
          <NDivider>{{ $t('page.personalSetting.basics.alipay') }}</NDivider>
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.zfbPayType')">
                <NSelect v-model:value="paymentData.zfbPayType" :options="zfbPayTypeOptions" class="w-150px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.zfbAppId')">
                <NInput v-model:value="paymentData.zfbAppId" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.zfbPrivateKey')">
                <NInput v-model:value="paymentData.zfbPrivateKey" type="password" show-password-on="click" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.zfbGateWay')">
                <NInput v-model:value="paymentData.zfbGateWay" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.zfbReturnUrl')">
                <NInput v-model:value="paymentData.zfbReturnUrl" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.zfbPublicKey')">
                <NInput v-model:value="paymentData.zfbPublicKey" type="textarea" :rows="2" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NDivider>{{ $t('page.personalSetting.basics.wechatPay') }}</NDivider>
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxMerchanId')">
                <NInput v-model:value="paymentData.wxMerchanId" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxSecretKey')">
                <NInput v-model:value="paymentData.wxSecretKey" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxPrivateKeyString')">
                <NInput v-model:value="paymentData.wxPrivateKeyString" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxMerchantSerialNumber')">
                <NInput v-model:value="paymentData.wxMerchantSerialNumber" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxApiv3Key')">
                <NInput v-model:value="paymentData.wxApiv3Key" type="password" show-password-on="click" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.wxGateWay')">
                <NInput v-model:value="paymentData.wxGateWay" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NDivider>{{ $t('page.personalSetting.basics.bankInfo') }}</NDivider>
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.bank')">
                <NInput v-model:value="paymentData.bank" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.accountName')">
                <NInput v-model:value="paymentData.accountName" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.accountNumber')">
                <NInput v-model:value="paymentData.accountNumber" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.mailbox')">
                <NInput v-model:value="paymentData.mailbox" />
              </NFormItem>
            </NGi>
          </NGrid>

          <div class="mt-16px">
            <NButton type="primary" :loading="saving" @click="handleSavePayment">
              {{ $t('common.save') }}
            </NButton>
          </div>
        </NCard>
      </NTabPane>

      <!-- 公司配置 -->
      <NTabPane name="company" :tab="$t('page.personalSetting.basics.companyConfig')">
        <NCard :bordered="false" size="small">
          <template #header-extra>
            <NButton type="primary" @click="addCompanyConfig">
              <template #icon><span class="i-ant-design-plus-outlined" /></template>
              {{ $t('common.add') }}
            </NButton>
          </template>
          <NDataTable
            :columns="companyColumns"
            :data="companyConfigList"
            :bordered="true"
            size="small"
            :pagination="false"
          />
        </NCard>
      </NTabPane>

      <!-- 订单广告设置 -->
      <NTabPane name="order" :tab="$t('page.personalSetting.basics.orderAds')">
        <NCard :bordered="false" size="small">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.carouselPosition')">
                <NSelect v-model:value="carouseData.carouselBelow" :options="carouselPositionOptions" class="w-150px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.carousel')">
                <NSelect
                  v-model:value="carouseData.carouselUpper"
                  :options="carouselList.map(c => ({ label: c.imgUrl, value: c.id }))"
                  clearable
                  class="w-200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.application')">
                <NInput v-model:value="carouseData.applicationName" readonly />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.basics.dynamicData')">
                <NSelect v-model:value="carouseData.dynamicData" clearable class="w-200px" />
              </NFormItem>
            </NGi>
          </NGrid>
          <div class="mt-16px">
            <NButton type="primary" :loading="saving" @click="handleSaveOrderSetting">
              {{ $t('common.save') }}
            </NButton>
          </div>
        </NCard>
      </NTabPane>

      <!-- 微博默认关注 -->
      <NTabPane name="weibo" :tab="$t('page.personalSetting.basics.weiboFollow')">
        <NCard :bordered="false" size="small">
          <div v-for="(item, index) in weiboList" :key="index" class="border-radius-8px mb-16px border p-16px">
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.basics.defaultFollow')">
                  <NInput v-model:value="item.followUserName" readonly />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.basics.beingFollowed')">
                  <NInput v-model:value="item.beingFollowedUserName" readonly />
                </NFormItem>
              </NGi>
            </NGrid>
            <NSpace>
              <NButton type="primary" size="small" @click="handleSaveWeibo(item)">{{ $t('common.save') }}</NButton>
              <NButton size="small" @click="addWeiboList">
                <template #icon><span class="i-ant-design-plus-outlined" /></template>
              </NButton>
              <NButton v-if="weiboList.length > 1" size="small" type="error" @click="removeWeiboList(index)">
                <template #icon><span class="i-ant-design-minus-outlined" /></template>
              </NButton>
            </NSpace>
          </div>
        </NCard>
      </NTabPane>
    </NTabs>
  </NSpin>
</template>

<style scoped>
.border {
  border-color: var(--border-color);
}
</style>
