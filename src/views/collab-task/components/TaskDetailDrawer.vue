<script setup lang="ts">
/**
 * 任务详情抽屉（§6.6.4 / §6.6.5⑥ 标签页布局 + 固定快捷操作栏）
 * - 标签页：基础信息 / 检查事项 / 子任务 / 操作日志；
 * - 快捷操作栏：更新进度、状态流转、转派（关键字段留痕）、提交验收。
 */
import { ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NProgress,
  NSelect,
  NSlider,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  assignTask,
  fetchCheckItems,
  fetchTaskDetail,
  fetchTaskLogs,
  fetchViewTree,
  submitAcceptance,
  updateCheckItem,
  updateTask,
  updateTaskProgress,
  updateTaskStatus
} from '@/service/api/collab-task';
import type { AcceptMethod, CheckItem, Task, TaskLog } from '@/types/api/collab-task';
import { ACCEPT_METHOD_LABEL, PRIORITY_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import TaskStatusTag from './TaskStatusTag.vue';
import TaskPriorityTag from './TaskPriorityTag.vue';
import UserSelect from './UserSelect.vue';

const props = defineProps<{ show: boolean; taskId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'changed'): void }>();

const message = useMessage();
/** 权限：字段显隐 + 操作位控制（F-P4-05） */
const { can, canField } = usePerms();
const task = ref<Task | null>(null);
const items = ref<CheckItem[]>([]);
const logs = ref<TaskLog[]>([]);
const subtasks = ref<Task[]>([]);
const activeTab = ref('basic');

/** 快捷操作状态 */
const newProgress = ref(0);
const newStatus = ref('');
const newAssignee = ref<string>('');
const reason = ref('');
// 20261022-chenweihua: 详情内可编辑的实际投入字段（更新时间只读展示，由后端自动维护）
const actualForm = ref<{ actualStart?: string; actualEnd?: string; actualHours?: number }>({});
const showAccept = ref(false);
const acceptForm = ref({
  method: 'SINGLE' as AcceptMethod,
  result: 'PASS' as 'PASS' | 'REJECT',
  rejectReason: '',
  scores: { quality: 90, timeliness: 90, cost: 90 },
  items: [{ name: '功能完整性', passed: true }]
});

async function load() {
  if (!props.show || !props.taskId) return;
  const res = await fetchTaskDetail(props.taskId);
  task.value = res.data;
  newProgress.value = res.data.progress;
  newStatus.value = res.data.status;
  newAssignee.value = res.data.assigneeId || '';
  actualForm.value = {
    actualStart: res.data.actualStart,
    actualEnd: res.data.actualEnd,
    actualHours: res.data.actualHours
  };
  items.value = (await fetchCheckItems(props.taskId)).data;
  logs.value = (await fetchTaskLogs(props.taskId)).data;
  const tree = (await fetchViewTree()).data;
  subtasks.value = tree.filter(t => t.parentId === props.taskId);
  reason.value = '';
}

// 抽屉开合/切换任务时加载一次；immediate 保证初始化即有数据，避免 onMounted 与之叠加重复请求
watch(() => [props.show, props.taskId], load, { immediate: true });

const statusOptions = Object.entries(TASK_STATUS_LABEL).map(([v, l]) => ({ label: l, value: v }));

async function saveStatus() {
  if (newStatus.value && newStatus.value !== task.value?.status) {
    await updateTaskStatus(props.taskId, newStatus.value as Task['status'], reason.value || undefined);
    message.success('状态已更新');
    emit('changed');
    load();
  }
}

async function saveProgress() {
  await updateTaskProgress(props.taskId, newProgress.value, '抽屉快捷更新');
  message.success('进度已更新');
  emit('changed');
  load();
}

async function saveAssignee() {
  if (!newAssignee.value) return;
  if (task.value?.assigneeId && task.value.assigneeId !== newAssignee.value && !reason.value) {
    message.warning('转派需填写原因');
    return;
  }
  await assignTask(props.taskId, newAssignee.value, reason.value || undefined);
  message.success('已转派');
  emit('changed');
  load();
}

/** 20261022-chenweihua：保存详情内可编辑的实际投入字段（仅传变更项，避免覆盖无关字段） */
async function saveActual() {
  await updateTask(props.taskId, {
    actualStart: actualForm.value.actualStart,
    actualEnd: actualForm.value.actualEnd,
    actualHours: actualForm.value.actualHours
  });
  message.success('实际信息已更新');
  emit('changed');
  load();
}

async function toggleItem(c: CheckItem) {
  await updateCheckItem(c.id, { done: !c.done });
  emit('changed');
  load();
}

async function submitAccept() {
  const scores = acceptForm.value.scores;
  scores.total = Math.round((scores.quality + scores.timeliness + scores.cost) / 3);
  await submitAcceptance(props.taskId, {
    method: acceptForm.value.method,
    result: acceptForm.value.result,
    rejectReason: acceptForm.value.result === 'REJECT' ? acceptForm.value.rejectReason : undefined,
    items: acceptForm.value.items,
    scores
  });
  message.success(acceptForm.value.result === 'PASS' ? '验收通过' : '已驳回');
  emit('changed');
  showAccept.value = false;
  load();
}
</script>

<template>
  <NDrawer :show="show" :width="720" placement="right" @update:show="v => emit('update:show', v)">
    <NDrawerContent :title="task ? `${task.code} ${task.title}` : '任务详情'" closable>
      <!-- 固定快捷操作栏（§6.6.5⑥，按操作位权限显隐） -->
      <NSpace
        v-if="task"
        align="center"
        style="padding-bottom: 12px; border-bottom: 1px solid #ececec; margin-bottom: 12px"
        wrap
      >
        <template v-if="can('task:update')">
          <span style="font-size: 13px">进度</span>
          <NSlider v-model:value="newProgress" :min="0" :max="100" style="width: 140px" />
          <NButton size="small" type="primary" secondary @click="saveProgress">保存</NButton>
        </template>
        <template v-if="can('task:update')">
          <span style="font-size: 13px">状态</span>
          <NSelect v-model:value="newStatus" :options="statusOptions" size="small" style="width: 110px" />
          <NButton size="small" @click="saveStatus">流转</NButton>
        </template>
        <template v-if="can('task:assign')">
          <span style="font-size: 13px">转派</span>
          <div style="width: 110px">
            <UserSelect v-model:value="newAssignee" size="small" />
          </div>
          <NButton size="small" @click="saveAssignee">确认</NButton>
        </template>
        <template v-if="can('task:assign') || can('task:update')">
          <NInput v-model:value="reason" size="small" placeholder="操作原因（转派/改状态必填）" style="width: 180px" />
        </template>
        <NButton v-if="can('task:accept')" size="small" type="success" secondary @click="showAccept = true">
          提交验收
        </NButton>
      </NSpace>

      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 基础信息 -->
        <NTabPane name="basic" tab="基础信息">
          <NDescriptions v-if="task" :column="2" bordered size="small">
            <NDescriptionsItem label="状态"><TaskStatusTag :status="task.status" /></NDescriptionsItem>
            <NDescriptionsItem label="优先级"><TaskPriorityTag :priority="task.priority" /></NDescriptionsItem>
            <NDescriptionsItem label="负责人">{{ task.assigneeName || '未分配' }}</NDescriptionsItem>
            <NDescriptionsItem label="类型">{{ task.type }}</NDescriptionsItem>
            <NDescriptionsItem label="计划时间">{{ task.planStart }} ~ {{ task.planEnd }}</NDescriptionsItem>
            <NDescriptionsItem label="实际时间">
              {{ task.actualStart || '-' }} ~ {{ task.actualEnd || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem v-if="canField('cost')" label="工时">
              {{ task.actualHours ?? 0 }} / {{ task.estHours ?? 0 }} h
            </NDescriptionsItem>
            <NDescriptionsItem label="里程碑">
              {{ task.milestone ? `M${task.milestoneLevel || 1} 级` : '否' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="进度" :span="2">
              <NProgress type="line" :percentage="task.progress" :height="12" />
            </NDescriptionsItem>
            <NDescriptionsItem label="描述" :span="2">{{ task.description || '暂无描述' }}</NDescriptionsItem>
            <NDescriptionsItem v-if="task.blockReason" label="阻塞原因" :span="2">
              <NTag type="error" :bordered="false">{{ task.blockReason }}</NTag>
            </NDescriptionsItem>
          </NDescriptions>

          <!-- 20261022-chenweihua：实际投入信息可输入（task:update 权限）；更新时间只读，由后端自动维护 -->
          <template v-if="task && can('task:update')">
            <NDivider style="margin: 12px 0 8px">实际投入</NDivider>
            <NGrid :cols="3" :x-gap="16" responsive="screen">
              <NGi>
                <NFormItem label="实际开始" label-placement="top">
                  <!-- 20261023-chenweihua：`value` 只回传毫秒时间戳，value-format 仅作用于 formatted-value，
                       绑错会被后端 Jackson3 拒绝（raw timestamp not allowed） -->
                  <NDatePicker
                    v-model:formatted-value="actualForm.actualStart"
                    value-format="yyyy-MM-dd"
                    type="date"
                    clearable
                    style="width: 100%"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="实际结束" label-placement="top">
                  <NDatePicker
                    v-model:formatted-value="actualForm.actualEnd"
                    value-format="yyyy-MM-dd"
                    type="date"
                    clearable
                    style="width: 100%"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="实际工时(h)" label-placement="top">
                  <NInputNumber v-model:value="actualForm.actualHours" :min="0" style="width: 100%" />
                </NFormItem>
              </NGi>
            </NGrid>
            <NSpace justify="end">
              <NButton size="small" type="primary" @click="saveActual">保存实际信息</NButton>
            </NSpace>
          </template>
          <NText v-if="task" depth="3" style="display: block; margin-top: 8px; font-size: 12px">
            更新时间：{{ task.updateTime || '-' }}
          </NText>
        </NTabPane>

        <!-- 检查事项 -->
        <NTabPane name="items" tab="检查事项">
          <NEmpty v-if="!items.length" description="暂无检查项" />
          <div
            v-for="c in items"
            :key="c.id"
            style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px dashed #f0f0f0"
          >
            <NCheckbox :checked="c.done" @update:checked="toggleItem(c)">{{ c.title }}</NCheckbox>
            <NTag v-if="c.needAccept" size="tiny" :bordered="false" :type="c.accepted ? 'success' : 'warning'">
              {{ c.accepted ? '已验收' : '待验收' }}
            </NTag>
            <span style="font-size: 12px; color: #999; margin-left: auto">
              {{ c.assigneeId ? '负责人：' + c.assigneeId : '' }}{{ c.dueDate ? ' 截止:' + c.dueDate : '' }}
            </span>
          </div>
        </NTabPane>

        <!-- 子任务 -->
        <NTabPane name="sub" tab="子任务">
          <NEmpty v-if="!subtasks.length" description="暂无子任务" />
          <div
            v-for="s in subtasks"
            :key="s.id"
            style="display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px dashed #f0f0f0"
          >
            <span style="font-size: 13px">{{ s.title }}</span>
            <TaskStatusTag :status="s.status" />
            <span style="font-size: 12px; color: #999; margin-left: auto">
              {{ s.assigneeName || '未分配' }}｜{{ s.progress }}%
            </span>
          </div>
        </NTabPane>

        <!-- 操作日志 -->
        <NTabPane name="logs" tab="操作日志">
          <NDivider style="margin: 4px 0" />
          <div
            v-for="l in logs"
            :key="l.id"
            style="display: flex; gap: 8px; padding: 6px 0; font-size: 13px; border-bottom: 1px dashed #f0f0f0"
          >
            <NTag size="small" :bordered="false" :color="{ color: '#f0f0f0' }">{{ l.action }}</NTag>
            <span style="color: #666">{{ l.operatorName }} {{ l.createTime }}</span>
            <span v-if="l.before || l.after" style="color: #999; margin-left: auto">
              {{ l.before || '' }} → {{ l.after || '' }}{{ l.reason ? `（${l.reason}）` : '' }}
            </span>
          </div>
        </NTabPane>
      </NTabs>

      <!-- 验收弹窗（§6.2.5） -->
      <NModal v-model:show="showAccept" preset="card" title="提交验收" style="width: 520px">
        <NForm label-placement="left" label-width="90">
          <NFormItem label="验收方式">
            <NSelect
              v-model:value="acceptForm.method"
              :options="Object.entries(ACCEPT_METHOD_LABEL).map(([v, l]) => ({ label: l, value: v }))"
            />
          </NFormItem>
          <NFormItem label="验收结果">
            <NSelect
              v-model:value="acceptForm.result"
              :options="[
                { label: '通过', value: 'PASS' },
                { label: '驳回', value: 'REJECT' }
              ]"
            />
          </NFormItem>
          <NFormItem v-if="acceptForm.result === 'REJECT'" label="驳回原因" required>
            <NInput v-model:value="acceptForm.rejectReason" type="textarea" :rows="2" placeholder="驳回需填写原因" />
          </NFormItem>
          <NFormItem label="质量评分">
            <NInputNumber v-model:value="acceptForm.scores.quality" :min="0" :max="100" />
          </NFormItem>
          <NFormItem label="时效评分">
            <NInputNumber v-model:value="acceptForm.scores.timeliness" :min="0" :max="100" />
          </NFormItem>
          <NFormItem label="成本评分">
            <NInputNumber v-model:value="acceptForm.scores.cost" :min="0" :max="100" />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showAccept = false">取消</NButton>
            <NButton type="primary" @click="submitAccept">确认提交</NButton>
          </NSpace>
        </template>
      </NModal>
    </NDrawerContent>
  </NDrawer>
</template>
