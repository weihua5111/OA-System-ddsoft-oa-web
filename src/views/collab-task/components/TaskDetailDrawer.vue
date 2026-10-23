<script setup lang="ts">
/**
 * 任务详情抽屉（§6.6.4 / §6.6.5⑥ 标签页布局 + 固定快捷操作栏）
 * - 标签页：基础信息 / 汇报 / 检查事项 / 子任务 / 操作日志；
 * - 快捷操作栏：更新进度、状态流转、转派（关键字段留痕）、提交验收。
 *
 * 20261023-chenweihua：检查事项、子任务、汇报三块改为独立面板组件，抽屉只负责
 * 取「任务本体 + 直接子任务」并下传——子任务列表是检查事项面板的必选项数据源，
 * 取一次共用，避免两个面板各自请求同一接口。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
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
  fetchSubTasks,
  fetchTaskDetail,
  fetchTaskLogs,
  submitAcceptance,
  updateTask,
  updateTaskProgress,
  updateTaskStatus
} from '@/service/api/collab-task';
import type { AcceptMethod, Task, TaskLog } from '@/types/api/collab-task';
import { ACCEPT_METHOD_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import TaskBasicInfo from './TaskBasicInfo.vue';
import TaskChecklistPanel from './TaskChecklistPanel.vue';
import TaskReportPanel from './TaskReportPanel.vue';
import TaskSubtaskPanel from './TaskSubtaskPanel.vue';
import UserSelect from './UserSelect.vue';

const props = defineProps<{ show: boolean; taskId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'changed'): void }>();

const message = useMessage();
/** 权限：操作位控制（字段级显隐已随基础信息迁到 TaskBasicInfo） */
const { can } = usePerms();
const task = ref<Task | null>(null);
const logs = ref<TaskLog[]>([]);
const subtasks = ref<Task[]>([]);
const activeTab = ref('basic');

/**
 * 当前详情指向的任务 id。
 * 20261023-chenweihua：子任务面板点标题时在抽屉内就地切换（而非再叠一层抽屉），
 * 所以内部状态与 props.taskId 分离，props 变化时重置回外层选中项。
 */
const currentId = ref(props.taskId);
const id = computed(() => currentId.value);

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
  if (!props.show || !id.value) return;
  const res = await fetchTaskDetail(id.value);
  task.value = res.data;
  newProgress.value = res.data.progress;
  newStatus.value = res.data.status;
  newAssignee.value = res.data.assigneeId || '';
  actualForm.value = {
    actualStart: res.data.actualStart,
    actualEnd: res.data.actualEnd,
    actualHours: res.data.actualHours
  };
  logs.value = (await fetchTaskLogs(id.value)).data;
  // 直接子任务一次取回，子任务面板与检查事项面板（关联子任务必选）共用
  subtasks.value = (await fetchSubTasks(id.value)).data;
  reason.value = '';
}

// 抽屉开合/外层切换任务时回到顶层并加载；immediate 保证初始化即有数据，避免 onMounted 与之叠加重复请求
watch(
  () => [props.show, props.taskId],
  () => {
    currentId.value = props.taskId;
    load();
  },
  { immediate: true }
);

/** 就地进入子任务详情（20261023-chenweihua：任务分解后需能直接在抽屉里查看子任务） */
function openTask(taskId: string) {
  currentId.value = taskId;
  activeTab.value = 'basic';
  load();
}

const statusOptions = Object.entries(TASK_STATUS_LABEL).map(([v, l]) => ({ label: l, value: v }));

async function saveStatus() {
  if (newStatus.value && newStatus.value !== task.value?.status) {
    await updateTaskStatus(id.value, newStatus.value as Task['status'], reason.value || undefined);
    message.success('状态已更新');
    emit('changed');
    load();
  }
}

async function saveProgress() {
  await updateTaskProgress(id.value, newProgress.value, '抽屉快捷更新');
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
  await assignTask(id.value, newAssignee.value, reason.value || undefined);
  message.success('已转派');
  emit('changed');
  load();
}

/** 20261022-chenweihua：保存详情内可编辑的实际投入字段（仅传变更项，避免覆盖无关字段） */
async function saveActual() {
  await updateTask(id.value, {
    actualStart: actualForm.value.actualStart,
    actualEnd: actualForm.value.actualEnd,
    actualHours: actualForm.value.actualHours
  });
  message.success('实际信息已更新');
  emit('changed');
  load();
}

/** 面板内变更后刷新：抽屉重取任务与子任务，同时通知外层列表（子任务的增删改会影响列表） */
function onPanelChanged() {
  emit('changed');
  load();
}

async function submitAccept() {
  const scores = acceptForm.value.scores;
  scores.total = Math.round((scores.quality + scores.timeliness + scores.cost) / 3);
  await submitAcceptance(id.value, {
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
          <TaskBasicInfo v-if="task" :task="task" />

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

        <!-- 汇报（参与人完成情况汇报 + 负责人结项汇报，20261023-chenweihua） -->
        <NTabPane name="report" tab="汇报">
          <TaskReportPanel :task-id="currentId" :task="task" @changed="onPanelChanged" />
        </NTabPane>

        <!-- 检查事项（带周期与检查结果记录，必须关联直接子任务） -->
        <NTabPane name="items" tab="检查事项">
          <TaskChecklistPanel :task-id="currentId" :task="task" :sub-tasks="subtasks" />
        </NTabPane>

        <!-- 子任务（任务分解：新建/指派/就地钻取） -->
        <NTabPane name="sub" tab="子任务">
          <TaskSubtaskPanel :task-id="currentId" :sub-tasks="subtasks" @changed="onPanelChanged" @open="openTask" />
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
