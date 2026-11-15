<script setup lang="ts">
/**
 * 跟进详情抽屉组件 - 原样复制自跟进记录页面
 */
import { computed } from 'vue';
import { NCard, NDivider, NDrawer, NDrawerContent, NTag } from 'naive-ui';
import { getLocale } from '@/utils/format';

const props = defineProps<{
  visible: boolean;
  record: any;
}>();

const emit = defineEmits<{
  'update:visible': [value: boolean];
}>();

// 抽屉显示状态
const drawerVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

// 跟进方式
const methodLabels: Record<string, string> = {
  phone: '电话',
  wechat: '微信',
  qq: 'QQ',
  visit: '上门拜访',
  meeting: '会议',
  email: '邮件',
  sms: '短信',
  other: '其他'
};

const methodColors: Record<string, string> = {
  phone: '#10b981',
  wechat: '#07c160',
  qq: '#12b7f5',
  visit: '#f59e0b',
  meeting: '#8b5cf6',
  email: '#6366f1',
  sms: '#ec4899',
  other: '#6b7280'
};

// 沟通结果
const resultLabels: Record<string, string> = {
  initial_intent: '初步意向',
  clear_demand: '明确需求',
  rejected: '已拒绝',
  not_consider: '暂不考虑',
  deal_closed: '成交',
  need_contact: '需再次联系'
};

const resultColors: Record<string, string> = {
  initial_intent: '#3b82f6',
  clear_demand: '#10b981',
  rejected: '#ef4444',
  not_consider: '#6b7280',
  deal_closed: '#f59e0b',
  need_contact: '#8b5cf6'
};

// 重要程度
const importanceLabels: Record<string, string> = {
  very_important: '非常重要',
  important: '重要',
  normal: '普通'
};

const planStatusLabels: Record<string, string> = {
  pending: '待执行',
  completed: '已完成',
  cancelled: '已取消',
  overdue: '已逾期'
};

const planStatusColors: Record<string, string> = {
  pending: '#3b82f6',
  completed: '#10b981',
  cancelled: '#6b7280',
  overdue: '#ef4444'
};

const priorityLabels: Record<string, string> = {
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急'
};

const priorityColors: Record<string, string> = {
  low: '#6b7280',
  medium: '#3b82f6',
  high: '#f59e0b',
  urgent: '#ef4444'
};

function getImportanceTagType(importance: string) {
  switch (importance) {
    case 'very_important':
      return 'error';
    case 'important':
      return 'warning';
    default:
      return 'info';
  }
}

function formatDateTime(timestamp: number | string | null | undefined) {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return date.toLocaleString(getLocale());
}

function formatDate(timestamp: number | string | null | undefined) {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return date.toLocaleDateString(getLocale());
}
</script>

<template>
  <NDrawer v-model:show="drawerVisible" :width="600" placement="right">
    <NDrawerContent title="跟进详情" closable>
      <div v-if="record" class="record-detail">
        <!-- 基本信息区域 -->
        <NCard title="基本信息" class="mb-4">
          <template #header-extra>
            <NTag :type="getImportanceTagType(record.importance)" size="small">
              {{ importanceLabels[record.importance] }}
            </NTag>
          </template>
          <div class="grid grid-cols-2 gap-x-8 gap-y-4">
            <div class="flex items-start">
              <span class="detail-label">跟进人</span>
              <span class="detail-value">{{ record.followByName || '-' }}</span>
            </div>
            <div class="flex items-start">
              <span class="detail-label">跟进时间</span>
              <span class="detail-value">{{ formatDateTime(record.followTime) }}</span>
            </div>
            <div class="col-span-2 flex items-start">
              <span class="detail-label">跟进方式</span>
              <NTag
                :bordered="false"
                size="small"
                :color="{
                  color: methodColors[record.followMethod] + '15',
                  textColor: methodColors[record.followMethod],
                  borderColor: methodColors[record.followMethod] + '30'
                }"
              >
                {{ methodLabels[record.followMethod] }}
              </NTag>
            </div>
          </div>
        </NCard>

        <!-- 客户和跟进主题 -->
        <NCard class="mb-4">
          <div class="space-y-3">
            <div>
              <div class="detail-label mb-1">客户</div>
              <div class="detail-value text-base text-blue-600">{{ record.customerName || '-' }}</div>
            </div>
            <NDivider style="margin: 8px 0" />
            <div>
              <div class="detail-label mb-1">跟进主题</div>
              <div class="detail-value text-base font-medium">{{ record.followSubject || '-' }}</div>
            </div>
          </div>
        </NCard>

        <!-- 客户详细信息 -->
        <NCard title="客户详情" class="mb-4">
          <div class="grid grid-cols-2 gap-x-8 gap-y-4">
            <div>
              <div class="detail-label mb-2">统一社会信用代码</div>
              <div class="detail-content">{{ record.creditCode || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">法人</div>
              <div class="detail-content">{{ record.legalPerson || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">合作意向产品/服务</div>
              <div class="detail-content">{{ record.cooperationProducts?.join('、') || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">详细地址</div>
              <div class="detail-content">{{ record.businessAddress || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">注册地址</div>
              <div class="detail-content">{{ record.registeredAddress || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">负责人</div>
              <div class="detail-content">{{ record.ownerName || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">所属团队</div>
              <div class="detail-content">{{ record.teamName || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">联系人</div>
              <div class="detail-content">{{ record.contactName || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">联系电话</div>
              <div class="detail-content">{{ record.contactPhone || '-' }}</div>
            </div>
            <!-- 新增字段 -->
            <div>
              <div class="detail-label mb-2">公海状态</div>
              <NTag
                v-if="record.publicPoolStatus"
                :type="record.publicPoolStatus === '公海池' ? 'warning' : 'success'"
                size="small"
              >
                {{ record.publicPoolStatus }}
              </NTag>
              <span v-else class="text-gray-400">-</span>
            </div>
            <div>
              <div class="detail-label mb-2">规模</div>
              <div class="detail-content">{{ record.scale || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">级别</div>
              <NTag v-if="record.customerLevel" :bordered="false" size="small" type="info">
                {{ record.customerLevel }}
              </NTag>
              <span v-else class="text-gray-400">-</span>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">网站</div>
              <div class="detail-content">{{ record.website || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">客户标签</div>
              <div class="flex flex-wrap gap-2">
                <template v-if="record.customerTags?.length">
                  <NTag v-for="tag in record.customerTags" :key="tag" size="small" type="primary">
                    {{ tag }}
                  </NTag>
                </template>
                <span v-else class="text-gray-400">-</span>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 跟进内容区域 -->
        <NCard title="跟进内容" class="mb-4">
          <div class="space-y-4">
            <div>
              <div class="detail-label mb-2">沟通详情</div>
              <div class="detail-content">{{ record.followContent || '-' }}</div>
            </div>
            <NDivider />
            <div class="grid grid-cols-2 gap-x-8 gap-y-4">
              <div>
                <div class="detail-label mb-2">沟通结果</div>
                <NTag
                  :bordered="false"
                  size="small"
                  :color="{
                    color: resultColors[record.communicationResult] + '15',
                    textColor: resultColors[record.communicationResult],
                    borderColor: resultColors[record.communicationResult] + '30'
                  }"
                >
                  {{ resultLabels[record.communicationResult] }}
                </NTag>
              </div>
              <div>
                <div class="detail-label mb-2">客户反馈</div>
                <div class="detail-content">{{ record.customerFeedback || '-' }}</div>
              </div>
              <div class="col-span-2">
                <div class="detail-label mb-2">未解决问题</div>
                <div v-if="record.unresolvedIssue" class="detail-content text-orange-600">
                  {{ record.unresolvedIssue }}
                </div>
                <div v-else class="detail-content text-gray-400">无</div>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 关联计划区域 -->
        <NCard v-if="record.relatedPlanId || record.planStatus || record.planRemarks" title="关联计划" class="mb-4">
          <div class="grid grid-cols-2 gap-x-8 gap-y-4">
            <div>
              <div class="detail-label mb-2">关联计划</div>
              <div class="detail-content">{{ record.relatedPlanId || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">计划状态</div>
              <NTag
                v-if="record.planStatus"
                :bordered="false"
                size="small"
                :color="{
                  color: planStatusColors[record.planStatus] + '15',
                  textColor: planStatusColors[record.planStatus],
                  borderColor: planStatusColors[record.planStatus] + '30'
                }"
              >
                {{ planStatusLabels[record.planStatus] }}
              </NTag>
              <span v-else class="text-gray-400">-</span>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">备注</div>
              <div class="detail-content">{{ record.planRemarks || '-' }}</div>
            </div>
          </div>
        </NCard>

        <!-- 下次跟进计划区域 -->
        <NCard v-if="record.nextFollowGoal || record.planSubject" title="下次跟进计划" class="mb-4">
          <div class="grid grid-cols-2 gap-x-8 gap-y-4">
            <div>
              <div class="detail-label mb-2">计划主题</div>
              <div class="detail-content">{{ record.planSubject || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">下次跟进目标</div>
              <div class="detail-content">{{ record.nextFollowGoal || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">计划目的</div>
              <div class="detail-content">{{ record.planPurpose || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">优先级</div>
              <NTag
                v-if="record.priority"
                :bordered="false"
                size="small"
                :color="{
                  color: priorityColors[record.priority] + '15',
                  textColor: priorityColors[record.priority],
                  borderColor: priorityColors[record.priority] + '30'
                }"
              >
                {{ priorityLabels[record.priority] }}
              </NTag>
              <span v-else class="text-gray-400">-</span>
            </div>
            <div>
              <div class="detail-label mb-2">计划时间</div>
              <div class="detail-content">{{ formatDate(record.nextFollowPlanTime) }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">负责人</div>
              <div class="detail-content">{{ record.planOwner || '-' }}</div>
            </div>
            <div>
              <div class="detail-label mb-2">计划方式</div>
              <NTag
                v-if="record.planFollowMethod"
                :bordered="false"
                size="small"
                :color="{
                  color: methodColors[record.planFollowMethod] + '15',
                  textColor: methodColors[record.planFollowMethod],
                  borderColor: methodColors[record.planFollowMethod] + '30'
                }"
              >
                {{ methodLabels[record.planFollowMethod] }}
              </NTag>
              <span v-else class="text-gray-400">-</span>
            </div>
            <div>
              <div class="detail-label mb-2">提醒时间</div>
              <div class="detail-content">{{ formatDateTime(record.reminderTime) || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">下次跟进建议</div>
              <div class="detail-content">{{ record.nextFollowSuggestion || '-' }}</div>
            </div>
            <div class="col-span-2">
              <div class="detail-label mb-2">计划内容</div>
              <div class="detail-content">{{ record.planContent || '-' }}</div>
            </div>
          </div>
        </NCard>

        <!-- 备注信息区域 -->
        <NCard v-if="record.remarks" title="备注">
          <div class="detail-content">{{ record.remarks }}</div>
        </NCard>

        <!-- 记录信息区域 -->
        <NCard title="记录信息" class="mt-4">
          <div class="grid grid-cols-2 gap-x-8 gap-y-4 text-sm text-gray-500">
            <div>
              <span class="detail-label">创建时间</span>
              <span>{{ formatDateTime(record.followTime) }}</span>
            </div>
          </div>
        </NCard>
      </div>
      <div v-else class="h-full flex items-center justify-center text-gray-400">暂无数据</div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.detail-label {
  width: 100px;
  color: var(--text-3);
  font-size: 13px;
  flex-shrink: 0;
}

.detail-value {
  color: var(--text-2);
  font-size: 14px;
  flex: 1;
}

.detail-content {
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.6;
  background: var(--fill-2);
  padding: 8px 12px;
  border-radius: 6px;
}
</style>
