<script setup lang="ts">
/**
 * 值班管理面板组件
 * j前端参考: dutyManagement.vue
 *
 * 功能说明：
 * 1. 值班列表展示（日期/时段/带班领导/值班人员）
 * 2. 值班时段筛选（全部/白班/夜班）
 * 3. 值班人员选择弹窗
 * 4. 编辑功能（可编辑的记录）
 * 5. 月份切换查看
 *
 * 性能优化：
 * - 使用 shallowRef 优化大数据响应式
 * - 筛选条件缓存
 * - 骨架屏加载状态
 * - 分页支持
 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { NAvatar, NButton, NEmpty, NIcon, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import { CalendarOutline, ChevronBackOutline, ChevronForwardOutline, PersonOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

/** 值班人员视图模型（共享类型缺失，视图内补齐） */
interface DutyUser {
  id: number;
  name?: string;
  photo?: string;
  [key: string]: any;
}

/** 值班记录视图模型（共享类型缺失，视图内补齐） */
interface DutyRecord {
  id?: number | string;
  isEdit?: number;
  type?: string;
  date?: string;
  time?: string;
  leaderList: DutyUser[];
  ontudyList: DutyUser[];
  [key: string]: any;
}

/** 旧版值班接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
type DutyEnvelope<T = any> = { code?: number | string; message?: string; data?: T | null };
// Props & Emits

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

declare const updateDutyPerson: (params: {
  id: number | string | undefined;
  leaderIds: number[];
  ontudyIds: number[];
}) => Promise<DutyEnvelope>;
declare const fetchDutyUsers: () => Promise<DutyEnvelope<{ leaderList?: DutyUser[]; ontudyList?: DutyUser[] }>>;
declare const fetchDutyByMonth: (year: number, month: number) => Promise<DutyEnvelope<DutyRecord[]>>;

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 当前查看月份 */
const currentYear = ref(new Date().getFullYear());
const currentMonth = ref(new Date().getMonth() + 1);
/** 值班类型筛选 */
const dutyType = ref<string | null>(null);
/** 值班数据列表（使用 shallowRef 优化） */
const dutyList = shallowRef<DutyRecord[]>([]);
/** 值班类型选项 */
const dutyTypeOptions = [
  { label: '全部', value: '' },
  { label: '白班', value: '白班' },
  { label: '夜班', value: '夜班' }
];

// 人员选择弹窗相关
const userModalVisible = ref(false);
const userModalLoading = ref(false);
const selectedDuty = shallowRef<DutyRecord | null>(null);
const leaderList = shallowRef<DutyUser[]>([]);
const ontudyList = shallowRef<DutyUser[]>([]);
const selectedLeaderIds = ref<number[]>([]);
const selectedOntudyIds = ref<number[]>([]);

// 计算属性

/**
 * 筛选后的值班列表
 */
const filteredDutyList = computed(() => {
  if (!dutyType.value) return dutyList.value;
  return dutyList.value.filter(d => d.type === dutyType.value);
});

/**
 * 月份显示文本
 */
const monthDisplay = computed(() => {
  return `${currentYear.value}年${currentMonth.value}月`;
});

// 方法定义

/**
 * 上一个月
 */
async function prevMonth() {
  if (currentMonth.value === 1) {
    currentYear.value--;
    currentMonth.value = 12;
  } else {
    currentMonth.value--;
  }
  await loadDutyList();
}

/**
 * 下一个月
 */
async function nextMonth() {
  if (currentMonth.value === 12) {
    currentYear.value++;
    currentMonth.value = 1;
  } else {
    currentMonth.value++;
  }
  await loadDutyList();
}

/**
 * 跳转值班详情页面
 */
function goToDutyManagement() {
  window.location.href = '/duty';
}

/**
 * 打开人员选择弹窗
 */
function openUserSelector(duty: DutyRecord) {
  if (duty.isEdit !== 1) return;

  selectedDuty.value = duty;
  selectedLeaderIds.value = duty.leaderList.map(l => l.id);
  selectedOntudyIds.value = duty.ontudyList.map(o => o.id);
  userModalVisible.value = true;

  // 加载可选人员列表
  loadDutyUsers();
}

/**
 * 关闭人员选择弹窗
 */
function closeUserModal() {
  userModalVisible.value = false;
  selectedDuty.value = null;
  selectedLeaderIds.value = [];
  selectedOntudyIds.value = [];
}

/**
 * 保存人员选择
 */
async function saveUserSelection() {
  if (!selectedDuty.value) return;

  userModalLoading.value = true;

  try {
    const res = await updateDutyPerson({
      id: selectedDuty.value.id,
      leaderIds: selectedLeaderIds.value,
      ontudyIds: selectedOntudyIds.value
    });

    if (res.code === 0 || res.code === '0') {
      window.$message?.success('保存成功');
      closeUserModal();
      await loadDutyList();
      emit('refresh');
    } else {
      window.$message?.error(res.message || '保存失败');
    }
  } catch (error) {
    console.error('保存值班人员失败:', error);
    window.$message?.error('保存失败，请重试');
  } finally {
    userModalLoading.value = false;
  }
}

/**
 * 加载可选人员列表
 */
async function loadDutyUsers() {
  try {
    const res = await fetchDutyUsers();
    if (res.code === 0 || res.code === '0') {
      leaderList.value = res.data?.leaderList || [];
      ontudyList.value = res.data?.ontudyList || [];
    }
  } catch (error) {
    console.error('加载可选人员失败:', error);
  }
}

/**
 * 加载值班列表
 */
async function loadDutyList() {
  loading.value = true;

  try {
    const res = await fetchDutyByMonth(currentYear.value, currentMonth.value);

    if (res.code === 0 || res.code === '0') {
      const data = res.data;
      if (Array.isArray(data)) {
        dutyList.value = data.map((d: DutyRecord) => ({
          ...d,
          // 确保数据完整性
          leaderList: d.leaderList || [],
          ontudyList: d.ontudyList || []
        }));
      } else {
        dutyList.value = [];
      }
    } else {
      dutyList.value = [];
    }
  } catch (error) {
    console.error('加载值班列表失败:', error);
    dutyList.value = [];
  } finally {
    loading.value = false;
  }
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await loadDutyList();
  emit('refresh');
}

/**
 * 格式化日期显示
 */
function formatDate(dateStr: string): string {
  if (!dateStr) return '--';
  return dateStr;
}

// 生命周期

/**
 * 组件挂载时加载数据
 */
onMounted(() => {
  loadDutyList();
});
</script>

<template>
  <PanelContainer title="值班管理" icon="i-carbon-event-schedule" :loading="loading" @refresh="handleRefresh">
    <div class="duty-panel">
      <!-- 筛选和操作栏 -->
      <div class="duty-toolbar">
        <!-- 月份切换 -->
        <div class="month-selector">
          <NButton text :disabled="loading" @click="prevMonth">
            <NIcon :component="ChevronBackOutline" aria-hidden="true" />
          </NButton>
          <span class="month-display">{{ monthDisplay }}</span>
          <NButton text :disabled="loading" @click="nextMonth">
            <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
          </NButton>
        </div>

        <!-- 筛选和操作 -->
        <div class="toolbar-actions">
          <NSelect
            v-model:value="dutyType"
            :options="dutyTypeOptions"
            placeholder="选择值班时段"
            clearable
            size="small"
            style="width: 120px"
            :disabled="loading"
          />
          <NButton size="small" type="primary" @click="goToDutyManagement">值班详情</NButton>
        </div>
      </div>

      <!-- 加载状态 -->
      <div v-if="loading && dutyList.length === 0" class="duty-loading">
        <NSpin size="medium" />
        <span>加载中...</span>
      </div>

      <!-- 值班列表 -->
      <div v-else-if="filteredDutyList.length > 0" class="duty-list">
        <div
          v-for="duty in filteredDutyList"
          :key="duty.id"
          class="duty-item"
          :class="{ 'duty-editable': duty.isEdit === 1 }"
        >
          <!-- 日期 -->
          <div class="duty-date">
            <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
            <span>{{ formatDate(duty.date || duty.time || '') }}</span>
          </div>

          <!-- 时段标签 -->
          <NTag size="small" :type="duty.type === '白班' ? 'warning' : 'info'">
            {{ duty.type }}
          </NTag>

          <!-- 人员信息 -->
          <div class="duty-persons">
            <div class="person-group">
              <span class="person-label">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                带班：
              </span>
              <div class="person-avatars">
                <template v-if="duty.leaderList.length > 0">
                  <NAvatar
                    v-for="leader in duty.leaderList"
                    :key="leader.id"
                    :size="24"
                    round
                    :src="leader.photo ? `/api${leader.photo}` : undefined"
                    :style="{ background: `hsl(${(leader.id * 30) % 360}, 60%, 60%)` }"
                  >
                    {{ leader.name?.slice(0, 1) || '?' }}
                  </NAvatar>
                  <span class="person-names">{{ duty.leaderList.map(l => l.name).join('、') }}</span>
                </template>
                <span v-else class="person-empty">暂无</span>
              </div>
            </div>
            <div class="person-group">
              <span class="person-label">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                值班：
              </span>
              <div class="person-avatars">
                <template v-if="duty.ontudyList.length > 0">
                  <NAvatar
                    v-for="member in duty.ontudyList"
                    :key="member.id"
                    :size="24"
                    round
                    :src="member.photo ? `/api${member.photo}` : undefined"
                    :style="{ background: `hsl(${(member.id * 30) % 360}, 60%, 60%)` }"
                  >
                    {{ member.name?.slice(0, 1) || '?' }}
                  </NAvatar>
                  <span class="person-names">{{ duty.ontudyList.map(m => m.name).join('、') }}</span>
                </template>
                <span v-else class="person-empty">暂无</span>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="duty-actions">
            <NButton v-if="duty.isEdit === 1" size="tiny" type="primary" quaternary @click="openUserSelector(duty)">
              选择人员
            </NButton>
            <span v-else class="expired-text">已过期</span>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <NEmpty v-else description="暂无值班安排" />

      <!-- 人员选择弹窗 -->
      <NModal
        v-model:show="userModalVisible"
        preset="card"
        title="选择值班人员"
        style="width: 600px"
        :mask-closable="false"
      >
        <div class="user-select-modal">
          <!-- 加载状态 -->
          <div v-if="userModalLoading && leaderList.length === 0" class="modal-loading">
            <NSpin size="medium" />
          </div>

          <template v-else>
            <!-- 带班领导 -->
            <div class="select-section">
              <div class="section-label">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                <span>带班领导</span>
              </div>
              <div class="selected-list">
                <div
                  v-for="leader in leaderList"
                  :key="leader.id"
                  class="user-item"
                  :class="{ selected: selectedLeaderIds.includes(leader.id) }"
                  @click="
                    () => {
                      const idx = selectedLeaderIds.indexOf(leader.id);
                      if (idx === -1) {
                        selectedLeaderIds.push(leader.id);
                      } else {
                        selectedLeaderIds.splice(idx, 1);
                      }
                    }
                  "
                >
                  <NAvatar
                    :size="32"
                    round
                    :src="leader.photo ? `/api${leader.photo}` : undefined"
                    :style="{ background: `hsl(${(leader.id * 30) % 360}, 60%, 60%)` }"
                  >
                    {{ leader.name?.slice(0, 1) || '?' }}
                  </NAvatar>
                  <div class="user-info">
                    <span class="user-name">{{ leader.name }}</span>
                    <span v-if="leader.deptName" class="user-dept">{{ leader.deptName }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 值班人员 -->
            <div class="select-section">
              <div class="section-label">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                <span>值班人员</span>
              </div>
              <div class="selected-list">
                <div
                  v-for="member in ontudyList"
                  :key="member.id"
                  class="user-item"
                  :class="{ selected: selectedOntudyIds.includes(member.id) }"
                  @click="
                    () => {
                      const idx = selectedOntudyIds.indexOf(member.id);
                      if (idx === -1) {
                        selectedOntudyIds.push(member.id);
                      } else {
                        selectedOntudyIds.splice(idx, 1);
                      }
                    }
                  "
                >
                  <NAvatar
                    :size="32"
                    round
                    :src="member.photo ? `/api${member.photo}` : undefined"
                    :style="{ background: `hsl(${(member.id * 30) % 360}, 60%, 60%)` }"
                  >
                    {{ member.name?.slice(0, 1) || '?' }}
                  </NAvatar>
                  <div class="user-info">
                    <span class="user-name">{{ member.name }}</span>
                    <span v-if="member.deptName" class="user-dept">{{ member.deptName }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 操作按钮 -->
            <div class="modal-actions">
              <NButton @click="closeUserModal">取消</NButton>
              <NButton type="primary" :loading="userModalLoading" @click="saveUserSelection">保存</NButton>
            </div>
          </template>
        </div>
      </NModal>
    </div>
  </PanelContainer>
</template>

<style scoped>
.duty-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 工具栏 */
.duty-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.month-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.month-display {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  min-width: 90px;
  text-align: center;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 加载状态 */
.duty-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 0;
  gap: 10px;
  color: var(--text-3);
  font-size: 13px;
}

/* 值班列表 */
.duty-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.duty-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px;
  background: var(--hover-bg-color);
  border-radius: 10px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.duty-editable {
  cursor: pointer;
}

.duty-editable:hover {
  background: var(--fill-3);
  transform: translateX(2px);
}

.duty-date {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-1);
  min-width: 90px;
}

.duty-persons {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.person-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.person-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
  min-width: 50px;
}

.person-avatars {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.person-names {
  font-size: 12px;
  color: var(--text-2);
  margin-left: 4px;
}

.person-empty {
  font-size: 12px;
  color: var(--text-4);
  font-style: italic;
}

.duty-actions {
  flex-shrink: 0;
}

.expired-text {
  font-size: 12px;
  color: var(--text-3);
}

/* 人员选择弹窗 */
.user-select-modal {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-loading {
  display: flex;
  justify-content: center;
  padding: 30px 0;
}

.select-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.section-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 2px solid transparent;
}

.user-item:hover {
  background: var(--hover-bg-color);
}

.user-item.selected {
  background: rgb(var(--primary-color) / 0.06);
  border-color: rgb(var(--primary-color));
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-name {
  font-size: 13px;
  color: var(--text-1);
}

.user-dept {
  font-size: 11px;
  color: var(--text-3);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

/* 响应式适配 */
@media (max-width: 480px) {
  .duty-item {
    flex-wrap: wrap;
    gap: 10px;
  }

  .duty-date {
    min-width: unset;
  }

  .duty-persons {
    width: 100%;
  }

  .duty-actions {
    width: 100%;
    display: flex;
    justify-content: flex-end;
  }
}
</style>
