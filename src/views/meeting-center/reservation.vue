<script setup lang="ts">
// 20261218-chenweihua：会议室预定与占用（日历时间轴 + 冲突检测 + 新增/取消预定）。
// 依赖：demo/store（findConflicts/roomAvailable/saveReservation）、demo/theme、McPage。
// 被依赖：路由 meeting-center_reservation。
// 约束：冲突与开放时段判定只调 store，页面不复制规则；半开区间，首尾相接不算冲突。
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NDatePicker, NInput, NModal, NSelect, NTag, NTimePicker } from 'naive-ui';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';
import McPage from './components/McPage.vue';
import McStatCard from './components/McStatCard.vue';
import McUserPicker from './components/McUserPicker.vue';
import { CURRENT_USER, SERVICE_CATALOG, TODAY } from './demo/data';
import {
  cancelReservation,
  checkConflictsAsync,
  db,
  findConflicts,
  pushToast,
  roomAvailable,
  saveReservation
} from './demo/source';
import { palette, reservationStatusLabel } from './demo/theme';
import type { MeetingRoom, Reservation, RoomStatus } from './demo/types';

defineOptions({ name: 'MeetingCenterReservation' });

const viewDate = ref(TODAY);
const keyword = ref('');
// 预定明细首屏只挂载前 30 条，真实数据上千条时避免一次渲染整表；切换日期回到起点。
const visibleCount = ref(30);
const showForm = ref(false);
const hovered = ref<string | null>(null);

const HOURS = 14;
const BEGIN_HOUR = 8;
const slots = Array.from({ length: HOURS }, (_, i) => String(BEGIN_HOUR + i).padStart(2, '0'));

/** 当前时间线（仅当天显示），每 30 秒刷新一次；离开页面时释放定时器，避免后台空转 */
const now = ref(new Date());
const nowTimer = window.setInterval(() => {
  now.value = new Date();
}, 30000);
onBeforeUnmount(() => {
  window.clearInterval(nowTimer);
});

const nowLeft = computed(() => {
  const h = now.value.getHours();
  const m = now.value.getMinutes();
  const mins = h * 60 + m - BEGIN_HOUR * 60;
  if (mins < 0 || mins > HOURS * 60) return -1;
  return (mins / (HOURS * 60)) * 100;
});
const nowText = computed(() => now.value.toTimeString().slice(0, 5));
const isToday = computed(() => viewDate.value === TODAY);

const dateReservations = computed(() =>
  db.reservations.filter(v => v.date === viewDate.value && v.status !== 'cancelled' && v.status !== 'released')
);

// 切换日期即换了明细集合，重置可见条数，避免新日期承接旧日期的加载位置。
watch(viewDate, () => {
  visibleCount.value = 30;
});

/** 当日占用概览 */
const occupancy = computed(() => {
  const enabled = db.rooms.filter(r => r.status === 'enabled');
  const usedRooms = new Set(dateReservations.value.map(v => v.roomId));
  const hours = dateReservations.value.reduce((sum, v) => {
    const [sh, sm] = v.start.split(':').map(Number);
    const [eh, em] = v.end.split(':').map(Number);
    return sum + (eh * 60 + em - sh * 60 - sm) / 60;
  }, 0);
  return {
    total: enabled.length,
    used: usedRooms.size,
    free: enabled.length - usedRooms.size,
    hours: Math.round(hours * 10) / 10
  };
});

const rooms = computed(() =>
  db.rooms
    .filter(r => {
      if (keyword.value && !`${r.name}${r.building}`.includes(keyword.value)) return false;
      return true;
    })
    .sort((a, b) => a.sort - b.sort)
);

function resForRoom(roomId: string): Reservation[] {
  return dateReservations.value.filter(v => v.roomId === roomId);
}

function pos(res: Reservation): { left: number; width: number } {
  const [sh, sm] = res.start.split(':').map(Number);
  const [eh, em] = res.end.split(':').map(Number);
  const start = sh * 60 + sm - BEGIN_HOUR * 60;
  const end = eh * 60 + em - BEGIN_HOUR * 60;
  return {
    left: Math.max(0, (start / (HOURS * 60)) * 100),
    width: Math.max(1.5, ((end - start) / (HOURS * 60)) * 100)
  };
}

const form = ref({
  roomId: '',
  date: TODAY,
  start: '09:00',
  end: '10:00',
  title: '',
  owner: CURRENT_USER.name,
  dept: CURRENT_USER.dept,
  services: [] as string[]
});
const formError = ref('');

/** 'HH:mm' → 分钟数 */
function toMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}
function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * 可预定时段：从当前时刻（含 15 分钟缓冲）起，落在会议室开放日与开放时段内，向前最多找 14 天。
 * 新建弹层用它做默认值，保证打开就是「未来、合法」的时段，不会一进弹层就报错。
 */
function suggestSlot(room: MeetingRoom | undefined, from: string): { date: string; start: string; end: string } | null {
  const begin = toMin(room?.openBegin || '08:00');
  const end = toMin(room?.openEnd || '20:00');
  const nowD = new Date();
  const todayIso = isoOf(nowD);
  const cursor = new Date(`${from > todayIso ? from : todayIso}T00:00:00`);
  for (let i = 0; i < 14; i += 1) {
    const iso = isoOf(cursor);
    const need = iso === todayIso ? Math.ceil((nowD.getHours() * 60 + nowD.getMinutes() + 15) / 30) * 30 : begin;
    const startMin = Math.max(begin, need);
    const dayOk = !room || !room.openDays.length || room.openDays.includes(cursor.getDay());
    if (startMin + 30 <= end && dayOk) {
      return { date: iso, start: hhmm(startMin), end: hhmm(Math.min(startMin + 60, end)) };
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return null;
}

/** 日期选择器：今天之前一律不可选 */
function disablePastDate(ts: number): boolean {
  const today0 = new Date();
  today0.setHours(0, 0, 0, 0);
  return ts < today0.getTime();
}

/* ---------- 时间轴选时段：悬停 1 小时预览、按住拖拽选范围（30 分钟吸附），松开即带入新建弹层 ---------- */

interface SlotRange {
  roomId: string;
  startMin: number;
  endMin: number;
}

const SNAP_MIN = 30;
const DAY_BEGIN = BEGIN_HOUR * 60;
const DAY_END = (BEGIN_HOUR + HOURS) * 60;

/** 悬停预览（单击默认 1 小时） */
const hoverSel = ref<SlotRange | null>(null);
/** 拖拽中的选区 */
const dragSel = ref<SlotRange | null>(null);
/** 松开有效选择后的确认闪光，动画结束即清 */
const flashSel = ref<SlotRange | null>(null);
const dragging = ref(false);
let dragAnchor = 0;
let dragDownX = 0;
let dragMoved = false;
let flashTimer: number | undefined;

/** 指针横坐标 → 时间轴分钟数（08:00 起，14 小时） */
function rawMinuteOf(e: PointerEvent, el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  const ratio = rect.width ? Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) : 0;
  return DAY_BEGIN + ratio * HOURS * 60;
}

/** 向下吸附到 30 分钟刻度并夹在时间轴范围内 */
function snapFloor(min: number): number {
  const v = Math.floor(min / SNAP_MIN) * SNAP_MIN;
  return Math.min(DAY_END - SNAP_MIN, Math.max(DAY_BEGIN, v));
}

/** 按锚点与当前指针位置算出选区：单击=1 小时；拖拽按方向取整，至少 30 分钟 */
function buildRange(anchor: number, rawCur: number, isClick: boolean): { startMin: number; endMin: number } {
  if (isClick) {
    const startMin = Math.min(anchor, DAY_END - 60);
    return { startMin, endMin: startMin + 60 };
  }
  const cur = rawCur >= anchor ? Math.ceil(rawCur / SNAP_MIN) * SNAP_MIN : Math.floor(rawCur / SNAP_MIN) * SNAP_MIN;
  const clamped = Math.min(DAY_END, Math.max(DAY_BEGIN, cur));
  let startMin = Math.min(anchor, clamped);
  let endMin = Math.max(anchor, clamped);
  if (endMin - startMin < SNAP_MIN) {
    endMin = startMin + SNAP_MIN;
    if (endMin > DAY_END) {
      endMin = DAY_END;
      startMin = DAY_END - SNAP_MIN;
    }
  }
  return { startMin, endMin };
}

/** 选区是否可直接预定：不可用时返回原因（拖拽时实时标红提示） */
function issueOf(sel: SlotRange | null): string | null {
  if (!sel) return null;
  const room = db.rooms.find(r => r.id === sel.roomId);
  if (!room) return '会议室不存在';
  const start = hhmm(sel.startMin);
  const end = hhmm(sel.endMin);
  const openErr = roomAvailable(room, viewDate.value, start, end);
  if (openErr) return openErr;
  const hit = findConflicts({ roomId: sel.roomId, date: viewDate.value, start, end });
  return hit.length ? `与「${hit[0].title}」${hit[0].start}-${hit[0].end} 冲突` : null;
}

const dragIssue = computed(() => issueOf(dragSel.value));
const hoverIssue = computed(() => issueOf(hoverSel.value));

function onTrackDown(e: PointerEvent, room: MeetingRoom): void {
  if (e.button !== 0) return;
  if ((e.target as HTMLElement).closest('.res-block')) return;
  if (room.status !== 'enabled') {
    pushToast('warning', `「${room.name}」${room.status === 'maintenance' ? '维护中' : '已停用'}，暂不可预定`);
    return;
  }
  const el = e.currentTarget as HTMLElement;
  const raw = rawMinuteOf(e, el);
  dragAnchor = snapFloor(raw);
  dragDownX = e.clientX;
  dragMoved = false;
  dragging.value = true;
  hoverSel.value = null;
  dragSel.value = { roomId: room.id, ...buildRange(dragAnchor, raw, true) };
  try {
    el.setPointerCapture?.(e.pointerId);
  } catch {
    // 合成事件或已释放的 pointerId 无法捕获，不影响拖选逻辑
  }
  e.preventDefault();
}

function onTrackMove(e: PointerEvent, room: MeetingRoom): void {
  const el = e.currentTarget as HTMLElement;
  if (dragging.value) {
    if (Math.abs(e.clientX - dragDownX) > 4) dragMoved = true;
    dragSel.value = { roomId: room.id, ...buildRange(dragAnchor, rawMinuteOf(e, el), !dragMoved) };
    return;
  }
  // 悬停在已有预定块上时不叠加预览，避免两层色块打架
  if ((e.target as HTMLElement).closest('.res-block') || room.status !== 'enabled') {
    hoverSel.value = null;
    return;
  }
  const startMin = Math.min(snapFloor(rawMinuteOf(e, el)), DAY_END - 60);
  hoverSel.value = { roomId: room.id, startMin, endMin: startMin + 60 };
}

function cancelDrag(): void {
  dragging.value = false;
  dragSel.value = null;
}

function onTrackUp(e: PointerEvent, room: MeetingRoom): void {
  if (!dragging.value) return;
  const el = e.currentTarget as HTMLElement;
  const sel: SlotRange = { roomId: room.id, ...buildRange(dragAnchor, rawMinuteOf(e, el), !dragMoved) };
  cancelDrag();
  // 20261218：选区不可预定（非开放日/超出开放时段、已过去、冲突、维护/停用）只提示原因，不弹出新建
  const issue = issueOf(sel);
  if (issue) {
    pushToast('warning', issue);
    return;
  }
  window.clearTimeout(flashTimer);
  flashSel.value = sel;
  flashTimer = window.setTimeout(() => {
    flashSel.value = null;
  }, 460);
  openAdd(room.id, { start: hhmm(sel.startMin), end: hhmm(sel.endMin) });
}

function onTrackLeave(): void {
  if (!dragging.value) hoverSel.value = null;
}

function selStyle(sel: SlotRange | null): Record<string, string> {
  if (!sel) return {};
  const left = ((sel.startMin - DAY_BEGIN) / (HOURS * 60)) * 100;
  const width = ((sel.endMin - sel.startMin) / (HOURS * 60)) * 100;
  return { left: `${left}%`, width: `${width}%` };
}

/** 选区时间气泡的水平位置：夹在轨道中段，避免贴近两侧溢出 */
function tipStyle(sel: SlotRange | null): Record<string, string> {
  if (!sel) return {};
  const center = (((sel.startMin + sel.endMin) / 2 - DAY_BEGIN) / (HOURS * 60)) * 100;
  return { left: `${Math.min(76, Math.max(24, center))}%` };
}

function rangeText(sel: SlotRange | null): string {
  if (!sel) return '';
  const mins = sel.endMin - sel.startMin;
  const hours = mins / 60;
  const dur = Number.isInteger(hours) ? `${hours} 小时` : `${Math.round(hours * 10) / 10} 小时`;
  return `${hhmm(sel.startMin)} – ${hhmm(sel.endMin)} · ${dur}`;
}

/**
 * 打开新建预定弹层：带入选中的时段（来自时间轴单击/拖选），不从时间轴进入时用 suggestSlot 兜底
 */
function openAdd(roomId?: string, slot?: { start: string; end: string }): void {
  const id = roomId || rooms.value[0]?.id || '';
  const picked = slot
    ? { date: viewDate.value, ...slot }
    : suggestSlot(
        db.rooms.find(r => r.id === id),
        viewDate.value
      ) || { date: viewDate.value, start: '09:00', end: '10:00' };
  form.value = {
    roomId: id,
    date: picked.date,
    start: picked.start,
    end: picked.end,
    title: '',
    owner: CURRENT_USER.name,
    dept: CURRENT_USER.dept,
    services: []
  };
  formError.value = '';
  showForm.value = true;
}

function onOwnerPicked(users: { name: string; dept?: string }[]): void {
  const u = users[0];
  form.value.dept = u?.dept || CURRENT_USER.dept;
}

function toggleService(key: string): void {
  const i = form.value.services.indexOf(key);
  if (i >= 0) form.value.services.splice(i, 1);
  else form.value.services.push(key);
}

async function submit(): Promise<void> {
  const room = db.rooms.find(r => r.id === form.value.roomId);
  const openError = room ? roomAvailable(room, form.value.date, form.value.start, form.value.end) : '请选择会议室';
  if (openError) {
    formError.value = openError;
    return;
  }
  let conflict: Array<{ title: string; start: string; end: string }>;
  try {
    conflict = await checkConflictsAsync({
      roomId: form.value.roomId,
      date: form.value.date,
      start: form.value.start,
      end: form.value.end
    });
  } catch {
    // 后端预检失败不按「无冲突」放行，避免误判；save() 的行锁内复查仍是最终兜底。
    formError.value = '冲突预检失败，请稍后重试';
    return;
  }
  if (conflict.length) {
    formError.value = `时段冲突：${conflict[0].title}（${conflict[0].start}-${conflict[0].end}）`;
    return;
  }
  if (!form.value.title.trim()) {
    formError.value = '请填写会议主题';
    return;
  }
  const ok = await saveReservation({
    payload: {
      roomId: form.value.roomId,
      date: form.value.date,
      start: form.value.start,
      end: form.value.end,
      title: form.value.title,
      owner: form.value.owner,
      ownerId: CURRENT_USER.id,
      dept: form.value.dept || CURRENT_USER.dept,
      services: [...form.value.services],
      source: 'direct',
      status: 'confirmed'
    }
  });
  if (ok) showForm.value = false;
}

async function cancel(id: string): Promise<void> {
  await cancelReservation(id);
}

function blockColor(v: Reservation): string {
  if (v.status === 'checked_in') return 'var(--mc-success)';
  if (v.status === 'completed') return 'var(--mc-faint)';
  return v.source === 'meeting' ? 'var(--mc-chart-2)' : 'var(--mc-primary)';
}

function blockDetail(v: Reservation): string {
  return `${v.title}｜${v.start}-${v.end}｜${v.owner}｜${reservationStatusLabel[v.status]}`;
}

/** 可预定空档：按该会议室自身开放日/开放时段计算连续空档（今天从当前时刻+15 分钟起算）；非开放日、维护、停用给出原因 */
function freeSlots(room: MeetingRoom): string {
  if (room.status === 'maintenance') return '维护中，暂停预定';
  if (room.status === 'disabled') return '已停用';
  const day = new Date(`${viewDate.value}T00:00:00`).getDay();
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  if (!room.openDays.includes(day)) return `${week[day]}不开放`;
  const begin = toMin(room.openBegin);
  const end = toMin(room.openEnd);
  let cursor = begin;
  if (isToday.value) {
    const n = now.value;
    cursor = Math.max(begin, Math.ceil((n.getHours() * 60 + n.getMinutes() + 15) / 30) * 30);
    if (cursor >= end) return '今日已无可预定空档';
  }
  const busy = dateReservations.value
    .filter(v => v.roomId === room.id)
    .map(v => [toMin(v.start), toMin(v.end)] as const)
    .sort((a, b) => a[0] - b[0]);
  const gaps: string[] = [];
  for (const [s, e] of busy) {
    if (s > cursor) gaps.push(`${hhmm(cursor)}-${hhmm(Math.min(s, end))}`);
    cursor = Math.max(cursor, e);
    if (cursor >= end) break;
  }
  if (cursor < end) gaps.push(`${hhmm(cursor)}-${hhmm(end)}`);
  return gaps.length ? gaps.slice(0, 2).join('、') : '无整段空档';
}

const roomStatusColor: Record<RoomStatus, string> = {
  enabled: palette.green,
  disabled: palette.red,
  maintenance: palette.amber
};

/** 页面动作桥（W0-09）：按预定 ID 定位预定记录 */
function findReservationRow(args: Record<string, unknown>): Reservation {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  const target = db.reservations.find(v => id && v.id === id);
  if (!target) throw new Error('未找到该预定记录，请用 id 指明预定');
  return target;
}

useAiPageBridge({
  context: () => ({
    page: '会议室预定与占用',
    viewDate: viewDate.value,
    keyword: keyword.value,
    reservationCount: dateReservations.value.length,
    occupancy: occupancy.value
  }),
  actions: [
    {
      code: 'room_booking.filter',
      name: '筛选会议室与日期',
      description:
        '切换查看日期与会议室筛选关键词，参数：{"date":"YYYY-MM-DD"}，{"keyword":"会议室名称/楼栋关键词"}，留空表示保持',
      confirmText: '确认切换预定查看日期/筛选条件？',
      run: args => {
        if (typeof args.date === 'string') {
          const date = args.date.trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('日期格式应为 YYYY-MM-DD');
          const picked = new Date(`${date}T00:00:00`);
          if (Number.isNaN(picked.getTime())) throw new Error(`无效日期：${date}`);
          if (date < isoOf(new Date())) throw new Error('不能选择今天之前的日期');
          viewDate.value = date;
        }
        if (typeof args.keyword === 'string') keyword.value = args.keyword.trim();
        return `当前查看 ${viewDate.value}，会议室关键词=${keyword.value || '全部'}，当日有效预定 ${dateReservations.value.length} 笔`;
      }
    },
    {
      code: 'room_booking.open_add',
      name: '打开新建预定',
      description: '打开新建预定弹层，参数：{"roomId":"会议室ID"} 可选，{"start":"HH:mm","end":"HH:mm"} 可选',
      confirmText: '确认打开新建预定弹层？',
      run: args => {
        const roomId = typeof args.roomId === 'string' ? args.roomId.trim() : '';
        if (roomId && !db.rooms.some(r => r.id === roomId)) throw new Error(`未找到会议室：${roomId}`);
        const start = typeof args.start === 'string' ? args.start.trim() : '';
        const end = typeof args.end === 'string' ? args.end.trim() : '';
        openAdd(roomId || undefined, start && end ? { start, end } : undefined);
        return `已打开新建预定弹层（${form.value.roomId || '未选择会议室'}，${form.value.date} ${form.value.start}-${form.value.end}）`;
      }
    },
    {
      code: 'room_booking.submit',
      name: '提交会议预定',
      description:
        '按真实预定校验（开放时段/冲突检测）提交会议室预定，参数：{"title":"会议主题"}，{"roomId":"会议室ID"} 可选，{"start":"HH:mm","end":"HH:mm"} 可选，{"date":"YYYY-MM-DD"} 可选，{"owner":"使用人"} 可选，{"dept":"使用部门"} 可选',
      confirmText: '提交后将占用该会议室时段，确认提交预定？',
      run: async args => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) throw new Error('会议主题不能为空');
        const roomId = typeof args.roomId === 'string' ? args.roomId.trim() : '';
        if (roomId && !db.rooms.some(r => r.id === roomId)) throw new Error(`未找到会议室：${roomId}`);
        const start = typeof args.start === 'string' ? args.start.trim() : '';
        const end = typeof args.end === 'string' ? args.end.trim() : '';
        openAdd(roomId || undefined, start && end ? { start, end } : undefined);
        if (typeof args.date === 'string' && args.date.trim()) form.value.date = args.date.trim();
        if (typeof args.owner === 'string' && args.owner.trim()) form.value.owner = args.owner.trim();
        if (typeof args.dept === 'string' && args.dept.trim()) form.value.dept = args.dept.trim();
        form.value.title = title;
        await submit();
        if (showForm.value) throw new Error(formError.value || '预定提交失败，请查看页面提示');
        return `已提交预定「${title}」（${form.value.roomId}，${form.value.date} ${form.value.start}-${form.value.end}）`;
      }
    },
    {
      code: 'room_booking.cancel',
      name: '取消会议室预定',
      description: '取消已确认状态的预定，参数：{"id":"预定ID"}',
      confirmText: '取消后将释放该会议室时段，确认取消预定？',
      run: async args => {
        const target = findReservationRow(args);
        if (target.status !== 'confirmed') throw new Error('仅「已确认」状态的预定可以取消');
        await cancel(target.id);
        return `已取消预定「${target.title}」`;
      }
    }
  ]
});
</script>

<template>
  <McPage title="预定与占用" desc="同一会议室同一时段只允许一个有效预定；首尾相接（如 10:00 结束、10:00 开始）不算冲突">
    <template #actions>
      <NButton size="small" type="primary" @click="openAdd()">新建预定</NButton>
    </template>

    <div class="occ-grid">
      <McStatCard
        icon="room"
        tone="primary"
        label="可用会议室"
        :value="occupancy.total"
        :sub="`当日已占用 ${occupancy.used} 间`"
      />
      <McStatCard icon="door" tone="success" label="当前空闲" :value="occupancy.free" sub="可立即预定" />
      <McStatCard icon="calendar" tone="info" label="有效预定" :value="dateReservations.length" sub="笔占用记录" />
      <McStatCard icon="clock" tone="warning" label="占用时长" :value="occupancy.hours" sub="小时合计" />
    </div>

    <section class="mc-panel">
      <div class="filter-bar">
        <NDatePicker
          v-model:formatted-value="viewDate"
          value-format="yyyy-MM-dd"
          type="date"
          size="small"
          :clearable="false"
          class="f-date"
        />
        <NInput v-model:value="keyword" size="small" placeholder="筛选会议室" clearable class="f-key" />
        <span class="legend">
          <span class="legend-item">
            <i class="lg-meeting" />
            关联会议
          </span>
          <span class="legend-item">
            <i class="lg-direct" />
            直接预定
          </span>
          <span class="legend-item">
            <i class="lg-checkin" />
            已签到
          </span>
          <span v-if="isToday && nowLeft >= 0" class="legend-item">
            <i class="now-ico" />
            当前 {{ nowText }}
          </span>
        </span>
      </div>

      <div class="timeline-wrap">
        <div class="timeline-head">
          <div class="room-col-head">会议室</div>
          <div class="hours-head">
            <span
              v-for="h in slots"
              :key="h"
              class="hour-label"
              :style="{ left: `${((Number(h) - BEGIN_HOUR) / HOURS) * 100}%` }"
            >
              {{ h }}
            </span>
          </div>
          <div class="free-head">可预定空档</div>
        </div>

        <div v-for="r in rooms" :key="r.id" class="timeline-row" :class="{ dim: r.status !== 'enabled' }">
          <div class="room-col">
            <span class="room-dot" :style="{ background: roomStatusColor[r.status] }" />
            <div class="room-meta">
              <span class="room-name">{{ r.name }}</span>
              <span class="room-sub mc-faint">
                {{ r.building }} · {{ r.capacity }}人 · {{ r.devices[0] || '无设备' }}
              </span>
            </div>
          </div>
          <div
            class="track"
            :class="{ disabled: r.status !== 'enabled', picking: dragging && dragSel?.roomId === r.id }"
            @pointerdown="onTrackDown($event, r)"
            @pointermove="onTrackMove($event, r)"
            @pointerup="onTrackUp($event, r)"
            @pointercancel="cancelDrag"
            @pointerleave="onTrackLeave"
          >
            <div
              v-for="v in resForRoom(r.id)"
              :key="v.id"
              class="res-block"
              :class="{ hovered: hovered === v.id, past: v.status === 'completed' }"
              :style="{ left: `${pos(v).left}%`, width: `${pos(v).width}%`, '--block': blockColor(v) }"
              @mouseenter="hovered = v.id"
              @mouseleave="hovered = null"
            >
              <span class="res-title">{{ v.title }}</span>
              <span v-if="pos(v).width > 9" class="res-time">{{ v.start }}</span>
              <div v-if="hovered === v.id" class="res-pop">{{ blockDetail(v) }}</div>
            </div>
            <!-- 悬停预览：默认 1 小时，落在冲突/过去/非开放时段时实时标红并给出原因 -->
            <div
              v-if="hoverSel && hoverSel.roomId === r.id && !dragging"
              class="hover-ghost"
              :class="{ invalid: hoverIssue }"
              :style="selStyle(hoverSel)"
            >
              <span class="ghost-tip" :style="tipStyle(hoverSel)">{{ hoverIssue || rangeText(hoverSel) }}</span>
            </div>
            <!-- 拖拽选区：流光高亮 + 实时时间/时长气泡；松开即带入新建预定 -->
            <div
              v-if="dragSel && dragSel.roomId === r.id"
              class="drag-ghost"
              :class="{ invalid: dragIssue }"
              :style="selStyle(dragSel)"
            >
              <span class="ghost-tip" :style="tipStyle(dragSel)">{{ dragIssue || rangeText(dragSel) }}</span>
            </div>
            <!-- 松开确认闪光 -->
            <div v-if="flashSel && flashSel.roomId === r.id" class="flash-ghost" :style="selStyle(flashSel)" />
            <div
              v-if="isToday && nowLeft > 0"
              class="past-zone"
              :style="{ width: `${nowLeft}%` }"
              title="已过去的时段不可预定"
            />
            <div v-if="isToday && nowLeft >= 0" class="now-line" :style="{ left: `${nowLeft}%` }"><i /></div>
          </div>
          <div class="free-col" :title="`可预定空档：${freeSlots(r)}`">{{ freeSlots(r) }}</div>
        </div>
        <div v-if="!rooms.length" class="empty">无匹配会议室</div>
      </div>
      <div class="hint-bar mc-faint">
        提示：在时间轴上单击空档即可新建预定（默认 1 小时）；按住左右拖动可框选任意 30
        分钟粒度的时段，松开鼠标立即弹出新建预定并带入所选时间；若选区处于过去、冲突或非开放时段会实时标红并提示原因，松开后不会弹出新建
      </div>
    </section>

    <section class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">{{ viewDate }} 预定明细</h3>
        <span class="mc-panel-extra">{{ dateReservations.length }} 笔有效占用</span>
      </div>
      <table class="mc-table">
        <thead>
          <tr>
            <th>主题</th>
            <th>会议室</th>
            <th>时段</th>
            <th>预定人 / 部门</th>
            <th>会务服务</th>
            <th>来源</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="v in dateReservations.slice(0, visibleCount)" :key="v.id">
            <td>{{ v.title }}</td>
            <td>{{ db.rooms.find(r => r.id === v.roomId)?.name }}</td>
            <td class="mc-mono">{{ v.start }}-{{ v.end }}</td>
            <td>
              {{ v.owner }}
              <span class="mc-faint">· {{ v.dept }}</span>
            </td>
            <td class="mc-muted">{{ v.services.length ? v.services.join('、') : '无' }}</td>
            <td>{{ v.source === 'meeting' ? '关联会议' : '直接预定' }}</td>
            <td>
              <NTag size="small" :bordered="false">{{ reservationStatusLabel[v.status] }}</NTag>
            </td>
            <td>
              <NButton v-if="v.status === 'confirmed'" size="tiny" quaternary type="error" @click="cancel(v.id)">
                取消
              </NButton>
              <span v-else class="mc-faint">—</span>
            </td>
          </tr>
          <tr v-if="!dateReservations.length"><td colspan="8" class="empty">当日暂无预定</td></tr>
        </tbody>
      </table>

      <button v-if="visibleCount < dateReservations.length" class="mc-load-more" @click="visibleCount += 30">
        加载更多（还有 {{ dateReservations.length - visibleCount }} 条）
      </button>
    </section>

    <NModal v-model:show="showForm" preset="card" title="新建会议室预定" style="width: 520px; max-width: 92vw">
      <div class="form-grid">
        <label class="field span2">
          <span>会议室</span>
          <NSelect
            v-model:value="form.roomId"
            size="small"
            :options="rooms.map(r => ({ label: `${r.name}（${r.capacity}人）`, value: r.id }))"
          />
        </label>
        <label class="field span2">
          <span>主题</span>
          <NInput v-model:value="form.title" size="small" placeholder="会议或占用事由" />
        </label>
        <label class="field span2">
          <span>日期</span>
          <NDatePicker
            v-model:formatted-value="form.date"
            value-format="yyyy-MM-dd"
            type="date"
            size="small"
            :clearable="false"
            :is-date-disabled="disablePastDate"
            class="w-full"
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
            class="w-full"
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
            class="w-full"
          />
        </label>
        <label class="field span2">
          <span>预定人</span>
          <McUserPicker v-model="form.owner" placeholder="选择预定人" @pick="onOwnerPicked" />
        </label>
        <div class="field span2">
          <span>会务服务需求（该会议室支持的服务可在详情页查看）</span>
          <div class="service-chips">
            <button
              v-for="s in SERVICE_CATALOG"
              :key="s"
              class="service-chip"
              :class="{ on: form.services.includes(s) }"
              @click="toggleService(s)"
            >
              {{ s }}
            </button>
          </div>
        </div>
      </div>
      <div v-if="formError" class="form-error">{{ formError }}</div>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="showForm = false">取消</NButton>
          <NButton size="small" type="primary" @click="submit">提交预定</NButton>
        </div>
      </template>
    </NModal>
  </McPage>
</template>

<style scoped>
.f-date {
  width: 150px;
}
.f-key {
  width: 180px;
}
.w-full {
  width: 100%;
}
.occ-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  flex-wrap: wrap;
}
.hint-bar {
  padding: 8px 16px 14px;
  font-size: 11px;
}
@media (max-width: 1100px) {
  .occ-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.legend {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-left: auto;
  flex-wrap: wrap;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--mc-muted);
}
.legend-item i {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}
.legend-item .now-ico {
  width: 2px;
  height: 12px;
  border-radius: 0;
  background: var(--mc-error);
}
.legend-item .lg-meeting {
  background: var(--mc-chart-2);
}
.legend-item .lg-direct {
  background: var(--mc-primary);
}
.legend-item .lg-checkin {
  background: var(--mc-success);
}
.timeline-wrap {
  padding: 0 16px 16px;
  overflow-x: auto;
}
.timeline-head,
.timeline-row {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr) 150px;
  min-width: 940px;
}
.timeline-head {
  height: 34px;
  align-items: center;
  background: var(--mc-hover);
  border: 1px solid var(--mc-border-soft);
  border-bottom: 1px solid var(--mc-border);
  border-radius: var(--mc-radius) var(--mc-radius) 0 0;
}
.room-col-head {
  padding-left: 14px;
  font-size: 11px;
  font-weight: 600;
  color: var(--mc-muted);
}
.free-head {
  padding-left: 10px;
  font-size: 11px;
  color: var(--mc-faint);
}
.hours-head {
  position: relative;
  height: 34px;
}
.hour-label {
  position: absolute;
  top: 9px;
  font-size: 10px;
  color: var(--mc-faint);
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%);
}
.hour-label::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 17px;
  width: 1px;
  height: 6px;
  background: var(--mc-border);
}
.timeline-row {
  min-height: 62px;
  align-items: stretch;
  background: var(--mc-surface);
  border: 1px solid var(--mc-border-soft);
  border-top: 0;
  transition:
    background 0.18s ease,
    box-shadow 0.18s ease;
}
.timeline-row:last-of-type {
  border-radius: 0 0 var(--mc-radius) var(--mc-radius);
}
.timeline-row:hover {
  background: var(--mc-hover);
  box-shadow: inset 3px 0 0 var(--mc-primary-soft);
}
.timeline-row.dim {
  opacity: 0.48;
}
.room-col {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  border-right: 1px solid var(--mc-border-soft);
  min-width: 0;
}
.room-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 auto;
  box-shadow: 0 0 0 3px var(--mc-hover);
}
.room-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.room-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--mc-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.room-sub {
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.track {
  position: relative;
  min-height: 62px;
  background-image: repeating-linear-gradient(
    to right,
    var(--mc-border-soft) 0,
    var(--mc-border-soft) 1px,
    transparent 1px,
    transparent calc(100% / 14)
  );
  cursor: crosshair;
  touch-action: pan-y;
  user-select: none;
}
.track.disabled {
  cursor: not-allowed;
}
.track.picking {
  cursor: ew-resize;
}
.track::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 55%, var(--mc-primary-softer));
  opacity: 0.35;
  pointer-events: none;
}
/* 选中时段：悬停 1 小时预览 / 拖拽选区 / 松开确认闪光 */
.hover-ghost,
.drag-ghost,
.flash-ghost {
  position: absolute;
  z-index: 3;
  border-radius: 6px;
  pointer-events: none;
}
.hover-ghost {
  top: 15px;
  height: 32px;
  border: 1px dashed color-mix(in srgb, var(--mc-primary) 60%, transparent);
  background: color-mix(in srgb, var(--mc-primary) 9%, transparent);
  transition:
    left 0.09s ease-out,
    width 0.09s ease-out;
}
.drag-ghost {
  top: 9px;
  height: 44px;
  border: 1px solid var(--mc-primary);
  background-image: linear-gradient(
    100deg,
    color-mix(in srgb, var(--mc-primary) 20%, transparent) 32%,
    color-mix(in srgb, var(--mc-primary) 46%, transparent) 50%,
    color-mix(in srgb, var(--mc-primary) 20%, transparent) 68%
  );
  background-size: 220% 100%;
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--mc-primary) 14%, transparent),
    0 8px 18px color-mix(in srgb, var(--mc-primary) 24%, transparent);
  animation: ghost-sweep 1.1s linear infinite;
}
.flash-ghost {
  top: 9px;
  height: 44px;
  border: 1px solid var(--mc-primary);
  background: color-mix(in srgb, var(--mc-primary) 30%, transparent);
  transform-origin: center;
  animation: ghost-pop 0.46s ease-out forwards;
}
.hover-ghost.invalid,
.drag-ghost.invalid {
  border-color: var(--mc-error);
  background: color-mix(in srgb, var(--mc-error) 12%, transparent);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--mc-error) 10%, transparent);
  animation: none;
}
.ghost-tip {
  position: absolute;
  top: 50%;
  z-index: 12;
  padding: 2px 9px;
  border-radius: 999px;
  transform: translate(-50%, -50%);
  background: var(--mc-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.6;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 4px 12px rgb(var(--base-text-color) / 0.22);
}
.hover-ghost .ghost-tip {
  background: var(--mc-surface);
  color: var(--mc-primary);
  border: 1px solid color-mix(in srgb, var(--mc-primary) 45%, transparent);
  box-shadow: 0 4px 12px rgb(var(--base-text-color) / 0.1);
}
.hover-ghost.invalid .ghost-tip,
.drag-ghost.invalid .ghost-tip {
  background: var(--mc-error);
  color: #fff;
  border-color: transparent;
}
@keyframes ghost-sweep {
  from {
    background-position: 130% 0;
  }
  to {
    background-position: -130% 0;
  }
}
@keyframes ghost-pop {
  0% {
    opacity: 0.92;
    transform: scaleY(1) scaleX(1);
  }
  100% {
    opacity: 0;
    transform: scaleY(1.28) scaleX(1.04);
  }
}
@media (prefers-reduced-motion: reduce) {
  .drag-ghost,
  .flash-ghost {
    animation: none;
  }
}
.res-block {
  position: absolute;
  top: 15px;
  height: 32px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--mc-primary-soft);
  background: color-mix(in srgb, var(--block) 16%, var(--mc-surface));
  border: 1px solid color-mix(in srgb, var(--block) 32%, transparent);
  border-left: 3px solid var(--block);
  color: var(--mc-text);
  font-size: 11px;
  overflow: hidden;
  white-space: nowrap;
  cursor: default;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    filter 0.18s ease;
}
.res-block::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(120deg, transparent, color-mix(in srgb, var(--block) 18%, transparent));
  pointer-events: none;
}
.res-block:hover,
.res-block.hovered {
  z-index: 6;
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgb(var(--base-text-color) / 0.16);
  filter: saturate(1.12);
}
.res-block.past {
  opacity: 0.52;
  filter: grayscale(0.35);
}
.res-title {
  position: relative;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1 1 auto;
  font-weight: 500;
}
.res-time {
  position: relative;
  flex: 0 0 auto;
  font-size: 10px;
  color: var(--mc-muted);
  font-variant-numeric: tabular-nums;
}
.res-pop {
  position: absolute;
  left: 0;
  top: calc(100% + 8px);
  min-width: 190px;
  max-width: 300px;
  padding: 8px 10px;
  border-radius: var(--mc-radius);
  background: var(--mc-surface);
  border: 1px solid var(--mc-border);
  box-shadow: 0 10px 28px rgb(var(--base-text-color) / 0.18);
  color: var(--mc-text);
  font-size: 11px;
  white-space: normal;
  line-height: 1.6;
  z-index: 20;
}
.now-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 0;
  border-left: 2px dashed var(--mc-error);
  z-index: 8;
  pointer-events: none;
}
/* 今天已过去的时段：斜纹遮罩，视觉上明确不可预定 */
.past-zone {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  pointer-events: none;
  background-image: repeating-linear-gradient(135deg, var(--mc-border-soft) 0 1px, transparent 1px 7px);
  background-color: var(--mc-hover);
}
.now-line i {
  position: absolute;
  top: -4px;
  left: -5px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--mc-error);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--mc-error) 20%, transparent);
}
.free-col {
  display: flex;
  align-items: center;
  padding: 0 10px;
  border-left: 1px solid var(--mc-border-soft);
  font-size: 10px;
  color: var(--mc-muted);
  line-height: 1.6;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--mc-muted);
}
.span2 {
  grid-column: 1 / -1;
}
.form-error {
  margin-top: 12px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgb(var(--error-color) / 0.08);
  color: var(--mc-error);
  font-size: 12px;
}
.service-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.service-chip {
  padding: 4px 10px;
  border: 1px solid var(--mc-border);
  border-radius: 14px;
  background: transparent;
  color: var(--mc-muted);
  font-size: 11px;
  cursor: pointer;
}
.service-chip.on {
  border-color: var(--mc-primary);
  color: var(--mc-primary);
  background: var(--mc-primary-soft);
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}
</style>
