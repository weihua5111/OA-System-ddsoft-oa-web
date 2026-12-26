<script setup lang="ts">
// 20261218-chenweihua：会议管理（列表/卡片/日历三视图 + 状态筛选 + 发布/取消/新建）。
// 依赖：demo/store、demo/data、demo/theme、McPage。被依赖：路由 meeting-center_meeting。
// 约束：状态流转只调 store.changeStatus；搜索关键字可来自顶栏 query；新建会议时可一并编排议程与参会人。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDatePicker, NInput, NInputNumber, NModal, NSelect, NTag, NTimePicker } from 'naive-ui';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';
import McIcon from './components/McIcon.vue';
import McFilePicker from './components/McFilePicker.vue';
import McPage from './components/McPage.vue';
import McUserPicker from './components/McUserPicker.vue';
import { TODAY, people } from './demo/data';
import { addMeetingMaterial, changeStatus, db, pushToast, saveMeeting } from './demo/source';
import { type TagType, meetingStatusColor, meetingStatusLabel } from './demo/theme';
import type { Agenda, Meeting, MeetingFile, Participant } from './demo/types';

defineOptions({ name: 'MeetingCenterMeeting' });

const route = useRoute();
const router = useRouter();

const mode = ref<'list' | 'card' | 'calendar'>('list');
const keyword = ref((route.query.keyword as string) || '');
const statusFilter = ref<string | null>(null);
// 首屏只挂载前 30 条，真实数据上千条时避免一次渲染整表；筛选或视图变化回到起点。
const visibleCount = ref(30);
const showAdd = ref(false);

const statusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '进行中', value: 'ongoing' },
  { label: '已完成', value: 'completed' },
  { label: '已归档', value: 'archived' },
  { label: '已取消', value: 'cancelled' }
];

const filtered = computed(() =>
  db.meetings
    .filter(m => {
      if (keyword.value && !`${m.title}${m.code}${m.host}`.includes(keyword.value)) return false;
      if (statusFilter.value && m.status !== statusFilter.value) return false;
      return true;
    })
    .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
);

// 筛选关键字、状态或视图切换后重置可见条数，避免新结果承接旧的加载位置。
watch([keyword, statusFilter, mode], () => {
  visibleCount.value = 30;
});

const form = ref({
  title: '',
  type: '例会',
  date: TODAY,
  start: '09:00',
  end: '10:00',
  roomId: '',
  host: '',
  content: ''
});

/** 会议时长展示：按开始/结束时间实时计算 */
const durationText = computed(() => {
  const toMin = (t: string): number => {
    const [h, m] = t.split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : Number.NaN;
  };
  const diff = toMin(form.value.end) - toMin(form.value.start);
  if (!Number.isFinite(diff) || diff <= 0) return '—';
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return [h ? `${h} 小时` : '', m ? `${m} 分钟` : ''].filter(Boolean).join(' ') || '—';
});
/** 新建时的参会人（姓名多选，主持人会自动并入名单） */
const participantsSel = ref<string[]>([]);

/** 新建时的议程草稿行 */
interface AgendaDraft {
  key: number;
  title: string;
  speaker: string;
  dept: string;
  minutes: number | null;
  files: MeetingFile[];
}
const agendaDrafts = ref<AgendaDraft[]>([]);
let draftSeq = 0;

function newAgendaDraft(): AgendaDraft {
  draftSeq += 1;
  return { key: draftSeq, title: '', speaker: '', dept: '', minutes: 15, files: [] };
}
/** 新建时的会议级附件（选择即上传，保存后登记为会议材料） */
const attachmentFiles = ref<MeetingFile[]>([]);

function addAgendaFile(row: AgendaDraft, file: MeetingFile): void {
  row.files.push(file);
}
function removeAgendaFile(row: AgendaDraft, id: string): void {
  row.files = row.files.filter(f => f.id !== id);
}
function removeAttachment(id: string): void {
  attachmentFiles.value = attachmentFiles.value.filter(f => f.id !== id);
}
function addAgendaRow(): void {
  agendaDrafts.value.push(newAgendaDraft());
}
function removeAgendaRow(key: number): void {
  agendaDrafts.value = agendaDrafts.value.filter(a => a.key !== key);
}
function onDraftSpeakerPicked(row: AgendaDraft, users: { name: string; dept?: string }[]): void {
  const u = users[0];
  row.speaker = u?.name || '';
  const p = u?.dept ? u : people.find(x => x.name === row.speaker);
  if (p?.dept) row.dept = p.dept;
}

function openAdd(): void {
  form.value = {
    title: '',
    type: '例会',
    date: TODAY,
    start: '09:00',
    end: '10:00',
    roomId: db.rooms.find(r => r.status === 'enabled')?.id || '',
    host: '',
    content: ''
  };
  participantsSel.value = [];
  agendaDrafts.value = [newAgendaDraft()];
  attachmentFiles.value = [];
  showAdd.value = true;
}

async function submit(): Promise<void> {
  if (!form.value.title.trim()) {
    pushToast('warning', '请填写会议标题');
    return;
  }
  if (!form.value.host.trim()) {
    pushToast('warning', '请选择主持人');
    return;
  }
  if (form.value.start >= form.value.end) {
    pushToast('warning', '结束时间必须晚于开始时间');
    return;
  }
  // 议程：忽略标题为空的行，按填写顺序编号，附件随议题一起落库
  const agenda: Agenda[] = agendaDrafts.value
    .filter(a => a.title.trim())
    .map((a, i) => ({
      id: `a${Math.random().toString(36).slice(2, 8)}`,
      sort: i + 1,
      title: a.title.trim(),
      speaker: (a.speaker || form.value.host).trim(),
      dept: a.dept.trim(),
      minutes: Math.max(1, Number(a.minutes) || 15),
      conclusion: '',
      done: false,
      files: a.files.length ? [...a.files] : undefined
    }));
  // 参会人：主持人自动入列（role=host），其余勾选人员为成员
  const names = new Set<string>([form.value.host.trim(), ...participantsSel.value].filter(Boolean));
  const participants: Participant[] = [...names].map(name => {
    const p = people.find(x => x.name === name);
    return {
      id: `p${Math.random().toString(36).slice(2, 8)}`,
      name,
      dept: p?.dept || '—',
      role: name === form.value.host.trim() ? 'host' : 'member',
      reply: 'pending',
      signin: false
    };
  });
  const created = await saveMeeting({
    payload: {
      ...form.value,
      title: form.value.title.trim(),
      agenda,
      participants
    }
  });
  // 会议级附件登记为会议材料（会议材料页签可查看/下载），议程附件已随议题落库
  await Promise.all(
    attachmentFiles.value.map(f =>
      addMeetingMaterial({
        meetingId: created.id,
        name: f.name,
        category: /\.(mp4|mov|avi|mkv|webm|m4v|wmv)$/i.test(f.name) ? 'video' : 'document',
        role: 'publisher',
        uploader: form.value.host,
        size: f.size,
        url: f.url,
        fileType: f.fileType
      })
    )
  );
  showAdd.value = false;
  router.push(`/meeting-center/detail/${created.id}`);
}

function goDetail(id: string): void {
  router.push(`/meeting-center/detail/${id}`);
}

async function doPublish(m: Meeting): Promise<void> {
  await changeStatus(m.id, 'published', '发布会议');
}
async function doCancel(m: Meeting): Promise<void> {
  await changeStatus(m.id, 'cancelled', '取消会议');
}
async function doStart(m: Meeting): Promise<void> {
  await changeStatus(m.id, 'ongoing', '开始会议');
}

const calendarDays = computed(() => {
  const map = new Map<string, Meeting[]>();
  filtered.value.slice(0, visibleCount.value).forEach(m => {
    const list = map.get(m.date) || [];
    list.push(m);
    map.set(m.date, list);
  });
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
});

function tagType(map: Record<string, TagType>, key: string): TagType {
  return map[key] || 'default';
}

/** 页面动作桥（W0-09）：按 id/code/title 定位会议 */
function findMeetingRow(args: Record<string, unknown>): Meeting {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  const code = typeof args.code === 'string' ? args.code.trim() : '';
  const title = typeof args.title === 'string' ? args.title.trim() : '';
  const target = db.meetings.find(
    m => (id && m.id === id) || (code && m.code === code) || (title && m.title === title)
  );
  if (!target) throw new Error('未找到该会议，请用 id / code / title 指明目标会议');
  return target;
}

useAiPageBridge({
  context: () => ({
    page: '会议管理',
    mode: mode.value,
    keyword: keyword.value,
    statusFilter: statusFilter.value || 'ALL',
    total: filtered.value.length
  }),
  actions: [
    {
      code: 'meeting.filter',
      name: '筛选会议',
      description:
        '按关键词与状态筛选会议列表，参数：{"keyword":"标题/编号/主持人关键词"}，{"status":"draft|published|ongoing|completed|archived|cancelled"}，留空表示清除',
      confirmText: '确认调整会议筛选条件？',
      run: args => {
        if (typeof args.keyword === 'string') keyword.value = args.keyword.trim();
        if (typeof args.status === 'string') {
          const status = args.status.trim();
          if (status && !statusOptions.some(opt => opt.value === status)) {
            throw new Error(
              `不支持的会议状态：${args.status}，可选值 ${statusOptions.map(opt => opt.value).join('/')}`
            );
          }
          statusFilter.value = status || null;
        }
        return `已筛选：关键词=${keyword.value || '全部'}，状态=${statusFilter.value || '全部'}，命中 ${filtered.value.length} 场`;
      }
    },
    {
      code: 'meeting.switch_view',
      name: '切换会议视图',
      description: '切换会议列表视图，参数：{"mode":"list|card|calendar"}（列表/卡片/日历）',
      confirmText: '确认切换会议视图？',
      run: args => {
        const next = typeof args.mode === 'string' ? args.mode.trim() : '';
        if (!['list', 'card', 'calendar'].includes(next)) {
          throw new Error(`不支持的视图：${next || '(空)'}，可选值 list/card/calendar`);
        }
        mode.value = next as 'list' | 'card' | 'calendar';
        return `已切换到「${next}」视图`;
      }
    },
    {
      code: 'meeting.create',
      name: '打开新建会议',
      description: '打开新建会议（草稿）表单弹层，参数：{}',
      confirmText: '确认打开新建会议表单？',
      run: () => {
        openAdd();
        return '已打开新建会议表单';
      }
    },
    {
      code: 'meeting.publish',
      name: '发布会议',
      description: '把草稿状态的会议发布，参数：{"id":"会议ID"} 或 {"code":"会议编号"} 或 {"title":"会议标题"}',
      confirmText: '发布后会议室占用与参会人通知将生效，确认发布？',
      run: async args => {
        const target = findMeetingRow(args);
        if (target.status !== 'draft') throw new Error('仅草稿状态的会议可以发布');
        await doPublish(target);
        return `已发布会议「${target.title}」`;
      }
    },
    {
      code: 'meeting.start',
      name: '开始会议',
      description: '把已发布状态的会议置为进行中，参数：{"id":"会议ID"} 或 {"code":"会议编号"} 或 {"title":"会议标题"}',
      confirmText: '确认开始该会议？',
      run: async args => {
        const target = findMeetingRow(args);
        if (target.status !== 'published') throw new Error('仅已发布状态的会议可以开始');
        await doStart(target);
        return `已开始会议「${target.title}」`;
      }
    },
    {
      code: 'meeting.cancel',
      name: '取消会议',
      description:
        '取消会议（影响他人日程与会议室占用），参数：{"id":"会议ID"} 或 {"code":"会议编号"} 或 {"title":"会议标题"}',
      confirmText: '取消会议将影响参会人日程与会议室占用，确认取消？',
      run: async args => {
        const target = findMeetingRow(args);
        if (target.status === 'cancelled' || target.status === 'archived') {
          throw new Error('该会议已取消或已归档，不能取消');
        }
        await doCancel(target);
        return `已取消会议「${target.title}」`;
      }
    },
    {
      code: 'meeting.open_detail',
      name: '查看会议详情',
      description: '跳转到会议详情页，参数：{"id":"会议ID"} 或 {"code":"会议编号"} 或 {"title":"会议标题"}',
      confirmText: '确认打开该会议详情页？',
      run: args => {
        const target = findMeetingRow(args);
        goDetail(target.id);
        return `已打开会议「${target.title}」详情页`;
      }
    }
  ]
});
</script>

<template>
  <McPage title="会议管理" desc="会议全生命周期：草稿 → 发布 → 执行 → 完成 → 归档；取消为旁路状态">
    <template #nav>
      <div class="view-switch">
        <button :class="{ on: mode === 'list' }" @click="mode = 'list'">列表</button>
        <button :class="{ on: mode === 'card' }" @click="mode = 'card'">卡片</button>
        <button :class="{ on: mode === 'calendar' }" @click="mode = 'calendar'">日历</button>
      </div>
    </template>
    <template #actions>
      <NButton size="small" type="primary" @click="openAdd">新建会议</NButton>
    </template>

    <section class="mc-panel">
      <div class="filter-bar">
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="搜索标题 / 编号 / 主持人"
          clearable
          style="width: 240px"
        />
        <NSelect
          v-model:value="statusFilter"
          size="small"
          placeholder="全部状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
        />
        <span class="mc-faint filter-count">共 {{ filtered.length }} 场</span>
      </div>

      <div v-if="mode === 'list'" class="view-body">
        <table class="mc-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>会议标题</th>
              <th>时间</th>
              <th>会议室</th>
              <th>主持人</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in filtered.slice(0, visibleCount)" :key="m.id">
              <td class="mc-mono mc-faint">{{ m.code }}</td>
              <td>
                <span class="mc-link" @click="goDetail(m.id)">{{ m.title }}</span>
              </td>
              <td class="mc-mono">{{ m.date }} {{ m.start }}-{{ m.end }}</td>
              <td>{{ db.rooms.find(r => r.id === m.roomId)?.name || '待定' }}</td>
              <td>{{ m.host }}</td>
              <td>
                <NTag size="small" :type="tagType(meetingStatusColor, m.status)" :bordered="false">
                  {{ meetingStatusLabel[m.status] }}
                </NTag>
              </td>
              <td class="actions">
                <NButton v-if="m.status === 'draft'" size="tiny" quaternary type="primary" @click="doPublish(m)">
                  发布
                </NButton>
                <NButton v-if="m.status === 'published'" size="tiny" quaternary type="success" @click="doStart(m)">
                  开始
                </NButton>
                <NButton
                  v-if="m.status !== 'cancelled' && m.status !== 'archived'"
                  size="tiny"
                  quaternary
                  type="error"
                  @click="doCancel(m)"
                >
                  取消
                </NButton>
                <NButton size="tiny" quaternary @click="goDetail(m.id)">详情</NButton>
              </td>
            </tr>
            <tr v-if="!filtered.length"><td colspan="7" class="empty">无匹配会议</td></tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="mode === 'card'" class="card-grid view-body">
        <div v-for="m in filtered.slice(0, visibleCount)" :key="m.id" class="meeting-card" @click="goDetail(m.id)">
          <div class="card-head">
            <NTag
              size="small"
              :bordered="false"
              :type="m.type === '评审' ? 'info' : m.type === '培训' ? 'warning' : 'default'"
            >
              {{ m.type }}
            </NTag>
            <NTag size="small" :type="tagType(meetingStatusColor, m.status)" :bordered="false">
              {{ meetingStatusLabel[m.status] }}
            </NTag>
          </div>
          <h4>{{ m.title }}</h4>
          <div class="card-meta">
            <div>
              <McIcon name="clock" :size="16" />
              {{ m.date }} {{ m.start }}-{{ m.end }}
            </div>
            <div>
              <McIcon name="pin" :size="16" />
              {{ db.rooms.find(r => r.id === m.roomId)?.name || '待定' }}
            </div>
            <div>
              <McIcon name="user" :size="16" />
              {{ m.host }} · {{ m.participants.length }} 人 · {{ m.agenda.length }} 项议题
            </div>
          </div>
        </div>
        <div v-if="!filtered.length" class="empty">无匹配会议</div>
      </div>

      <div v-else class="calendar-view view-body">
        <div v-for="[date, list] in calendarDays" :key="date" class="cal-day">
          <div class="cal-date">{{ date }}</div>
          <div class="cal-items">
            <div v-for="m in list" :key="m.id" class="cal-item" @click="goDetail(m.id)">
              <span class="cal-time">{{ m.start }}</span>
              <span class="cal-title">{{ m.title }}</span>
              <NTag size="tiny" :type="tagType(meetingStatusColor, m.status)" :bordered="false">
                {{ meetingStatusLabel[m.status] }}
              </NTag>
            </div>
          </div>
        </div>
        <div v-if="!calendarDays.length" class="empty">无匹配会议</div>
      </div>

      <button v-if="visibleCount < filtered.length" class="mc-load-more" @click="visibleCount += 30">
        加载更多（还有 {{ filtered.length - visibleCount }} 条）
      </button>
    </section>

    <NModal
      v-model:show="showAdd"
      preset="card"
      title="新建会议（草稿）"
      style="width: 780px; max-width: 94vw"
      :mask-closable="false"
    >
      <div class="mc-modal add-body">
        <div class="form-section-title">基本信息</div>
        <div class="form-grid">
          <label class="field span2">
            <span>
              会议标题
              <i>*</i>
            </span>
            <NInput v-model:value="form.title" size="small" placeholder="输入会议标题" />
          </label>
          <label class="field">
            <span>类型</span>
            <NSelect
              v-model:value="form.type"
              size="small"
              :options="['例会', '评审', '培训', '协调', '决策'].map(v => ({ label: v, value: v }))"
            />
          </label>
          <label class="field">
            <span>主持人</span>
            <McUserPicker v-model="form.host" placeholder="选择主持人" />
          </label>
          <label class="field">
            <span>日期</span>
            <NDatePicker
              v-model:formatted-value="form.date"
              value-format="yyyy-MM-dd"
              type="date"
              size="small"
              :clearable="false"
              style="width: 100%"
            />
          </label>
          <label class="field">
            <span>会议室</span>
            <NSelect
              v-model:value="form.roomId"
              size="small"
              :options="
                db.rooms
                  .filter(r => r.status === 'enabled')
                  .map(r => ({ label: `${r.name}（${r.capacity}人）`, value: r.id }))
              "
            />
          </label>
          <label class="field">
            <span>开始</span>
            <NTimePicker
              v-model:formatted-value="form.start"
              value-format="HH:mm"
              format="HH:mm"
              size="small"
              :clearable="false"
              :actions="['now', 'confirm']"
              style="width: 100%"
            />
          </label>
          <label class="field">
            <span>结束</span>
            <NTimePicker
              v-model:formatted-value="form.end"
              value-format="HH:mm"
              format="HH:mm"
              size="small"
              :clearable="false"
              :actions="['now', 'confirm']"
              style="width: 100%"
            />
          </label>
          <div class="field">
            <span>会议时长</span>
            <div class="duration-box">{{ durationText }}</div>
          </div>
          <div class="field span3">
            <span>会议内容</span>
            <NInput
              v-model:value="form.content"
              size="small"
              type="textarea"
              :rows="2"
              placeholder="会议背景、目标与说明"
            />
          </div>
          <div class="field span3">
            <span>会议附件</span>
            <McFilePicker
              :files="attachmentFiles"
              label="上传会议附件"
              @add="f => attachmentFiles.push(f)"
              @remove="removeAttachment"
            />
            <span class="field-hint">会前资料、汇报材料等；保存后归入「会议材料」页签，可随时下载</span>
          </div>
        </div>

        <div class="form-section-title">
          <span>参会人</span>
          <em>主持人自动入列，其余可多选</em>
        </div>
        <McUserPicker v-model="participantsSel" multiple placeholder="选择参会人员（可多选）" />

        <div class="form-section-title">
          <span>会议议程</span>
          <em>可先留空，创建后仍可在会议详情继续添加</em>
          <NButton size="tiny" type="primary" secondary @click="addAgendaRow">+ 添加议题</NButton>
        </div>
        <div class="agenda-draft-list">
          <div v-for="(row, i) in agendaDrafts" :key="row.key" class="agenda-draft">
            <span class="draft-index">{{ i + 1 }}</span>
            <NInput
              v-model:value="row.title"
              size="small"
              class="draft-title"
              placeholder="议题标题，如：Q3 目标回顾与数据复盘"
            />
            <McUserPicker
              :model-value="row.speaker"
              class="draft-speaker"
              placeholder="汇报人"
              @pick="users => onDraftSpeakerPicked(row, users)"
            />
            <NInputNumber
              v-model:value="row.minutes"
              size="small"
              class="draft-minutes"
              :min="1"
              :max="600"
              placeholder="分钟"
            />
            <button class="draft-remove" title="移除议题" @click="removeAgendaRow(row.key)">×</button>
            <McFilePicker
              :files="row.files"
              class="draft-files"
              label="议题附件"
              @add="f => addAgendaFile(row, f)"
              @remove="id => removeAgendaFile(row, id)"
            />
          </div>
          <div v-if="!agendaDrafts.length" class="draft-empty">暂无议题，点击「添加议题」开始编排</div>
        </div>
      </div>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="showAdd = false">取消</NButton>
          <NButton size="small" type="primary" @click="submit">保存草稿</NButton>
        </div>
      </template>
    </NModal>
  </McPage>
</template>

<style scoped>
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
.view-switch {
  display: flex;
  gap: 2px;
  padding: 3px;
  border-style: solid;
  border-color: #000000;
  border-width: 0px;
  border-radius: 6px;
  background-color: transparent;
}
.view-switch button {
  padding: 4px 14px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.view-switch button.on {
  background: var(--mc-surface);
  color: var(--mc-primary);
  font-weight: 500;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
}
.filter-count {
  margin-left: auto;
  font-size: 12px;
}
.view-body {
  padding: 0 16px 16px;
}
.actions {
  white-space: nowrap;
}
.actions :deep(.n-button) {
  margin-right: 4px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
.mc-load-more {
  display: block;
  margin: 0 auto 16px;
  padding: 6px 14px;
  border: 1px solid var(--mc-border);
  border-radius: 6px;
  background: var(--mc-surface);
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.mc-load-more:hover {
  border-color: var(--mc-primary);
  color: var(--mc-primary);
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.meeting-card {
  padding: 14px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.15s;
}
.meeting-card:hover {
  border-color: var(--mc-primary);
}
.card-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.meeting-card h4 {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
}
.card-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--mc-muted);
}
.card-meta > div {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.calendar-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cal-day {
  display: flex;
  gap: 16px;
}
.cal-date {
  flex: 0 0 100px;
  padding-top: 8px;
  font-size: 12px;
  color: var(--mc-muted);
}
.cal-items {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cal-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 6px;
  cursor: pointer;
}
.cal-time {
  flex: 0 0 44px;
  font-size: 12px;
  color: var(--mc-primary);
  font-family: ui-monospace, monospace;
}
.cal-title {
  flex: 1;
  font-size: 13px;
}
.add-body {
  max-height: 72vh;
  overflow-y: auto;
  padding-right: 4px;
}
.form-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 10px;
  padding-left: 8px;
  border-left: 3px solid var(--mc-primary);
  font-size: 13px;
  font-weight: 600;
  color: var(--mc-text);
}
.form-section-title:not(:first-child) {
  margin-top: 16px;
}
.form-section-title em {
  flex: 1;
  font-style: normal;
  font-weight: 400;
  font-size: 11px;
  color: var(--mc-faint);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 14px;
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
.field-hint {
  font-size: 11px;
  color: var(--mc-faint);
}
.span2 {
  grid-column: span 2;
}
.span3 {
  grid-column: 1 / -1;
}
.duration-box {
  height: 30px;
  padding: 0 10px;
  display: flex;
  align-items: center;
  border: 1px dashed var(--mc-border);
  border-radius: 6px;
  background: var(--mc-hover);
  color: var(--mc-text);
  font-size: 12px;
}
.agenda-draft-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.agenda-draft {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 8px;
  background: var(--mc-hover);
}
.draft-index {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  display: grid;
  place-items: center;
  border-radius: 6px;
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
  font-size: 11px;
  font-weight: 600;
}
.draft-title {
  flex: 1;
  min-width: 0;
}
.draft-speaker {
  width: 128px;
  flex: 0 0 128px;
}
.draft-minutes {
  width: 92px;
  flex: 0 0 92px;
}
.draft-files {
  flex: 1 1 100%;
  padding-left: 30px;
}
.draft-remove {
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--mc-faint);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.draft-remove:hover {
  color: var(--mc-error, rgb(var(--error-color)));
  background: rgb(var(--error-color) / 0.1);
}
.draft-empty {
  padding: 14px;
  border: 1px dashed var(--mc-border);
  border-radius: 8px;
  text-align: center;
  font-size: 12px;
  color: var(--mc-faint);
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}
@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .span2 {
    grid-column: 1 / -1;
  }
}
@media (max-width: 620px) {
  .agenda-draft {
    flex-wrap: wrap;
  }
  .draft-title {
    flex: 1 1 calc(100% - 40px);
  }
}
</style>
