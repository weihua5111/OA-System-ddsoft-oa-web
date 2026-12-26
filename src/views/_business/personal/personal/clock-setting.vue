<script setup lang="ts">
/**
 * 考勤打卡设置组件 - 个人设置模块
 * 功能完全对齐j前端 clockSetting.vue
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  NTimePicker
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { fetchGetCheckInOption, fetchSaveCheckInOption } from '@/service/api/system/personal-setting';
import type {
  CheckInAddrItem,
  CheckInLocationItem,
  CheckInMatch,
  CheckInOption,
  CheckInRemind,
  CheckInTimeGroup,
  CheckInUserItem
} from '@/types/api/personal-setting';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

/**
 * 模板控件模型与后端松散类型的本地适配（仅类型层，运行时数据原样透传）：
 * - scope 历史可能是字符串米数，NInputNumber 仅接受 number|null，边界放宽为 any；
 * - 时间选择器 formatted-value 仅接受字符串，后端时间戳可能为 number，本地收窄为 string|null；
 * - 提醒分钟数 NInputNumber 仅接受 number|null，本地覆盖后端 string|number 联合。
 */
type ClockLocationItem = Omit<CheckInLocationItem, 'scope'> & { scope?: any };
type ClockTimeSlot = Omit<CheckInTimeGroup, 'startDate' | 'endDate'> & {
  startDate?: string | null;
  endDate?: string | null;
};
type ClockUserItem = Omit<CheckInUserItem, 'timeList'> & { timeList?: ClockTimeSlot[] };
type ClockRemindModel = Omit<CheckInRemind, 'beforeMinutes' | 'afterMinutes'> & {
  beforeMinutes?: number | null;
  afterMinutes?: number | null;
};

defineOptions({ name: 'ClockSetting' });

// 常量定义

/** 月份列表（1-12月）- 对齐j前端 dateList */
const dateList: SelectOption[] = Array.from({ length: 12 }, (_, i) => ({
  label: String(i + 1),
  value: i + 1
}));

/** 数据类型选项 - 对齐j前端数据类型选项 */
const dataTypeOptions: SelectOption[] = [
  { label: '考勤数据', value: '1' },
  { label: '外勤数据', value: '2' }
];

/** 阿拉伯数字转中文 - 对齐j前端 textArr */
const textArr = [
  { name: '0', value: '十' },
  { name: '1', value: '一' },
  { name: '2', value: '二' },
  { name: '3', value: '三' },
  { name: '4', value: '四' },
  { name: '5', value: '五' },
  { name: '6', value: '六' },
  { name: '7', value: '七' },
  { name: '8', value: '八' },
  { name: '9', value: '九' }
];

// 状态定义

const loading = ref(false);
const saving = ref(false);

/** 位置考勤人列表 - 对齐j前端 locList */
const locList = ref<ClockLocationItem[]>([
  {
    locInfos: '',
    position: { formattedAddress: '', longitude: '', latitude: '' },
    locAddress: '',
    locLng: '',
    locLat: '',
    scope: '',
    userName: '',
    outsideFlag: false,
    checkInUserList: []
  }
]);

/** PC考勤人员列表 - 对齐j前端 pcUserList */
const pcUserList = ref<{ user: { id: number | string; name?: string } }[]>([]);
const pcUserName = ref('');

/** 考勤按钮开关 - 对齐j前端 checkInGroupOption */
const checkInGroupOption = reactive({ flag: false as boolean | number | null });

/** 打卡按钮人员设置列表 - 对齐j前端 setList */
const setList = ref<ClockUserItem[]>([
  { timeList: [{ startDate: null, endDate: null }], userList: [], userName: '' }
]);

/** 自由打卡人员列表 - 对齐j前端 freeUserList */
const freeUserList = ref<{ user: { id: number | string; name?: string } }[]>([]);
const freeUserName = ref('');

/** 打卡提醒 - 对齐j前端 checkInRemind */
const checkInRemind = reactive<ClockRemindModel>({
  beforeMinutes: null,
  beforeText: '打卡时间到了，请记得按时打卡哦',
  afterMinutes: null,
  afterText: '打卡时间到了，请记得按时打卡哦'
});

/** 考勤状态数据获取配置 - 对齐j前端 checkInMatch */
const checkInMatch = reactive<CheckInMatch>({
  type: '1',
  folderId: '',
  folderIdName: '',
  sheetName: '',
  checkInStatusIndex: '',
  checkInClassesIndex: '',
  checkInLateTimeIndex: '',
  checkOutStatusIndex: '',
  checkOutClassesIndex: '',
  checkOutLateTimeIndex: ''
});

/** 考勤数据存储列表 - 对齐j前端 addrList */
const addrList = ref<CheckInAddrItem[]>([
  { month: null, type: '1', folderId: '', folderIdName: '', sheetName: '', startCol: '' }
]);

/** Excel sheet 列表 - 对齐j前端 sheetList 和 sheetLists */
const sheetList = ref<SelectOption[]>([]);
const sheetLists = ref<SelectOption[]>([]);

// 用户选择器相关

/** 用户选择器弹窗是否可见 */
const userSelectorVisible = ref(false);
/** 当前用户选择类型 */
const userSelectorType = ref('');
/** 当前用户选择索引 */
const userSelectorIndex = ref(0);

// 方法

/**
 * 数字转中文 - 对齐j前端 numText 方法
 */
function numText(num: number): string {
  const numArr = num.toString().split('');
  const result: string[] = [];
  numArr.forEach(res => {
    textArr.forEach(item => {
      if (item.name === res) {
        result.push(item.value);
      }
    });
  });
  return result.join('');
}

/**
 * 循环获取用户名（支持多个用户）- 对齐j前端 circulation 方法
 */
function circulation(data: { user: { id: number | string; name?: string } }[]): string {
  let userName = '';
  data.forEach(item => {
    if (userName.length > 0) {
      userName += '、';
    }
    userName += item.user.name || '';
  });
  return userName;
}

/**
 * 打开用户选择器 - 对齐j前端 setUserIdName 方法
 */
function openUserSelector(type: string, index = 0) {
  userSelectorType.value = type;
  userSelectorIndex.value = index;
  userSelectorVisible.value = true;
}

/**
 * 用户选择器确认回调 - 对齐j前端 userSelector 方法
 */
function handleUserSelectorConfirm(users: { id: number | string; name: string }[]) {
  const names = users.map(u => u.name).join('、');
  const ids = users.map(u => ({ user: { id: u.id } }));

  if (userSelectorType.value === 'locList') {
    if (locList.value[userSelectorIndex.value]) {
      locList.value[userSelectorIndex.value].checkInUserList = ids;
      locList.value[userSelectorIndex.value].userName = names;
    }
  } else if (userSelectorType.value === 'pcUser') {
    pcUserList.value = ids;
    pcUserName.value = names;
  } else if (userSelectorType.value === 'checkUser') {
    if (setList.value[userSelectorIndex.value]) {
      setList.value[userSelectorIndex.value].userList = ids;
      setList.value[userSelectorIndex.value].userName = names;
    }
  } else if (userSelectorType.value === 'freeUser') {
    freeUserList.value = ids;
    freeUserName.value = names;
  }
}

/**
 * 添加位置考勤项 - 对齐j前端 copyStepRouter position
 */
function addLocItem() {
  locList.value.push({
    locInfos: '',
    position: { formattedAddress: '', longitude: '', latitude: '' },
    locAddress: '',
    locLng: '',
    locLat: '',
    scope: '',
    userName: '',
    outsideFlag: false,
    checkInUserList: []
  });
}

/**
 * 删除位置考勤项
 */
function removeLocItem(index: number) {
  locList.value.splice(index, 1);
}

/**
 * 添加打卡人员项 - 对齐j前端 copyStepRouter checkUser
 */
function addCheckUserItem() {
  setList.value.push({ timeList: [{ startDate: null, endDate: null }], userList: [], userName: '' });
}

/**
 * 删除打卡人员项
 */
function removeCheckUserItem(index: number) {
  setList.value.splice(index, 1);
}

/**
 * 添加打卡时间组 - 对齐j前端 copyTime
 */
function addTimeSlot(parentIndex: number) {
  if (setList.value[parentIndex]) {
    setList.value[parentIndex].timeList = setList.value[parentIndex].timeList || [];
    setList.value[parentIndex].timeList.push({ startDate: null, endDate: null });
  }
}

/**
 * 删除打卡时间组
 */
function removeTimeSlot(parentIndex: number, childIndex: number) {
  if (setList.value[parentIndex]?.timeList) {
    setList.value[parentIndex].timeList.splice(childIndex, 1);
  }
}

/**
 * 添加数据存储项 - 对齐j前端 copyStepRouter addrList
 */
function addAddrItem() {
  addrList.value.push({ month: null, type: '1', folderId: '', folderIdName: '', sheetName: '', startCol: '' });
}

/**
 * 删除数据存储项
 */
function removeAddrItem(index: number) {
  addrList.value.splice(index, 1);
}

/**
 * 时间转换函数 - 对齐j前端 setTime 方法
 */
function formatTime(date: string | Date | number | null): string {
  if (!date) return '';
  if (typeof date === 'number') {
    // 时间戳转换
    const d = new Date(date);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
  }
  if (typeof date === 'string') {
    // 已经是字符串，检查是否是 HH:mm:ss 格式
    if (date.includes(':')) {
      return date;
    }
    // 尝试解析 ISO 格式
    const d = new Date(date);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
  }
  return '';
}

/**
 * 加载数据 - 对齐j前端 getMonthCheckInOption 方法
 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchGetCheckInOption();
    if (res.data) {
      // 接口泛型为宽松 {}，本页按历史结构读取，边界断言为 any（仅类型层）
      const d = res.data as any;

      // 对齐j前端：位置考勤人列表
      if (d.locList && d.locList.length > 0) {
        locList.value = d.locList.map((item: any) => ({
          ...item,
          position: {
            formattedAddress: item.locAddress || '',
            longitude: item.locLng || '',
            latitude: item.locLat || ''
          },
          outsideFlag: item.outsideFlag == 1,
          userName: circulation(item.checkInUserList || [])
        }));
      } else {
        locList.value = [
          {
            locInfos: '',
            position: { formattedAddress: '', longitude: '', latitude: '' },
            locAddress: '',
            locLng: '',
            locLat: '',
            scope: '',
            userName: '',
            outsideFlag: false,
            checkInUserList: []
          }
        ];
      }

      // 对齐j前端：PC考勤人员
      if (d.pcUserList) {
        pcUserList.value = d.pcUserList;
        pcUserName.value = circulation(d.pcUserList);
      }

      // 对齐j前端：自由打卡人员
      if (d.freeUserList) {
        freeUserList.value = d.freeUserList;
        freeUserName.value = circulation(d.freeUserList);
      }

      // 对齐j前端：考勤按钮开关
      if (d.checkInGroupOption) {
        checkInGroupOption.flag = d.checkInGroupOption.flag == 1;
      }

      // 对齐j前端：打卡按钮设置列表
      if (d.setList && d.setList.length > 0) {
        setList.value = d.setList.map((item: any) => ({
          ...item,
          userName: circulation(item.userList || []),
          timeList: (item.timeList || []).map((t: any) => ({
            startDate: t.startDate,
            endDate: t.endDate
          }))
        }));
      } else {
        setList.value = [{ timeList: [{ startDate: null, endDate: null }], userList: [], userName: '' }];
      }

      // 对齐j前端：打卡提醒
      if (d.checkInRemind) {
        Object.assign(checkInRemind, d.checkInRemind);
      }

      // 对齐j前端：考勤状态数据获取配置
      if (d.checkInMatch) {
        Object.assign(checkInMatch, {
          ...d.checkInMatch,
          folderIdName: d.checkInMatch.folderId || ''
        });
      }

      // 对齐j前端：考勤数据存储列表
      if (d.addrList && d.addrList.length > 0) {
        addrList.value = d.addrList.map((item: any) => ({
          ...item,
          folderIdName: item.folderId || ''
        }));
      } else {
        addrList.value = [{ month: null, type: '1', folderId: '', folderIdName: '', sheetName: '', startCol: '' }];
      }
    } else {
      // 初始化默认值
      locList.value = [
        {
          locInfos: '',
          position: { formattedAddress: '', longitude: '', latitude: '' },
          locAddress: '',
          locLng: '',
          locLat: '',
          scope: '',
          userName: '',
          outsideFlag: false,
          checkInUserList: []
        }
      ];
      setList.value = [{ timeList: [{ startDate: null, endDate: null }], userList: [], userName: '' }];
      addrList.value = [{ month: null, type: '1', folderId: '', folderIdName: '', sheetName: '', startCol: '' }];
    }
  } finally {
    loading.value = false;
  }
}

/**
 * 保存数据 - 对齐j前端 save 方法
 */
async function onSave() {
  saving.value = true;
  try {
    // 对齐j前端：处理 locList
    const processedLocList = locList.value.map(item => ({
      ...item,
      locAddress: item.position?.formattedAddress || '',
      locLng: item.position?.longitude || '',
      locLat: item.position?.latitude || '',
      locInfos: item.position?.formattedAddress || '',
      outsideFlag: item.outsideFlag === true ? 1 : 0
    }));

    // 对齐j前端：处理 checkInGroupOption
    const processedCheckInGroupOption = {
      flag: checkInGroupOption.flag === true ? 1 : 0
    };

    // 对齐j前端：处理 setList
    const processedSetList = setList.value.map(item => ({
      ...item,
      timeList: (item.timeList || []).map((t: any) => ({
        startDate: formatTime(t.startDate),
        endDate: formatTime(t.endDate)
      }))
    }));

    const params: CheckInOption = {
      locList: processedLocList,
      pcUserList: pcUserList.value,
      checkInGroupOption: processedCheckInGroupOption,
      setList: processedSetList,
      freeUserList: freeUserList.value,
      checkInRemind: {
        beforeMinutes: checkInRemind.beforeMinutes,
        beforeText: checkInRemind.beforeText,
        afterMinutes: checkInRemind.afterMinutes,
        afterText: checkInRemind.afterText
      },
      checkInMatch,
      addrList: addrList.value
    };

    // 本地 CheckInOption 与 API 声明的 defs.flowengine.CheckInOption 结构不一致，按入参类型边界收敛
    await fetchSaveCheckInOption(params as unknown as Parameters<typeof fetchSaveCheckInOption>[0]);
    window.$message?.success('保存成功');
    await loadData();
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NCard title="考勤设置" :bordered="false" class="clock-card">
    <NCollapse default-expanded-names="['location', 'pc', 'button', 'remind', 'match', 'storage']" accordion>
      <!-- 位置考勤设置 - 对齐j前端 locList -->
      <NCollapseItem title="位置考勤设置" name="location">
        <NAlert type="info" :show-icon="true" class="mb-16px">配置考勤地点、考勤范围、允许范围外打卡人员</NAlert>
        <div v-for="(item, index) in locList" :key="index" class="clock-item">
          <NGrid :cols="4" :x-gap="12">
            <NGi>
              <NFormItem label="考勤地点">
                <NInput v-model:value="item.position!.formattedAddress" placeholder="请输入考勤地点" readonly />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="经度">
                <NInput v-model:value="item.position!.longitude" placeholder="经度" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="纬度">
                <NInput v-model:value="item.position!.latitude" placeholder="纬度" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="方圆范围">
                <NSpace align="center">
                  <NInputNumber v-model:value="item.scope" :min="0" placeholder="米" style="width: 100px" />
                  <span>米</span>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="允许范围外打卡">
                <NSwitch
                  :value="item.outsideFlag === true || item.outsideFlag === 1"
                  @update:value="(val: boolean) => (item.outsideFlag = val)"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="考勤人员">
                <NInput
                  v-model:value="item.userName"
                  placeholder="请选择考勤人员"
                  readonly
                  style="cursor: pointer"
                  @click="openUserSelector('locList', index)"
                />
              </NFormItem>
            </NGi>
          </NGrid>
          <NSpace style="margin-top: 12px">
            <NButton size="small" type="primary" ghost @click="addLocItem">新增</NButton>
            <NButton v-if="locList.length > 1" size="small" type="error" ghost @click="removeLocItem(index)">
              删除
            </NButton>
          </NSpace>
        </div>
      </NCollapseItem>

      <!-- PC考勤人员 - 对齐j前端 pcUserList -->
      <NCollapseItem title="PC考勤人员" name="pc">
        <NForm label-placement="left" label-width="120">
          <NFormItem label="PC使用人员">
            <NSpace align="center">
              <NInput
                v-model:value="pcUserName"
                placeholder="请选择PC考勤人员"
                readonly
                style="width: 300px; cursor: pointer"
                @click="openUserSelector('pcUser')"
              />
              <NButton type="primary" size="small" @click="openUserSelector('pcUser')">选择人员</NButton>
            </NSpace>
          </NFormItem>
        </NForm>
      </NCollapseItem>

      <!-- 打卡按钮限制 - 对齐j前端 setList -->
      <NCollapseItem title="打卡按钮限制" name="button">
        <NForm label-placement="left" label-width="140">
          <NFormItem label="启用打卡按钮限制">
            <NSwitch
              :value="checkInGroupOption.flag === true || checkInGroupOption.flag === 1"
              @update:value="(val: boolean) => (checkInGroupOption.flag = val)"
            />
          </NFormItem>

          <div v-for="(item, index) in setList" :key="index" class="clock-item">
            <NGrid :cols="1" :x-gap="12">
              <NGi>
                <NFormItem label="打卡人员">
                  <NSpace align="center">
                    <NInput
                      v-model:value="item.userName"
                      placeholder="请选择打卡人员"
                      readonly
                      style="width: 300px; cursor: pointer"
                      @click="openUserSelector('checkUser', index)"
                    />
                    <NButton size="small" type="primary" ghost @click="openUserSelector('checkUser', index)">
                      选择
                    </NButton>
                    <NButton size="small" type="primary" ghost @click="addCheckUserItem">新增人员</NButton>
                    <NButton
                      v-if="setList.length > 1"
                      size="small"
                      type="error"
                      ghost
                      @click="removeCheckUserItem(index)"
                    >
                      删除
                    </NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="打卡时间组">
                  <div v-for="(time, tIdx) in item.timeList || []" :key="tIdx" class="time-row">
                    <NTimePicker
                      v-model:formatted-value="time.startDate"
                      format="HH:mm:ss"
                      placeholder="开始时间"
                      value-format="x"
                      style="width: 140px; margin-right: 8px"
                    />
                    <NTimePicker
                      v-model:formatted-value="time.endDate"
                      format="HH:mm:ss"
                      placeholder="结束时间"
                      value-format="x"
                      style="width: 140px; margin-right: 8px"
                    />
                    <NButton size="small" @click="addTimeSlot(index)">+</NButton>
                    <NButton
                      v-if="(item.timeList || []).length > 1"
                      size="small"
                      type="error"
                      @click="removeTimeSlot(index, tIdx)"
                    >
                      -
                    </NButton>
                  </div>
                  <NText depth="3" class="mt-8">第{{ numText((item.timeList?.length || 0) + 1) }}组按钮时间</NText>
                </NFormItem>
              </NGi>
            </NGrid>
          </div>

          <NFormItem label="不受限制人员">
            <NSpace align="center">
              <NInput
                v-model:value="freeUserName"
                placeholder="不受打卡按钮限制人员"
                readonly
                style="width: 300px; cursor: pointer"
                @click="openUserSelector('freeUser')"
              />
              <NButton type="primary" size="small" @click="openUserSelector('freeUser')">选择人员</NButton>
            </NSpace>
          </NFormItem>
        </NForm>
      </NCollapseItem>

      <!-- 打卡提醒 - 对齐j前端 checkInRemind -->
      <NCollapseItem title="打卡提醒" name="remind">
        <NForm label-placement="left" label-width="120">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="开始时间后提醒">
                <NSpace align="center">
                  <NInputNumber v-model:value="checkInRemind.beforeMinutes" :min="1" style="width: 100px" />
                  <span>分钟</span>
                  <NInput v-model:value="checkInRemind.beforeText" placeholder="提醒内容" style="width: 200px" />
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="距结束时间提醒">
                <NSpace align="center">
                  <NInputNumber v-model:value="checkInRemind.afterMinutes" :min="1" style="width: 100px" />
                  <span>分钟</span>
                  <NInput v-model:value="checkInRemind.afterText" placeholder="提醒内容" style="width: 200px" />
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NCollapseItem>

      <!-- 考勤状态数据获取配置 - 对齐j前端 checkInMatch -->
      <NCollapseItem title="考勤状态数据获取配置" name="match">
        <NGrid :cols="1" y-gap="12">
          <NGi>
            <NGrid :cols="5" :x-gap="12">
              <NGi>
                <NFormItem label="文件名">
                  <NInput v-model:value="checkInMatch.folderIdName" placeholder="输入文件ID" style="width: 180px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="sheet表">
                  <NSelect
                    v-model:value="checkInMatch.sheetName"
                    placeholder="选择sheet表"
                    :options="sheetList"
                    clearable
                    style="width: 150px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="上班状态列">
                  <NInput v-model:value="checkInMatch.checkInStatusIndex" placeholder="列索引" style="width: 100px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="迟到时长">
                  <NInput v-model:value="checkInMatch.checkInLateTimeIndex" placeholder="列索引" style="width: 100px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="上班班次">
                  <NInput v-model:value="checkInMatch.checkInClassesIndex" placeholder="列索引" style="width: 100px" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NGi>
          <NGi>
            <NGrid :cols="3" :x-gap="12">
              <NGi>
                <NFormItem label="下班状态列">
                  <NInput v-model:value="checkInMatch.checkOutStatusIndex" placeholder="列索引" style="width: 150px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="早退时长">
                  <NInput
                    v-model:value="checkInMatch.checkOutLateTimeIndex"
                    placeholder="列索引"
                    style="width: 150px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="下班班次">
                  <NInput v-model:value="checkInMatch.checkOutClassesIndex" placeholder="列索引" style="width: 150px" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NGi>
        </NGrid>
      </NCollapseItem>

      <!-- 考勤数据存储 - 对齐j前端 addrList -->
      <NCollapseItem title="考勤数据存储" name="storage">
        <div v-for="(item, index) in addrList" :key="index" class="clock-item">
          <NGrid :cols="5" :x-gap="12">
            <NGi>
              <NFormItem label="月份">
                <NSelect
                  v-model:value="item.month"
                  placeholder="选择月"
                  :options="dateList"
                  clearable
                  style="width: 100px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="数据类型">
                <NSelect
                  v-model:value="item.type"
                  placeholder="选择数据"
                  :options="dataTypeOptions"
                  style="width: 120px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="目标文件">
                <NInput v-model:value="item.folderIdName" placeholder="输入文件ID" style="width: 180px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="sheet表">
                <NSelect
                  v-model:value="item.sheetName"
                  placeholder="选择sheet表"
                  :options="sheetLists"
                  clearable
                  style="width: 150px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="开始列">
                <NInput v-model:value="item.startCol" placeholder="开始列" style="width: 100px" />
              </NFormItem>
            </NGi>
          </NGrid>
          <NSpace style="margin-top: 12px">
            <NButton size="small" type="primary" ghost @click="addAddrItem">新增存储</NButton>
            <NButton v-if="addrList.length > 1" size="small" type="error" ghost @click="removeAddrItem(index)">
              删除
            </NButton>
          </NSpace>
        </div>
      </NCollapseItem>
    </NCollapse>

    <div class="save-bar">
      <NButton type="primary" size="large" :loading="saving" @click="onSave">保存考勤设置</NButton>
    </div>

    <!-- 用户选择器 -->
    <UserSelector v-model:visible="userSelectorVisible" @confirm="handleUserSelectorConfirm" />
  </NCard>
</template>

<style scoped>
.clock-card {
  max-width: 1000px;
}

.clock-item {
  padding: 16px;
  margin-bottom: 16px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color);
}

.mb-16px {
  margin-bottom: 16px;
}

.mt-8 {
  margin-top: 8px;
}

.time-row {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  gap: 4px;
}

.save-bar {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
  display: flex;
  justify-content: flex-end;
}
</style>
