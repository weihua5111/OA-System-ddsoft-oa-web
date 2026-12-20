<script setup lang="ts">
// 20261218-chenweihua：会议室详情（3D/平面图图库 + 会务服务 + 本周/下周占用）。
// 依赖：demo/store、demo/data、demo/theme、McPage、McRoomForm。被依赖：路由 meeting-center_room_detail。
// 约束：非本人占用仅展示标题、使用部门、使用人、时间；不暴露会议详情入口与服务需求。
//       详情页只读展示图库，图片/平面图维护统一在「编辑会议室」弹层（McRoomForm）；所有颜色使用系统主题变量。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NPopconfirm, NTag } from 'naive-ui';
import McPage from './components/McPage.vue';
import McIcon from './components/McIcon.vue';
import McRoomTour from './components/McRoomTour.vue';
import McRoomForm from './components/McRoomForm.vue';
import { CURRENT_USER, SERVICE_CATALOG, TODAY } from './demo/data';
import { db, removeRoom } from './demo/source';
import { type TagType, reservationStatusLabel, roomStatusLabel } from './demo/theme';
import type { Reservation } from './demo/types';

const props = defineProps<{ id: string }>();

defineOptions({ name: 'MeetingCenterRoomDetail' });

const router = useRouter();
const route = useRoute();

const showTour = ref(false);
/** 从会议室卡片「3D 看房」深链进入时自动打开沉浸模式 */
watch(
  () => route.query.tour,
  tour => {
    if (tour === '1') {
      showTour.value = true;
      router.replace({ query: {} });
    }
  },
  { immediate: true }
);

const room = computed(() => db.rooms.find(r => r.id === props.id) || db.rooms[0]);
const statusType: Record<string, TagType> = {
  enabled: 'success',
  disabled: 'default',
  maintenance: 'warning'
};

const images = computed(() => room.value.images);
const activeImage = ref(0);
watch(
  () => props.id,
  () => {
    activeImage.value = 0;
  }
);
const currentImage = computed(() => images.value[Math.min(activeImage.value, Math.max(0, images.value.length - 1))]);

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 本周一为基准，生成 [本周, 下周] 的周一~周日共 14 天；每天都展示，无占用显示空态 */
const weeks = computed(() => {
  const base = new Date(`${TODAY}T00:00:00`);
  const day = base.getDay();
  base.setDate(base.getDate() + (day === 0 ? -6 : 1 - day));
  return [0, 1].map(offset => {
    const start = new Date(base);
    start.setDate(start.getDate() + offset * 7);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const date = fmt(d);
      const list = db.reservations
        .filter(v => v.roomId === props.id && v.date === date && v.status !== 'cancelled' && v.status !== 'released')
        .sort((a, b) => a.start.localeCompare(b.start));
      return { date, weekday: WEEKDAY_LABELS[d.getDay()], isToday: date === TODAY, list };
    });
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return {
      offset,
      label: offset === 0 ? '本周' : '下周',
      start: fmt(start),
      end: fmt(end),
      total: days.reduce((sum, item) => sum + item.list.length, 0),
      days
    };
  });
});

function isMine(v: Reservation): boolean {
  return v.ownerId === CURRENT_USER.id;
}

function goMeeting(v: Reservation): void {
  if (isMine(v) && v.meetingId) router.push(`/meeting-center/detail/${v.meetingId}`);
}

function goReserve(): void {
  router.push('/meeting-center/reservation');
}

function back(): void {
  router.push('/meeting-center/room');
}

/* 编辑 / 删除（图库维护在编辑弹层内） */
const showEdit = ref(false);

function onDeleted(): void {
  removeRoom(room.value.id);
  router.push('/meeting-center/room');
}
</script>

<template>
  <McPage
    :title="room.name"
    :desc="`${room.building} · ${room.floor} · ${room.capacity} 人 · ${roomStatusLabel[room.status]}`"
  >
    <template #actions>
      <NButton size="small" @click="back">返回</NButton>
      <NButton size="small" @click="showEdit = true">编辑会议室</NButton>
      <NPopconfirm @positive-click="onDeleted">
        <template #trigger>
          <NButton size="small" type="error" secondary>删除</NButton>
        </template>
        确定删除会议室「{{ room.name }}」？删除后其占用记录仍保留。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="goReserve">预定该会议室</NButton>
    </template>

    <section class="mc-panel room-hero">
      <div class="gallery">
        <div class="hero-image">
          <img v-if="currentImage" :src="currentImage.url" :alt="currentImage.name" />
          <div v-else class="hero-placeholder">
            <span>暂无图片</span>
            <small>可在会议室管理「编辑会议室」中维护图库</small>
          </div>
          <span v-if="currentImage" class="image-kind">{{ currentImage.name }}</span>
          <button class="enter-tour" @click="showTour = true">进入 3D 看房</button>
        </div>
        <div class="thumbs">
          <button
            v-for="(img, i) in images"
            :key="img.id"
            class="thumb"
            :class="{ on: i === activeImage }"
            :title="img.name"
            @click="activeImage = i"
          >
            <img :src="img.url" :alt="img.name" />
          </button>
        </div>
      </div>
      <div class="hero-info">
        <div class="hero-head">
          <h2>{{ room.name }}</h2>
          <NTag size="small" :type="statusType[room.status]" :bordered="false">{{ roomStatusLabel[room.status] }}</NTag>
        </div>
        <div class="info-list">
          <div>
            <span>位置</span>
            <strong>{{ room.building }} · {{ room.floor }}</strong>
          </div>
          <div>
            <span>容量</span>
            <strong>{{ room.capacity }} 人</strong>
          </div>
          <div>
            <span>开放时段</span>
            <strong>{{ room.openBegin }}-{{ room.openEnd }}</strong>
          </div>
          <div>
            <span>开放日</span>
            <strong>{{ room.openDays.map(d => ['日', '一', '二', '三', '四', '五', '六'][d]).join('、') }}</strong>
          </div>
          <div>
            <span>设备</span>
            <strong>{{ room.devices.join('、') || '—' }}</strong>
          </div>
          <div>
            <span>图片</span>
            <strong>{{ images.length }} 张（3D / 平面 / 实景）</strong>
          </div>
        </div>
        <div class="hero-service">
          <span class="mini-label">可提供会务服务 {{ room.services.length }} 项</span>
          <div class="chips">
            <NTag v-for="s in room.services" :key="s" size="tiny" :bordered="false" type="info">{{ s }}</NTag>
          </div>
        </div>
        <p class="remark">{{ room.remark || '暂无备注' }}</p>
      </div>
    </section>

    <div class="detail-grid">
      <section class="mc-panel">
        <div class="mc-panel-head">
          <h3 class="mc-panel-title">会务服务目录</h3>
          <span class="mc-panel-extra">✓ 支持 · — 暂不支持</span>
        </div>
        <div class="panel-body">
          <div class="service-catalog">
            <div
              v-for="s in SERVICE_CATALOG"
              :key="s"
              class="service-item"
              :class="{ available: room.services.includes(s) }"
            >
              <span class="service-mark">{{ room.services.includes(s) ? '✓' : '—' }}</span>
              <span>{{ s }}</span>
            </div>
          </div>
          <p class="mc-faint service-note">预定表单中可勾选本次会议需要的服务；服务需求会随占用记录展示。</p>
        </div>
      </section>
    </div>

    <section class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">占用安排</h3>
        <span class="mc-panel-extra">本周与下周全部占用（周一 ~ 周日，共 14 天）</span>
      </div>
      <div class="panel-body">
        <div class="privacy-note">
          <McIcon name="lock" :size="13" />
          <span>非本人会议仅展示标题、使用部门、使用人与占用时间，不提供详情入口与服务需求。</span>
        </div>
        <div v-for="w in weeks" :key="w.offset" class="week-block">
          <div class="week-head">
            <span class="week-label">{{ w.label }}</span>
            <span class="mc-faint">{{ w.start }} ~ {{ w.end }}</span>
            <span class="week-count mc-faint">{{ w.total }} 场占用</span>
          </div>
          <div
            v-for="d in w.days"
            :key="d.date"
            class="day-block"
            :class="{ today: d.isToday, 'is-empty': !d.list.length }"
          >
            <div class="day-head">
              <span class="day-date mc-mono">{{ d.date }}</span>
              <span class="day-week">{{ d.weekday }}</span>
              <NTag v-if="d.isToday" size="tiny" type="primary" :bordered="false">今天</NTag>
              <span class="mc-faint day-count">{{ d.list.length ? `${d.list.length} 场` : '无占用' }}</span>
            </div>
            <template v-if="d.list.length">
              <div v-for="v in d.list" :key="v.id" class="occupancy-row">
                <div class="occ-time mc-mono">{{ v.start }}-{{ v.end }}</div>
                <div class="occ-main">
                  <div class="occ-title">
                    {{ v.title }}
                    <NTag v-if="isMine(v)" size="tiny" type="success" :bordered="false">本人</NTag>
                    <NTag v-else size="tiny" :bordered="false">他人占用</NTag>
                  </div>
                  <div class="occ-meta mc-faint">
                    {{ v.dept }} · {{ v.owner }} · {{ reservationStatusLabel[v.status] }}
                  </div>
                </div>
                <div v-if="isMine(v)" class="occ-extra">
                  <span class="mc-muted">{{ v.services.join('、') || '无服务需求' }}</span>
                  <NButton v-if="v.meetingId" size="tiny" quaternary type="primary" @click="goMeeting(v)">
                    查看会议
                  </NButton>
                </div>
                <div v-else class="occ-muted mc-faint">仅展示脱敏信息</div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </section>

    <McRoomTour v-model:show="showTour" :room="room" />
    <McRoomForm v-model:show="showEdit" :room="room" />
  </McPage>
</template>

<style scoped>
.room-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 18px;
  padding: 16px;
}
.gallery {
  min-width: 0;
}
.hero-image {
  position: relative;
  height: 300px;
  border-radius: var(--mc-radius);
  overflow: hidden;
  background: var(--mc-hover);
}
.hero-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.hero-placeholder {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--mc-muted);
  background: linear-gradient(135deg, var(--mc-primary-softer), var(--mc-hover));
}
.hero-placeholder span {
  font-size: 15px;
  font-weight: 600;
}
.hero-placeholder small {
  font-size: 11px;
}
.image-kind {
  position: absolute;
  left: 10px;
  bottom: 10px;
  padding: 4px 9px;
  border-radius: 12px;
  background: rgb(var(--base-text-color) / 0.55);
  color: var(--mc-surface);
  font-size: 11px;
}
.enter-tour {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 8px 14px;
  border: 1px solid rgb(var(--primary-color) / 0.5);
  border-radius: 18px;
  background: rgb(var(--container-bg-color) / 0.94);
  color: rgb(var(--primary-color));
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(6px);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
}
.enter-tour:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 18px rgb(var(--base-text-color) / 0.2);
}
.thumbs {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.thumb {
  width: 74px;
  height: 50px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 6px;
  overflow: hidden;
  background: var(--mc-hover);
  cursor: pointer;
}
.thumb.on {
  border-color: var(--mc-primary);
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.hero-info {
  min-width: 0;
}
.hero-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
.hero-head h2 {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
}
.info-list {
  display: flex;
  flex-direction: column;
}
.info-list > div {
  display: flex;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--mc-border-soft);
  font-size: 12px;
}
.info-list span {
  width: 72px;
  flex: 0 0 72px;
  color: var(--mc-muted);
}
.info-list strong {
  font-weight: 500;
}
.hero-service {
  margin-top: 14px;
}
.mini-label {
  font-size: 11px;
  color: var(--mc-muted);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}
.remark {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--mc-muted);
  line-height: 1.6;
}
.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin-top: 12px;
}
.panel-body {
  padding: 14px 16px 16px;
}
.service-catalog {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.service-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 6px;
  font-size: 12px;
  color: var(--mc-faint);
  background: var(--mc-hover);
}
.service-item.available {
  color: var(--mc-text);
  border-color: var(--mc-primary-soft);
  background: var(--mc-primary-softer);
}
.service-mark {
  color: var(--mc-primary);
  font-weight: 700;
}
.service-note {
  margin: 12px 0 0;
  font-size: 11px;
}
.week-block + .week-block {
  margin-top: 18px;
}
.week-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 8px;
  border-radius: 8px;
  background: var(--mc-primary-softer);
  border: 1px solid var(--mc-primary-soft);
}
.week-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--mc-primary);
}
.week-count {
  margin-left: auto;
  font-size: 11px;
}
.privacy-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--mc-warning-soft, var(--mc-primary-softer));
  color: var(--mc-muted);
  font-size: 11px;
}
.day-block {
  margin-bottom: 8px;
  padding: 0 10px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 8px;
}
.day-block.today {
  border-color: var(--mc-primary-soft);
  background: var(--mc-primary-softer);
}
.day-block.is-empty {
  opacity: 0.72;
}
.day-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  font-size: 12px;
  font-weight: 600;
  border-bottom: 1px solid var(--mc-border-soft);
}
.day-block.is-empty .day-head {
  border-bottom: 0;
}
.day-date {
  font-weight: 600;
}
.day-week {
  color: var(--mc-muted);
  font-weight: 500;
}
.day-count {
  margin-left: auto;
  font-size: 11px;
  font-weight: 400;
}
.occupancy-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--mc-border-soft);
}
.occ-time {
  flex: 0 0 106px;
  font-size: 11px;
  color: var(--mc-muted);
}
.occ-main {
  flex: 1;
  min-width: 0;
}
.occ-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.occ-meta {
  margin-top: 4px;
  font-size: 11px;
}
.occ-extra {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
}
.occ-muted {
  font-size: 11px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
@media (max-width: 1100px) {
  .room-hero,
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
