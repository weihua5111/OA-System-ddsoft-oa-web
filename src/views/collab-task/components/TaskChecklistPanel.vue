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
import { getCurrentUserId } from '@/views/collab-task/composables/currentUser';
import { usePerms } from '@/views/collab-task/composables/usePerms';
// 20261120：全站统一人员选择器弹框（接入方式见 docs/20260515-UserSelector 用户选择器使用指南.md）
import UserSelector from '@/views/design/components/UserSelector/index.vue';

const props = defineProps<{ taskId: string; task: Task | null; subTasks: Task[] }>();

const message = useMessage();
const { can } = usePerms();
const items = ref<CheckItem[]>([]);
/** 全部事项的检查记录（按检查日倒序），load 时并发拉取；声明须先于 load（watch immediate 会立即调用） */
const allRecords = ref<CheckRecord[]>([]);

/** 新建表单：titles 支持一行一条 */
const form = ref({
  subTaskId: null as string | null,
  titles: '',
  checkCycle: 'ONCE' as CheckCycle,
  nextCheckDate: undefined as string | undefined,
  // 20261120：检查人走 UserSelector 弹框（单选 limit=1）；assigneeName 仅用于只读输入框回显姓名
  assigneeId: null as string | null,
  assigneeName: '',
  dueDate: undefined as string | undefined
});

/** 20261120：当前行内编辑的事项 id（null=未在编辑）；编辑表单与新建表单字段一致，标题为单行 */
const editingId = ref<string | null>(null);
const editForm = ref({
  title: '',
  subTaskId: null as string | null,
  checkCycle: 'ONCE' as CheckCycle,
  nextCheckDate: undefined as string | undefined,
  assigneeId: null as string | null,
  assigneeName: '',
  dueDate: undefined as string | undefined
});

/* 统一人员选择器：新建/编辑共用一个弹框实例（指南：ref + show() 打开，@confirm 回传） */
const selectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 选择器当前正在为哪个表单选人 */
const selectorTarget = ref<'create' | 'edit'>('create');

/** 打开选择器并带入当前已选检查人，便于改选；空数组=无预选 */
function openSelector(target: 'create' | 'edit') {
  selectorTarget.value = target;
  const f = target === 'edit' ? editForm.value : form.value;
  selectorRef.value?.show(f.assigneeId ? [{ id: f.assigneeId, name: f.assigneeName }] : []);
}

/** 选择器确定：单选取第一个；回传空数组即清空 */
function onSelectorConfirm(list: { id: string | number; name: string }[]) {
  const u = list[0];
  const f = selectorTarget.value === 'edit' ? editForm.value : form.value;
  f.assigneeId = u ? String(u.id) : null;
  f.assigneeName = u ? u.name : '';
}

/** 点输入框右侧 × 清空检查人（模板侧 .stop 阻止冒泡，避免误触发打开选择器） */
function clearAssignee(target: 'create' | 'edit') {
  const f = target === 'edit' ? editForm.value : form.value;
  f.assigneeId = null;
  f.assigneeName = '';
}

/** 可选关联的子任务（后端仅接受直接子任务，故数据源就是父任务的 children） */
const subOptions = computed(() => props.subTasks.map(t => ({ label: t.title, value: t.id })));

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
const isDue = (c: CheckItem) => !c.done && Boolean(c.nextCheckDate) && c.nextCheckDate! <= todayStr();

async function load() {
  if (!props.taskId) return;
  await ensureUserNames();
  const list = (await fetchCheckItems(props.taskId)).data;
  items.value = list;
  // 20261120：检查记录常驻显示在事项标题下方，故并发拉取全部事项的历史（后端仅支持按项查询）
  const lists = await Promise.all(list.map(c => fetchCheckRecords(c.id)));
  allRecords.value = lists
    .map(r => r.data)
    .flat()
    .sort((a, b) => b.checkDate.localeCompare(a.checkDate));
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
      // 表单 assigneeId 允许 null，接口类型为 string | undefined；仅编译期断言，运行时 null 原样传递
      assigneeId: form.value.assigneeId as string | undefined,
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

/* 检查结果（记录常驻展示在事项标题下方；录入面板仍由「检查结果」按钮行内展开） */
// 当前展开录入面板的事项 id：同一时刻只展开一条，再点同一条的「检查结果」即收起
const expandedId = ref<string | null>(null);
const recordForm = ref({ checkDate: todayStr(), result: '', finished: true });
// 展开项从最新 items 派生：saveRecord 后 load() 会整体替换 items，
// 缓存旧对象会拿到过期的 done / nextCheckDate
const expandedItem = computed(() => items.value.find(i => i.id === expandedId.value) || null);

/** 按事项分组的记录（allRecords 已倒序，组内仍倒序）；常驻渲染下避免每条事项都全量 filter */
const recordsByItem = computed(() => {
  const map = new Map<string, CheckRecord[]>();
  for (const r of allRecords.value) {
    const list = map.get(r.checkItemId);
    if (list) list.push(r);
    else map.set(r.checkItemId, [r]);
  }
  return map;
});

function recordsOf(checkItemId: string) {
  return recordsByItem.value.get(checkItemId) || [];
}

/** 点「检查结果」：展开/收起该事项行下方的录入面板并重置表单（历史记录已常驻展示，无需拉取） */
function toggleRecord(c: CheckItem) {
  if (expandedId.value === c.id) {
    expandedId.value = null;
    return;
  }
  editingId.value = null; // 20261120：与编辑面板互斥，同一时刻只展开一个行内面板
  expandedId.value = c.id;
  recordForm.value = { checkDate: todayStr(), result: '', finished: true };
}

async function saveRecord() {
  const c = expandedItem.value;
  // 20261120：已完成事项也允许追加记录（后端 record/add 不禁止重复记录），
  // 修复「提交一次后按钮置灰无法再提交」
  if (!c) return;
  await addCheckRecord({
    checkItemId: c.id,
    checkDate: recordForm.value.checkDate,
    result: recordForm.value.result || undefined,
    finished: recordForm.value.finished
  });
  // 后端会按周期顺延 nextCheckDate（ONCE 则置空并置完成），重取列表与全部记录才能看到新日期/新记录
  await load();
  recordForm.value.result = '';
}

/* 编辑检查事项（20261120：仅新建人可编辑，与后端服务层校验同口径） */
/** 有更新权限 且（历史数据无新建人 或 当前用户就是新建人） */
function canEdit(c: CheckItem) {
  return can('task:update') && (!c.createBy || c.createBy === getCurrentUserId());
}

/** 点「编辑」：展开/收起行内编辑面板并回填当前值；与检查结果录入面板互斥 */
function openEdit(c: CheckItem) {
  if (editingId.value === c.id) {
    editingId.value = null;
    return;
  }
  expandedId.value = null;
  editingId.value = c.id;
  editForm.value = {
    title: c.title,
    subTaskId: c.subTaskId ?? null,
    checkCycle: c.checkCycle || 'ONCE',
    nextCheckDate: c.nextCheckDate,
    assigneeId: c.assigneeId ?? null,
    assigneeName: c.assigneeId ? userNameOf(c.assigneeId) : '',
    dueDate: c.dueDate
  };
}

/** 编辑切到周期项时默认今天要查一次（与新建同逻辑） */
function onEditCycleChange(v: CheckCycle) {
  editForm.value.checkCycle = v;
  if (v !== 'ONCE' && !editForm.value.nextCheckDate) editForm.value.nextCheckDate = todayStr();
}

async function saveEdit() {
  const c = items.value.find(i => i.id === editingId.value);
  if (!c) return;
  const title = editForm.value.title.trim();
  if (!title) {
    message.warning('请填写检查内容');
    return;
  }
  if (!editForm.value.subTaskId) {
    message.warning('请选择关联的子任务');
    return;
  }
  // 全字段提交：检查人/日期为空时发 undefined，由 API 层转 null 显式清空
  await updateCheckItem(c.id, {
    title,
    subTaskId: editForm.value.subTaskId,
    checkCycle: editForm.value.checkCycle,
    nextCheckDate: editForm.value.nextCheckDate,
    dueDate: editForm.value.dueDate,
    assigneeId: editForm.value.assigneeId || undefined
  });
  editingId.value = null;
  load();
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
          <!-- 20261120：按指南用 UserSelector 弹框选检查人；只读输入框回显姓名，点击打开、× 清空 -->
          <NInput readonly :value="form.assigneeName" placeholder="检查人（可选）" @click="openSelector('create')">
            <template #suffix>
              <span v-if="form.assigneeId" style="cursor: pointer" @click.stop="clearAssignee('create')">×</span>
            </template>
          </NInput>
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
      每条事项三层：标题 flex 行（「检查结果」按钮仍在行内）→ 录入面板（点按钮展开）
      → 检查记录（常驻显示，无需点按钮）；虚线分隔线在外层底部，整条事项共用一条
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
        <!-- 已完成事项也可展开查看历史并追加记录，故按钮不禁用 -->
        <NButton size="tiny" text type="primary" @click="toggleRecord(c)">检查结果</NButton>
        <!-- 20261120：仅新建人可编辑（与后端同口径）；历史数据 createBy 为空时放行 -->
        <NButton v-if="canEdit(c)" size="tiny" text type="primary" @click="openEdit(c)">编辑</NButton>
        <NPopconfirm v-if="can('task:delete')" @positive-click="remove(c)">
          <template #trigger><NButton size="tiny" text type="error">删除</NButton></template>
          删除后历史检查记录一并失效，确认删除？
        </NPopconfirm>
      </div>
      <!-- 20261120：行内编辑面板（仅新建人可打开），字段与新建表单一致；左缩进与标题对齐 -->
      <div v-if="editingId === c.id" style="padding: 8px 0 4px 24px">
        <NGrid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
          <NGi span="4 m:2">
            <NInput v-model:value="editForm.title" placeholder="检查内容" />
          </NGi>
          <NGi>
            <NSelect
              v-model:value="editForm.subTaskId"
              :options="subOptions"
              placeholder="关联子任务（必选）"
              filterable
            />
          </NGi>
          <NGi>
            <NInput readonly :value="editForm.assigneeName" placeholder="检查人（可选）" @click="openSelector('edit')">
              <template #suffix>
                <span v-if="editForm.assigneeId" style="cursor: pointer" @click.stop="clearAssignee('edit')">×</span>
              </template>
            </NInput>
          </NGi>
          <NGi>
            <NSelect
              :value="editForm.checkCycle"
              :options="cycleOptions"
              placeholder="检查周期"
              @update:value="onEditCycleChange"
            />
          </NGi>
          <NGi>
            <NDatePicker
              v-model:formatted-value="editForm.nextCheckDate"
              value-format="yyyy-MM-dd"
              type="date"
              clearable
              placeholder="下次检查日"
              style="width: 100%"
            />
          </NGi>
          <NGi>
            <NDatePicker
              v-model:formatted-value="editForm.dueDate"
              value-format="yyyy-MM-dd"
              type="date"
              clearable
              placeholder="截止日（可选）"
              style="width: 100%"
            />
          </NGi>
          <NGi style="display: flex; align-items: center; gap: 8px">
            <NButton type="primary" size="small" @click="saveEdit">保存</NButton>
            <NButton size="small" @click="editingId = null">取消</NButton>
          </NGi>
        </NGrid>
      </div>
      <!-- 录入面板：由「检查结果」按钮行内展开，左缩进 24px（勾选框 16px + 间距 8px）与标题对齐 -->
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
            <!-- 20261120：已完成事项也可追加记录，不再按 done 禁用 -->
            <NButton type="primary" @click="saveRecord">记录本次检查</NButton>
          </NSpace>
        </NSpace>
      </div>
      <!-- 20261120：检查记录常驻显示在检查标题下方（按检查日倒序），无需点「检查结果」 -->
      <div v-if="recordsOf(c.id).length" style="padding: 4px 0 0 24px">
        <div
          v-for="r in recordsOf(c.id)"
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
    <!-- 20261120：统一人员选择器弹框（指南：ref+show()，@confirm 回传选中人员）；新建/编辑共用，单选 -->
    <UserSelector ref="selectorRef" :limit="1" @confirm="onSelectorConfirm" />
  </div>
</template>
