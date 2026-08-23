<template>
  <div class="conference-panel2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '会议列表' }}</span>
      <div class="header-actions">
        <el-input v-model="searchKeyword" placeholder="搜索会议" size="small" prefix-icon="Search" style="width: 200px" />
        <el-button size="small" type="primary" @click="showCreate = true">新建会议</el-button>
      </div>
    </div>
    <div class="panel-content">
      <div class="filter-tabs">
        <el-radio-group v-model="statusFilter" size="small">
          <el-radio-button value="all">全部</el-radio-button>
          <el-radio-button value="upcoming">即将开始</el-radio-button>
          <el-radio-button value="ongoing">进行中</el-radio-button>
          <el-radio-button value="ended">已结束</el-radio-button>
        </el-radio-group>
        <el-select v-model="typeFilter" placeholder="会议类型" size="small" clearable style="width: 120px">
          <el-option label="例会" value="regular" />
          <el-option label="评审会" value="review" />
          <el-option label="培训" value="training" />
          <el-option label="讨论会" value="discussion" />
        </el-select>
      </div>
      <div class="meeting-table">
        <el-table :data="filteredMeetings" stripe>
          <el-table-column prop="title" label="会议主题" min-width="180">
            <template #default="{ row }">
              <div class="meeting-cell">
                <span class="meeting-name">{{ row.title }}</span>
                <span v-if="row.important" class="important-tag">重要</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="time" label="时间" width="160">
            <template #default="{ row }">
              <div class="time-cell">
                <div>{{ row.date }}</div>
                <div class="time-range">{{ row.startTime }} - {{ row.endTime }}</div>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="location" label="地点" width="120" />
          <el-table-column prop="organizer" label="主持人" width="100" />
          <el-table-column prop="status" label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="getStatusType(row.status)" size="small">{{ getStatusText(row.status) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="participants" label="参会人" width="150">
            <template #default="{ row }">
              <div class="participants-cell">
                <el-avatar v-for="(p, i) in row.participants.slice(0, 3)" :key="i" :size="24" :style="{ background: p.color, marginLeft: i > 0 ? '-8px' : '0' }">{{ p.name[0] }}</el-avatar>
                <span v-if="row.participants.length > 3" class="more-count">+{{ row.participants.length - 3 }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <el-button size="small" text @click="viewDetail(row)">查看</el-button>
              <el-button v-if="row.status === 'upcoming'" size="small" text type="primary" @click="joinMeeting(row)">加入</el-button>
              <el-button v-if="row.status === 'ongoing'" size="small" text type="success" @click="joinMeeting(row)">进入</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="totalCount"
          layout="total, prev, pager, next"
          @current-change="handlePageChange"
        />
      </div>
    </div>
    <el-dialog v-model="showCreate" title="创建会议" width="500px">
      <el-form :model="meetingForm" label-width="80px">
        <el-form-item label="会议主题" required>
          <el-input v-model="meetingForm.title" placeholder="请输入会议主题" />
        </el-form-item>
        <el-form-item label="会议日期" required>
          <el-date-picker v-model="meetingForm.date" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="开始时间" required>
          <el-time-picker v-model="meetingForm.startTime" format="HH:mm" style="width: 100%" />
        </el-form-item>
        <el-form-item label="结束时间" required>
          <el-time-picker v-model="meetingForm.endTime" format="HH:mm" style="width: 100%" />
        </el-form-item>
        <el-form-item label="会议地点">
          <el-input v-model="meetingForm.location" placeholder="请输入会议地点" />
        </el-form-item>
        <el-form-item label="会议类型">
          <el-select v-model="meetingForm.type" style="width: 100%">
            <el-option label="例会" value="regular" />
            <el-option label="评审会" value="review" />
            <el-option label="培训" value="training" />
            <el-option label="讨论会" value="discussion" />
          </el-select>
        </el-form-item>
        <el-form-item label="重要会议">
          <el-switch v-model="meetingForm.important" />
        </el-form-item>
        <el-form-item label="会议说明">
          <el-input v-model="meetingForm.description" type="textarea" :rows="3" placeholder="请输入会议说明" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreate = false">取消</el-button>
        <el-button type="primary" @click="createMeeting">创建</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="showDetail" title="会议详情" width="550px">
      <div v-if="currentMeeting" class="meeting-detail-content">
        <div class="detail-title">
          <h3>{{ currentMeeting.title }}</h3>
          <el-tag v-if="currentMeeting.important" type="danger">重要会议</el-tag>
        </div>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="label">日期时间</span>
            <span class="value">{{ currentMeeting.date }} {{ currentMeeting.startTime }} - {{ currentMeeting.endTime }}</span>
          </div>
          <div class="detail-item">
            <span class="label">会议地点</span>
            <span class="value">{{ currentMeeting.location }}</span>
          </div>
          <div class="detail-item">
            <span class="label">主持人</span>
            <span class="value">{{ currentMeeting.organizer }}</span>
          </div>
          <div class="detail-item">
            <span class="label">会议类型</span>
            <span class="value">{{ getTypeText(currentMeeting.type) }}</span>
          </div>
        </div>
        <div v-if="currentMeeting.description" class="detail-desc">
          <span class="label">会议说明</span>
          <p>{{ currentMeeting.description }}</p>
        </div>
        <div class="detail-participants">
          <span class="label">参会人员</span>
          <div class="participant-list">
            <div v-for="p in currentMeeting.participants" :key="p.name" class="participant-item">
              <el-avatar :size="32" :style="{ background: p.color }">{{ p.name[0] }}</el-avatar>
              <span>{{ p.name }}</span>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="showDetail = false">关闭</el-button>
        <el-button v-if="currentMeeting?.status === 'upcoming'" type="primary" @click="joinMeeting(currentMeeting); showDetail = false">加入会议</el-button>
        <el-button v-if="currentMeeting?.status === 'ongoing'" type="success" @click="joinMeeting(currentMeeting); showDetail = false">进入会议</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

// 20260429-支持动态标题配置
withDefaults(defineProps<{
  showBuiltinTitle?: boolean
  builtinTitle?: string
  builtinMore?: {
    enabled?: boolean
    text?: string
    url?: string
    openMode?: 'modal' | 'newWindow'
    modalSize?: {
      sizeMode?: 'default' | 'custom'
      width?: number
      height?: number
    }
  }
}>(), {
  showBuiltinTitle: true,
  builtinMore: () => ({ enabled: true })
})

const searchKeyword = ref('')
const statusFilter = ref('all')
const typeFilter = ref('')
const currentPage = ref(1)
const pageSize = ref(10)
const totalCount = ref(0)
const showCreate = ref(false)
const showDetail = ref(false)
const currentMeeting = ref<any>(null)

const meetingForm = ref({
  title: '',
  date: '',
  startTime: new Date(),
  endTime: new Date(),
  location: '',
  type: 'regular',
  important: false,
  description: ''
})

const allMeetings = ref([
  { id: 1, title: '产品迭代周例会', date: '2026-04-28', startTime: '09:00', endTime: '10:00', location: '会议室A', organizer: '张经理', status: 'ongoing', type: 'regular', important: false, description: '讨论本周产品迭代进度和下周计划', participants: [{ name: '张经理', color: '#409EFF' }, { name: '李工', color: '#67C23A' }, { name: '王工', color: '#E6A23C' }, { name: '赵工', color: '#909399' }] },
  { id: 2, title: '技术方案评审会', date: '2026-04-28', startTime: '14:00', endTime: '15:30', location: '会议室B', organizer: '陈架构', status: 'upcoming', type: 'review', important: true, description: '评审微服务改造技术方案', participants: [{ name: '陈架构', color: '#409EFF' }, { name: '刘工', color: '#67C23A' }, { name: '孙工', color: '#E6A23C' }] },
  { id: 3, title: '新员工入职培训', date: '2026-04-29', startTime: '10:00', endTime: '12:00', location: '培训中心', organizer: 'HR小王', status: 'upcoming', type: 'training', important: false, description: '4月新员工入职培训课程', participants: [{ name: 'HR小王', color: '#409EFF' }, { name: '培训师', color: '#67C23A' }] },
  { id: 4, title: '市场策略讨论会', date: '2026-04-30', startTime: '15:00', endTime: '16:30', location: '会议室C', organizer: '市场总监', status: 'upcoming', type: 'discussion', important: true, description: '讨论Q2市场营销策略', participants: [{ name: '市场总监', color: '#409EFF' }, { name: '推广经理', color: '#67C23A' }, { name: '运营经理', color: '#E6A23C' }, { name: '策划主管', color: '#909399' }] },
  { id: 5, title: '项目进度汇报', date: '2026-04-25', startTime: '09:00', endTime: '10:00', location: '会议室A', organizer: '项目经理', status: 'ended', type: 'regular', important: false, description: '汇报项目当前进度', participants: [{ name: '项目经理', color: '#409EFF' }, { name: '开发组', color: '#67C23A' }] },
  { id: 6, title: '代码规范评审', date: '2026-04-26', startTime: '14:00', endTime: '15:00', location: '会议室B', organizer: '技术总监', status: 'ended', type: 'review', important: false, description: '评审代码规范文档', participants: [{ name: '技术总监', color: '#409EFF' }, { name: '开发组', color: '#67C23A' }] },
])

const filteredMeetings = computed(() => {
  let result = [...allMeetings.value]

  if (searchKeyword.value) {
    result = result.filter(m => m.title.includes(searchKeyword.value) || m.organizer.includes(searchKeyword.value))
  }

  if (statusFilter.value !== 'all') {
    result = result.filter(m => m.status === statusFilter.value)
  }

  if (typeFilter.value) {
    result = result.filter(m => m.type === typeFilter.value)
  }

  totalCount.value = result.length
  const start = (currentPage.value - 1) * pageSize.value
  return result.slice(start, start + pageSize.value)
})

function getStatusType(status: string) {
  const types: Record<string, string> = { upcoming: 'primary', ongoing: 'success', ended: 'info' }
  return types[status] || 'info'
}

function getStatusText(status: string) {
  const texts: Record<string, string> = { upcoming: '即将开始', ongoing: '进行中', ended: '已结束' }
  return texts[status] || status
}

function getTypeText(type: string) {
  const texts: Record<string, string> = { regular: '例会', review: '评审会', training: '培训', discussion: '讨论会' }
  return texts[type] || type
}

function viewDetail(meeting: any) {
  currentMeeting.value = meeting
  showDetail.value = true
}

function joinMeeting(meeting: any) {
  console.log('加入会议:', meeting.title)
}

function handlePageChange(page: number) {
  currentPage.value = page
}

function createMeeting() {
  if (!meetingForm.value.title || !meetingForm.value.date) return
  const dateStr = meetingForm.value.date instanceof Date ? meetingForm.value.date.toISOString().split('T')[0] : meetingForm.value.date
  const startTime = meetingForm.value.startTime instanceof Date ? `${String(meetingForm.value.startTime.getHours()).padStart(2, '0')}:00` : '09:00'
  const endTime = meetingForm.value.endTime instanceof Date ? `${String(meetingForm.value.endTime.getHours()).padStart(2, '0')}:00` : '10:00'
  allMeetings.value.push({
    id: Date.now(),
    title: meetingForm.value.title,
    date: dateStr,
    startTime,
    endTime,
    location: meetingForm.value.location,
    organizer: '当前用户',
    status: 'upcoming',
    type: meetingForm.value.type,
    important: meetingForm.value.important,
    description: meetingForm.value.description,
    participants: []
  })
  showCreate.value = false
  meetingForm.value = { title: '', date: '', startTime: new Date(), endTime: new Date(), location: '', type: 'regular', important: false, description: '' }
}
</script>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.conference-panel2-viewer {
  width: 100%;
  min-height: 100%;
  background: #fff;
  overflow-y: auto;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #eee;
}
.title {
  font-weight: 600;
  font-size: 16px;
  color: #333;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.panel-content {
  padding: 12px 16px;
}
.filter-tabs {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.meeting-table {
  margin-bottom: 12px;
}
.meeting-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.meeting-name {
  font-weight: 500;
}
.important-tag {
  font-size: 10px;
  padding: 2px 6px;
  background: #F56C6C;
  color: #fff;
  border-radius: 3px;
}
.time-cell {
  font-size: 13px;
}
.time-range {
  color: #909399;
  font-size: 12px;
}
.participants-cell {
  display: flex;
  align-items: center;
}
.participants-cell .el-avatar {
  border: 2px solid #fff;
}
.more-count {
  margin-left: 4px;
  font-size: 12px;
  color: #909399;
}
.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.meeting-detail-content {
  padding: 8px 0;
}
.detail-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}
.detail-title h3 {
  margin: 0;
  font-size: 18px;
}
.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.detail-item .label {
  font-size: 12px;
  color: #909399;
}
.detail-item .value {
  font-size: 14px;
  color: #333;
}
.detail-desc {
  margin-bottom: 16px;
}
.detail-desc .label {
  display: block;
  font-size: 12px;
  color: #909399;
  margin-bottom: 4px;
}
.detail-desc p {
  margin: 0;
  font-size: 14px;
  color: #666;
  line-height: 1.6;
}
.detail-participants {
  border-top: 1px solid #eee;
  padding-top: 12px;
}
.detail-participants .label {
  display: block;
  font-size: 12px;
  color: #909399;
  margin-bottom: 8px;
}
.participant-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.participant-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
</style>
