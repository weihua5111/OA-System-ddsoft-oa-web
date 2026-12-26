<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  createManualBackup,
  deleteDatabaseBackup,
  downloadDatabaseBackup,
  fetchBackupConfig,
  fetchBackupOverview,
  fetchBackupRecords,
  restoreDatabaseBackup,
  updateBackupConfig
} from '@/service/api/system/database-backup';
import type {
  DatabaseBackupConfig,
  DatabaseBackupOverview,
  DatabaseBackupRecord
} from '@/service/api/system/database-backup';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';

/**
 * 备份记录行的页面视图模型。
 *
 * 接口字段是 backupName / backupType / backupTime，页面按 name / type / finishTime 展示，
 * 这里统一归一一次，避免模板里到处写 fallback。
 */
interface BackupRow extends DatabaseBackupRecord {
  name: string;
  type: string;
  finishTime: string;
  createTime: string;
  /** normalizeBackupRows 已兜底为数字，覆盖接口类型中的 number | null */
  fileSize: number;
}

/**
 * 归一 + 过滤接口返回的备份记录。
 *
 * 后端 records 可能混入 null 元素（历史脏数据/字段全空的行），直接把 null 塞进列表，
 * 渲染到 :key="item.name" 时会抛 TypeError: Cannot read properties of null (reading 'name')，
 * 直接打崩整页（表现为白屏）。这里先丢弃无效项，再补齐展示字段。
 */
function normalizeBackupRows(records: unknown): BackupRow[] {
  if (!Array.isArray(records)) return [];
  return records
    .filter((item): item is DatabaseBackupRecord => Boolean(item) && typeof item === 'object')
    .map(item => ({
      ...item,
      name: item.backupName ?? '',
      type: item.backupType ?? 'FULL',
      fileSize: item.fileSize ?? 0,
      finishTime: item.backupTime ?? '',
      createTime: item.backupTime ?? ''
    }));
}

function formatSize(bytes: number) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = Number(bytes);
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${value.toFixed(index < 2 ? 0 : 2)} ${units[index]}`;
}

const overview = ref<DatabaseBackupOverview>({
  databaseName: '',
  recordCount: 0,
  totalSize: 0,
  latestBackup: null,
  setting: {
    databaseName: '',
    enabled: '0',
    cycle: 'daily',
    executeTime: '02:30',
    retentionCount: 7
  },
  lastBackupTime: null,
  nextRunTime: null,
  running: false
});
const backupList = ref<BackupRow[]>([]);
const scheduled = ref<DatabaseBackupConfig>({
  enabled: false,
  cycle: 'daily',
  time: '02:30',
  retention: 7,
  lastRunTime: null,
  nextRunTime: null
});
const backupDb = computed(() => overview.value.databaseName);
const backingUp = computed(() => overview.value.running || backupList.value.some(item => item.status === 'RUNNING'));
const backupProgress = ref(0);
const totalSize = computed(() => formatSize(overview.value.totalSize));
const savedTip = ref('');
const toast = ref('');
let toastTimer: number | undefined;
let pollTimer: number | undefined;

async function loadData() {
  try {
    const [overviewRes, recordsRes, configRes] = await Promise.all([
      fetchBackupOverview(),
      fetchBackupRecords(),
      fetchBackupConfig()
    ]);
    if (!overviewRes.error) overview.value = overviewRes.data;
    backupList.value = normalizeBackupRows(recordsRes.data);
    if (!configRes.error) scheduled.value = configRes.data;
    backupProgress.value = backingUp.value ? Math.min(95, backupProgress.value + 5) : 0;
  } catch (error: any) {
    showToast(error?.message || '读取真实备份数据失败');
  }
}

async function startManualBackup() {
  if (backingUp.value) return;
  try {
    backupProgress.value = 10;
    const resultRes = await createManualBackup();
    const result = resultRes.data;
    showToast(`已提交真实数据库备份：${result?.backupName || result?.name || ''}`);
    await loadData();
  } catch (error: any) {
    backupProgress.value = 0;
    showToast(error?.message || '数据库备份失败');
  }
}

async function saveScheduled() {
  try {
    // 后端 PUT /config 仅接收四个可编辑字段；service 类型要求完整配置，这里做精确局部断言，运行时请求体不变
    const payload = {
      enabled: scheduled.value.enabled,
      cycle: scheduled.value.cycle,
      time: scheduled.value.time,
      retention: scheduled.value.retention
    } as DatabaseBackupConfig;
    const configRes = await updateBackupConfig(payload);
    if (!configRes.error) scheduled.value = configRes.data;
    overview.value.nextRunTime = scheduled.value.nextRunTime;
    savedTip.value = scheduled.value.enabled
      ? `已保存：${scheduled.value.cycle === 'daily' ? '每天' : scheduled.value.cycle === 'weekly' ? '每周一' : '每月1号'} ${scheduled.value.time} 自动执行全量备份`
      : '已保存：定时备份已关闭';
    showToast('定时备份设置已保存到后台');
  } catch (error: any) {
    showToast(error?.message || '保存设置失败');
  }
}

async function restoreBackup(item: BackupRow) {
  if (!window.confirm(`确定用备份「${item.name}」恢复当前数据库吗？恢复期间请停止业务写入。`)) return;
  try {
    await restoreDatabaseBackup(item.id);
    showToast(`数据库已从 ${item.name} 恢复`);
  } catch (error: any) {
    showToast(error?.message || '数据库恢复失败');
  }
}

async function downloadBackup(item: BackupRow) {
  try {
    const downloadRes = await downloadDatabaseBackup(item.id);
    const blob = downloadRes.data;
    if (!(blob instanceof Blob)) {
      showToast('下载备份失败：响应不是文件流');
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${item.name}.sql`;
    anchor.click();
    URL.revokeObjectURL(url);
  } catch (error: any) {
    showToast(error?.message || '下载备份失败');
  }
}

async function removeBackup(item: BackupRow) {
  if (!window.confirm(`确定删除备份「${item.name}」吗？`)) return;
  try {
    await deleteDatabaseBackup(item.id);
    showToast(`已删除服务器备份：${item.name}`);
    await loadData();
  } catch (error: any) {
    showToast(error?.message || '删除备份失败');
  }
}

function showToast(msg: string) {
  toast.value = msg;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toast.value = ''), 3000);
}

onMounted(async () => {
  await loadData();
  // 页面隐藏时暂停轮询，避免后台标签页持续请求
  pollTimer = window.setInterval(() => {
    if (!document.hidden) loadData();
  }, 3000);
});
onBeforeUnmount(() => {
  window.clearInterval(pollTimer);
  window.clearTimeout(toastTimer);
});
</script>

<template>
  <div class="backup-app">
    <div class="backup-window">
      <!-- 顶部标题栏 -->
      <header class="backup-header">
        <span class="header-title">安全备份</span>
        <span class="header-sub">数据库全量备份与定时备份设置</span>
      </header>

      <div class="backup-body">
        <!-- 备份概览 -->
        <section class="stats-grid">
          <div class="stat-card">
            <div class="stat-icon blue">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                <polyline points="13 2 13 9 20 9" />
              </svg>
            </div>
            <div class="stat-meta">
              <p class="stat-label">备份记录总数</p>
              <p class="stat-value">{{ overview.recordCount }}</p>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon green">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div class="stat-meta">
              <p class="stat-label">最近备份时间</p>
              <p class="stat-value">{{ overview.lastBackupTime || '暂无备份' }}</p>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon orange">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
                />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
            </div>
            <div class="stat-meta">
              <p class="stat-label">备份占用空间</p>
              <p class="stat-value">{{ totalSize }}</p>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon purple">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <div class="stat-meta">
              <p class="stat-label">下次自动备份</p>
              <p class="stat-value">{{ scheduled.enabled ? overview.nextRunTime || '计算中…' : '未开启' }}</p>
            </div>
          </div>
        </section>

        <!-- 手动备份 -->
        <section class="panel">
          <div class="panel-title">
            <h3>手动备份</h3>
            <p>手动对所选数据库执行一次全量备份</p>
          </div>
          <div class="manual-row">
            <select class="native-select" :value="backupDb" disabled>
              <option :value="backupDb">{{ backupDb || '读取中…' }} 数据库</option>
            </select>
            <button class="btn-primary" :disabled="backingUp" @click="startManualBackup">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M3 15v4c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2v-4" />
                <polyline points="10 3 15 3 15 11 20 11 12 19 4 11 9 11 9 3" />
              </svg>
              {{ backingUp ? '备份中…' : '立即备份' }}
            </button>
          </div>
          <div v-if="backingUp" class="progress-row">
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: backupProgress + '%' }"></div>
            </div>
            <span class="progress-text">{{ backupProgress }}%</span>
          </div>
          <p v-else class="hint-text">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            备份完成后可在下方「备份记录」中下载或恢复
          </p>
        </section>

        <!-- 定时全量备份设置 -->
        <section class="panel">
          <div class="panel-title">
            <h3>定时全量备份设置</h3>
            <p>开启后系统将按周期自动执行全量备份</p>
          </div>

          <div class="form-grid">
            <div class="form-item">
              <label class="form-label">启用定时备份</label>
              <button
                class="switch"
                :class="{ on: scheduled.enabled }"
                role="switch"
                :aria-checked="scheduled.enabled"
                @click="scheduled.enabled = !scheduled.enabled"
              >
                <span class="switch-dot"></span>
              </button>
              <span class="form-tip">{{ scheduled.enabled ? '已开启' : '已关闭' }}</span>
            </div>

            <div class="form-item" :class="{ disabled: !scheduled.enabled }">
              <label class="form-label">备份周期</label>
              <select v-model="scheduled.cycle" class="native-select" :disabled="!scheduled.enabled">
                <option value="daily">每天</option>
                <option value="weekly">每周</option>
                <option value="monthly">每月</option>
              </select>
            </div>

            <div class="form-item" :class="{ disabled: !scheduled.enabled }">
              <label class="form-label">执行时间</label>
              <input v-model="scheduled.time" class="native-input" type="time" :disabled="!scheduled.enabled" />
            </div>

            <div class="form-item" :class="{ disabled: !scheduled.enabled }">
              <label class="form-label">保留备份份数</label>
              <input
                v-model.number="scheduled.retention"
                class="native-input"
                type="number"
                min="1"
                max="99"
                :disabled="!scheduled.enabled"
              />
            </div>
          </div>

          <div class="panel-actions">
            <button class="btn-primary" @click="saveScheduled">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              保存设置
            </button>
            <span v-if="savedTip" class="save-tip">{{ savedTip }}</span>
          </div>
        </section>

        <!-- 备份记录列表 -->
        <section class="panel">
          <div class="panel-title">
            <h3>备份记录</h3>
            <p>最近 {{ backupList.length }} 条数据库全量备份记录</p>
          </div>
          <div class="table-wrap">
            <table class="backup-table">
              <thead>
                <tr>
                  <th>备份名称</th>
                  <th>数据库</th>
                  <th>类型</th>
                  <th>大小</th>
                  <th>备份时间</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in backupList" :key="item.name">
                  <td class="cell-name">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                      <polyline points="13 2 13 9 20 9" />
                    </svg>
                    {{ item.name }}
                  </td>
                  <td>{{ item.databaseName }}</td>
                  <td>
                    <span class="tag full">{{ item.type === 'FULL' ? '全量' : item.type }}</span>
                  </td>
                  <td>{{ formatSize(item.fileSize) }}</td>
                  <!-- 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime -->
                  <td>{{ formatCellTime(item.finishTime || item.createTime) }}</td>
                  <td>
                    <span v-if="item.status === 'SUCCESS'" class="tag success">成功</span>
                    <span v-else-if="item.status === 'FAILED'" class="tag danger" :title="item.errorMessage || ''">
                      失败
                    </span>
                    <span v-else class="tag warn">备份中</span>
                  </td>
                  <td class="cell-ops">
                    <button class="op-btn" :disabled="item.status !== 'SUCCESS'" @click="restoreBackup(item)">
                      恢复
                    </button>
                    <button class="op-btn" :disabled="item.status !== 'SUCCESS'" @click="downloadBackup(item)">
                      下载
                    </button>
                    <button class="op-btn danger" @click="removeBackup(item)">删除</button>
                  </td>
                </tr>
                <tr v-if="backupList.length === 0">
                  <td colspan="7" class="empty-cell">暂无真实备份记录</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>

    <!-- 轻提示 -->
    <Transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style scoped>
/*
 * 20261022-chenweihua-暗色主题令牌
 *
 * 这一页原先整页写死浅色字面量（画布 #f5f5f7 / 卡片 #fff / 标题 #1d1d1f / 描边 #e5e5ea …），
 * 切到系统暗色后变成「白画布 + 深色字」的反色板：卡片变深、标题却还是深灰，几乎看不见。
 *
 * 这里把本页自己的浅色字面量收敛成 --bk-* 令牌：
 *   - 浅色取值与原字面量逐字一致 ⇒ 浅色主题零回归；
 *   - 暗色取系统自己的黑（container 28,28,28 / layout 18,18,18，见 theme/preset/*.json），
 *     文字用系统 --text-1..4 的档位，不另发明一套灰阶；
 *   - 品牌色跟随系统 --primary-color，语义色（成功/警告/紫/危险）在暗色下提亮。
 *
 * 同色不同义的分开立令牌：#86868b 既是辅助文字又是滚动条 hover，#d2d2d7 既是描边又是开关底。
 */
.backup-app {
  --bk-canvas: #f5f5f7; /* 画布底 */
  --bk-fill: #eef0f4; /* 分段控件 / 输入底 */
  --bk-surface-2: #fafafc; /* 表头 */
  --bk-surface-3: #fafaff; /* 斑马纹 */
  --bk-line: #e5e5ea; /* 描边 */
  --bk-line-2: #d2d2d7; /* 强描边 */
  --bk-line-3: #f0f0f5; /* 表格行分隔 */
  --bk-text-1: #1d1d1f; /* 主文字 */
  --bk-text-2: #4b5870; /* 表格次级文字 */
  --bk-text-3: #86868b; /* 辅助文字 */
  --bk-text-4: #a9a9b0; /* 禁用文字 */
  --bk-text-5: #c5c5cc; /* 极弱文字 */
  --bk-brand: #2f6fe4;
  --bk-brand-strong: #2558c4; /* 品牌按下态 */
  --bk-brand-2: #5b8def; /* 品牌渐变末端 */
  --bk-brand-soft: #e8f0ff; /* 品牌浅底 */
  --bk-brand-line: #a8c0f0; /* 品牌描边 */
  --bk-brand-ring: rgba(47, 111, 228, 0.1); /* 品牌聚焦光晕 */
  --bk-success: #21a85d;
  --bk-success-soft: #e6f7ed;
  --bk-warning: #e67f1e;
  --bk-warning-soft: #fff2e6;
  --bk-purple: #7a5af5;
  --bk-purple-soft: #f0e9ff;
  --bk-danger: #d9534f;
  --bk-danger-soft: #fdecec;
  --bk-on-brand: #ffffff; /* 品牌实心底上的文字 */
  --bk-switch-track: #d2d2d7; /* 开关轨道底 */
  --bk-scrollbar: #d2d2d7;
  --bk-scrollbar-hover: #86868b;
  --bk-toast: rgba(29, 29, 31, 0.92); /* 轻提示底 */
  --bk-toast-text: #ffffff;
}

/*
 * 暗色覆盖用 html.dark .backup-app（不写 :global）：
 * Vue 编译 scoped 样式时 :global() 是「整条选择器替换」，写成 :global(html.dark) .backup-app
 * 会被编译成裸 html.dark（后半段整段丢弃），暗色值就挂到了 <html> 上。
 * 直接写 html.dark .backup-app 时，scoped 只把 data-v-xxx 挂到最后一个复合选择器上。
 */
html.dark .backup-app {
  --bk-canvas: rgb(var(--layout-bg-color, 18 18 18)); /* = 系统 layout */
  --bk-fill: #242424;
  --bk-surface-2: #242424; /* 表头比卡片亮一档 */
  --bk-surface-3: #212121;
  --bk-line: rgba(255, 255, 255, 0.1);
  --bk-line-2: rgba(255, 255, 255, 0.18);
  --bk-line-3: rgba(255, 255, 255, 0.08);
  --bk-text-1: #e0e0e0; /* = 系统 base-text */
  --bk-text-2: #a3a3a3;
  --bk-text-3: #8a8a8a;
  --bk-text-4: #6b6b6b;
  --bk-text-5: #555555;
  --bk-brand: #5b93ff;
  --bk-brand-strong: #7aabff;
  --bk-brand-2: #7aabff;
  --bk-brand-soft: rgba(91, 147, 255, 0.14);
  --bk-brand-line: rgba(91, 147, 255, 0.35);
  --bk-brand-ring: rgba(91, 147, 255, 0.22);
  --bk-success: #4ec97f;
  --bk-success-soft: rgba(78, 201, 127, 0.14);
  --bk-warning: #ffa94d;
  --bk-warning-soft: rgba(255, 169, 77, 0.14);
  --bk-purple: #a78bfa;
  --bk-purple-soft: rgba(167, 139, 250, 0.14);
  --bk-danger: #ff7079;
  --bk-danger-soft: rgba(255, 112, 121, 0.14);
  --bk-on-brand: #ffffff;
  --bk-switch-track: #3a3a3c;
  --bk-scrollbar: rgba(255, 255, 255, 0.16);
  --bk-scrollbar-hover: rgba(255, 255, 255, 0.28);
  --bk-toast: rgba(20, 20, 20, 0.92);
  --bk-toast-text: #ffffff;
}

.backup-app {
  width: 100vw;
  height: 100vh;
  display: flex;
  background: var(--bk-canvas);
  font-family: var(--font-sans);
  overflow: hidden;
}
.backup-window {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--bk-canvas);
}

/* 顶部标题栏 */
.backup-header {
  height: 60px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--bk-line);
}
.header-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--bk-text-1);
}
.header-sub {
  font-size: 13px;
  color: var(--bk-text-3);
}

/* 主体 */
.backup-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 24px 28px 40px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* 统计卡片 */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--bk-line);
  border-radius: 12px;
}
.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.stat-icon.blue {
  background: var(--bk-brand-soft);
  color: var(--bk-brand);
}
.stat-icon.green {
  background: var(--bk-success-soft);
  color: var(--bk-success);
}
.stat-icon.orange {
  background: var(--bk-warning-soft);
  color: var(--bk-warning);
}
.stat-icon.purple {
  background: var(--bk-purple-soft);
  color: var(--bk-purple);
}
.stat-meta {
  min-width: 0;
}
.stat-label {
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--bk-text-3);
}
.stat-value {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--bk-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 面板 */
.panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--bk-line);
  border-radius: 12px;
  padding: 22px 24px;
}
.panel-title h3 {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 600;
  color: var(--bk-text-1);
}
.panel-title p {
  margin: 0 0 18px;
  font-size: 13px;
  color: var(--bk-text-3);
}

/* 手动备份 */
.manual-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.native-select,
.native-input {
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--bk-line-2);
  border-radius: 8px;
  font-size: 14px;
  color: var(--bk-text-1);
  background: rgb(var(--container-bg-color));
  outline: none;
  transition: border-color 0.2s;
}
.native-select {
  min-width: 220px;
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2386868b' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 12px center;
  background-size: 16px;
  padding-right: 36px;
}
.native-input {
  width: 150px;
}
.native-select:focus,
.native-input:focus {
  border-color: var(--bk-brand);
  box-shadow: 0 0 0 3px var(--bk-brand-ring);
}
.native-select:disabled,
.native-input:disabled {
  background-color: var(--bk-canvas);
  color: var(--bk-text-4);
  cursor: not-allowed;
}

.btn-primary {
  height: 38px;
  padding: 0 20px;
  border: none;
  border-radius: 8px;
  background: var(--bk-brand);
  color: var(--bk-on-brand);
  font-size: 14px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.btn-primary:hover {
  background: var(--bk-brand-strong);
}
.btn-primary:disabled {
  background: var(--bk-brand-line);
  cursor: not-allowed;
}

.progress-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
.progress-bar {
  flex: 1;
  height: 8px;
  border-radius: 4px;
  background: var(--bk-fill);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--bk-brand), var(--bk-brand-2));
  transition: width 0.12s linear;
}
.progress-text {
  font-size: 13px;
  color: var(--bk-brand);
  min-width: 40px;
  text-align: right;
}

.hint-text {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--bk-text-3);
}

/* 定时备份设置表单 */
.form-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}
.form-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-item.disabled .form-label,
.form-item.disabled .form-tip {
  color: var(--bk-text-4);
}
.form-label {
  font-size: 13px;
  color: var(--bk-text-1);
  font-weight: 500;
}
.form-tip {
  font-size: 12px;
  color: var(--bk-success);
}
.switch {
  width: 46px;
  height: 26px;
  border-radius: 13px;
  border: none;
  background: var(--bk-switch-track);
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
  padding: 0;
}
.switch.on {
  background: var(--bk-brand);
}
.switch-dot {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: left 0.2s;
}
.switch.on .switch-dot {
  left: 23px;
}

.panel-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 20px;
}
.save-tip {
  font-size: 12px;
  color: var(--bk-success);
}

/* 备份记录表格 */
.table-wrap {
  overflow-x: auto;
}
.backup-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}
.backup-table th {
  padding: 10px 14px;
  text-align: left;
  font-size: 13px;
  font-weight: 500;
  color: var(--bk-text-3);
  background: var(--bk-surface-2);
  border-bottom: 1px solid var(--bk-line);
}
.backup-table td {
  padding: 12px 14px;
  color: var(--bk-text-1);
  border-bottom: 1px solid var(--bk-line-3);
  vertical-align: middle;
}
.backup-table tr:hover td {
  background: var(--bk-surface-3);
}
.cell-name {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--bk-brand);
  white-space: nowrap;
}
.tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
}
.tag.full {
  background: var(--bk-fill);
  color: var(--bk-text-2);
}
.tag.success {
  background: var(--bk-success-soft);
  color: var(--bk-success);
}
.tag.warn {
  background: var(--bk-warning-soft);
  color: var(--bk-warning);
}
.cell-ops {
  white-space: nowrap;
}
.op-btn {
  border: none;
  background: none;
  padding: 4px 10px;
  margin-right: 4px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--bk-brand);
  cursor: pointer;
  transition: background 0.15s;
}
.op-btn:hover {
  background: var(--bk-brand-soft);
}
.op-btn.danger {
  color: var(--bk-danger);
}
.op-btn.danger:hover {
  background: var(--bk-danger-soft);
}
.op-disabled {
  color: var(--bk-text-5);
}

/* 轻提示 */
.toast {
  position: fixed;
  top: 84px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  padding: 10px 22px;
  border-radius: 10px;
  background: var(--bk-toast);
  color: var(--bk-toast-text);
  font-size: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
}
.toast-enter-active,
.toast-leave-active {
  transition:
    transform 0.25s ease,
    opacity 0.25s ease,
    background-color 0.25s ease,
    border-color 0.25s ease,
    color 0.25s ease,
    box-shadow 0.25s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-8px);
}

/* 滚动条美化 */
.backup-body::-webkit-scrollbar {
  width: 8px;
}
.backup-body::-webkit-scrollbar-track {
  background: transparent;
}
.backup-body::-webkit-scrollbar-thumb {
  background: var(--bk-scrollbar);
  border-radius: 4px;
}
.backup-body::-webkit-scrollbar-thumb:hover {
  background: var(--bk-scrollbar-hover);
}
</style>
