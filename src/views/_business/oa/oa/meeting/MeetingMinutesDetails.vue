<script setup lang="ts">
/**
 * 会议纪要详情组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 会议基础信息展示
 * 2. 会议内容展示（支持展开/收起）
 * 3. 议题详情卡片（讨论内容、议题结论、交办事项）
 * 4. 参与人/参与单位Tab
 * 5. 附件文件列表
 * 6. 相关数据列表
 * 7. 特别备注
 * 
 * @author chenweihua (对齐j前端 meetingMinutesDetails.vue)
 */
import { ref, reactive, computed, onMounted, nextTick, watch, h } from 'vue';
import {
  NCard, NGrid, NGi, NSpin, NText, NButton, NSpace, NIcon,
  NTabs, NTabPane, NTable, NDataTable, NList, NListItem,
  NTag, NAvatar, NDivider, NEmpty
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
;
import {
  fetchMeetingDetail, fetchMeetingMinutes, fetchMeetingAgendaList,
  fetchMeetingPersonList, fetchMeetingDeptList, fetchMeetingTypeDict,
  type Meeting, type MeetingMinutes, type MeetingAgenda,
  type MeetingPerson, type MeetingDept, type SysData
} from '@/service/api/oa';

// ==================== Props & Emits ====================

interface Props {
  meetingId?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  meetingId: null
});

const emit = defineEmits<{
  (e: 'view-room', room: any): void;
}>();

// ==================== 状态定义 ====================

const loading = ref(false);
const meetingData = ref<any>({});
const typeList = ref<{ label: string; value: string }[]>([]);
const minutesData = ref<MeetingMinutes | null>(null);
const agendaList = ref<MeetingAgenda[]>([]);
const personList = ref<MeetingPerson[]>([]);
const deptList = ref<MeetingDept[]>([]);
const joinTabKey = ref('joinPerson');

const contentStyle = reactive({
  wordWrap: 'break-word' as const,
  wordBreak: 'break-all' as const,
  overflow: 'hidden' as const,
  height: 'auto' as const
});

const showContentEllipsis = ref(false);
const isContentExpanded = ref(true);

// ==================== 表格列定义 ====================

const matterColumns: DataTableColumns<any> = [
  { title: '序号', key: 'name', width: 80 },
  { title: '交办事项', key: 'content', ellipsis: { tooltip: true } },
  { 
    title: '负责人', 
    key: 'personList',
    width: 150,
    render: (row) => {
      const names = (row.personList || [])
        .map((p: any) => p.user?.name || p.name || '-')
        .join(',');
      return names || '-';
    }
  },
  { 
    title: '截止日期', 
    key: 'deadline',
    width: 200
  },
  { 
    title: '相关任务', 
    key: 'sysDataList',
    render: (row) => {
      return h('div', {}, (row.sysDataList || []).map((sd: SysData, index: number) => (
        h('div', { key: index, style: 'margin: 5px 0' },
          h('a', { href: sd.dataUrl, target: '_blank' }, 
            `${sd.dataSources}： ${sd.dataName}`
          )
        )
      )));
    }
  }
];

// ==================== 计算属性 ====================

const meetingTypeName = computed(() => {
  const type = meetingData.value.type;
  const item = typeList.value.find(t => t.value === type);
  return item?.label || '-';
});

const participantNames = computed(() => {
  return personList.value
    .map(p => p.user?.name)
    .join(',') || '-';
});

const deptNames = computed(() => {
  return deptList.value
    .map(d => d.dept?.name)
    .join(',') || '-';
});

const fileList = computed(() => minutesData.value?.dataFileList || []);
const dataList = computed(() => minutesData.value?.sysDataList || []);

// ==================== 方法定义 ====================

const toZhDigit = (num: number): string => {
  const zhNums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  if (num <= 10) return zhNums[num];
  if (num < 20) return '十' + zhNums[num - 10];
  if (num < 100) return zhNums[Math.floor(num / 10)] + '十' + (num % 10 > 0 ? zhNums[num % 10] : '');
  return String(num);
};

function getAgendaTitle(agenda: MeetingAgenda): string {
  const sort = toZhDigit(agenda.sort);
  return `议题${sort}：${agenda.title}`;
}

function checkContentOverflow() {
  nextTick(() => {
    const contentEl = document.getElementById('minutesContentBox');
    if (contentEl && contentEl.scrollHeight > 310) {
      showContentEllipsis.value = true;
      contentStyle.height = isContentExpanded.value ? 'auto' : '310px';
    }
  });
}

function toggleContent() {
  isContentExpanded.value = !isContentExpanded.value;
  contentStyle.height = isContentExpanded.value ? 'auto' : '310px';
}

function handleImageClick(e: Event) {
  const target = e.target as HTMLElement;
  if (target.tagName === 'IMG') {
    console.log('Image clicked:', target.src);
  }
}

async function loadMeetingTypeDict() {
  try {
    const res = await fetchMeetingTypeDict();
    const data = res?.rows || res || [];
    typeList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load type dict error:', error);
  }
}

async function loadMeetingDetail() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingDetail(props.meetingId);
    meetingData.value = res;
    checkContentOverflow();
  } catch (error) {
    console.error('Load meeting detail error:', error);
  }
}

async function loadMeetingMinutes() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingMinutes(props.meetingId);
    const data = res?.rows || res;
    if (Array.isArray(data) && data.length > 0) {
      minutesData.value = data[0];
    } else if (data) {
      minutesData.value = data;
    }
  } catch (error) {
    console.error('Load minutes error:', error);
  }
}

async function loadMeetingAgenda() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingAgendaList(props.meetingId);
    const data = res?.rows || res || [];
    agendaList.value = Array.isArray(data) ? data.map((d: any) => ({
      ...d,
      matterList: d.matterList || []
    })) : [];
  } catch (error) {
    console.error('Load agenda error:', error);
  }
}

async function loadMeetingPersonList() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingPersonList(props.meetingId);
    const data = res?.rows || res || [];
    personList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load person list error:', error);
  }
}

async function loadMeetingDeptList() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingDeptList(props.meetingId);
    const data = res?.rows || res || [];
    deptList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load dept list error:', error);
  }
}

function handleViewRoom() {
  emit('view-room', meetingData.value.room);
}

async function initializeData() {
  if (!props.meetingId) return;
  
  loading.value = true;
  try {
    await Promise.all([
      loadMeetingTypeDict(),
      loadMeetingDetail(),
      loadMeetingMinutes(),
      loadMeetingAgenda(),
      loadMeetingPersonList(),
      loadMeetingDeptList()
    ]);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (props.meetingId) {
    initializeData();
  }
});

watch(() => props.meetingId, (id) => {
  if (id) {
    initializeData();
  }
}, { immediate: true });
</script>

<template>
  <n-spin :show="loading" description="加载中...">
    <div class="minutes-details">
      <n-grid :cols="24" :x-gap="16">
        <n-gi :span="17">
          <n-card class="info-card">
            <template #header>
              <div class="meeting-title">
                {{ meetingData.title }}会议纪要
              </div>
            </template>
            
            <div class="meeting-info">
              <n-text depth="3">开始时间：</n-text>
              <n-text>{{ meetingData.startTime || meetingData.beginDate || '-' }}</n-text>
              
              <n-divider vertical />
              
              <n-text depth="3">结束时间：</n-text>
              <n-text>{{ meetingData.endTime || meetingData.endDate || '-' }}</n-text>
              
              <n-divider vertical />
              
              <n-text depth="3">报名截止：</n-text>
              <n-text>{{ meetingData.deadline || '-' }}</n-text>
              
              <n-divider vertical />
              
              <n-text depth="3">会议类型：</n-text>
              <n-tag size="small">{{ meetingTypeName }}</n-tag>
              
              <n-divider vertical />
              
              <n-text depth="3">主持人：</n-text>
              <n-text>{{ meetingData.hostUser?.name || '-' }}</n-text>
              
              <n-divider vertical />
              
              <n-text depth="3">记录人：</n-text>
              <n-text>{{ meetingData.logUser?.name || '-' }}</n-text>
              
              <n-divider vertical />
              
              <n-text depth="3">会议室：</n-text>
              <n-button text type="primary" @click="handleViewRoom">
                {{ meetingData.room?.name || '-' }}
              </n-button>
            </div>
          </n-card>
          
          <n-card class="info-card" v-if="minutesData">
            <template #header>
              <div class="section-title">会议内容</div>
            </template>
            
            <div 
              id="minutesContentBox"
              class="minutes-content"
              :style="contentStyle"
              v-html="minutesData.content"
              @click="handleImageClick" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()"
            />
            
            <div v-if="showContentEllipsis" class="content-toggle">
              <n-button text type="primary" size="small" @click="toggleContent">
                {{ isContentExpanded ? '收起全文' : '阅读全文' }}
              </n-button>
            </div>
          </n-card>
          
          <n-card
            v-for="agenda in agendaList"
            :key="agenda.id"
            class="info-card"
          >
            <template #header>
              <div class="section-title">{{ getAgendaTitle(agenda) }}</div>
            </template>
            
            <n-space vertical size="medium">
              <n-space>
                <n-text depth="3">汇报单位：</n-text>
                <n-text>{{ agenda.reportDept?.name || agenda.reportDept?.title || '-' }}</n-text>
                
                <n-divider vertical />
                
                <n-text depth="3">汇报人：</n-text>
                <n-text>{{ agenda.reportUser?.name || '-' }}</n-text>
              </n-space>
              
              <div>
                <div class="subsection-title">【讨论内容】</div>
                <div class="agenda-text" v-html="agenda.content"></div>
              </div>
              
              <div>
                <div class="subsection-title">【议题结论】</div>
                <div class="agenda-text" v-html="agenda.conclusion"></div>
              </div>
              
              <div>
                <n-table
                  :columns="matterColumns"
                  :data="agenda.matterList || []"
                  :pagination="false"
                  :bordered="true"
                  size="small"
                />
                <n-empty 
                  v-if="!agenda.matterList || agenda.matterList.length === 0"
                  description="暂无交办事项"
                  size="small"
                  style="margin: 16px 0"
                />
              </div>
            </n-space>
          </n-card>
        </n-gi>
        
        <n-gi :span="7">
          <n-card class="info-card">
            <template #header>
              <n-tabs v-model:value="joinTabKey" type="line" size="small">
                <n-tab-pane name="joinPerson" tab="参与人" />
                <n-tab-pane name="joinDept" tab="参与单位" />
              </n-tabs>
            </template>
            
            <div v-if="joinTabKey === 'joinPerson'">
              <n-text>{{ participantNames }}</n-text>
            </div>
            <div v-else>
              <n-text>{{ deptNames }}</n-text>
            </div>
          </n-card>
          
          <n-card class="info-card" title="附件文件">
            <n-list v-if="fileList.length > 0">
              <n-list-item v-for="file in fileList" :key="file.id">
                <template #prefix>
                  <n-icon :component="AttachOutline" aria-hidden="true" />
                </template>
                <a :href="file.filePath" target="_blank">
                  {{ file.fileName }}
                </a>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无附件" size="small" />
          </n-card>
          
          <n-card class="info-card" title="相关数据">
            <n-list v-if="dataList.length > 0">
              <n-list-item v-for="(item, index) in dataList" :key="index">
                <template #prefix>
                  <n-icon :component="LinkOutline" aria-hidden="true" />
                </template>
                <a :href="item.dataUrl" target="_blank">
                  【{{ item.dataSources }}】{{ item.dataName }}
                </a>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无相关数据" size="small" />
          </n-card>
          
          <n-card v-if="minutesData?.memo" class="info-card" title="特别备注">
            <n-text>{{ minutesData.memo }}</n-text>
          </n-card>
        </n-gi>
      </n-grid>
    </div>
  </n-spin>
</template>

<style scoped>
.minutes-details {
  padding: 16px;
  background-color: #f6f6f6;
}

.info-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.meeting-title {
  text-align: center;
  font-size: 20px;
  font-weight: bold;
  color: #0376f6;
}

.section-title {
  font-size: 16px;
  font-weight: bold;
  color: #333;
}

.subsection-title {
  font-weight: bold;
  color: #333;
  margin-bottom: 8px;
}

.meeting-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.minutes-content {
  padding: 16px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
}

.minutes-content :deep(img) {
  max-width: 100%;
  height: auto;
  cursor: pointer;
}

.content-toggle {
  text-align: center;
  margin-top: 10px;
}

.agenda-text {
  white-space: pre-wrap;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

:deep(.n-card-header) {
  padding: 12px 16px;
}

:deep(.n-card__content) {
  padding: 12px 16px;
}
</style>
