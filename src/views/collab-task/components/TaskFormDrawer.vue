<script setup lang="ts">
/**
 * 任务表单（§6.2.1 任务新建/编辑）—— 20261022-chenweihua 重构
 * - 抽屉改弹框（NModal），一行三列栅格布局；
 * - 【描述】改【任务内容】，用项目现成富文本 RichTextEditor；
 * - 【负责人/参与人/抄送人】改用 design 用户选择器（UserSelector，limit 控制单/多选），
 *   【新建人】只读=当前登录用户；负责人未手选时后端回退为新建人；
 * - 新增【相关目标】（OKR 可见目标多选）/【相关项目】（有权限项目多选）/【附件】；
 * - 【父任务】仅可挑选「自己是负责人/参与人/抄送人」的任务，且排除自身；
 * - 附件：新建时先暂存本地，落库拿到 taskId 后逐个上传；编辑时对已有附件即时增删。
 * - 编辑时关键截止/负责人/优先级变更仍需填写原因（§6.6.5②）。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  useMessage
} from 'naive-ui';
import {
  createTask,
  deleteTaskAttachment,
  fetchTaskAttachments,
  fetchTaskPage,
  fetchUsers,
  updateTask,
  uploadTaskAttachment
} from '@/service/api/collab-task';
import { fetchObjectives } from '@/service/api/okr';
import { fetchProjectList } from '@/service/api/project';
import { useAuthStore } from '@/store/modules/auth';
import type { Priority, Task, TaskAttachment, TaskInput, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

/**
 * presetParentId：从「子任务面板」新建分解任务时预填父任务。
 * 20261023-chenweihua：检查事项强制关联直接子任务，任务分解入口必须在详情内可达，
 * 故复用本表单并预置 parentId，避免另写一套精简版新建逻辑造成字段缺失。
 */
const props = defineProps<{ show: boolean; task?: Task | null; presetParentId?: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved', task: Task): void }>();

const message = useMessage();
const authStore = useAuthStore();
const saving = ref(false);

/** 用户选择器确认结果（组件内部 UserItem 仅取 id/name 两字段，避免耦合其私有类型） */
interface PickedUser {
  id: string | number;
  name: string;
}

const form = ref<TaskInput>({});
const changeReason = ref('');

/** id → 姓名映射：打开时由 fetchUsers 全量灌入，选择器确认时增量补充 */
const nameMap = ref<Map<string, string>>(new Map());

/* 三个选择器分别固定 limit：负责人单选，参与人/抄送人多选 */
const ownerSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const participantSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const ccSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

const parentOptions = ref<{ label: string; value: string }[]>([]);
const goalOptions = ref<{ label: string; value: string }[]>([]);
const projectOptions = ref<{ label: string; value: string }[]>([]);

/* 附件：编辑态展示已落库附件；新建/编辑暂存待上传文件 */
const attachments = ref<TaskAttachment[]>([]);
const pendingFiles = ref<{ name: string; file: File }[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);

const typeOptions = ['需求', '开发', '测试', '设计', '文档', '会议', '运营'].map(v => ({ label: v, value: v }));
const priorityOptions = (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: Number(v) as Priority
}));
const statusOptions = (Object.entries(TASK_STATUS_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: v as TaskStatus
}));

const currentUserId = computed(() => String(authStore.userInfo?.user?.userId || ''));
const currentUserName = computed(
  () => authStore.userInfo?.user?.nickName || authStore.userInfo?.user?.userName || '当前用户'
);

/** 负责人/参与人/抄送人展示名（无映射时回退为 ID，不阻断） */
const ownerName = computed(() =>
  form.value.assigneeId ? nameMap.value.get(form.value.assigneeId) || form.value.assigneeId : ''
);
const participantNames = computed(() => (form.value.participantIds || []).map(id => nameMap.value.get(id) || id));
const ccNames = computed(() => (form.value.ccIds || []).map(id => nameMap.value.get(id) || id));

/** 编辑时是否触发“变更原因”（关键字段修改，§6.6.5②） */
const needReason = computed(() => {
  if (!props.task) return false;
  const t = props.task;
  return [
    form.value.planEnd !== t.planEnd,
    form.value.assigneeId !== t.assigneeId,
    form.value.priority !== t.priority
  ].some(Boolean);
});

/** 把已存 id 列表转为选择器可回填的 UserItem */
function toPicked(ids?: string[]): PickedUser[] {
  return (ids || []).map(id => ({ id, name: nameMap.value.get(id) || id }));
}

/** 选择器确认：写回对应字段并补充姓名映射 */
function applyPicked(kind: 'owner' | 'participant' | 'cc', users: PickedUser[]) {
  const ids = users.map(u => String(u.id));
  users.forEach(u => nameMap.value.set(String(u.id), u.name));
  if (kind === 'owner') form.value.assigneeId = ids[0];
  else if (kind === 'participant') form.value.participantIds = ids;
  else form.value.ccIds = ids;
}

function openOwnerSelector() {
  ownerSelectorRef.value?.show(form.value.assigneeId ? toPicked([form.value.assigneeId]) : []);
}
function openParticipantSelector() {
  participantSelectorRef.value?.show(toPicked(form.value.participantIds));
}
function openCcSelector() {
  ccSelectorRef.value?.show(toPicked(form.value.ccIds));
}

/* ================= 附件 ================= */

function pickFiles() {
  fileInputRef.value?.click();
}
function onFilesPicked(e: Event) {
  const input = e.target as HTMLInputElement;
  if (!input.files) return;
  for (const f of Array.from(input.files)) pendingFiles.value.push({ name: f.name, file: f });
  input.value = '';
}
function dropPending(index: number) {
  pendingFiles.value.splice(index, 1);
}
/** 编辑态即时删除已落库附件 */
async function removeAttachment(att: TaskAttachment) {
  if (!att.id || !props.task) return;
  await deleteTaskAttachment(props.task.id, att.id);
  attachments.value = attachments.value.filter(a => a.id !== att.id);
}

/* ================= 选项加载 ================= */

/** 灌入姓名映射（编辑态回填参与人/抄送人展示名用） */
async function loadNameMap() {
  if (nameMap.value.size) return;
  const res = await fetchUsers();
  nameMap.value = new Map((res.data || []).map(u => [u.id, u.name]));
}

/** 父任务候选：仅「自己是负责人/参与人/抄送人」且非自身（20261022-chenweihua 权限过滤） */
async function loadParentOptions() {
  const res = await fetchTaskPage({ page: 1, pageSize: 200 });
  const me = currentUserId.value;
  parentOptions.value = (res.data?.list || [])
    .filter(t => {
      if (t.id === props.task?.id) return false;
      const visible = t.assigneeId === me || (t.participantIds || []).includes(me) || (t.ccIds || []).includes(me);
      return visible;
    })
    .map(t => ({ label: `${t.code} ${t.title}`, value: t.id }));
}

/** 相关目标：OKR 已新建目标（能拉到即视为可见，复用 /okr/objective/list 的用户级权限） */
async function loadGoalOptions() {
  if (goalOptions.value.length) return;
  const res = await fetchObjectives();
  goalOptions.value = (res.data || []).map(o => ({ label: o.title, value: String(o.id) }));
}

/** 相关项目：自己有权限的项目（复用 /oa/project/list） */
async function loadProjectOptions() {
  if (projectOptions.value.length) return;
  const res = await fetchProjectList({});
  projectOptions.value = (res.data || []).map(p => ({ label: p.title || p.name || '', value: String(p.id) }));
}

/** 打开：重置表单 + 加载各类选项/已有附件 */
watch(
  () => props.show,
  async show => {
    if (!show) return;
    changeReason.value = '';
    pendingFiles.value = [];
    attachments.value = [];
    await loadNameMap();
    if (props.task) {
      form.value = { ...props.task };
      const res = await fetchTaskAttachments(props.task.id);
      attachments.value = res.data || [];
    } else {
      // 新建：默认负责人=当前用户（与后端「未手选回退创建人」一致，UI 即时可见）
      const me = currentUserId.value;
      if (me) nameMap.value.set(me, currentUserName.value);
      form.value = {
        priority: 2,
        status: 'TODO',
        tags: [],
        participantIds: [],
        ccIds: [],
        goalIds: [],
        projectIds: [],
        assigneeId: me || undefined,
        // 分解子任务时预置父任务，用户仍可在【父任务】下拉里改
        parentId: props.presetParentId || undefined
      };
    }
    await Promise.all([loadParentOptions(), loadGoalOptions(), loadProjectOptions()]);
  }
);

/** 把暂存文件逐个上传到指定任务（新建/编辑共用） */
async function flushPendingFiles(taskId: string) {
  for (const item of pendingFiles.value) {
    await uploadTaskAttachment(taskId, item.file);
  }
  pendingFiles.value = [];
}

async function save() {
  if (!form.value.title?.trim()) {
    message.warning('请填写任务标题');
    return;
  }
  saving.value = true;
  try {
    let saved: Task;
    if (props.task) {
      const res = await updateTask(props.task.id, form.value, needReason.value ? changeReason.value : undefined);
      saved = res.data;
      if (pendingFiles.value.length) {
        await flushPendingFiles(props.task.id);
        const after = await fetchTaskAttachments(props.task.id);
        attachments.value = after.data || [];
      }
    } else {
      const res = await createTask(form.value);
      saved = res.data;
      if (pendingFiles.value.length && saved.id) await flushPendingFiles(saved.id);
    }
    message.success(props.task ? '任务已更新' : '任务已创建');
    emit('saved', saved);
    emit('update:show', false);
  } catch (e: any) {
    message.error(e.message || '保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="task ? '编辑任务' : '新建任务'"
    :bordered="false"
    style="width: 1000px; max-width: 95vw"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm label-placement="top" size="small">
      <NGrid :cols="3" :x-gap="16">
        <NGi :span="2">
          <NFormItem label="标题" required>
            <NInput v-model:value="form.title" placeholder="任务标题" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="任务类型">
            <NSelect v-model:value="form.type" :options="typeOptions" />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="优先级">
            <NSelect v-model:value="form.priority" :options="priorityOptions" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="状态">
            <NSelect v-model:value="form.status" :options="statusOptions" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="新建人">
            <NInput :value="currentUserName" disabled />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="负责人">
            <NSpace align="center">
              <span>{{ ownerName || '未指定' }}</span>
              <NButton size="tiny" @click="openOwnerSelector">选择</NButton>
              <NButton v-if="form.assigneeId" size="tiny" text type="error" @click="form.assigneeId = undefined">
                清除
              </NButton>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="参与人">
            <NSpace align="center">
              <span v-if="!participantNames.length">未指定</span>
              <span v-for="n in participantNames" :key="n" class="user-chip">{{ n }}</span>
              <NButton size="tiny" @click="openParticipantSelector">选择</NButton>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="抄送人">
            <NSpace align="center">
              <span v-if="!ccNames.length">未指定</span>
              <span v-for="n in ccNames" :key="n" class="user-chip">{{ n }}</span>
              <NButton size="tiny" @click="openCcSelector">选择</NButton>
            </NSpace>
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="父任务">
            <NSelect
              v-model:value="form.parentId"
              :options="parentOptions"
              clearable
              filterable
              placeholder="仅可选自己有权限的任务"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="计划开始">
            <!-- 20261023-chenweihua：必须绑 formatted-value，`value` 只回传毫秒时间戳，
                 value-format 仅作用于 formatted-value；时间戳会被后端 Jackson3 拒绝（raw timestamp not allowed） -->
            <NDatePicker
              v-model:formatted-value="form.planStart"
              value-format="yyyy-MM-dd"
              type="date"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="计划截止">
            <NDatePicker
              v-model:formatted-value="form.planEnd"
              value-format="yyyy-MM-dd"
              type="date"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="工时预估(h)">
            <NInputNumber v-model:value="form.estHours" :min="0" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="里程碑">
            <NSwitch v-model:value="form.milestone" />
          </NFormItem>
        </NGi>
        <NGi v-if="form.milestone">
          <NFormItem label="里程碑级">
            <NSelect
              v-model:value="form.milestoneLevel"
              :options="[
                { label: '一级', value: 1 },
                { label: '二级', value: 2 }
              ]"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="相关目标">
            <NSelect
              v-model:value="form.goalIds"
              multiple
              filterable
              :options="goalOptions"
              placeholder="选择 OKR 目标（可多选）"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="相关项目">
            <NSelect
              v-model:value="form.projectIds"
              multiple
              filterable
              :options="projectOptions"
              placeholder="选择有权限的项目（可多选）"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="标签">
            <NSelect v-model:value="form.tags" multiple filterable tag :options="[]" placeholder="输入后回车创建标签" />
          </NFormItem>
        </NGi>

        <!-- 附件：编辑态即时增删，新建态暂存到落库后上传 -->
        <NGi :span="3">
          <NFormItem label="附件">
            <div class="attach-area">
              <div v-for="att in attachments" :key="att.id" class="attach-item">
                <a :href="att.fileUrl" target="_blank" class="attach-name">{{ att.fileName }}</a>
                <NButton size="tiny" text type="error" @click="removeAttachment(att)">删除</NButton>
              </div>
              <div v-for="(pf, i) in pendingFiles" :key="`p-${i}`" class="attach-item pending">
                <span class="attach-name">{{ pf.name }}（待上传）</span>
                <NButton size="tiny" text type="error" @click="dropPending(i)">移除</NButton>
              </div>
              <NButton size="small" @click="pickFiles">选择文件</NButton>
              <input ref="fileInputRef" type="file" multiple style="display: none" @change="onFilesPicked" />
            </div>
          </NFormItem>
        </NGi>

        <!-- 任务内容：富文本，占整行 -->
        <NGi :span="3">
          <NFormItem label="任务内容">
            <RichTextEditor v-model="form.description" :height="220" placeholder="任务目标、交付物与验收标准" />
          </NFormItem>
        </NGi>

        <NGi v-if="needReason" :span="3">
          <NFormItem label="变更原因" required>
            <NInput
              v-model:value="changeReason"
              type="textarea"
              :rows="2"
              placeholder="截止时间/负责人/优先级变更需填写原因"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="save">保存</NButton>
      </NSpace>
    </template>

    <!-- 用户选择器：嵌于本弹框内，须给更高 z-index 防止被外层 NModal 遮挡 -->
    <UserSelector ref="ownerSelectorRef" :limit="1" :z-index="3000" @confirm="u => applyPicked('owner', u)" />
    <UserSelector
      ref="participantSelectorRef"
      :limit="0"
      :z-index="3000"
      @confirm="u => applyPicked('participant', u)"
    />
    <UserSelector ref="ccSelectorRef" :limit="0" :z-index="3000" @confirm="u => applyPicked('cc', u)" />
  </NModal>
</template>

<style scoped>
.user-chip {
  padding: 1px 8px;
  border-radius: 10px;
  background: rgba(128, 128, 128, 0.12);
  font-size: 12px;
}

.attach-area {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.attach-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.attach-name {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attach-item.pending .attach-name {
  color: #f0a020;
}
</style>
