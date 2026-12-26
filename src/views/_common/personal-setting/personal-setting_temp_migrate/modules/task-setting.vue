<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  NSwitch
} from 'naive-ui';
import {
  fetchDeletePlanning,
  fetchGetOaPlanning,
  fetchSaveFilePlanning,
  fetchSaveTimePlanning,
  fetchSaveUserPlanning
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'TaskSetting'
});

const loading = ref(false);
const saving = ref(false);

const dateTypeOptions = [
  { label: '每天', value: 1 },
  { label: '每周', value: 2 },
  { label: '每月', value: 3 },
  { label: '季度', value: 4 },
  { label: '每年', value: 5 }
];

const weekOptions = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 7 }
];

const planningTypeOptions = [
  { label: '自由流程', value: 1 },
  { label: '业务流程', value: 2 },
  { label: '任务', value: 3 },
  { label: '通知', value: 4 },
  { label: '复制单元格式', value: 5 },
  { label: '复制指定区域', value: 6 },
  { label: '复制sheet页', value: 7 }
];

const oaPlanning = reactive({
  oaplanning: [
    {
      id: null,
      dateType: 1,
      week: null,
      date: null,
      time: null,
      planningType: 1,
      planningValue: {
        startFlowId: '',
        sponsorName: '',
        sponsor: {},
        participantName: '',
        participantList: [],
        processName: '',
        userIdName: '',
        userids: [],
        content: '',
        memberName: '',
        member: [],
        sendToName: '',
        sendTo: [],
        executorName: '',
        executor: {}
      }
    }
  ],
  fileplanning: [
    {
      id: null,
      fileTime: null,
      intervalTime: null,
      compareType: 1,
      compareValueType: 1,
      compareValue: '',
      compareValue2: '',
      fileId: '',
      fileSheet: '',
      cell: '',
      planningType: 1,
      planningValue: {
        startFlowId: '',
        processName: '',
        sponsorName: '',
        sponsor: {},
        participantName: '',
        participantList: []
      }
    }
  ],
  userplanning: [
    {
      id: null,
      zdList: [
        { zd: 'no', col: '', name: '工号' },
        { zd: 'name', col: '', name: '姓名' },
        { zd: 'dept', col: '', name: '部门' },
        { zd: 'company', col: '', name: '公司' }
      ],
      fileId: '',
      startRow: null
    }
  ]
});

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetOaPlanning();
    if (!error && data) {
      // 服务层泛型声明为 OaPlanning[]，但后端实际返回 {oaplanning,fileplanning,userplanning} 聚合对象，按真实形状断言
      const planning = data as unknown as {
        oaplanning?: any[];
        fileplanning?: any[];
        userplanning?: any[];
      };
      if (planning.oaplanning?.length) {
        oaPlanning.oaplanning = planning.oaplanning;
      }
      if (planning.fileplanning?.length) {
        oaPlanning.fileplanning = planning.fileplanning;
      }
      if (planning.userplanning?.length) {
        oaPlanning.userplanning = planning.userplanning;
      }
    }
  } finally {
    loading.value = false;
  }
}

async function handleSaveTime(index: number) {
  saving.value = true;
  try {
    const { error } = await fetchSaveTimePlanning(oaPlanning.oaplanning[index]);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveFile(index: number) {
  saving.value = true;
  try {
    const { error } = await fetchSaveFilePlanning(oaPlanning.fileplanning[index]);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveUser(index: number) {
  saving.value = true;
  try {
    const { error } = await fetchSaveUserPlanning(oaPlanning.userplanning[index]);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleDelete(id: string | number | null | undefined, type: string, index: number) {
  if (!id) {
    if (type === 'oaplanning') {
      oaPlanning.oaplanning.splice(index, 1);
    } else if (type === 'fileplanning') {
      oaPlanning.fileplanning.splice(index, 1);
    } else if (type === 'userplanning') {
      oaPlanning.userplanning.splice(index, 1);
    }
    return;
  }
  saving.value = true;
  try {
    const { error } = await fetchDeletePlanning(id);
    if (!error) {
      window.$message?.success($t('common.deleteSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

function addTimePlanning() {
  oaPlanning.oaplanning.push({
    id: null,
    dateType: 1,
    week: null,
    date: null,
    time: null,
    planningType: 1,
    planningValue: {
      startFlowId: '',
      sponsorName: '',
      sponsor: {},
      participantName: '',
      participantList: [],
      processName: '',
      userIdName: '',
      userids: [],
      content: '',
      memberName: '',
      member: [],
      sendToName: '',
      sendTo: [],
      executorName: '',
      executor: {}
    }
  });
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <!-- 时间计划 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.taskSetting.timePlanning') }}</span>
      </template>
      <div v-for="(item, index) in oaPlanning.oaplanning" :key="index" class="border-radius-8px mb-16px border p-16px">
        <NGrid :cols="6" :x-gap="16" :y-gap="12">
          <NGi>
            <NFormItem :label="$t('page.personalSetting.taskSetting.dateType')">
              <NSelect v-model:value="item.dateType" :options="dateTypeOptions" class="w-100px" />
            </NFormItem>
          </NGi>
          <NGi v-if="item.dateType === 2">
            <NFormItem :label="$t('page.personalSetting.taskSetting.week')">
              <NSelect v-model:value="item.week" :options="weekOptions" class="w-100px" />
            </NFormItem>
          </NGi>
          <NGi v-if="item.dateType === 3">
            <NFormItem :label="$t('page.personalSetting.taskSetting.day')">
              <NInputNumber v-model:value="item.date" :min="1" :max="31" class="w-100px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.taskSetting.planningType')">
              <NSelect v-model:value="item.planningType" :options="planningTypeOptions" class="w-120px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.taskSetting.process')">
              <NInput v-model:value="item.planningValue.processName" readonly class="w-150px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NSpace>
              <NButton size="small" type="primary" @click="handleSaveTime(index)">
                {{ $t('common.save') }}
              </NButton>
              <NButton size="small" @click="addTimePlanning">
                <template #icon>
                  <span class="i-ant-design-plus-outlined" />
                </template>
              </NButton>
              <NButton size="small" type="error" @click="handleDelete(item.id, 'oaplanning', index)">
                <template #icon>
                  <span class="i-ant-design-minus-outlined" />
                </template>
              </NButton>
            </NSpace>
          </NGi>
        </NGrid>
      </div>
    </NCard>

    <!-- 用户存储计划 -->
    <NCard :bordered="false" size="small">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.taskSetting.userPlanning') }}</span>
      </template>
      <NAlert :title="$t('page.personalSetting.taskSetting.userPlanningTip')" type="info" class="mb-16px" />
      <div
        v-for="(item, index) in oaPlanning.userplanning"
        :key="index"
        class="border-radius-8px mb-16px border p-16px"
      >
        <NGrid :cols="6" :x-gap="16" :y-gap="12">
          <NGi v-for="(zd, zdIndex) in item.zdList" :key="zdIndex">
            <NFormItem :label="zd.name">
              <NInput
                v-model:value="zd.col"
                :placeholder="$t('page.personalSetting.taskSetting.storageColumn')"
                class="w-100px"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.taskSetting.fileId')">
              <NInput v-model:value="item.fileId" placeholder="ID + Sheet" class="w-150px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.taskSetting.startRow')">
              <NInputNumber v-model:value="item.startRow" :min="1" class="w-100px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NSpace>
              <NButton size="small" type="primary" @click="handleSaveUser(index)">
                {{ $t('common.save') }}
              </NButton>
              <NButton size="small" type="error" @click="handleDelete(item.id, 'userplanning', index)">
                <template #icon>
                  <span class="i-ant-design-minus-outlined" />
                </template>
              </NButton>
            </NSpace>
          </NGi>
        </NGrid>
      </div>
    </NCard>
  </NSpin>
</template>
