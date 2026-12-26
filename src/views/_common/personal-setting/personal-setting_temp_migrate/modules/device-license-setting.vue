<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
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
  name: 'DeviceLicenseSetting'
});

const loading = ref(false);
const saving = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector>>();
const userSelectorType = ref('');
const userSelectorIndex = ref(0);

interface LicenseRoleItem {
  id?: string | number;
  name: string;
}

interface LicenseUserItem {
  id: string | number;
  name?: string;
  userName?: string;
  photo?: string;
}

interface LicenseDeptItem {
  id: string | number;
  title: string;
}

interface LicenseData {
  roleList: (string | number)[];
  userList: LicenseUserItem[];
  deptList: LicenseDeptItem[];
}

// PC端限制
const pcData = reactive<LicenseData>({
  roleList: [],
  userList: [],
  deptList: []
});

// 桌面端限制
const desktopData = reactive<LicenseData>({
  roleList: [],
  userList: [],
  deptList: []
});

// 移动端限制
const mobileData = reactive<LicenseData>({
  roleList: [],
  userList: [],
  deptList: []
});

const roleOptions = ref<{ label: string; value: string | number }[]>([]);

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    // 系统配置为后端动态 JSON，按本页消费的授权列表字段在边界收窄（不做额外空值运算，保持原分支复杂度）
    const config = data as unknown as Record<string, any> | null | undefined;
    if (!error && config) {
      if (config.pcRoleList) pcData.roleList = config.pcRoleList;
      if (config.pcUserList) pcData.userList = config.pcUserList || [];
      if (config.pcDeptList) pcData.deptList = config.pcDeptList || [];
      if (config.zmRoleList) desktopData.roleList = config.zmRoleList;
      if (config.zmUserList) desktopData.userList = config.zmUserList || [];
      if (config.zmDeptList) desktopData.deptList = config.zmDeptList || [];
      if (config.mobileRoleList) mobileData.roleList = config.mobileRoleList;
      if (config.mobileUserList) mobileData.userList = config.mobileUserList || [];
      if (config.mobileDeptList) mobileData.deptList = config.mobileDeptList || [];
    }
    if (config?.roleOptions) {
      roleOptions.value = config.roleOptions.map((r: any) => ({ label: r.name, value: r.id }));
    }
  } finally {
    loading.value = false;
  }
}

function openUserSelector(type: string) {
  userSelectorType.value = type;
  let list: any[] = [];
  if (type === 'pc') list = pcData.userList;
  else if (type === 'desktop') list = desktopData.userList;
  else if (type === 'mobile') list = mobileData.userList;
  // design 版 UserSelector 仅暴露 show(users)，预选人员通过参数传入
  userSelectorRef.value?.show(list);
}

function userSelectorCallback(users: any[]) {
  const list = users.map((u: any) => ({
    id: u.id,
    name: u.name,
    userName: u.name,
    photo: u.photo
  }));
  if (userSelectorType.value === 'pc') pcData.userList = list;
  else if (userSelectorType.value === 'desktop') desktopData.userList = list;
  else if (userSelectorType.value === 'mobile') mobileData.userList = list;
}

async function handleSavePc() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      pcRoleList: pcData.roleList,
      pcUserList: pcData.userList,
      pcDeptList: pcData.deptList
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveDesktop() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      zmRoleList: desktopData.roleList,
      zmUserList: desktopData.userList,
      zmDeptList: desktopData.deptList
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveMobile() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      mobileRoleList: mobileData.roleList,
      mobileUserList: mobileData.userList,
      mobileDeptList: mobileData.deptList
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
    <NTabs type="line" animated>
      <NTabPane :tab="$t('page.personalSetting.device.pcLimit')" name="pc">
        <NCard :bordered="false" size="small">
          <NAlert type="info" class="mb-16px">
            {{ $t('page.personalSetting.device.pcTip') }}
          </NAlert>
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.device.effectiveRoles')">
              <NSelect
                v-model:value="pcData.roleList"
                :options="roleOptions"
                multiple
                class="w-400px"
                :placeholder="$t('page.personalSetting.device.selectRoles')"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.device.effectiveUsers')">
              <div class="mb-8px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in pcData.userList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px w-60px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('pc')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.device.effectiveDepts')">
              <div class="flex flex-wrap gap-8px">
                <NTag
                  v-for="(item, idx) in pcData.deptList"
                  :key="idx"
                  closable
                  @close="pcData.deptList.splice(idx, 1)"
                >
                  {{ item.title }}
                </NTag>
              </div>
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="handleSavePc">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.device.desktopLimit')" name="desktop">
        <NCard :bordered="false" size="small">
          <NAlert type="info" class="mb-16px">
            {{ $t('page.personalSetting.device.desktopTip') }}
          </NAlert>
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.device.effectiveRoles')">
              <NSelect
                v-model:value="desktopData.roleList"
                :options="roleOptions"
                multiple
                class="w-400px"
                :placeholder="$t('page.personalSetting.device.selectRoles')"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.device.effectiveUsers')">
              <div class="mb-8px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in desktopData.userList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px w-60px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('desktop')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.device.effectiveDepts')">
              <div class="flex flex-wrap gap-8px">
                <NTag
                  v-for="(item, idx) in desktopData.deptList"
                  :key="idx"
                  closable
                  @close="desktopData.deptList.splice(idx, 1)"
                >
                  {{ item.title }}
                </NTag>
              </div>
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="handleSaveDesktop">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.device.mobileLimit')" name="mobile">
        <NCard :bordered="false" size="small">
          <NAlert type="info" class="mb-16px">
            {{ $t('page.personalSetting.device.mobileTip') }}
          </NAlert>
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.device.effectiveRoles')">
              <NSelect
                v-model:value="mobileData.roleList"
                :options="roleOptions"
                multiple
                class="w-400px"
                :placeholder="$t('page.personalSetting.device.selectRoles')"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.device.effectiveUsers')">
              <div class="mb-8px flex flex-wrap gap-8px">
                <div
                  v-for="(item, idx) in mobileData.userList"
                  :key="idx"
                  class="border-radius-8px flex flex-col items-center gap-4px border p-8px"
                >
                  <NAvatar :size="38" :src="'/api' + item.photo" round />
                  <span class="text-12px">{{ item.name || item.userName }}</span>
                </div>
                <div
                  class="border-radius-8px w-60px flex flex-col cursor-pointer items-center justify-center gap-4px border border-dashed p-8px hover:border-primary"
                  role="button"
                  tabindex="0"
                  @click="openUserSelector('mobile')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="i-ant-design-plus-circle-outlined text-20px text-gray" />
                  <span class="text-12px text-gray">{{ $t('common.add') }}</span>
                </div>
              </div>
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.device.effectiveDepts')">
              <div class="flex flex-wrap gap-8px">
                <NTag
                  v-for="(item, idx) in mobileData.deptList"
                  :key="idx"
                  closable
                  @close="mobileData.deptList.splice(idx, 1)"
                >
                  {{ item.title }}
                </NTag>
              </div>
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="handleSaveMobile">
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
