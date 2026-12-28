<script setup lang="ts">
/**
 * 系统运行监控（FlowEngine 本项目）
 *
 * 20261119-chenweihua：整页重写。
 * 旧版是「flowsvc(HikariCP) + srjeeping(Druid) 双系统对比」，监控的是两个历史工程，
 * 数据由前端 Math.random 生成，调用的 /actuator、/druid 接口后端一律 401；
 * 401 还会经「换发 → 重发仍 401」清掉登录态、把人踢回登录页 —— 已整体移除。
 *
 * 现在只监控本项目，数据全部来自受保护接口 GET /monitor/system/summary：
 * HikariCP 实时连接池、当前库 pg_stat_activity 会话、JVM 堆/线程/GC、主机 CPU 与内存。
 * 前端 5s 轮询，本地保留最近 30 个采样点画趋势条，不再产生额外后端查询。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { type SystemSummary, getSystemSummary } from '@/service/api/monitor/system';

defineOptions({ name: 'SystemRuntimeMonitor' });

const POLL_MS = 5000;
/** 趋势条保留的采样点数：5s × 30 ≈ 2.5 分钟 */
const HISTORY_SIZE = 30;

const router = useRouter();
const summary = ref<SystemSummary | null>(null);
const loading = ref(false);
const errorText = ref('');
const autoRefresh = ref(true);
const updatedAt = ref('');
const poolHistory = ref<number[]>([]);
const heapHistory = ref<number[]>([]);

let timer: number | null = null;

const pool = computed(() => summary.value?.pool);
const db = computed(() => summary.value?.db);
const jvm = computed(() => summary.value?.jvm);
const threads = computed(() => summary.value?.threads);
const gc = computed(() => summary.value?.gc);
const os = computed(() => summary.value?.os);

/** 告警判定：池指标不可用、连接排队、堆超 85%、死锁、库统计不可用 */
const alerts = computed<string[]>(() => {
  const list: string[] = [];
  if (summary.value && pool.value?.type !== 'hikari') {
    list.push('未取到 HikariCP 连接池指标（当前数据源不是 Hikari 或池尚未初始化）');
  }
  if ((pool.value?.pending ?? 0) > 0) {
    list.push(`${pool.value?.pending} 个线程正在等待连接池（连接不够用或存在长事务）`);
  }
  if ((jvm.value?.heapUsagePercent ?? 0) >= 85) {
    list.push(`堆使用率 ${jvm.value?.heapUsagePercent}%，已超过 85%`);
  }
  if ((threads.value?.deadlocked ?? 0) > 0) {
    list.push(`检测到 ${threads.value?.deadlocked} 个死锁线程`);
  }
  if (db.value?.available === false) {
    list.push(`数据库会话统计不可用：${db.value?.reason ?? '未知原因'}`);
  }
  return list;
});

const healthy = computed(() => alerts.value.length === 0);

const uptimeText = computed(() => {
  const seconds = summary.value?.uptimeSeconds ?? 0;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  if (hours > 0) return `${hours} 小时 ${minutes} 分`;
  return `${minutes} 分 ${seconds % 60} 秒`;
});

const cpuText = computed(() => {
  const value = os.value?.cpuLoadPercent;
  return value === undefined || value < 0 ? '-' : `${value}%`;
});

const hostMemoryText = computed(() => {
  const total = os.value?.memoryTotalMb;
  if (!total) return '-';
  const free = os.value?.memoryFreeMb ?? 0;
  return `${free} / ${total} MB 可用`;
});

function clampPercent(value?: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value as number, 0), 100);
}

/** 柱高按窗口内最大值归一化 */
function toBars(history: number[]) {
  const max = Math.max(...history, 1);
  return history.map(item => Math.max(2, Math.round((item / max) * 100)));
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  try {
    const { data, error } = await getSystemSummary();
    if (error || !data) {
      errorText.value = '取不到运行态数据：请确认后端服务可用且当前账号登录态有效';
      return;
    }
    errorText.value = '';
    summary.value = data;
    updatedAt.value = new Date(data.timestamp).toLocaleTimeString();
    poolHistory.value = [...poolHistory.value, data.pool?.active ?? 0].slice(-HISTORY_SIZE);
    heapHistory.value = [...heapHistory.value, data.jvm?.heapUsagePercent ?? 0].slice(-HISTORY_SIZE);
  } catch {
    errorText.value = '运行态数据解析失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function stopTimer() {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
}

function syncTimer() {
  stopTimer();
  if (autoRefresh.value) {
    // 页面隐藏时暂停刷新，避免后台标签页持续请求
    timer = window.setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
  }
}

onMounted(() => {
  load();
  syncTimer();
});

onUnmounted(stopTimer);
</script>

<template>
  <div class="runtime-monitor">
    <div class="headline">
      <div>
        <div class="title">系统运行监控</div>
        <div class="subtitle">
          {{ summary?.app || 'FlowEngine' }} · Java {{ summary?.javaVersion || '-' }} · 已运行 {{ uptimeText }}
        </div>
      </div>
      <div class="actions">
        <NTag :type="healthy ? 'success' : 'warning'" size="small" round>
          {{ healthy ? '运行正常' : `${alerts.length} 项告警` }}
        </NTag>
        <span class="refresh-note">每 {{ POLL_MS / 1000 }}s 刷新</span>
        <NSwitch v-model:value="autoRefresh" size="small" @update:value="() => syncTimer()" />
        <button class="link-btn" type="button" @click="router.push('/monitor/slow-log')">慢接口 / 慢 SQL</button>
        <button class="link-btn" type="button" @click="load">立即刷新</button>
      </div>
    </div>

    <NAlert v-if="errorText" type="error" :bordered="false" class="block-alert">{{ errorText }}</NAlert>
    <NAlert v-else-if="alerts.length" type="warning" :bordered="false" class="block-alert">
      <span v-for="item in alerts" :key="item" class="alert-item">· {{ item }}</span>
    </NAlert>

    <div class="grid">
      <!-- 连接池 -->
      <NCard title="数据库连接池（HikariCP · 主库）" size="small">
        <div class="pool-name mono">{{ pool?.poolName || '未接入' }}</div>
        <div class="usage-row">
          <div class="usage-bar">
            <div class="usage-fill" :style="{ width: `${clampPercent(pool?.usagePercent)}%` }" />
          </div>
          <span class="usage-text">{{ pool?.usagePercent ?? 0 }}%</span>
        </div>
        <div class="kv-grid">
          <div>
            <span>活跃</span>
            <b>{{ pool?.active ?? 0 }}</b>
          </div>
          <div>
            <span>空闲</span>
            <b>{{ pool?.idle ?? 0 }}</b>
          </div>
          <div>
            <span>总连接</span>
            <b>{{ pool?.total ?? 0 }}</b>
          </div>
          <div>
            <span>上限 / 下限</span>
            <b>{{ pool?.max ?? 0 }} / {{ pool?.min ?? 0 }}</b>
          </div>
          <div :class="{ danger: (pool?.pending ?? 0) > 0 }">
            <span>等待线程</span>
            <b>{{ pool?.pending ?? 0 }}</b>
          </div>
        </div>
        <div class="spark">
          <div
            v-for="(bar, index) in toBars(poolHistory)"
            :key="index"
            class="spark-bar"
            :style="{ height: `${bar}%` }"
          />
        </div>
        <div class="spark-note">近 {{ HISTORY_SIZE }} 次采样的活跃连接数</div>
      </NCard>

      <!-- 数据库会话 -->
      <NCard title="数据库会话（pg_stat_activity）" size="small">
        <div class="kv-grid two">
          <div>
            <span>总会话</span>
            <b>{{ db?.total ?? 0 }}</b>
          </div>
          <div>
            <span>活跃</span>
            <b>{{ db?.active ?? 0 }}</b>
          </div>
          <div>
            <span>空闲</span>
            <b>{{ db?.idle ?? 0 }}</b>
          </div>
          <div :class="{ danger: (db?.waiting ?? 0) > 0 }">
            <span>锁等待</span>
            <b>{{ db?.waiting ?? 0 }}</b>
          </div>
        </div>
        <div class="tip">
          总会话含主库与定时任务专用池（scheduler）的会话。总会话骤增且活跃占满 → 应用侧连接或长事务；锁等待持续 &gt; 0
          → 有语句在等锁，慢接口常由此而来。
        </div>
      </NCard>

      <!-- 堆内存 -->
      <NCard title="JVM 堆内存" size="small">
        <div class="usage-row">
          <div class="usage-bar">
            <div class="usage-fill warn" :style="{ width: `${clampPercent(jvm?.heapUsagePercent)}%` }" />
          </div>
          <span class="usage-text">{{ jvm?.heapUsagePercent ?? 0 }}%</span>
        </div>
        <div class="kv-grid">
          <div>
            <span>已用</span>
            <b>{{ jvm?.heapUsedMb ?? 0 }} MB</b>
          </div>
          <div>
            <span>已提交</span>
            <b>{{ jvm?.heapCommittedMb ?? 0 }} MB</b>
          </div>
          <div>
            <span>上限</span>
            <b>{{ jvm?.heapMaxMb ?? 0 }} MB</b>
          </div>
          <div>
            <span>非堆已用</span>
            <b>{{ jvm?.nonHeapUsedMb ?? 0 }} MB</b>
          </div>
        </div>
        <div class="spark">
          <div
            v-for="(bar, index) in toBars(heapHistory)"
            :key="index"
            class="spark-bar warn"
            :style="{ height: `${bar}%` }"
          />
        </div>
        <div class="spark-note">近 {{ HISTORY_SIZE }} 次采样的堆使用率</div>
      </NCard>

      <!-- 线程 -->
      <NCard title="线程" size="small">
        <div class="kv-grid two">
          <div>
            <span>存活</span>
            <b>{{ threads?.live ?? 0 }}</b>
          </div>
          <div>
            <span>峰值</span>
            <b>{{ threads?.peak ?? 0 }}</b>
          </div>
          <div>
            <span>守护线程</span>
            <b>{{ threads?.daemon ?? 0 }}</b>
          </div>
          <div :class="{ danger: (threads?.deadlocked ?? 0) > 0 }">
            <span>死锁</span>
            <b>{{ (threads?.deadlocked ?? 0) < 0 ? '-' : (threads?.deadlocked ?? 0) }}</b>
          </div>
        </div>
        <div class="tip">线程数持续爬升且不回落，通常是阻塞型接口（等锁、等连接、等外部 HTTP）在堆积。</div>
      </NCard>

      <!-- GC -->
      <NCard title="GC" size="small">
        <div class="kv-grid two">
          <div>
            <span>累计次数</span>
            <b>{{ gc?.count ?? 0 }}</b>
          </div>
          <div>
            <span>累计耗时</span>
            <b>{{ gc?.timeMs ?? 0 }} ms</b>
          </div>
        </div>
        <div class="tip">{{ (gc?.names || []).join(' / ') || '未取得收集器信息' }}</div>
      </NCard>

      <!-- 主机 -->
      <NCard title="主机与 CPU" size="small">
        <div class="kv-grid two">
          <div>
            <span>CPU 负载</span>
            <b>{{ cpuText }}</b>
          </div>
          <div>
            <span>系统负载均值</span>
            <b>{{ os?.loadAverage ?? '-' }}</b>
          </div>
          <div>
            <span>处理器核数</span>
            <b>{{ os?.processors ?? 0 }}</b>
          </div>
          <div>
            <span>物理内存</span>
            <b>{{ hostMemoryText }}</b>
          </div>
        </div>
      </NCard>
    </div>

    <div class="footnote">
      数据来源：后端
      <code>/monitor/system/summary</code>
      （JMX + HikariCP 池实例 + 一次 pg_stat_activity 查询），页面不含任何模拟数据。 最后更新 {{ updatedAt || '-' }}。
    </div>
  </div>
</template>

<style scoped>
.runtime-monitor {
  padding: 16px;
}

.headline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.title {
  font-size: 20px;
  font-weight: 600;
}

.subtitle {
  margin-top: 4px;
  font-size: 12px;
  color: #86909c;
}

.actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.refresh-note {
  font-size: 12px;
  color: #86909c;
}

.link-btn {
  border: none;
  background: none;
  color: #165dff;
  cursor: pointer;
  font-size: 13px;
  text-decoration: none;
}

.block-alert {
  margin-bottom: 12px;
}

.alert-item {
  display: block;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 12px;
}

.pool-name {
  font-size: 12px;
  color: #86909c;
  margin-bottom: 8px;
}

.mono {
  font-family: var(--font-mono);
}

.usage-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.usage-bar {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

.usage-fill {
  height: 100%;
  background: #165dff;
  transition: width 0.3s ease;
}

.usage-fill.warn {
  background: #fa8c16;
}

.usage-text {
  font-size: 12px;
  color: #4e5969;
  min-width: 44px;
  text-align: right;
}

.kv-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 12px;
  font-size: 12px;
}

.kv-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.kv-grid span {
  display: block;
  color: #86909c;
}

.kv-grid b {
  font-size: 16px;
  font-weight: 600;
  color: #1f2329;
}

.kv-grid .danger b {
  color: #f53f3f;
}

.spark {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 40px;
  margin-top: 12px;
}

.spark-bar {
  flex: 1;
  background: rgba(22, 93, 255, 0.55);
  border-radius: 2px 2px 0 0;
}

.spark-bar.warn {
  background: rgba(250, 140, 22, 0.6);
}

.spark-note,
.tip,
.footnote {
  margin-top: 8px;
  font-size: 12px;
  color: #86909c;
  line-height: 1.6;
}

.footnote {
  margin-top: 14px;
}

/*
 * 暗色主题适配（20261228-chenweihua）
 * 本页作为「基础设置副本」的默认内嵌监控页，亮色字面量保留，只在 html.dark 下覆盖：
 * 1) #1f2329 / #4e5969 是近黑/深灰字，暗色 NCard 底上几乎不可读，改走 --text-1 / --text-2；
 * 2) #86909c 次要文字统一改走 --text-3；
 * 3) rgba(0,0,0,.06) 进度条轨道在暗色下看不见，改走 --fill-3；
 * 4) #165dff 链接在暗色下对比度偏低，改走主题色。
 */
html.dark .runtime-monitor .kv-grid b {
  color: var(--text-1);
}
html.dark .runtime-monitor .kv-grid .danger b {
  color: #ff7875;
}
html.dark .runtime-monitor .kv-grid span,
html.dark .runtime-monitor .subtitle,
html.dark .runtime-monitor .refresh-note,
html.dark .runtime-monitor .pool-name,
html.dark .runtime-monitor .spark-note,
html.dark .runtime-monitor .tip,
html.dark .runtime-monitor .footnote {
  color: var(--text-3);
}
html.dark .runtime-monitor .usage-text {
  color: var(--text-2);
}
html.dark .runtime-monitor .usage-bar {
  background: var(--fill-3);
}
html.dark .runtime-monitor .link-btn {
  color: rgb(var(--primary-color));
}
</style>
