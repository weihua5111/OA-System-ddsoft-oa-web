<script setup lang="ts">
/**
 * 指标在线动态监测 — 监测首页（FR-HOME-01~07）
 * 依赖：data/service、store、components/home/*
 * 被依赖：路由 /indicator/home
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  CloudDoneOutline,
  CreateOutline,
  FlashOutline,
  GridOutline,
  PieChartOutline,
  PulseOutline
} from '@vicons/ionicons5';
import type {
  AlertResult,
  HomeSummary,
  IndicatorRow,
  LampKey,
  NoticeItem,
  RealtimeItem,
  Scene,
  Supervision,
  TodoItem
} from '@/types/api/indicator';
import ImPage from '@/views/indicator/components/ImPage.vue';
import ImStat from '@/views/indicator/components/ImStat.vue';
import IngestPanel from '@/views/indicator/components/home/IngestPanel.vue';
import KeyIndicators from '@/views/indicator/components/home/KeyIndicators.vue';
import OpsMonitorPanel from '@/views/indicator/components/home/OpsMonitorPanel.vue';
import RealtimePanel from '@/views/indicator/components/home/RealtimePanel.vue';
import SceneChips from '@/views/indicator/components/home/SceneChips.vue';
import SupervisionPanel from '@/views/indicator/components/home/SupervisionPanel.vue';
import { DS } from './data/service';
import { useIndicatorStore } from './store';

defineOptions({ name: 'IndicatorHome' });

const router = useRouter();
const store = useIndicatorStore();

const loading = ref(true);
const summary = ref<HomeSummary | null>(null);
const notices = ref<NoticeItem[]>([]);
const todos = ref<TodoItem[]>([]);
const scenes = ref<Scene[]>([]);
const indicators = ref<IndicatorRow[]>([]);
const supervision = ref<Supervision[]>([]);
const realtime = ref<RealtimeItem[]>([]);
const alerts = ref<AlertResult[]>([]);
const noticeIdx = ref(0);

const LEVEL_ORDER: Record<LampKey, number> = { warn: 3, watch: 2, normal: 1, good: 0, none: -1 };

/** 同一指标在多个单位上可能亮不同灯，卡片取最差的一档 */
const worst = computed(() => {
  const map: Record<string, LampKey> = {};
  alerts.value.forEach(a => {
    const cur = map[a.indicatorId];
    if (!cur || LEVEL_ORDER[a.level] > LEVEL_ORDER[cur]) map[a.indicatorId] = a.level;
  });
  return map;
});

const notice = computed(() => notices.value[noticeIdx.value % Math.max(1, notices.value.length)]);

async function load() {
  loading.value = true;
  try {
    const [sum, nos, tds, scs, ind, sup, rt, al] = await Promise.all([
      DS.get('homeSummary'),
      DS.get('notices'),
      DS.get('todos'),
      DS.get('scenes'),
      DS.get('indicators'),
      DS.get('supervision'),
      DS.get('realtime'),
      DS.get('alertResults')
    ]);
    summary.value = sum;
    notices.value = nos;
    todos.value = tds;
    scenes.value = scs;
    indicators.value = ind.list.filter(i => i.status === '启用');
    supervision.value = sup.list;
    realtime.value = rt;
    alerts.value = al.list;
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);

const noticeTimer = setInterval(() => {
  noticeIdx.value += 1;
}, 3000);

onUnmounted(() => {
  clearInterval(noticeTimer);
});

function go(route: string) {
  router.push(route);
}
</script>

<template>
  <ImPage title="监测首页" :subtitle="`${store.unitName}视角`">
    <NSpin :show="loading">
      <div class="im-home">
        <NAlert v-if="notice" type="info" :bordered="false" class="im-home__notice">
          {{ notice.text }}
          <span class="im-home__notice-meta">{{ notice.type }} · {{ notice.date }}</span>
        </NAlert>

        <!-- 20261115-chenweihua：统计卡改为合同列表状态卡样式，左侧图标按指标口径配色区分 -->
        <div v-if="summary" class="im-home__stats">
          <ImStat
            label="平台指标总数"
            :value="summary.total"
            :extra="`样例演示库 ${summary.demoCount} 个`"
            :icon="GridOutline"
            color="#0088fe"
            bg="#e6f7ff"
          />
          <ImStat
            label="已接入指标"
            :value="summary.ingested"
            extra="数据中心统一供给"
            :icon="CloudDoneOutline"
            color="#00a744"
            bg="#f6ffed"
          />
          <ImStat
            label="接入率"
            :value="`${summary.rate.toFixed(2)}%`"
            extra="接入/总数"
            :icon="PieChartOutline"
            color="#13c2c2"
            bg="#e6fffb"
          />
          <ImStat
            label="直采指标"
            :value="summary.direct"
            extra="接口直采＋数据采集"
            :icon="FlashOutline"
            color="#fa8c16"
            bg="#fff7e6"
          />
          <ImStat
            label="人工录入"
            :value="summary.manual"
            extra="填报/考核类"
            :icon="CreateOutline"
            color="#722ed1"
            bg="#f9f0ff"
          />
          <ImStat
            label="纳入监测"
            :value="summary.monitored"
            extra="配置生效预警规则"
            :icon="PulseOutline"
            color="#2f54eb"
            bg="#f0f5ff"
          />
        </div>

        <NCard size="small" :bordered="false">
          <template #header>
            <div class="im-home__cardhead">
              <span>待办中心</span>
              <span class="im-home__note">六类待办统一集成，点击跳转处理（V2.1 已移除会议/报告通知待办）。</span>
            </div>
          </template>
          <template #header-extra>
            <NButton text size="tiny" type="primary" @click="go('/indicator/ticket')">全部待办 →</NButton>
          </template>
          <div class="im-home__todos">
            <NCard
              v-for="t in todos"
              :key="t.type"
              size="small"
              :bordered="false"
              hoverable
              class="im-home__todo"
              @click="go(t.route)"
            >
              <NStatistic :label="t.type" :value="t.count" />
            </NCard>
            <NEmpty v-if="!todos.length" description="暂无待办" />
          </div>
        </NCard>

        <KeyIndicators :indicators="indicators" :worst="worst" />
        <SceneChips :scenes="scenes" />

        <!-- 20261115-chenweihua：督查督办与运营监控内容行数不同，按同一行拉平高度 -->
        <div class="im-home__row im-home__row--equal">
          <SupervisionPanel :list="supervision" />
          <OpsMonitorPanel :dept-stats="summary?.deptStats ?? []" :unit-ingest="summary?.unitIngest ?? []" />
        </div>

        <div class="im-home__row im-home__row--equal">
          <RealtimePanel :list="realtime" />
          <IngestPanel v-if="summary" :summary="summary" />
        </div>
      </div>
    </NSpin>
  </ImPage>
</template>

<style scoped>
.im-home {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-home__notice-meta {
  margin-left: 8px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-home__stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}

.im-home__cardhead {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 10px;
}

.im-home__note {
  font-size: 11px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-home__todos {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}

.im-home__todo {
  cursor: pointer;
  /* 20261115-chenweihua：待办卡默认就带主色描边，悬停时加深，不依赖鼠标经过才出现边框 */
  border: 1px solid rgb(var(--primary-color) / 0.25);
  transition: border-color 0.2s;
}

.im-home__todo:hover {
  border-color: rgb(var(--primary-color) / 0.45);
}

.im-home__row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}

/* 20261115-chenweihua：实时指标与数据接入情况内容高度不同，这一行按较高的卡片拉平 */
.im-home__row--equal {
  align-items: stretch;
}

.im-home__row--equal > * {
  height: 100%;
}

@media (width <= 1200px) {
  .im-home__stats,
  .im-home__todos {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .im-home__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
