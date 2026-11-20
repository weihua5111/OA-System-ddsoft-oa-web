<script setup lang="ts">
/**
 * 任务详情——检查事项面板（定时检查 + 强制关联子任务）
 *
 * 20261023-chenweihua 从 TaskDetailDrawer 拆出：
 * - 后端不变式：检查事项必须关联本任务的「直接子任务」，未分解子任务时新建会被拒绝，
 *   故这里在没有任何子任务时直接禁用表单并给出指引，而不是让用户撞后端报错；
 * - 周期（每日/每周/每两周/每月）+ 下次检查日由后端存储，到期与否在前端按当天比较得出
 *   （后端不跑定时器），到期项填写「检查结果」后追加一条记录并把下次检查日按周期顺延；
 * - 多条内容按换行拆分，>1 行走批量接口，一次往返完成录入。
 */
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NDatePicker,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  addCheckItem,
  addCheckRecord,
  batchAddCheckItems,
  ensureUserNames,
  fetchCheckItems,
  fetchCheckRecords,
  removeCheckItem,
  updateCheckItem,
  userNameOf
} from '@/service/api/collab-task';
import type { CheckCycle, CheckItem, CheckRecord, Task } from '@/types/api/collab-task';
import { CHECK_CYCLE_LABEL } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';

const props = defineProps<{ taskId: string; task: Task | null; subTasks: Task[] }>();

const message = useMessage();
const { can } = usePerms();
const items = ref<CheckItem[]>([]);

/** 新建表单：titles 支持一行一条 */
const form = ref({
  subTaskId: null as string | null,
  titles: '',
  checkCycle: 'ONCE' as CheckCycle,
  nextCheckDate: undefined as string | undefined,
  assigneeId: undefined as string | undefined,
  dueDate: undefined as string | undefined
});

/** 可选关联的子任务（后端仅接受直接子任务，故数据源就是父任务的 children） */
const subOptions = computed(() => props.subTasks.map(t => ({ label: t.title, value: t.id })));
/** 检查人候选：本任务负责人 + 参与人，真实 id，不用演示用户 */
const memberOptions = computed(() => {
  const ids = [...new Set([props.task?.assigneeId, ...(props.task?.participantIds || [])].filter(Boolean) as string[])];
  return ids.map(id => ({ label: userNameOf(id) || id, value: id }));
});

const cycleOptions = (Object.entries(CHECK_CYCLE_LABEL) as [CheckCycle, string][]).map(([v, l]) => ({
  label: l,
  value: v
}));

/** 本地当天 yyyy-MM-dd（不能用 toISOString，UTC 会在东八区凌晨差一天） */
function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 到期：有下次检查日且不早于当天；ONCE 项完成后后端置空该列，自然不再提示 */
const isDue = (c: CheckItem) => !c.done && Boolean(c.nextCheckDate) && c.nextCheckDate <= todayStr();

async function load() {
  if (!props.taskId) return;
  await ensureUserNames();
  items.value = (await fetchCheckItems(props.taskId)).data;
}
watch(() => props.taskId, load, { immediate: true });

/** 切到周期项时默认今天要查一次，避免用户漏填下次检查日 */
function onCycleChange(v: CheckCycle) {
  form.value.checkCycle = v;
  if (v !== 'ONCE' && !form.value.nextCheckDate) form.value.nextCheckDate = todayStr();
}

async function addItem() {
  const lines = form.value.titles
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
  if (!form.value.subTaskId) return message.warning('请选择关联的子任务');
  if (!lines.length) return message.warning('请填写检查内容');
  if (lines.length > 1) {
    await batchAddCheckItems(props.taskId, form.value.subTaskId, lines);
  } else {
    await addCheckItem(props.taskId, lines[0], {
      subTaskId: form.value.subTaskId,
      assigneeId: form.value.assigneeId,
      dueDate: form.value.dueDate,
      checkCycle: form.value.checkCycle,
      nextCheckDate: form.value.nextCheckDate
    });
  }
  form.value.titles = '';
  load();
}

async function toggle(c: CheckItem) {
  await updateCheckItem(c.id, { done: !c.done });
  load();
}

async function remove(c: CheckItem) {
  await removeCheckItem(c.id);
  load();
}

/* ===== 检查结果（定时检查填写 + 历史记录） ===== */
const showRecord = ref(false);
const recordItem = ref<CheckItem | null>(null);
const records = ref<CheckRecord[]>([]);
const recordForm = ref({ checkDate: todayStr(), result: '', finished: true });

async function openRecord(c: CheckItem) {
  recordItem.value = c;
  recordForm.value = { checkDate: todayStr(), result: '', finished: true };
  records.value = (await fetchCheckRecords(c.id)).data;
  showRecord.value = true;
}

async function saveRecord() {
  const c = recordItem.value;
  if (!c) return;
  await addCheckRecord({
    checkItemId: c.id,
    checkDate: recordForm.value.checkDate,
    result: recordForm.value.result || undefined,
    finished: recordForm.value.finished
  });
  records.value = (await fetchCheckRecords(c.id)).data;
  // 后端会按周期顺延 nextCheckDate（ONCE 则置空并置完成），必须重取列表才能看到新日期
  load();
  recordForm.value.result = '';
}
</script>

<template>
  <div>
    <NAlert v-if="!subTasks.length" type="warning" :bordered="false" style="margin-bottom: 10px">
      检查事项必须关联「直接子任务」。请先在【子任务】页签完成任务分解，再回到此处新建检查事项。
    </NAlert>

    <template v-else-if="can('task:update')">
      <!-- y-gap：字段总跨度超过 4 列会折行（窄屏折得更多），只设 x-gap 时上下两行紧贴，补 12px 行距与列距一致 -->
      <NGrid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
        <NGi span="4 m:2">
          <NInput
            v-model:value="form.titles"
            type="textarea"
            :rows="2"
            placeholder="检查内容，一行一条（多条将一次性批量创建）"
          />
        </NGi>
        <NGi>
          <NSelect v-model:value="form.subTaskId" :options="subOptions" placeholder="关联子任务（必选）" filterable />
        </NGi>
        <NGi>
          <NSelect v-model:value="form.assigneeId" :options="memberOptions" placeholder="检查人（可选）" clearable />
        </NGi>
        <NGi>
          <NSelect
            :value="form.checkCycle"
            :options="cycleOptions"
            placeholder="检查周期"
            @update:value="onCycleChange"
          />
        </NGi>
        <NGi>
          <NDatePicker
            v-model:formatted-value="form.nextCheckDate"
            value-format="yyyy-MM-dd"
            type="date"
            clearable
            placeholder="下次检查日"
            style="width: 100%"
          />
        </NGi>
        <NGi>
          <NDatePicker
            v-model:formatted-value="form.dueDate"
            value-format="yyyy-MM-dd"
            type="date"
            clearable
            placeholder="截止日（可选）"
            style="width: 100%"
          />
        </NGi>
        <NGi style="display: flex; align-items: center">
          <NButton type="primary" secondary size="small" @click="addItem">添加检查事项</NButton>
        </NGi>
      </NGrid>
    </template>

    <NDivider style="margin: 12px 0" />

    <NEmpty v-if="!items.length" description="暂无检查事项" size="small" />
    <!--
 每个事项分两层：上层 flex 行放勾选/标题/标签/元信息/删除；
         「检查结果」按钮单独放到行下方，左缩进 24px（勾选框 16px + 标签间距 8px）与标题对齐，
         虚线分隔线移到外层底部，保证整条事项（含下方按钮）共用一条分隔线 
-->
    <div v-for="c in items" :key="c.id" style="padding: 6px 0; border-bottom: 1px dashed var(--line-color, #f0f0f0)">
      <div style="display: flex; align-items: center; gap: 8px">
        <NCheckbox :checked="c.done" :disabled="!can('task:update')" @update:checked="toggle(c)">
          <span :style="c.done ? 'color:#999;text-decoration:line-through' : ''">{{ c.title }}</span>
        </NCheckbox>
        <NTag v-if="c.subTaskTitle" size="tiny" :bordered="false" type="info">{{ c.subTaskTitle }}</NTag>
        <NTag v-if="c.checkCycle && c.checkCycle !== 'ONCE'" size="tiny" :bordered="false">
          {{ CHECK_CYCLE_LABEL[c.checkCycle] }}
        </NTag>
        <NTag v-if="isDue(c)" size="tiny" :bordered="false" type="error">今日待检查</NTag>
        <span style="font-size: 12px; color: #999; margin-left: auto">
          {{ c.assigneeId ? userNameOf(c.assigneeId) : '' }}
          {{ c.nextCheckDate ? ' 下次:' + c.nextCheckDate : '' }}{{ c.dueDate ? ' 截止:' + c.dueDate : '' }}
        </span>
        <NPopconfirm v-if="can('task:delete')" @positive-click="remove(c)">
          <template #trigger><NButton size="tiny" text type="error">删除</NButton></template>
          删除后历史检查记录一并失效，确认删除？
        </NPopconfirm>
      </div>
      <div style="margin-top: 4px; padding-left: 24px">
        <NButton size="tiny" text type="primary" :disabled="c.done" @click="openRecord(c)">检查结果</NButton>
      </div>
    </div>

    <!-- 检查结果：一次填写即追加记录，历史全保留 -->
    <NModal
      :show="showRecord"
      preset="card"
      :title="`检查结果 · ${recordItem?.title || ''}`"
      style="width: 560px"
      @update:show="v => (showRecord = v)"
    >
      <NSpace vertical :size="10">
        <NSpace align="center" :size="8">
          <span style="font-size: 13px">检查日</span>
          <NDatePicker
            v-model:formatted-value="recordForm.checkDate"
            value-format="yyyy-MM-dd"
            type="date"
            style="width: 150px"
          />
          <NRadioGroup v-model:value="recordForm.finished" size="small">
            <NRadio :value="true">已完成</NRadio>
            <NRadio :value="false">未完成</NRadio>
          </NRadioGroup>
        </NSpace>
        <NInput v-model:value="recordForm.result" type="textarea" :rows="3" placeholder="检查情况与结论说明" />
        <NSpace justify="end">
          <NButton type="primary" @click="saveRecord">记录本次检查</NButton>
        </NSpace>
      </NSpace>

      <NDivider style="margin: 12px 0 8px">历史检查（{{ records.length }} 次）</NDivider>
      <NEmpty v-if="!records.length" description="暂无检查记录" size="small" />
      <div
        v-for="r in records"
        :key="r.id"
        style="display: flex; gap: 8px; font-size: 12px; padding: 4px 0; border-bottom: 1px dashed #f5f5f5"
      >
        <NTag size="tiny" :bordered="false" :type="r.finished ? 'success' : 'warning'">
          {{ r.finished ? '完成' : '未完成' }}
        </NTag>
        <span style="color: #666">{{ r.checkDate }}｜{{ r.checkByName || userNameOf(r.checkBy) }}</span>
        <span style="color: #999">{{ r.result }}</span>
      </div>
    </NModal>
  </div>
</template>
