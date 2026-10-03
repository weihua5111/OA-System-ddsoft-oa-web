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
  lastBackupTime: null,
  nextRunTime: null,
  running: false
});
const backupList = ref<DatabaseBackupRecord[]>([]);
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
    const [newOverview, records, config] = await Promise.all([
      fetchBackupOverview(),
      fetchBackupRecords(),
      fetchBackupConfig()
    ]);
    overview.value = newOverview;
    backupList.value = records;
    scheduled.value = config;
    backupProgress.value = backingUp.value ? Math.min(95, backupProgress.value + 5) : 0;
  } catch (error: any) {
    showToast(error?.message || '读取真实备份数据失败');
  }
}

async function startManualBackup() {
  if (backingUp.value) return;
  try {
    backupProgress.value = 10;
    const result = await createManualBackup();
    showToast(`已提交真实数据库备份：${result.name}`);
    await loadData();
  } catch (error: any) {
    backupProgress.value = 0;
    showToast(error?.message || '数据库备份失败');
  }
}

async function saveScheduled() {
  try {
    scheduled.value = await updateBackupConfig({
      enabled: scheduled.value.enabled,
      cycle: scheduled.value.cycle,
      time: scheduled.value.time,
      retention: scheduled.value.retention
    });
    overview.value.nextRunTime = scheduled.value.nextRunTime;
    savedTip.value = scheduled.value.enabled
      ? `已保存：${scheduled.value.cycle === 'daily' ? '每天' : scheduled.value.cycle === 'weekly' ? '每周一' : '每月1号'} ${scheduled.value.time} 自动执行全量备份`
      : '已保存：定时备份已关闭';
    showToast('定时备份设置已保存到后台');
  } catch (error) {
    showToast(error?.message || '保存设置失败');
  }
}

async function restoreBackup(item: DatabaseBackupRecord) {
  if (!window.confirm(`确定用备份「${item.name}」恢复当前数据库吗？恢复期间请停止业务写入。`)) return;
  try {
    await restoreDatabaseBackup(item.id);
    showToast(`数据库已从 ${item.name} 恢复`);
  } catch (error: any) {
    showToast(error?.message || '数据库恢复失败');
  }
}

async function downloadBackup(item: DatabaseBackupRecord) {
  try {
    const blob = await downloadDatabaseBackup(item.id);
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

async function removeBackup(item: DatabaseBackupRecord) {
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
  pollTimer = window.setInterval(loadData, 3000);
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
                  <td>{{ item.finishTime || item.createTime }}</td>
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
.backup-app {
  width: 100vw;
  height: 100vh;
  display: flex;
  background: #f5f5f7;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  overflow: hidden;
}
.backup-window {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #f5f5f7;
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
  border-bottom: 1px solid #e5e5ea;
}
.header-title {
  font-size: 18px;
  font-weight: 600;
  color: #1d1d1f;
}
.header-sub {
  font-size: 13px;
  color: #86868b;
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
  border: 1px solid #e5e5ea;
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
  background: #e8f0ff;
  color: #2f6fe4;
}
.stat-icon.green {
  background: #e6f7ed;
  color: #21a85d;
}
.stat-icon.orange {
  background: #fff2e6;
  color: #e67f1e;
}
.stat-icon.purple {
  background: #f0e9ff;
  color: #7a5af5;
}
.stat-meta {
  min-width: 0;
}
.stat-label {
  margin: 0 0 4px;
  font-size: 12px;
  color: #86868b;
}
.stat-value {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #1d1d1f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 面板 */
.panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid #e5e5ea;
  border-radius: 12px;
  padding: 22px 24px;
}
.panel-title h3 {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 600;
  color: #1d1d1f;
}
.panel-title p {
  margin: 0 0 18px;
  font-size: 13px;
  color: #86868b;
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
  border: 1px solid #d2d2d7;
  border-radius: 8px;
  font-size: 14px;
  color: #1d1d1f;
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
  border-color: #2f6fe4;
  box-shadow: 0 0 0 3px rgba(47, 111, 228, 0.1);
}
.native-select:disabled,
.native-input:disabled {
  background-color: #f5f5f7;
  color: #a9a9b0;
  cursor: not-allowed;
}

.btn-primary {
  height: 38px;
  padding: 0 20px;
  border: none;
  border-radius: 8px;
  background: #2f6fe4;
  color: #ffffff;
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
  background: #2558c4;
}
.btn-primary:disabled {
  background: #a8c0f0;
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
  background: #eef0f4;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #2f6fe4, #5b8def);
  transition: width 0.12s linear;
}
.progress-text {
  font-size: 13px;
  color: #2f6fe4;
  min-width: 40px;
  text-align: right;
}

.hint-text {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 14px 0 0;
  font-size: 12px;
  color: #86868b;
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
  color: #a9a9b0;
}
.form-label {
  font-size: 13px;
  color: #1d1d1f;
  font-weight: 500;
}
.form-tip {
  font-size: 12px;
  color: #21a85d;
}
.switch {
  width: 46px;
  height: 26px;
  border-radius: 13px;
  border: none;
  background: #d2d2d7;
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
  padding: 0;
}
.switch.on {
  background: #2f6fe4;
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
  color: #21a85d;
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
  color: #86868b;
  background: #fafafc;
  border-bottom: 1px solid #e5e5ea;
}
.backup-table td {
  padding: 12px 14px;
  color: #1d1d1f;
  border-bottom: 1px solid #f0f0f5;
  vertical-align: middle;
}
.backup-table tr:hover td {
  background: #fafaff;
}
.cell-name {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #2f6fe4;
  white-space: nowrap;
}
.tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
}
.tag.full {
  background: #eef0f4;
  color: #4b5870;
}
.tag.success {
  background: #e6f7ed;
  color: #21a85d;
}
.tag.warn {
  background: #fff2e6;
  color: #e67f1e;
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
  color: #2f6fe4;
  cursor: pointer;
  transition: background 0.15s;
}
.op-btn:hover {
  background: #e8f0ff;
}
.op-btn.danger {
  color: #d9534f;
}
.op-btn.danger:hover {
  background: #fdecec;
}
.op-disabled {
  color: #c5c5cc;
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
  background: rgba(29, 29, 31, 0.92);
  color: #ffffff;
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
  background: #d2d2d7;
  border-radius: 4px;
}
.backup-body::-webkit-scrollbar-thumb:hover {
  background: #86868b;
}
</style>
