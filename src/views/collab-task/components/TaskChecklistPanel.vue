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

/* ===== 检查结果（定时检查填写 + 历史记录；面板行内展开在事项行下方，不再用弹窗） ===== */
// 当前展开面板的事项 id：同一时刻只展开一条，再点同一条的「检查结果」即收起
const expandedId = ref<string | null>(null);
const records = ref<CheckRecord[]>([]);
const recordForm = ref({ checkDate: todayStr(), result: '', finished: true });
// 展开项从最新 items 派生：saveRecord 后 load() 会整体替换 items，
// 缓存旧对象会拿到过期的 done / nextCheckDate
const expandedItem = computed(() => items.value.find(i => i.id === expandedId.value) || null);

/** 点「检查结果」：展开/收起该事项行下方的检查面板；展开时重置表单并拉取历史 */
async function toggleRecord(c: CheckItem) {
  if (expandedId.value === c.id) {
    expandedId.value = null;
    return;
  }
  expandedId.value = c.id;
  recordForm.value = { checkDate: todayStr(), result: '', finished: true };
  // 先清空再拉取，避免切换事项时闪现上一条的历史记录
  records.value = [];
  records.value = (await fetchCheckRecords(c.id)).data;
}

async function saveRecord() {
  const c = expandedItem.value;
  // 已完成事项只读历史、不允许再追加记录（按钮仍可展开查看）
  if (!c || c.done) return;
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
 每条事项两层：上层 flex 行保持原样（「检查结果」按钮仍在行内），
         点击后检查面板展开在该行下方；虚线分隔线在外层底部，整条事项共用一条 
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
        <!-- 已完成事项也可展开查看历史（追加记录在面板内按 done 禁用），故按钮不再整体禁用 -->
        <NButton size="tiny" text type="primary" @click="toggleRecord(c)">检查结果</NButton>
        <NPopconfirm v-if="can('task:delete')" @positive-click="remove(c)">
          <template #trigger><NButton size="tiny" text type="error">删除</NButton></template>
          删除后历史检查记录一并失效，确认删除？
        </NPopconfirm>
      </div>
      <!--
 检查面板：行内展开在事项下方，左缩进 24px（勾选框 16px + 间距 8px）与标题对齐；
           上半追加本次检查，下半按时间倒序保留全部历史 
-->
      <div v-if="expandedId === c.id" style="padding: 8px 0 4px 24px">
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
            <NButton type="primary" :disabled="c.done" @click="saveRecord">记录本次检查</NButton>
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
      </div>
    </div>
  </div>
</template>
