<script setup lang="ts">
/**
 * 考勤打卡主页面
 * 支持上班打卡、下班打卡、外勤打卡、查看打卡记录
 * @author chenweihua
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NResult,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  HomeOutline,
  LocationOutline,
  TimeOutline
} from '@vicons/ionicons5';
import {
  fetchCheckIn,
  fetchCheckOut,
  fetchOutsideCheckIn,
  fetchTodayRecords,
  fetchUserLocation
} from '@/service/api/modules/attendance';

defineOptions({ name: 'AttendanceCheckIn' });

const message = useMessage();
const dialog = useDialog();

// 当前时间显示
const currentTime = ref('');
const currentDate = ref('');
let timer: ReturnType<typeof setInterval> | null = null;

// 打卡状态
const loading = ref(false);
const checkingIn = ref(false);
const todayRecords = ref<any[]>([]);
const userLocation = ref<any>(null);

// 打卡状态
const checkInStatus = reactive({
  morning: { checked: false, time: '', status: '' },
  evening: { checked: false, time: '', status: '' }
});

// 外勤打卡弹窗
const outsideModalVisible = ref(false);
const outsideForm = reactive({
  checkType: '1',
  checkDate: Date.now(),
  checkTime: '',
  locationName: '',
  address: '',
  longitude: 0,
  latitude: 0,
  remark: ''
});

const checkTypeOptions = [
  { label: '出差', value: '1' },
  { label: '外出', value: '2' },
  { label: '其他', value: '3' }
];

// 计算时间
function updateTime() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  currentTime.value = `${hh}:${mm}:${ss}`;
  currentDate.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} 星期${['日', '一', '二', '三', '四', '五', '六'][now.getDay()]}`;
}

// 加载当天打卡记录
async function loadTodayRecords() {
  try {
    const records = await fetchTodayRecords();
    todayRecords.value = records || [];
    // 更新打卡状态
    checkInStatus.morning.checked = false;
    checkInStatus.evening.checked = false;
    todayRecords.value.forEach((record: any) => {
      if (record.checkInType === '1') {
        checkInStatus.morning.checked = true;
        checkInStatus.morning.time = record.checkInTime;
        checkInStatus.morning.status = record.status;
      } else if (record.checkInType === '2') {
        checkInStatus.evening.checked = true;
        checkInStatus.evening.time = record.checkInTime;
        checkInStatus.evening.status = record.status;
      }
    });
  } catch (e) {
    console.error('加载打卡记录失败', e);
  }
}

// 加载用户考勤地点
async function loadUserLocation() {
  try {
    userLocation.value = await fetchUserLocation();
  } catch (e) {
    console.error('加载考勤地点失败', e);
  }
}

// 上班打卡
async function handleMorningCheckIn() {
  if (checkInStatus.morning.checked) {
    message.warning('今日已上班打卡');
    return;
  }
  checkingIn.value = true;
  try {
    await fetchCheckIn({
      device: 1,
      truthInfos: userLocation.value?.locName || '',
      truthAddress: userLocation.value?.address || '',
      truthLng: userLocation.value?.longitude,
      truthLat: userLocation.value?.latitude
    });
    message.success('上班打卡成功');
    await loadTodayRecords();
  } catch (e: any) {
    message.error(e.message || '打卡失败');
  } finally {
    checkingIn.value = false;
  }
}

// 下班打卡
async function handleEveningCheckIn() {
  if (checkInStatus.evening.checked) {
    message.warning('今日已下班打卡');
    return;
  }
  checkingIn.value = true;
  try {
    await fetchCheckOut({
      device: 1,
      truthInfos: userLocation.value?.locName || '',
      truthAddress: userLocation.value?.address || '',
      truthLng: userLocation.value?.longitude,
      truthLat: userLocation.value?.latitude
    });
    message.success('下班打卡成功');
    await loadTodayRecords();
  } catch (e: any) {
    message.error(e.message || '打卡失败');
  } finally {
    checkingIn.value = false;
  }
}

// 打开外勤打卡弹窗
function openOutsideModal() {
  outsideModalVisible.value = true;
}

// 提交外勤打卡
async function handleOutsideSubmit() {
  if (!outsideForm.locationName || !outsideForm.address) {
    message.warning('请填写地点信息');
    return;
  }
  loading.value = true;
  try {
    const d = new Date(outsideForm.checkDate);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await fetchOutsideCheckIn({
      checkType: outsideForm.checkType,
      checkDate: dateStr,
      checkTime: outsideForm.checkTime || currentTime.value,
      locationName: outsideForm.locationName,
      address: outsideForm.address,
      longitude: outsideForm.longitude || 0,
      latitude: outsideForm.latitude || 0,
      remark: outsideForm.remark
    });
    message.success('外勤打卡成功');
    outsideModalVisible.value = false;
    await loadTodayRecords();
  } catch (e: any) {
    message.error(e.message || '外勤打卡失败');
  } finally {
    loading.value = false;
  }
}

// 状态颜色
function getStatusColor(status: string) {
  if (!status) return 'default';
  if (status.includes('正常')) return 'success';
  if (status.includes('迟到')) return 'warning';
  if (status.includes('早退')) return 'warning';
  if (status.includes('缺勤')) return 'error';
  return 'default';
}

onMounted(async () => {
  updateTime();
  timer = setInterval(updateTime, 1000);
  await Promise.all([loadTodayRecords(), loadUserLocation()]);
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <div class="attendance-checkin p-16px">
    <NGrid :cols="3" :x-gap="16" :y-gap="16">
      <!-- 打卡卡片 -->
      <NGi>
        <NCard title="考勤打卡" size="small">
          <!-- 当前时间 -->
          <div class="mb-16px text-center">
            <div class="text-28px font-bold">{{ currentTime }}</div>
            <div class="mt-4px text-14px text-gray-500">{{ currentDate }}</div>
          </div>

          <NDivider />

          <!-- 打卡按钮区域 -->
          <div class="mb-16px flex justify-center gap-24px">
            <!-- 上班打卡 -->
            <div class="checkin-btn-wrapper">
              <NButton
                type="primary"
                size="large"
                circle
                :loading="checkingIn"
                :disabled="checkInStatus.morning.checked"
                class="checkin-btn"
                @click="handleMorningCheckIn"
              >
                <template #icon>
                  <NIcon aria-hidden="true"><HomeOutline /></NIcon>
                </template>
              </NButton>
              <div class="checkin-btn-label">
                {{ checkInStatus.morning.checked ? checkInStatus.morning.time : '上班打卡' }}
              </div>
              <NTag
                v-if="checkInStatus.morning.status"
                :type="getStatusColor(checkInStatus.morning.status)"
                size="small"
                class="mt-8px"
              >
                {{ checkInStatus.morning.status }}
              </NTag>
            </div>

            <!-- 下班打卡 -->
            <div class="checkin-btn-wrapper">
              <NButton
                type="warning"
                size="large"
                circle
                :loading="checkingIn"
                :disabled="checkInStatus.evening.checked"
                class="checkin-btn"
                @click="handleEveningCheckIn"
              >
                <template #icon>
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                </template>
              </NButton>
              <div class="checkin-btn-label">
                {{ checkInStatus.evening.checked ? checkInStatus.evening.time : '下班打卡' }}
              </div>
              <NTag
                v-if="checkInStatus.evening.status"
                :type="getStatusColor(checkInStatus.evening.status)"
                size="small"
                class="mt-8px"
              >
                {{ checkInStatus.evening.status }}
              </NTag>
            </div>
          </div>

          <!-- 外勤打卡按钮 -->
          <div class="mt-16px text-center">
            <NButton type="info" ghost @click="openOutsideModal">
              <template #icon>
                <NIcon aria-hidden="true"><LocationOutline /></NIcon>
              </template>
              外勤打卡
            </NButton>
          </div>
        </NCard>
      </NGi>

      <!-- 考勤地点 -->
      <NGi>
        <NCard title="考勤地点" size="small">
          <NDescriptions v-if="userLocation" :column="1" label-placement="left">
            <NDescriptionsItem label="地点名称">{{ userLocation.locName }}</NDescriptionsItem>
            <NDescriptionsItem label="详细地址">{{ userLocation.address }}</NDescriptionsItem>
            <NDescriptionsItem label="打卡范围">{{ userLocation.checkRadius }}米</NDescriptionsItem>
            <NDescriptionsItem label="范围外打卡">
              <NTag :type="userLocation.allowOutside === '1' ? 'success' : 'default'" size="small">
                {{ userLocation.allowOutside === '1' ? '允许' : '不允许' }}
              </NTag>
            </NDescriptionsItem>
          </NDescriptions>
          <NAlert v-else type="warning" title="未配置考勤地点">请联系管理员配置您的考勤地点</NAlert>
        </NCard>
      </NGi>

      <!-- 打卡说明 -->
      <NGi>
        <NCard title="打卡说明" size="small">
          <div class="text-14px space-y-12px">
            <div class="flex items-start gap-8px">
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              <span>上班打卡时间范围：上班时间前30分钟至下班时间</span>
            </div>
            <div class="flex items-start gap-8px">
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              <span>下班打卡时间范围：上班时间后30分钟至次日上班时间</span>
            </div>
            <div class="flex items-start gap-8px">
              <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
              <span>超出考勤地点范围时，请使用外勤打卡</span>
            </div>
            <div class="flex items-start gap-8px">
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
              <span>如有异常，请联系管理员处理</span>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 今日打卡记录 -->
      <NGi :span="3">
        <NCard title="今日打卡记录" size="small">
          <NEmpty v-if="todayRecords.length === 0" description="暂无打卡记录" />
          <div v-else class="space-y-12px">
            <div v-for="record in todayRecords" :key="record.id" class="record-item">
              <NGrid :cols="4" :x-gap="12">
                <NGi>
                  <NTag :type="record.checkInType === '1' ? 'primary' : 'warning'" size="small">
                    {{ record.checkInType === '1' ? '上班打卡' : '下班打卡' }}
                  </NTag>
                </NGi>
                <NGi>
                  <div class="text-14px">{{ record.checkInTime }}</div>
                </NGi>
                <NGi>
                  <NTag :type="getStatusColor(record.status)" size="small">{{ record.status }}</NTag>
                </NGi>
                <NGi>
                  <div class="text-12px text-gray-500">
                    {{ record.device === '1' ? 'PC端' : '移动端' }} |
                    {{ record.ipAddress || record.actualAddress || '-' }}
                  </div>
                </NGi>
              </NGrid>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 外勤打卡弹窗 -->
    <NModal
      v-model:show="outsideModalVisible"
      preset="card"
      title="外勤打卡"
      style="width: 500px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="90">
        <NFormItem label="签到类型">
          <NSelect v-model:value="outsideForm.checkType" :options="checkTypeOptions" />
        </NFormItem>
        <NFormItem label="签到日期">
          <NDatePicker v-model:value="outsideForm.checkDate" type="date" style="width: 100%" />
        </NFormItem>
        <NFormItem label="地点名称">
          <NInput v-model:value="outsideForm.locationName" placeholder="请输入地点名称" />
        </NFormItem>
        <NFormItem label="详细地址">
          <NInput v-model:value="outsideForm.address" type="textarea" placeholder="请输入详细地址" />
        </NFormItem>
        <NFormItem label="经度">
          <NInputNumber v-model:value="outsideForm.longitude" placeholder="经度" style="width: 100%" />
        </NFormItem>
        <NFormItem label="纬度">
          <NInputNumber v-model:value="outsideForm.latitude" placeholder="纬度" style="width: 100%" />
        </NFormItem>
        <NFormItem label="备注">
          <NInput v-model:value="outsideForm.remark" type="textarea" placeholder="请输入备注" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="outsideModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="loading" @click="handleOutsideSubmit">提交</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.attendance-checkin {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}

.checkin-btn-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.checkin-btn {
  width: 80px;
  height: 80px;
  font-size: 28px;
}

.checkin-btn-label {
  margin-top: 8px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.record-item {
  padding: 12px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
}
</style>
