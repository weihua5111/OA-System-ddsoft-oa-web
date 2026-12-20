<script setup lang="ts">
// 20261218-chenweihua：会议详情（概览仪表盘 + 议程/参与人/签到/纪要任务/材料/日志）。
// 依赖：demo/store（changeStatus/reservationOfMeeting/db）、demo/theme、McPage、McMaterialUploader。
// 被依赖：路由 meeting-center_detail。
// 约束：写操作走 store；任务复用系统新建入口；材料上传复用 McMaterialUploader；颜色全部取自系统主题变量。
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NInput, NInputNumber, NModal, NTag } from 'naive-ui';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import type { Task } from '@/types/api/collab-task';
import McPage from './components/McPage.vue';
import McUserPicker from './components/McUserPicker.vue';
import McFilePicker from './components/McFilePicker.vue';
import McMaterialUploader from './components/McMaterialUploader.vue';
import McMinutesFiles from './components/McMinutesFiles.vue';
import McIcon from './components/McIcon.vue';
import { SERVICE_CATALOG, TODAY, people } from './demo/data';
import {
  addAgenda,
  addParticipants,
  changeStatus,
  db,
  pushToast,
  removeAgenda,
  removeParticipant,
  reservationOfMeeting,
  signinBlockedReason,
  signinCodeOf,
  updateAgenda
} from './demo/source';
import {
  type TagType,
  meetingStatusColor,
  meetingStatusLabel,
  priorityLabel,
  replyLabel,
  taskStatusColor,
  taskStatusLabel
} from './demo/theme';
import { mirrorTaskToMeeting } from './demo/taskBridge';
import type { Agenda, MeetingFile } from './demo/types';

const props = defineProps<{ id: string }>();

defineOptions({ name: 'MeetingCenterDetail' });

const route = useRoute();
const router = useRouter();

const meeting = computed(() => db.meetings.find(m => m.id === props.id) || db.meetings[0]);
const room = computed(() => db.rooms.find(r => r.id === meeting.value.roomId));
const reservation = computed(() => reservationOfMeeting(meeting.value.id));
const materials = computed(() => db.materials.filter(m => m.meetingId === meeting.value.id));

const tabs = ['总览', '会议议程', '参与人', '签到', '纪要任务', '会议材料', '操作日志'] as const;
type TabKey = (typeof tabs)[number];
/** 支持 ?tab=会议议程 直达指定页签（执行页/工作台可带参跳转） */
const tab = ref<TabKey>(tabs.includes(route.query.tab as TabKey) ? (route.query.tab as TabKey) : '总览');

const agendaDone = computed(() => meeting.value.agenda.filter(a => a.done).length);
const agendaProgress = computed(() =>
  meeting.value.agenda.length ? Math.round((agendaDone.value / meeting.value.agenda.length) * 100) : 0
);
const taskDone = computed(() => meeting.value.tasks.filter(t => t.status === 'done').length);
const overdueTasks = computed(
  () => meeting.value.tasks.filter(t => t.status !== 'done' && t.due && t.due < TODAY).length
);
const materialCount = computed(() => materials.value.length);

/** 状态时间线：取消会议单独标记，其余按生命周期推进 */
const statusSteps = computed(() => {
  const order = ['draft', 'published', 'ongoing', 'completed', 'archived'] as const;
  const labels = ['草稿', '已发布', '进行中', '已完成', '已归档'];
  const current = meeting.value.status;
  const cancelled = current === 'cancelled';
  const currentIndex = cancelled ? -1 : order.indexOf(current as (typeof order)[number]);
  // 已归档是流程终点：不打「进行中」的脉冲，直接落成对勾
  const final = current === 'archived';
  return order.map((_, i) => ({
    label: labels[i],
    done: !cancelled && i < currentIndex,
    active: !cancelled && i === currentIndex && !final,
    final: !cancelled && i === currentIndex && final
  }));
});

/** 步骤条右侧的「已走 N / 共 M」，取消态不显示数字 */
const stepProgress = computed(() => {
  const reached = statusSteps.value.filter(s => s.done || s.active || s.final).length;
  return `${reached}/${statusSteps.value.length}`;
});

function tagType(map: Record<string, TagType>, key: string): TagType {
  return map[key] || 'default';
}

/** 负责人 / 部门展示：任一为空都不留孤零零的分隔点 */
function personText(name?: string, dept?: string): string {
  return [name, dept].filter(Boolean).join(' · ') || '—';
}

/** 已归档 / 已取消的会议不允许再改议程与名单、新建任务 */
const editable = computed(() => meeting.value.status !== 'archived' && meeting.value.status !== 'cancelled');

/**
 * 新建会议任务：直接复用「任务管理」的任务表单（collab-task/TaskFormDrawer），
 * 关联业务预置为 meeting + 当前会议，保存后任务落在任务中心（任务管理里能查到），
 * 同时镜像一条到会议任务台账，保证会议详情/会议任务页能立刻看到。
 */
const showTaskDrawer = ref(false);
const taskBiz = computed(() => ({ type: 'meeting', id: meeting.value.id, name: meeting.value.title }));

function openSystemTask(): void {
  if (!editable.value) {
    pushToast('warning', '会议已归档，仅可查看，不能再新建任务');
    return;
  }
  showTaskDrawer.value = true;
}

/** 任务表单保存成功：镜像一条到会议任务台账（负责人姓名缺失由桥接层回查补全） */
function onTaskSaved(task: Task): void {
  mirrorTaskToMeeting(meeting.value.id, task, meeting.value.date).catch(() => undefined);
}

/* ---------- 议程：添加 / 编辑 ---------- */
const showAgendaModal = ref(false);
const editingAgendaId = ref('');
const agendaForm = ref({
  title: '',
  speaker: '',
  dept: '',
  minutes: 15 as number | null,
  conclusion: '',
  files: [] as MeetingFile[]
});

function openAddAgenda(): void {
  editingAgendaId.value = '';
  agendaForm.value = {
    title: '',
    speaker: meeting.value.host || '',
    dept: people.find(p => p.name === meeting.value.host)?.dept || '',
    minutes: 15,
    conclusion: '',
    files: []
  };
  showAgendaModal.value = true;
}
function openEditAgenda(a: Agenda): void {
  editingAgendaId.value = a.id;
  agendaForm.value = {
    title: a.title,
    speaker: a.speaker,
    dept: a.dept,
    minutes: a.minutes,
    conclusion: a.conclusion,
    files: a.files ? (JSON.parse(JSON.stringify(a.files)) as MeetingFile[]) : []
  };
  showAgendaModal.value = true;
}
/** 议程附件：上传即写入表单草稿，保存议题时随 updateAgenda/addAgenda 一起落库 */
function addAgendaFile(file: MeetingFile): void {
  agendaForm.value.files.push(file);
}
function removeAgendaFile(id: string): void {
  agendaForm.value.files = agendaForm.value.files.filter(f => f.id !== id);
}
function onAgendaSpeakerPicked(users: { name: string; dept?: string }[]): void {
  const u = users[0];
  agendaForm.value.speaker = u?.name || '';
  const p = u?.dept ? u : people.find(x => x.name === agendaForm.value.speaker);
  if (p?.dept) agendaForm.value.dept = p.dept;
}
async function submitAgenda(): Promise<void> {
  if (!agendaForm.value.title.trim()) return;
  const payload = {
    title: agendaForm.value.title,
    speaker: agendaForm.value.speaker,
    dept: agendaForm.value.dept,
    minutes: Number(agendaForm.value.minutes) || 15,
    conclusion: agendaForm.value.conclusion,
    files: agendaForm.value.files
  };
  if (editingAgendaId.value) await updateAgenda(meeting.value.id, editingAgendaId.value, payload);
  else await addAgenda(meeting.value.id, payload);
  showAgendaModal.value = false;
}
async function deleteAgenda(a: Agenda): Promise<void> {
  await removeAgenda(meeting.value.id, a.id);
}

/* ---------- 参与人：添加 / 移除 ---------- */
const showParticipantModal = ref(false);
const participantSel = ref<string[]>([]);
function openAddParticipant(): void {
  participantSel.value = [];
  showParticipantModal.value = true;
}
async function submitParticipants(): Promise<void> {
  const existing = new Set(meeting.value.participants.map(p => p.name));
  const list = participantSel.value
    .filter(name => !existing.has(name))
    .map(name => ({
      name,
      dept: people.find(p => p.name === name)?.dept || '',
      role: 'member' as const
    }));
  if (!list.length) return;
  await addParticipants(meeting.value.id, list);
  showParticipantModal.value = false;
}
async function deleteParticipant(id: string): Promise<void> {
  await removeParticipant(meeting.value.id, id);
}

function openRoom(): void {
  if (meeting.value.roomId) router.push(`/meeting-center/room/${meeting.value.roomId}`);
}
/** 跳转到会议执行页并直接定位到本会议（发起二维码/手动签到、代签） */
function openSigninBoard(): void {
  if (!editable.value) {
    pushToast('warning', '会议已归档，仅可查看，不能再签到');
    return;
  }
  router.push({ path: '/meeting-center/execute', query: { meetingId: meeting.value.id } });
}

async function publish(): Promise<void> {
  await changeStatus(meeting.value.id, 'published', '发布会议');
}
async function archive(): Promise<void> {
  await changeStatus(meeting.value.id, 'archived', '归档会议');
}
function back(): void {
  router.push('/meeting-center/meeting');
}
</script>

<template>
  <McPage :title="meeting.title" :desc="`会议编号 ${meeting.code} · ${meeting.type}`">
    <template #actions>
      <NButton size="small" @click="back">返回</NButton>
      <NButton v-if="meeting.status === 'draft'" size="small" type="primary" @click="publish">发布会议</NButton>
      <NButton v-if="meeting.status === 'completed'" size="small" @click="archive">归档</NButton>
    </template>

    <section class="meeting-hero">
      <div class="hero-main">
        <div class="hero-top">
          <NTag :type="tagType(meetingStatusColor, meeting.status)" :bordered="false" size="small">
            {{ meetingStatusLabel[meeting.status] }}
          </NTag>
          <span class="mc-faint mono">{{ meeting.code }}</span>
        </div>
        <h2 class="hero-title">{{ meeting.title }}</h2>
        <div class="hero-meta">
          <span class="meta-item">
            <McIcon name="clock" :size="14" />
            {{ meeting.date }} {{ meeting.start }}-{{ meeting.end }}
          </span>
          <span class="meta-item mc-link" @click="openRoom">
            <McIcon name="pin" :size="14" />
            {{ room?.name || '待定会议室' }}
          </span>
          <span class="meta-item">
            <McIcon name="user" :size="14" />
            主持 {{ meeting.host }}
          </span>
          <span class="meta-item">
            <McIcon name="note" :size="14" />
            记录 {{ meeting.recorder || '未指定' }}
          </span>
        </div>
        <p class="hero-content">{{ meeting.content || '暂无会议内容说明' }}</p>
      </div>
      <div class="hero-side">
        <div class="side-head">
          <span class="side-label">会议状态</span>
          <span class="side-progress" :class="{ cancelled: meeting.status === 'cancelled' }">
            {{ meeting.status === 'cancelled' ? '已取消' : stepProgress }}
          </span>
        </div>
        <ol class="stepper">
          <li
            v-for="(s, i) in statusSteps"
            :key="s.label"
            class="stepper-item"
            :class="{ done: s.done, active: s.active, final: s.final }"
          >
            <span class="node">
              <svg v-if="s.done || s.final" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.6 6.4 4.9 8.7 9.4 4" />
              </svg>
            </span>
            <span class="step-label">{{ s.label }}</span>
            <i v-if="i < statusSteps.length - 1" class="seg" :class="{ filled: s.done || s.final }" />
          </li>
        </ol>
        <div v-if="meeting.status === 'cancelled'" class="cancelled-hint">该会议已取消，时间线不再推进</div>
      </div>
    </section>

    <div class="stat-grid">
      <div class="mc-kpi">
        <span class="mc-kpi-label">参会人数</span>
        <strong class="mc-kpi-value">{{ meeting.participants.length }}</strong>
        <span class="mc-kpi-sub">报名 {{ meeting.participants.filter(p => p.reply === 'accepted').length }} 人</span>
      </div>
      <div class="mc-kpi">
        <span class="mc-kpi-label">已签到</span>
        <strong class="mc-kpi-value">{{ meeting.signins.length }}</strong>
        <span class="mc-kpi-sub">
          签到率
          {{
            meeting.participants.length ? Math.round((meeting.signins.length / meeting.participants.length) * 100) : 0
          }}%
        </span>
      </div>
      <div class="mc-kpi">
        <span class="mc-kpi-label">议程进度</span>
        <strong class="mc-kpi-value">{{ agendaProgress }}%</strong>
        <span class="mc-kpi-sub">{{ agendaDone }}/{{ meeting.agenda.length }} 项已讨论</span>
      </div>
      <div class="mc-kpi">
        <span class="mc-kpi-label">交办任务</span>
        <strong class="mc-kpi-value">{{ meeting.tasks.length }}</strong>
        <span class="mc-kpi-sub">完成 {{ taskDone }} · 逾期 {{ overdueTasks }}</span>
      </div>
      <div class="mc-kpi">
        <span class="mc-kpi-label">会议材料</span>
        <strong class="mc-kpi-value">{{ materialCount }}</strong>
        <span class="mc-kpi-sub">纪要 / 文档 / 视频</span>
      </div>
    </div>

    <div class="tab-bar">
      <button v-for="t in tabs" :key="t" :class="{ on: tab === t }" @click="tab = t">{{ t }}</button>
    </div>

    <section v-if="tab === '总览'" class="overview-grid">
      <div class="overview-main">
        <div class="mc-panel overview-panel">
          <div class="mc-panel-head">
            <h3 class="mc-panel-title">议程进展</h3>
            <div class="head-right">
              <span class="mc-panel-extra">{{ agendaDone }}/{{ meeting.agenda.length }} 项已形成结论</span>
              <NButton v-if="editable" size="tiny" type="primary" @click="openAddAgenda">添加议题</NButton>
            </div>
          </div>
          <div class="panel-body">
            <div class="progress-track"><div class="progress-fill" :style="{ width: `${agendaProgress}%` }" /></div>
            <div v-for="a in meeting.agenda" :key="a.id" class="agenda-preview">
              <span class="agenda-index" :class="{ done: a.done }">{{ a.sort }}</span>
              <div class="agenda-text">
                <strong :class="{ muted: a.done }">{{ a.title }}</strong>
                <span class="mc-faint">{{ a.speaker }} · {{ a.dept }} · {{ a.minutes }} 分钟</span>
              </div>
              <div v-if="a.files?.length" class="agenda-preview-files">
                <a
                  v-for="f in a.files.slice(0, 2)"
                  :key="f.id"
                  :href="f.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="agenda-file-chip"
                  :title="f.name"
                >
                  <McIcon name="paperclip" :size="12" />
                  <span>{{ f.name }}</span>
                </a>
                <span v-if="a.files.length > 2" class="mc-faint">+{{ a.files.length - 2 }}</span>
              </div>
              <NTag size="tiny" :type="a.done ? 'success' : 'default'" :bordered="false">
                {{ a.done ? '已讨论' : '待讨论' }}
              </NTag>
            </div>
            <div v-if="!meeting.agenda.length" class="empty">暂无议题</div>
          </div>
        </div>

        <div class="mc-panel overview-panel">
          <div class="mc-panel-head">
            <h3 class="mc-panel-title">纪要摘要与任务</h3>
            <NButton v-if="editable" size="tiny" type="primary" @click="openSystemTask">新建会议任务</NButton>
            <span v-else class="mc-panel-extra">已归档 · 只读</span>
          </div>
          <div class="panel-body">
            <div class="minutes-box">{{ meeting.minutes || '暂无纪要内容，可在「会议材料」或执行页上传/录入。' }}</div>
            <div v-for="t in meeting.tasks.slice(0, 4)" :key="t.id" class="task-preview">
              <span class="task-dot" :class="{ done: t.status === 'done' }" />
              <span class="task-name">{{ t.title }}</span>
              <span class="mc-faint">{{ t.assignee }}</span>
              <NTag size="tiny" :type="tagType(taskStatusColor, t.status)" :bordered="false">
                {{ taskStatusLabel[t.status] }}
              </NTag>
            </div>
            <div v-if="!meeting.tasks.length" class="empty">暂无任务</div>
          </div>
        </div>
      </div>

      <aside class="overview-side">
        <div class="mc-panel side-panel">
          <div class="mc-panel-head"><h3 class="mc-panel-title">会务服务</h3></div>
          <div class="panel-body">
            <span class="mini-label">本次申请</span>
            <div class="chips">
              <NTag v-for="s in reservation?.services || []" :key="s" size="tiny" type="info" :bordered="false">
                {{ s }}
              </NTag>
              <span v-if="!reservation?.services?.length" class="mc-faint">无申请记录</span>
            </div>
            <span class="mini-label spaced">会议室可提供</span>
            <div class="chips">
              <NTag v-for="s in room?.services || []" :key="s" size="tiny" :bordered="false">{{ s }}</NTag>
              <span v-if="!room?.services?.length" class="mc-faint">未配置</span>
            </div>
            <p class="mc-faint service-note">服务目录共 {{ SERVICE_CATALOG.length }} 项，会议室按实际能力开放。</p>
          </div>
        </div>
        <div class="mc-panel side-panel">
          <div class="mc-panel-head">
            <h3 class="mc-panel-title">参与情况</h3>
            <span class="mc-panel-extra">{{ meeting.signins.length }}/{{ meeting.participants.length }}</span>
          </div>
          <div class="panel-body">
            <div v-for="p in meeting.participants.slice(0, 6)" :key="p.id" class="person-row">
              <span class="person-avatar">{{ p.name.slice(0, 1) }}</span>
              <div class="person-main">
                <strong>{{ p.name }}</strong>
                <span class="mc-faint">
                  {{ p.dept }} · {{ p.role === 'host' ? '主持' : p.role === 'recorder' ? '记录' : '参会' }}
                </span>
              </div>
              <NTag
                size="tiny"
                :type="p.reply === 'accepted' ? 'success' : p.reply === 'declined' ? 'error' : 'default'"
                :bordered="false"
              >
                {{ replyLabel[p.reply] }}
              </NTag>
            </div>
            <div v-if="!meeting.participants.length" class="empty">暂无参与人</div>
          </div>
        </div>
      </aside>
    </section>

    <section v-else-if="tab === '会议议程'" class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">议题清单</h3>
        <div class="head-right">
          <span class="mc-panel-extra">{{ agendaDone }} 项已讨论 · 进度 {{ agendaProgress }}%</span>
          <NButton v-if="editable" size="small" type="primary" @click="openAddAgenda">添加议题</NButton>
        </div>
      </div>
      <div class="progress-track full"><div class="progress-fill" :style="{ width: `${agendaProgress}%` }" /></div>
      <table class="mc-table">
        <thead>
          <tr>
            <th>序</th>
            <th>议题</th>
            <th>汇报人</th>
            <th>时长</th>
            <th>附件</th>
            <th>状态</th>
            <th>议题结论</th>
            <th v-if="editable">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in meeting.agenda" :key="a.id">
            <td>{{ a.sort }}</td>
            <td>{{ a.title }}</td>
            <td>{{ a.speaker }} · {{ a.dept }}</td>
            <td>{{ a.minutes }} 分钟</td>
            <td>
              <div v-if="a.files?.length" class="agenda-files">
                <a
                  v-for="f in a.files"
                  :key="f.id"
                  :href="f.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  :title="f.name"
                >
                  {{ f.name }}
                </a>
              </div>
              <span v-else class="mc-faint">—</span>
            </td>
            <td>
              <NTag size="small" :type="a.done ? 'success' : 'default'" :bordered="false">
                {{ a.done ? '已讨论' : '待讨论' }}
              </NTag>
            </td>
            <td class="mc-muted">{{ a.conclusion || '—' }}</td>
            <td v-if="editable" class="row-actions">
              <NButton size="tiny" quaternary @click="openEditAgenda(a)">编辑</NButton>
              <NButton size="tiny" quaternary type="error" @click="deleteAgenda(a)">删除</NButton>
            </td>
          </tr>
          <tr v-if="!meeting.agenda.length">
            <td :colspan="editable ? 8 : 7" class="empty">
              暂无议题{{ editable ? '，点击右上角「添加议题」开始编排' : '' }}
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-else-if="tab === '参与人'" class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">参会人员</h3>
        <div class="head-right">
          <span class="mc-panel-extra">
            报名 {{ meeting.participants.filter(p => p.reply !== 'pending').length }}/{{ meeting.participants.length }}
          </span>
          <NButton v-if="editable" size="small" type="primary" @click="openAddParticipant">添加参会人</NButton>
        </div>
      </div>
      <table class="mc-table">
        <thead>
          <tr>
            <th>姓名</th>
            <th>部门</th>
            <th>角色</th>
            <th>响应</th>
            <th>签到</th>
            <th v-if="editable">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in meeting.participants" :key="p.id">
            <td>{{ p.name }}</td>
            <td>{{ p.dept }}</td>
            <td>{{ p.role === 'host' ? '主持人' : p.role === 'recorder' ? '记录人' : '参会人' }}</td>
            <td>
              <NTag
                size="small"
                :type="p.reply === 'accepted' ? 'success' : p.reply === 'declined' ? 'error' : 'default'"
                :bordered="false"
              >
                {{ replyLabel[p.reply] }}
              </NTag>
            </td>
            <td>
              <span v-if="p.signin" class="signin-yes">
                <McIcon name="check" :size="13" />
                已签到
              </span>
              <span v-else class="mc-faint">—</span>
            </td>
            <td v-if="editable" class="row-actions">
              <NButton v-if="p.role !== 'host'" size="tiny" quaternary type="error" @click="deleteParticipant(p.id)">
                移除
              </NButton>
              <span v-else class="mc-faint">主持人</span>
            </td>
          </tr>
          <tr v-if="!meeting.participants.length">
            <td :colspan="editable ? 6 : 5" class="empty">
              暂无参与人{{ editable ? '，点击「添加参会人」从人员目录选择' : '' }}
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-else-if="tab === '签到'" class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">签到记录</h3>
        <div class="signin-head-right">
          <span class="mc-panel-extra">
            签到码
            <b class="signin-code">{{ signinCodeOf(meeting.id) }}</b>
            · {{ meeting.signins.length }}/{{ meeting.participants.length }} 人已签到
          </span>
          <NButton
            v-if="editable"
            size="tiny"
            type="primary"
            :disabled="Boolean(signinBlockedReason(meeting))"
            @click="openSigninBoard"
          >
            签到二维码 / 代签
          </NButton>
        </div>
      </div>
      <table class="mc-table">
        <thead>
          <tr>
            <th>姓名</th>
            <th>部门</th>
            <th>时间</th>
            <th>方式</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in meeting.signins" :key="s.id">
            <td>{{ s.name }}</td>
            <td>{{ s.dept }}</td>
            <td class="mc-mono">{{ s.time }}</td>
            <td>{{ s.type === 'qr' ? '二维码' : '手动' }}</td>
          </tr>
          <tr v-if="!meeting.signins.length"><td colspan="4" class="empty">暂无签到记录</td></tr>
        </tbody>
      </table>
    </section>

    <section v-else-if="tab === '纪要任务'" class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">会议纪要与交办任务</h3>
        <NButton v-if="editable" size="small" type="primary" @click="openSystemTask">新建会议任务</NButton>
        <span v-else class="mc-panel-extra">已归档 · 只读</span>
      </div>
      <div class="panel-body">
        <div class="section-label">纪要正文</div>
        <p class="content-text">{{ meeting.minutes || '暂无纪要内容（可在执行页录入或上传附件）' }}</p>
        <div class="minutes-files-wrap">
          <McMinutesFiles :meeting-id="meeting.id" :readonly="!editable" />
        </div>
        <div class="section-label">任务清单（{{ meeting.tasks.length }}）</div>
        <table class="mc-table">
          <thead>
            <tr>
              <th>任务</th>
              <th>负责人</th>
              <th>截止</th>
              <th>优先级</th>
              <th>状态</th>
              <th>来源</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="t in meeting.tasks" :key="t.id">
              <td>{{ t.title }}</td>
              <td>{{ personText(t.assignee, t.dept) }}</td>
              <td class="mc-mono">{{ t.due }}</td>
              <td>{{ priorityLabel[t.priority] }}</td>
              <td>
                <NTag size="small" :type="tagType(taskStatusColor, t.status)" :bordered="false">
                  {{ taskStatusLabel[t.status] }}
                </NTag>
              </td>
              <td class="mc-muted">{{ t.source }}</td>
            </tr>
            <tr v-if="!meeting.tasks.length"><td colspan="6" class="empty">暂无任务</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-else-if="tab === '会议材料'" class="mc-panel">
      <div class="panel-body">
        <McMaterialUploader :meeting-id="meeting.id" :readonly="!editable" />
      </div>
    </section>

    <section v-else class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">操作日志</h3>
        <span class="mc-panel-extra">{{ meeting.logs.length }} 条</span>
      </div>
      <table class="mc-table">
        <thead>
          <tr>
            <th>时间</th>
            <th>操作</th>
            <th>操作人</th>
            <th>详情</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in meeting.logs" :key="l.id">
            <td class="mc-mono">{{ l.time }}</td>
            <td>{{ l.action }}</td>
            <td>{{ l.operator }}</td>
            <td class="mc-muted">{{ l.detail }}</td>
          </tr>
          <tr v-if="!meeting.logs.length"><td colspan="4" class="empty">暂无日志</td></tr>
        </tbody>
      </table>
    </section>
  </McPage>

  <TaskFormDrawer
    v-model:show="showTaskDrawer"
    :preset-biz="taskBiz"
    :preset-title="`【${meeting.title}】会议任务`"
    @saved="onTaskSaved"
  />

  <!-- 议程新增 / 编辑 -->
  <NModal
    v-model:show="showAgendaModal"
    preset="card"
    :title="editingAgendaId ? '编辑议题' : '添加议题'"
    style="width: 520px; max-width: 94vw"
    :mask-closable="false"
  >
    <div class="mc-modal agenda-form">
      <label class="field">
        <span>
          议题标题
          <i>*</i>
        </span>
        <NInput v-model:value="agendaForm.title" size="small" placeholder="如：Q4 路线图方案讲解" />
      </label>
      <div class="field-grid">
        <label class="field">
          <span>汇报人</span>
          <McUserPicker :model-value="agendaForm.speaker" placeholder="选择汇报人" @pick="onAgendaSpeakerPicked" />
        </label>
        <label class="field">
          <span>所属部门</span>
          <NInput v-model:value="agendaForm.dept" size="small" />
        </label>
      </div>
      <label class="field">
        <span>时长（分钟）</span>
        <NInputNumber v-model:value="agendaForm.minutes" size="small" :min="1" :max="600" style="width: 100%" />
      </label>
      <label class="field">
        <span>议题结论</span>
        <NInput
          v-model:value="agendaForm.conclusion"
          type="textarea"
          :rows="3"
          placeholder="会议讨论后形成的结论（可后补）"
        />
      </label>
      <div class="field">
        <span>议题附件</span>
        <McFilePicker
          :files="agendaForm.files"
          :editable="editable"
          label="上传议题附件"
          @add="addAgendaFile"
          @remove="removeAgendaFile"
        />
      </div>
    </div>
    <template #footer>
      <div class="modal-foot">
        <NButton size="small" @click="showAgendaModal = false">取消</NButton>
        <NButton size="small" type="primary" @click="submitAgenda">
          {{ editingAgendaId ? '保存修改' : '添加议题' }}
        </NButton>
      </div>
    </template>
  </NModal>

  <!-- 参与人添加 -->
  <NModal v-model:show="showParticipantModal" preset="card" title="添加参会人" style="width: 460px; max-width: 94vw">
    <div class="mc-modal">
      <McUserPicker v-model="participantSel" multiple placeholder="选择参会人员（可多选）" />
      <p class="mc-faint pick-note">已入列人员不重复显示；主持人角色不可移除。</p>
    </div>
    <template #footer>
      <div class="modal-foot">
        <NButton size="small" @click="showParticipantModal = false">取消</NButton>
        <NButton size="small" type="primary" :disabled="!participantSel.length" @click="submitParticipants">
          确认添加
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261218：统一页内纵向节奏 —— 直接子区块（头图/指标/页签/内容）间距全部交给 .mc-body 的 gap:16px，
   组件自身不再叠加 margin，卡片之间也用 16px，避免出现 28/30/12 混排 */
.minutes-files-wrap {
  margin: 4px 0 14px;
}
.meeting-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 16px;
  padding: 18px 20px;
  border: 1px solid var(--mc-border-soft);
  border-radius: var(--mc-radius);
  background: linear-gradient(120deg, var(--mc-primary-softer), var(--mc-surface) 60%);
}
.hero-top {
  display: flex;
  align-items: center;
  gap: 10px;
}
.mono {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.hero-title {
  margin: 10px 0 12px;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.2px;
}
.hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  font-size: 12px;
  color: var(--mc-muted);
}
.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.signin-yes {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgb(var(--success-color));
}
.hero-content {
  margin: 14px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--mc-border-soft);
  font-size: 12px;
  line-height: 1.75;
  color: var(--mc-text);
}
.hero-side {
  padding-left: 16px;
  border-left: 1px solid var(--mc-border-soft);
}
.side-label,
.mini-label {
  font-size: 11px;
  color: var(--mc-muted);
}
.side-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.side-progress {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--mc-primary);
  font-variant-numeric: tabular-nums;
}
.side-progress.cancelled {
  color: var(--mc-error);
}
.stepper {
  display: flex;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
.stepper-item {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* 节点之间的连线：默认淡，走完的一段填主色 */
.seg {
  position: absolute;
  top: 7px;
  left: 50%;
  z-index: 1;
  width: 100%;
  height: 2px;
  border-radius: 1px;
  background: var(--mc-border);
  transition: background 0.25s;
}
.seg.filled {
  background: var(--mc-primary);
}
.node {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--mc-border);
  border-radius: 50%;
  background: var(--mc-surface);
  transition:
    background 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
}
.node svg {
  width: 10px;
  height: 10px;
  fill: none;
  /* 勾固定白色：主色底上深浅主题都清晰 */
  stroke: #fff;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.stepper-item.done .node {
  border-color: var(--mc-primary);
  background: var(--mc-primary);
}
.stepper-item.active .node {
  border-color: var(--mc-primary);
  background: var(--mc-primary);
  animation: step-pulse 2.2s ease-out infinite;
}
.stepper-item.final .node {
  border-color: var(--mc-primary);
  background: var(--mc-primary);
}
.stepper-item.active .node::after {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fff;
}
@keyframes step-pulse {
  0% {
    box-shadow: 0 0 0 0 var(--mc-primary-soft);
  }
  70% {
    box-shadow: 0 0 0 6px transparent;
  }
  100% {
    box-shadow: 0 0 0 0 transparent;
  }
}
.step-label {
  font-size: 10.5px;
  line-height: 1.2;
  color: var(--mc-faint);
  white-space: nowrap;
  transition: color 0.25s;
}
.stepper-item.done .step-label {
  color: var(--mc-muted);
}
.stepper-item.active .step-label {
  color: var(--mc-primary);
  font-weight: 600;
}
.stepper-item.final .step-label {
  color: var(--mc-primary);
  font-weight: 600;
}
.cancelled-hint {
  margin-top: 16px;
  font-size: 11px;
  color: var(--mc-error);
}
.stat-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px 12px;
}
.tab-bar {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--mc-border);
  overflow-x: auto;
}
.tab-bar button {
  padding: 8px 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--mc-muted);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.tab-bar button.on {
  color: var(--mc-primary);
  border-bottom-color: var(--mc-primary);
  font-weight: 600;
}
.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 16px;
}
.overview-main,
.overview-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.panel-body {
  padding: 14px 16px 16px;
}
.progress-track {
  height: 6px;
  border-radius: 3px;
  background: var(--mc-hover);
  overflow: hidden;
}
.progress-track.full {
  margin: 14px 16px 0;
}
.progress-fill {
  height: 100%;
  border-radius: 3px;
  background: var(--mc-primary);
  transition: width 0.3s ease;
}
.agenda-preview {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--mc-border-soft);
  font-size: 12px;
}
.agenda-preview:last-child {
  border-bottom: 0;
}
.agenda-index {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  display: grid;
  place-items: center;
  border-radius: 6px;
  background: var(--mc-hover);
  color: var(--mc-muted);
  font-size: 11px;
}
.agenda-index.done {
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
}
.agenda-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.agenda-text strong {
  font-weight: 500;
}
.agenda-text strong.muted {
  color: var(--mc-muted);
  text-decoration: line-through;
}
.agenda-text span {
  font-size: 10px;
}
.minutes-box {
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--mc-hover);
  font-size: 12px;
  line-height: 1.7;
  color: var(--mc-text);
}
.task-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 0;
  border-bottom: 1px solid var(--mc-border-soft);
  font-size: 12px;
}
.task-preview:last-child {
  border-bottom: 0;
}
.task-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--mc-warning);
}
.task-dot.done {
  background: var(--mc-success);
}
.task-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
  min-height: 20px;
}
.mini-label.spaced {
  display: block;
  margin-top: 14px;
}
.service-note {
  margin: 12px 0 0;
  font-size: 11px;
}
.person-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--mc-border-soft);
  font-size: 12px;
}
.person-row:last-child {
  border-bottom: 0;
}
.person-avatar {
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
  font-size: 11px;
}
.person-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.person-main strong {
  font-weight: 500;
}
.person-main span {
  font-size: 10px;
}
.section-label {
  margin: 18px 0 8px;
  padding-left: 8px;
  border-left: 3px solid var(--mc-primary);
  font-size: 13px;
  font-weight: 600;
}
.content-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
}
.empty {
  padding: 22px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
.signin-head-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.signin-code {
  color: var(--mc-primary);
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
}
.head-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.row-actions {
  white-space: nowrap;
}
.row-actions :deep(.n-button) {
  margin-right: 2px;
}
/* NModal 挂到 body，主题别名在弹层内重新挂载 */
.mc-modal {
  --mc-primary: rgb(var(--primary-color));
  --mc-primary-soft: rgb(var(--primary-color) / 0.12);
  --mc-surface: rgb(var(--container-bg-color));
  --mc-text: rgb(var(--base-text-color));
  --mc-muted: rgb(var(--base-text-color) / 0.72);
  --mc-faint: rgb(var(--base-text-color) / 0.42);
  --mc-border: rgb(var(--base-text-color) / 0.12);
  --mc-border-soft: rgb(var(--base-text-color) / 0.08);
  --mc-hover: rgb(var(--base-text-color) / 0.045);
}
.agenda-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.agenda-files {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.agenda-files a {
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--mc-primary);
  text-decoration: none;
}
.agenda-files a:hover {
  text-decoration: underline;
}
.agenda-preview-files {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
}
.agenda-file-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 150px;
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--mc-primary-softer);
  color: var(--mc-primary);
  font-size: 11px;
  text-decoration: none;
}
.agenda-file-chip span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agenda-file-chip:hover {
  background: var(--mc-primary-soft);
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--mc-muted);
  min-width: 0;
}
.field i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.pick-note {
  margin: 10px 0 0;
  font-size: 11px;
}
@media (max-width: 1100px) {
  .meeting-hero,
  .overview-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .hero-side {
    padding-left: 0;
    padding-top: 14px;
    border-left: 0;
    border-top: 1px solid var(--mc-border-soft);
  }
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
