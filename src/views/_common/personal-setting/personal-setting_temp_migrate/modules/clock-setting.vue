<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTimePicker
} from 'naive-ui';
import { fetchGetCheckInOption, fetchSaveCheckInOption } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'ClockSetting'
});

const loading = ref(false);
const saving = ref(false);

const checkInData = reactive<{
  locList: {
    position: { formattedAddress: string; longitude: string; latitude: string };
    scope: number;
    userName: string;
    outsideFlag: boolean;
    checkInUserList: { user: { id: string } }[];
  }[];
  pcUserList: { user: { id: string } }[];
  freeUserList: { user: { id: string } }[];
  checkInGroupOption: { flag: boolean };
  setList: { timeList: { startDate: unknown; endDate: unknown }[]; userList: unknown[]; userName: string }[];
  checkInRemind: { beforeMinutes: number | null; beforeText: string; afterMinutes: number | null; afterText: string };
}>({
  locList: [
    {
      position: { formattedAddress: '', longitude: '', latitude: '' },
      scope: 100,
      userName: '',
      outsideFlag: false,
      checkInUserList: []
    }
  ],
  pcUserList: [],
  freeUserList: [],
  checkInGroupOption: { flag: false },
  setList: [{ timeList: [{ startDate: null, endDate: null }], userList: [], userName: '' }],
  checkInRemind: {
    beforeMinutes: null,
    beforeText: '',
    afterMinutes: null,
    afterText: ''
  }
});

const pcUserName = computed(() => checkInData.pcUserList[0]?.user?.id ?? '');

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetCheckInOption();
    if (!error && data) {
      Object.assign(checkInData, data);
    }
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  saving.value = true;
  try {
    const { error } = await fetchSaveCheckInOption(checkInData);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
      loadData();
    }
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
    <!-- 位置考勤设置 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.clock.locationCheckIn') }}</span>
      </template>
      <div v-for="(item, index) in checkInData.locList" :key="index" class="border-radius-8px mb-16px border p-16px">
        <NGrid :cols="4" :x-gap="16" :y-gap="12">
          <NGi>
            <NFormItem :label="$t('page.personalSetting.clock.checkInLocation')">
              <NInput v-model:value="item.position.formattedAddress" class="w-200px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.clock.scope')">
              <NInputNumber v-model:value="item.scope" :min="1" class="w-100px" />
              <span class="ml-8px">m</span>
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.clock.allowOutside')">
              <NSwitch v-model:value="item.outsideFlag" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.clock.users')">
              <NInput v-model:value="item.userName" readonly class="w-150px" />
            </NFormItem>
          </NGi>
        </NGrid>
      </div>
    </NCard>

    <!-- PC考勤人员 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.clock.pcCheckIn') }}</span>
      </template>
      <NFormItem :label="$t('page.personalSetting.clock.pcUsers')">
        <NInput :value="pcUserName" readonly class="w-300px" />
      </NFormItem>
    </NCard>

    <!-- 考勤按钮设置 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.clock.buttonSetting') }}</span>
      </template>
      <NGrid :cols="1" :y-gap="12">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.clock.enableButtonLimit')">
            <NSwitch v-model:value="checkInData.checkInGroupOption.flag" />
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 打卡提醒 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.clock.remindSetting') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.clock.beforeMinutes')">
            <NInputNumber v-model:value="checkInData.checkInRemind.beforeMinutes" :min="1" class="w-100px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.clock.beforeText')">
            <NInput v-model:value="checkInData.checkInRemind.beforeText" class="w-300px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.clock.afterMinutes')">
            <NInputNumber v-model:value="checkInData.checkInRemind.afterMinutes" :min="1" class="w-100px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.clock.afterText')">
            <NInput v-model:value="checkInData.checkInRemind.afterText" class="w-300px" />
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <div class="mt-16px">
      <NButton type="primary" :loading="saving" size="large" @click="handleSave">
        {{ $t('common.save') }}
      </NButton>
    </div>
  </NSpin>
</template>
