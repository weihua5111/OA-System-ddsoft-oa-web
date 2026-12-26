<script setup lang="tsx">
/**
 * Redis 管理控制台
 *
 * 功能：
 * 1. 服务器概览 - 真实 Redis 服务器信息
 * 2. 实时监控图表 - 内存、连接数、命令统计
 * 3. 键管理 - 搜索、增删改、TTL、重命名
 * 4. List/Set/ZSet/Hash - 各类型增删改操作
 * 5. LUA 脚本执行
 * 6. 数据导入导出
 * 7. Web CLI 终端
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + TSX + ECharts + xterm.js
 */
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCode,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NInputNumber,
  NModal,
  NProgress,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NThing,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AddOutline,
  CloudDownloadOutline,
  CloudUploadOutline,
  CodeSlashOutline,
  CopyOutline,
  CreateOutline,
  InformationCircleOutline,
  PlayOutline,
  RefreshOutline,
  SearchOutline,
  TerminalOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import {
  fetchAddRedisList,
  fetchAddRedisSet,
  fetchAddRedisZSet,
  fetchDeleteRedisHashField,
  fetchDeleteRedisKey,
  fetchDeleteRedisKeys,
  fetchDeleteRedisListElement,
  fetchDeleteRedisSetMember,
  fetchDeleteRedisZSetMember,
  fetchRedisExists,
  fetchRedisExport,
  fetchRedisImport,
  fetchRedisInfo,
  fetchRedisKeys,
  fetchRedisScript,
  fetchRedisValue,
  fetchRenameRedisKey,
  fetchSetRedisExpire,
  fetchSetRedisHash,
  fetchSetRedisString
} from '@/service/api/monitor/redis';
import { type ECOption, useEcharts } from '@/hooks/common/echarts';
import { useAuth } from '@/hooks/business/auth';
import RedisTerminal from '@/components/common/RedisTerminal.vue';

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
// 20261114（审计 H4）：Web CLI 属命令执行级能力，无写权限不展示入口
const canUseRedisCli = computed(() => hasAuth('monitor:redis:edit'));

// ── 视图本地契约 ──
// 说明：src/typings 尚未声明 Api.Redis 命名空间（service 层 redis.ts 同样引用，属 p08/typings 协作项），
// 此处按页面实际消费字段定义本地类型，运行时数据形状不变；待全局类型补齐后可回切 Api.Redis.*。
interface RedisServerInfo {
  status?: string;
  error?: string;
  redisVersion?: string;
  redisMode?: string;
  uptimeInDays?: number | string;
  usedMemoryHuman?: string;
  usedMemoryPeakHuman?: string;
  memUsage?: string;
  connectedClients?: number;
  keyCount?: number;
}
interface RedisKeyInfo {
  key: string;
  preview?: string;
  type?: string;
  ttl?: number;
  ttlText?: string;
  sizeText?: string;
  elements?: number;
}
interface RedisValueResponse {
  type: string;
  size?: number;
  value?: unknown;
}

// ── 状态 ──
const loading = ref(false);
const keyLoading = ref(false);
const valueLoading = ref(false);
const scriptLoading = ref(false);
const serverInfo = ref<RedisServerInfo | null>(null);
const keyList = ref<RedisKeyInfo[]>([]);
const totalKeys = ref(0);
const currentPage = ref(1);
const pageSize = ref(50);
const searchPattern = ref('*');

// 选中的键
const selectedKey = ref<string | null>(null);
const keyValueData = ref<RedisValueResponse | null>(null);
const detailActiveTab = ref('string');

// 自动刷新
const autoRefresh = ref(true);
let chartTimer: number | null = null;

// ── 实时图表数据 ──
interface ChartRecord {
  time: string;
  mem: number;
  clients: number;
  keys: number;
}
const chartHistory = ref<ChartRecord[]>([]);
const maxChartPoints = 30;

const memChartOptionsFactory = (): ECOption => {
  const data = chartHistory.value;
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: { type: 'category', data: data.map(d => d.time), axisLabel: { fontSize: 10, rotate: 45 } },
    yAxis: { type: 'value', name: '内存(%)', min: 0, max: 100 },
    series: [
      {
        name: '内存使用率',
        type: 'line',
        smooth: true,
        data: data.map(d => d.mem),
        areaStyle: {},
        itemStyle: { color: '#1890ff' }
      }
    ]
  };
};

const clientsChartOptionsFactory = (): ECOption => {
  const data = chartHistory.value;
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: { type: 'category', data: data.map(d => d.time), axisLabel: { fontSize: 10, rotate: 45 } },
    yAxis: { type: 'value', name: '连接数', min: 0 },
    series: [
      { name: '客户端', type: 'line', smooth: true, data: data.map(d => d.clients), itemStyle: { color: '#52c41a' } }
    ]
  };
};

const keysChartOptionsFactory = (): ECOption => {
  const data = chartHistory.value;
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: { type: 'category', data: data.map(d => d.time), axisLabel: { fontSize: 10, rotate: 45 } },
    yAxis: { type: 'value', name: '键数量', min: 0 },
    series: [{ name: '键数量', type: 'bar', data: data.map(d => d.keys), itemStyle: { color: '#faad14' } }]
  };
};

const { domRef: memChartRef, updateOptions: updateMemChart } = useEcharts(memChartOptionsFactory);
const { domRef: clientsChartRef, updateOptions: updateClientsChart } = useEcharts(clientsChartOptionsFactory);
const { domRef: keysChartRef, updateOptions: updateKeysChart } = useEcharts(keysChartOptionsFactory);
const chartLoaded = ref(false);

// 编辑相关
const showEditModal = ref(false);
const showKeyDetailModal = ref(false);
const editForm = reactive({ key: '', value: '', expire: -1 as number, isNew: true });
const showBatchDeleteModal = ref(false);
const batchDeletePattern = ref('*');
const showTtlModal = ref(false);
const ttlForm = reactive({ key: '', ttl: -1 });
const showRenameModal = ref(false);
const renameForm = reactive({ oldKey: '', newKey: '' });

// ── List 操作 ──
const showListAddModal = ref(false);
const listAddForm = reactive({ key: '', value: '' });

// ── Set 操作 ──
const showSetAddModal = ref(false);
const setAddForm = reactive({ key: '', value: '' });

// ── ZSet 操作 ──
const showZSetAddModal = ref(false);
const zsetAddForm = reactive({ key: '', value: '', score: 0 });

// ── Hash 操作 ──
const showHashAddModal = ref(false);
const hashAddForm = reactive({ key: '', field: '', value: '' });

// ── String 编辑 ──
const showStringEditModal = ref(false);
const stringEditForm = reactive({ key: '', value: '' });

// ── LUA 脚本 ──
const showScriptModal = ref(false);
const scriptForm = reactive({ script: "return redis.call('PING')" });
const scriptResult = ref<{ success: boolean; result?: string; error?: string; type?: string } | null>(null);

// ── 导入导出 ──
const showImportModal = ref(false);
const showExportModal = ref(false);
const importForm = reactive({ data: '', overwrite: false });
const exportForm = reactive({ pattern: '*', limit: 1000 });
const exportLoading = ref(false);
const importLoading = ref(false);
const importResult = ref<{ imported: number; skipped: number; failed: number } | null>(null);

// ── Web CLI ──
const showTerminal = ref(false);

// ── 预设 LUA 脚本 ──
const presetScripts = [
  { label: 'PING', script: "return redis.call('PING')" },
  {
    label: '获取所有键',
    script:
      "local keys = redis.call('KEYS', '*'); local result = {}; for i, k in ipairs(keys) do result[i] = k; end; return table.concat(result, ',')"
  },
  { label: '获取DB大小', script: "return redis.call('DBSIZE')" },
  { label: '获取客户端列表', script: "return redis.call('CLIENT LIST')" },
  { label: '获取配置', script: "return redis.call('CONFIG', 'GET', 'maxmemory')" },
  { label: '监控命令', script: "return redis.call('INFO', 'stats')" }
];

// TTL 预设
const ttlPresets = [
  { label: '永不过期', value: -1 },
  { label: '1分钟', value: 60 },
  { label: '5分钟', value: 300 },
  { label: '15分钟', value: 900 },
  { label: '30分钟', value: 1800 },
  { label: '1小时', value: 3600 },
  { label: '6小时', value: 21600 },
  { label: '12小时', value: 43200 },
  { label: '1天', value: 86400 },
  { label: '7天', value: 604800 },
  { label: '30天', value: 2592000 }
];

const keyTypeOptions = [
  { label: 'string', value: 'string', type: 'info' },
  { label: 'list', value: 'list', type: 'success' },
  { label: 'set', value: 'set', type: 'warning' },
  { label: 'zset', value: 'zset', type: 'error' },
  { label: 'hash', value: 'hash', type: 'info' }
];

function getKeyTypeInfo(type?: string) {
  const key = type ?? '';
  const info = keyTypeOptions.find(item => item.value === key);
  return { label: info?.label || key, type: info?.type || 'default' };
}

// ── 数据加载 ──
async function loadServerInfo() {
  loading.value = true;
  try {
    const res = await fetchRedisInfo();
    if (res.data && res.data.redisVersion) {
      serverInfo.value = res.data;
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      let memPct = 0;
      if (serverInfo.value.memUsage && serverInfo.value.memUsage !== 'N/A') {
        memPct = Number.parseFloat(serverInfo.value.memUsage.replace('%', ''));
      }
      chartHistory.value.push({
        time: timeStr,
        mem: memPct,
        clients: serverInfo.value.connectedClients || 0,
        keys: serverInfo.value.keyCount || 0
      });
      if (chartHistory.value.length > maxChartPoints) chartHistory.value.shift();
      updateCharts();
    }
  } catch (error) {
    console.error('获取服务器信息失败', error);
    message.error('获取 Redis 服务器信息失败');
  } finally {
    loading.value = false;
  }
}

function updateCharts() {
  if (!chartLoaded.value) chartLoaded.value = true;
  updateMemChart(() => memChartOptionsFactory());
  updateClientsChart(() => clientsChartOptionsFactory());
  updateKeysChart(() => keysChartOptionsFactory());
}

async function loadKeys() {
  keyLoading.value = true;
  try {
    const res = await fetchRedisKeys({
      pattern: searchPattern.value || '*',
      page: currentPage.value,
      size: pageSize.value
    });
    if (res.data) {
      // service 响应以索引签名承接后端 list 字段，这里按视图契约精确收窄
      const data = res.data as { list?: RedisKeyInfo[]; total?: number };
      if (data.list) {
        keyList.value = data.list;
        totalKeys.value = data.total || 0;
      }
    }
  } catch (error) {
    console.error('获取键列表失败', error);
    message.error('获取键列表失败');
  } finally {
    keyLoading.value = false;
  }
}

function handleSearch() {
  currentPage.value = 1;
  loadKeys();
}

async function viewKey(key: string) {
  selectedKey.value = key;
  detailActiveTab.value = 'string';
  valueLoading.value = true;
  keyValueData.value = null;
  showKeyDetailModal.value = true;
  try {
    const res = await fetchRedisValue(key);
    if (res.data) {
      // service 响应 type 可选，视图详情模型要求 string，缺失时归一为空串（模板按非 hash/list/set/zset 走 string 分支）
      const data = res.data;
      keyValueData.value = {
        type: data.type ?? '',
        size: typeof data.size === 'number' ? data.size : undefined,
        value: data.value
      };
      if (data.type === 'hash') detailActiveTab.value = 'hash';
      else if (data.type === 'list') detailActiveTab.value = 'list';
      else if (data.type === 'set') detailActiveTab.value = 'set';
      else if (data.type === 'zset') detailActiveTab.value = 'zset';
      else detailActiveTab.value = 'string';
    } else {
      console.warn('[viewKey] res.data missing', res);
    }
  } catch (error) {
    console.error('[viewKey] exception:', error);
    message.error(`获取键值失败: ${String(error)}`);
    keyValueData.value = null;
  } finally {
    valueLoading.value = false;
  }
}

function closeKeyDetail() {
  showKeyDetailModal.value = false;
  selectedKey.value = null;
  keyValueData.value = null;
}

// ── 自动刷新 ──
// 原先 10s 与 5s 两个定时器都调 loadServerInfo，10s 节点重复回源；
// 5s 定时器已满足刷新需求，合并为单一 5s 定时器；页面隐藏时暂停。
function startAutoRefresh() {
  stopAutoRefresh();
  chartTimer = window.setInterval(() => {
    if (document.hidden) return;
    if (autoRefresh.value) loadServerInfo();
  }, 5000);
}

function stopAutoRefresh() {
  if (chartTimer) {
    clearInterval(chartTimer);
    chartTimer = null;
  }
}

function toggleAutoRefresh(checked: boolean) {
  autoRefresh.value = checked;
  if (checked) startAutoRefresh();
  else stopAutoRefresh();
}

// ── CRUD ──
function openNewKeyModal() {
  editForm.key = '';
  editForm.value = '';
  editForm.expire = -1;
  editForm.isNew = true;
  showEditModal.value = true;
}

function openEditModal(key: string) {
  editForm.key = key;
  editForm.value = '';
  editForm.expire = -1;
  editForm.isNew = false;
  showEditModal.value = true;
  viewKey(key);
}

async function saveKeyValue() {
  if (!editForm.key) {
    message.warning('请输入键名');
    return;
  }
  try {
    if (editForm.isNew) {
      const exists = await fetchRedisExists(editForm.key);
      if (exists.data) {
        message.warning('键已存在，请使用编辑功能');
        return;
      }
    }
    await fetchSetRedisString({
      key: editForm.key,
      value: editForm.value,
      expire: editForm.expire > 0 ? editForm.expire : undefined
    });
    message.success(editForm.isNew ? '创建成功' : '保存成功');
    showEditModal.value = false;
    loadKeys();
  } catch (error) {
    message.error('保存失败');
  }
}

async function deleteKey(key: string) {
  dialog.warning({
    title: '删除确认',
    content: `确定要删除键 "${key}" 吗？此操作不可恢复！`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchDeleteRedisKey(key);
        message.success('删除成功');
        if (selectedKey.value === key) closeKeyDetail();
        loadKeys();
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

async function batchDeleteKeys() {
  if (!batchDeletePattern.value) {
    message.warning('请输入匹配模式');
    return;
  }
  dialog.warning({
    title: '警告',
    content: `确定要删除匹配 "${batchDeletePattern.value}" 的所有键吗？此操作不可恢复！`,
    positiveText: '确定删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchDeleteRedisKeys({ pattern: batchDeletePattern.value });
        message.success('批量删除成功');
        showBatchDeleteModal.value = false;
        loadKeys();
        if (selectedKey.value?.includes(batchDeletePattern.value.replace('*', ''))) closeKeyDetail();
      } catch (error) {
        message.error('批量删除失败');
      }
    }
  });
}

function openTtlModal(key: string) {
  ttlForm.key = key;
  ttlForm.ttl = -1;
  showTtlModal.value = true;
}

async function saveTtl() {
  try {
    await fetchSetRedisExpire(ttlForm.key, ttlForm.ttl);
    message.success('TTL 设置成功');
    showTtlModal.value = false;
    loadKeys();
    if (selectedKey.value === ttlForm.key) viewKey(ttlForm.key);
  } catch (error) {
    message.error('设置 TTL 失败');
  }
}

function openRenameModal(key: string) {
  renameForm.oldKey = key;
  renameForm.newKey = '';
  showRenameModal.value = true;
}

async function doRename() {
  if (!renameForm.newKey) {
    message.warning('请输入新键名');
    return;
  }
  if (renameForm.oldKey === renameForm.newKey) {
    message.warning('新键名不能与原键名相同');
    return;
  }
  try {
    await fetchRenameRedisKey({ oldKey: renameForm.oldKey, newKey: renameForm.newKey });
    message.success('重命名成功');
    showRenameModal.value = false;
    if (selectedKey.value === renameForm.oldKey) {
      selectedKey.value = renameForm.newKey;
      viewKey(renameForm.newKey);
    }
    loadKeys();
  } catch (error: any) {
    message.error(error?.message || '重命名失败');
  }
}

function copyKey(key: string) {
  navigator.clipboard.writeText(key);
  message.success('已复制到剪贴板');
}

// ── List ──
async function addListElement() {
  if (!listAddForm.value) {
    message.warning('请输入元素值');
    return;
  }
  try {
    await fetchAddRedisList({ key: listAddForm.key, value: listAddForm.value });
    message.success('添加成功');
    showListAddModal.value = false;
    viewKey(listAddForm.key);
  } catch (error) {
    message.error('添加失败');
  }
}
async function deleteListElement(key: string, value: string) {
  try {
    await fetchDeleteRedisListElement({ key, value });
    message.success('删除成功');
    viewKey(key);
  } catch (error) {
    message.error('删除失败');
  }
}

// ── Set ──
async function addSetElement() {
  if (!setAddForm.value) {
    message.warning('请输入元素值');
    return;
  }
  try {
    await fetchAddRedisSet({ key: setAddForm.key, value: setAddForm.value });
    message.success('添加成功');
    showSetAddModal.value = false;
    viewKey(setAddForm.key);
  } catch (error) {
    message.error('添加失败');
  }
}
async function deleteSetMember(key: string, value: string) {
  try {
    await fetchDeleteRedisSetMember({ key, value });
    message.success('删除成功');
    viewKey(key);
  } catch (error) {
    message.error('删除失败');
  }
}

// ── ZSet ──
async function addZSetElement() {
  if (!zsetAddForm.value) {
    message.warning('请输入元素值');
    return;
  }
  try {
    await fetchAddRedisZSet({ key: zsetAddForm.key, value: zsetAddForm.value, score: zsetAddForm.score });
    message.success('添加成功');
    showZSetAddModal.value = false;
    viewKey(zsetAddForm.key);
  } catch (error) {
    message.error('添加失败');
  }
}
async function deleteZSetMember(key: string, value: string) {
  try {
    await fetchDeleteRedisZSetMember({ key, value });
    message.success('删除成功');
    viewKey(key);
  } catch (error) {
    message.error('删除失败');
  }
}

// ── Hash ──
async function addHashField() {
  if (!hashAddForm.field || !hashAddForm.value) {
    message.warning('请输入字段名和值');
    return;
  }
  try {
    await fetchSetRedisHash({ key: hashAddForm.key, field: hashAddForm.field, value: hashAddForm.value });
    message.success('添加成功');
    showHashAddModal.value = false;
    viewKey(hashAddForm.key);
  } catch (error) {
    message.error('添加失败');
  }
}
async function deleteHashField(key: string, field: string) {
  try {
    await fetchDeleteRedisHashField({ key, field });
    message.success('删除成功');
    viewKey(key);
  } catch (error) {
    message.error('删除失败');
  }
}

// ── String 编辑 ──
async function saveStringValue() {
  if (!stringEditForm.key) {
    message.warning('键名不能为空');
    return;
  }
  try {
    await fetchSetRedisString({ key: stringEditForm.key, value: stringEditForm.value });
    message.success('保存成功');
    showStringEditModal.value = false;
    viewKey(stringEditForm.key);
  } catch (error) {
    message.error('保存失败');
  }
}

// ── 打开添加弹窗 ──
function openAddModal(key: string, type: string) {
  if (type === 'list') {
    listAddForm.key = key;
    listAddForm.value = '';
    showListAddModal.value = true;
  } else if (type === 'set') {
    setAddForm.key = key;
    setAddForm.value = '';
    showSetAddModal.value = true;
  } else if (type === 'zset') {
    zsetAddForm.key = key;
    zsetAddForm.value = '';
    zsetAddForm.score = 0;
    showZSetAddModal.value = true;
  } else if (type === 'hash') {
    hashAddForm.key = key;
    hashAddForm.field = '';
    hashAddForm.value = '';
    showHashAddModal.value = true;
  }
}

// ── LUA 脚本 ──
function usePresetScript(script: string) {
  scriptForm.script = script;
  scriptResult.value = null;
}

async function executeScript() {
  if (!scriptForm.script.trim()) {
    message.warning('请输入 LUA 脚本');
    return;
  }
  scriptLoading.value = true;
  scriptResult.value = null;
  try {
    const res = await fetchRedisScript(scriptForm.script);
    if (res.data) {
      scriptResult.value = {
        success: res.data.success !== false,
        result: res.data.result,
        error: res.data.error,
        type: res.data.type
      };
    }
  } catch (error: any) {
    scriptResult.value = { success: false, error: error?.message || '执行失败' };
  } finally {
    scriptLoading.value = false;
  }
}

// ── 导出 ──
async function doExport() {
  exportLoading.value = true;
  try {
    const res = await fetchRedisExport({ pattern: exportForm.pattern, limit: exportForm.limit });
    // res 已经是 Blob（transform 对 blob 类型直接返回 response.data）
    const blob = res instanceof Blob ? res : new Blob([res as unknown as BlobPart], { type: 'application/json' });
    // 检查是否是错误 JSON
    if (blob.type === 'application/json' || blob.type === '') {
      const text = await blob.text();
      if (text.startsWith('{"error":')) {
        const err = JSON.parse(text);
        message.error(`导出失败: ${err.error}`);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `redis-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      message.success('导出成功');
    } else {
      message.error('导出失败：无效的响应格式');
    }
    showExportModal.value = false;
  } catch (error) {
    message.error('导出失败');
  } finally {
    exportLoading.value = false;
  }
}

// ── 导入 ──
async function doImport() {
  if (!importForm.data.trim()) {
    message.warning('请粘贴 JSON 数据');
    return;
  }
  importLoading.value = true;
  importResult.value = null;
  try {
    const res = await fetchRedisImport({ data: importForm.data, overwrite: importForm.overwrite });
    if (res.data && res.data.success !== false) {
      importResult.value = {
        imported: res.data.imported || 0,
        skipped: res.data.skipped || 0,
        failed: res.data.failed || 0
      };
      loadKeys();
    } else {
      // 导入结果契约为 { success, imported, skipped, failed, error? }，无 msg 字段
      message.error(res.data?.error || '导入失败');
    }
  } catch (error: any) {
    message.error(error?.message || '导入失败');
  } finally {
    importLoading.value = false;
  }
}

// ── 格式化 ──
function formatValueForDisplay(value: any, type: string): string {
  if (value === null || value === undefined) return '(null)';

  // 处理 Kryo 序列化格式：["java.util.LinkedList",[["java.util.LinkedHashMap",{...}]]
  if (typeof value === 'string' && value.startsWith('["') && value.includes('.java.')) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length >= 2) {
        const className = parsed[0];
        const data = parsed[1];
        // 去掉包名前缀显示更简洁
        const shortClassName = className.split('.').pop() || className;
        return `[Kryo ${shortClassName}]\n${JSON.stringify(data, null, 2)}`;
      }
    } catch {
      // 解析失败，输出原始字符串
    }
  }

  if (type === 'hash' || type === 'zset') return JSON.stringify(value, null, 2);
  if (Array.isArray(value)) return value.join('\n');
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

// ── 表格列 ──
const keyColumns: DataTableColumns<RedisKeyInfo> = [
  {
    title: '键名',
    key: 'key',
    width: 280,
    ellipsis: { tooltip: true },
    render: row => (
      <NSpace align="center" size="small">
        <span
          style={{
            maxWidth: '180px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: 'block',
            cursor: 'pointer',
            color: 'var(--n-color-primary)'
          }}
          onClick={() => viewKey(row.key)}
        >
          <NText code>{row.key}</NText>
        </span>
        <NTooltip v-slots={{ default: () => '复制键名' }}>
          <NButton
            quaternary
            size="tiny"
            onClick={e => {
              e.stopPropagation();
              copyKey(row.key);
            }}
          >
            <NIcon aria-hidden="true">
              <CopyOutline />
            </NIcon>
          </NButton>
        </NTooltip>
      </NSpace>
    )
  },
  {
    title: '值',
    key: 'preview',
    width: 200,
    ellipsis: { tooltip: { contentStyle: 'max-width: 300px; word-break: break-all;', delay: 300 } },
    render: row => (
      <NText depth={3} code style={{ fontSize: '11px' }}>
        {row.preview || '-'}
      </NText>
    )
  },
  {
    title: '类型',
    key: 'type',
    width: 70,
    render: row => (
      <NTag type={getKeyTypeInfo(row.type).type as any} size="small">
        {getKeyTypeInfo(row.type).label}
      </NTag>
    )
  },
  {
    title: 'TTL',
    key: 'ttlText',
    width: 90,
    render: row => <NText type={(row.ttl ?? 0) < 0 ? 'success' : (row.ttl ?? 0) < 300 ? 'warning' : 'default'}>{row.ttlText}</NText>
  },
  { title: '大小', key: 'sizeText', width: 80, render: row => <NText depth={3}>{row.sizeText || '-'}</NText> },
  { title: '元素', key: 'elements', width: 60, render: row => <NText depth={3}>{row.elements ?? '-'}</NText> },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: row => (
      <NSpace size="small">
        <NTooltip v-slots={{ default: () => '查看' }}>
          <NButton size="tiny" onClick={() => viewKey(row.key)}>
            <NIcon aria-hidden="true">
              <InformationCircleOutline />
            </NIcon>
          </NButton>
        </NTooltip>
        <NTooltip v-slots={{ default: () => 'TTL' }}>
          <NButton size="tiny" onClick={() => openTtlModal(row.key)}>
            <NIcon aria-hidden="true">
              <TimeOutline />
            </NIcon>
          </NButton>
        </NTooltip>
        <NTooltip v-slots={{ default: () => '编辑' }}>
          <NButton size="tiny" onClick={() => openEditModal(row.key)}>
            <NIcon aria-hidden="true">
              <CreateOutline />
            </NIcon>
          </NButton>
        </NTooltip>
        <NTooltip v-slots={{ default: () => '删除' }}>
          <NButton size="tiny" type="error" onClick={() => deleteKey(row.key)}>
            <NIcon aria-hidden="true">
              <TrashOutline />
            </NIcon>
          </NButton>
        </NTooltip>
      </NSpace>
    )
  }
];

// ── 各类型列定义 ──
const listColumns = (key: string) =>
  [
    { title: '#', key: 'index', width: 60 },
    { title: '值', key: 'value', render: (row: any) => <NText code>{row.value}</NText> },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (row: any) => (
        <NTooltip v-slots={{ default: () => '删除' }}>
          <NButton
            size="tiny"
            type="error"
            onClick={() => {
              dialog.warning({
                title: '删除确认',
                content: `确定删除该列表元素吗？`,
                positiveText: '确认',
                negativeText: '取消',
                onPositiveClick: () => deleteListElement(key, row.value)
              });
            }}
          >
            删除
          </NButton>
        </NTooltip>
      )
    }
  ] as DataTableColumns<any>;

const setColumns = (key: string) =>
  [
    { title: '值', key: 'value', render: (row: any) => <NText code>{row.value}</NText> },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (row: any) => (
        <NTooltip v-slots={{ default: () => '删除' }}>
          <NButton
            size="tiny"
            type="error"
            onClick={() => {
              dialog.warning({
                title: '删除确认',
                content: `确定删除该 Set 成员吗？`,
                positiveText: '确认',
                negativeText: '取消',
                onPositiveClick: () => deleteSetMember(key, row.value)
              });
            }}
          >
            删除
          </NButton>
        </NTooltip>
      )
    }
  ] as DataTableColumns<any>;

const zsetColumns = (key: string) =>
  [
    { title: '分值', key: 'score', width: 100 },
    { title: '值', key: 'value', render: (row: any) => <NText code>{row.value}</NText> },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (row: any) => (
        <NTooltip v-slots={{ default: () => '删除' }}>
          <NButton
            size="tiny"
            type="error"
            onClick={() => {
              dialog.warning({
                title: '删除确认',
                content: `确定删除该 ZSet 成员吗？`,
                positiveText: '确认',
                negativeText: '取消',
                onPositiveClick: () => deleteZSetMember(key, row.value)
              });
            }}
          >
            删除
          </NButton>
        </NTooltip>
      )
    }
  ] as DataTableColumns<any>;

const hashColumns = (key: string) =>
  [
    { title: '字段', key: 'field', width: 200, render: (row: any) => <NText code>{row.field}</NText> },
    { title: '值', key: 'value', render: (row: any) => <NText code>{row.value}</NText> },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (row: any) => (
        <NTooltip v-slots={{ default: () => '删除' }}>
          <NButton
            size="tiny"
            type="error"
            onClick={() => {
              dialog.warning({
                title: '删除确认',
                content: `确定删除该 Hash 字段吗？`,
                positiveText: '确认',
                negativeText: '取消',
                onPositiveClick: () => deleteHashField(key, row.field)
              });
            }}
          >
            删除
          </NButton>
        </NTooltip>
      )
    }
  ] as DataTableColumns<any>;

// ── 解析内存使用率 ──
function getMemUsagePct(): number {
  if (!serverInfo.value?.memUsage || serverInfo.value.memUsage === 'N/A') return 0;
  return Number.parseFloat(serverInfo.value.memUsage.replace('%', '')) || 0;
}

onMounted(() => {
  loadServerInfo();
  loadKeys();
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});
</script>

<template>
  <div class="redis-console">
    <NSpin :show="loading">
      <!-- 服务器概览 -->
      <NCard title="服务器概览" :bordered="false" size="small">
        <template #header-extra>
          <NSpace align="center" :size="12">
            <NSwitch
              :value="autoRefresh"
              :unchecked-value="false"
              :checked-value="true"
              size="small"
              @update:value="toggleAutoRefresh"
            >
              {{ autoRefresh ? '5s刷新中' : '已停止' }}
            </NSwitch>
            <NButton size="small" @click="loadServerInfo">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </template>

        <NAlert v-if="!serverInfo || serverInfo.status === 'error'" type="error" :show-icon="true">
          Redis 连接失败: {{ serverInfo?.error || '请检查 Redis 服务是否启动' }}
        </NAlert>

        <template v-else>
          <NGrid :cols="4" :x-gap="16" :y-gap="12" class="mb-3">
            <NGi><NStatistic label="Redis 版本" :value="serverInfo.redisVersion" /></NGi>
            <NGi><NStatistic label="运行模式" :value="serverInfo.redisMode" /></NGi>
            <NGi><NStatistic label="运行时间" :value="serverInfo.uptimeInDays" /></NGi>
            <NGi><NStatistic label="键数量" :value="totalKeys" /></NGi>
            <NGi><NStatistic label="已用内存" :value="serverInfo.usedMemoryHuman" /></NGi>
            <NGi><NStatistic label="内存峰值" :value="serverInfo.usedMemoryPeakHuman" /></NGi>
            <NGi>
              <NStatistic label="内存使用率">
                <template #default>
                  <NSpace align="center">
                    <NText>{{ serverInfo.memUsage }}</NText>
                    <NProgress
                      type="line"
                      :percentage="getMemUsagePct()"
                      :height="12"
                      :show-indicator="false"
                      :color="getMemUsagePct() > 80 ? '#ff4d4f' : getMemUsagePct() > 60 ? '#faad14' : '#52c41a'"
                    />
                  </NSpace>
                </template>
              </NStatistic>
            </NGi>
            <NGi><NStatistic label="连接客户端" :value="serverInfo.connectedClients" /></NGi>
          </NGrid>

          <!-- 实时图表 -->
          <div v-if="chartLoaded" class="chart-grid">
            <div class="chart-item">
              <div class="chart-title">内存使用率趋势</div>
              <div ref="memChartRef" class="chart-canvas" />
            </div>
            <div class="chart-item">
              <div class="chart-title">客户端连接趋势</div>
              <div ref="clientsChartRef" class="chart-canvas" />
            </div>
            <div class="chart-item">
              <div class="chart-title">键数量趋势</div>
              <div ref="keysChartRef" class="chart-canvas" />
            </div>
          </div>
        </template>
      </NCard>

      <!-- 键管理 -->
      <NCard title="键管理" :bordered="false" size="small" class="mt-4">
        <template #header-extra>
          <NSpace align="center" :size="12">
            <NInputGroup>
              <NInput
                v-model:value="searchPattern"
                placeholder="匹配模式，如: user:*"
                style="width: 250px"
                clearable
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                </template>
              </NInput>
              <NButton type="primary" @click="handleSearch">搜索</NButton>
            </NInputGroup>
            <NButton type="primary" @click="openNewKeyModal">
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              新建键
            </NButton>
            <NButton @click="showBatchDeleteModal = true">
              <template #icon>
                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              </template>
              批量删除
            </NButton>
            <NButton @click="loadKeys">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
            <NButton type="info" @click="showScriptModal = true">
              <template #icon>
                <NIcon aria-hidden="true"><CodeSlashOutline /></NIcon>
              </template>
              LUA脚本
            </NButton>
            <NButton @click="showExportModal = true">
              <template #icon>
                <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
              </template>
              导出
            </NButton>
            <NButton @click="showImportModal = true">
              <template #icon>
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
              </template>
              导入
            </NButton>
            <NButton v-if="canUseRedisCli" type="warning" @click="showTerminal = true">
              <template #icon>
                <NIcon aria-hidden="true"><TerminalOutline /></NIcon>
              </template>
              CLI终端
            </NButton>
          </NSpace>
        </template>

        <NSpin :show="keyLoading">
          <NDataTable
            :columns="keyColumns"
            :data="keyList"
            :pagination="{
              page: currentPage,
              pageSize: pageSize,
              pageSizes: [20, 50, 100, 200],
              pageCount: Math.ceil(totalKeys / pageSize) || 1,
              onUpdatePage: p => {
                currentPage = p;
                loadKeys();
              },
              onUpdatePageSize: s => {
                pageSize = s;
                loadKeys();
              }
            }"
            :row-key="(row: RedisKeyInfo) => row.key"
            :row-props="(row: RedisKeyInfo) => ({ style: 'cursor: pointer', onClick: () => viewKey(row.key) })"
            :scroll-x="900"
            striped
          />
        </NSpin>
      </NCard>

      <!-- 键值详情 -->
      <NModal
        v-model:show="showKeyDetailModal"
        preset="card"
        :title="'键值详情: ' + selectedKey"
        style="width: 80vw; max-width: 900px"
        :mask-closable="true"
      >
        <template #header-extra>
          <NSpace>
            <NButton size="small" @click="openRenameModal(selectedKey!)">重命名</NButton>
            <NButton size="small" @click="openEditModal(selectedKey!)">编辑</NButton>
            <NButton size="small" type="error" @click="deleteKey(selectedKey!)">删除</NButton>
            <NButton size="small" @click="closeKeyDetail">关闭</NButton>
          </NSpace>
        </template>

        <NSpin :show="valueLoading">
          <template v-if="keyValueData">
            <NDescriptions :column="3" label-placement="left" size="small" class="mb-3">
              <NDescriptionsItem label="类型">
                <NTag :type="getKeyTypeInfo(keyValueData.type).type as any" size="small">{{ keyValueData.type }}</NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="大小">{{ keyValueData.size }}</NDescriptionsItem>
              <NDescriptionsItem label="键名">
                <NText code>{{ selectedKey }}</NText>
              </NDescriptionsItem>
            </NDescriptions>

            <!-- 非 String 类型有 Tab -->
            <NTabs
              v-if="['list', 'set', 'zset', 'hash'].includes(keyValueData.type)"
              v-model:value="detailActiveTab"
              type="line"
              class="mb-3"
            >
              <NTabPane name="string" tab="原始值" display-directive="show">
                <NScrollbar style="max-height: 400px">
                  <NCode
                    :code="formatValueForDisplay(keyValueData.value, keyValueData.type)"
                    language="json"
                    style="white-space: pre-wrap; word-break: break-all"
                  />
                </NScrollbar>
              </NTabPane>
              <NTabPane v-if="keyValueData.type === 'list'" name="list" tab="列表操作" display-directive="show">
                <NSpace class="mb-3">
                  <NButton size="small" type="primary" @click="openAddModal(selectedKey!, 'list')">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    </template>
                    添加元素
                  </NButton>
                </NSpace>
                <NDataTable
                  :columns="listColumns(selectedKey!)"
                  :data="
                    (Array.isArray(keyValueData.value) ? keyValueData.value : []).map((v: unknown, i: number) => ({
                      index: i,
                      value: v
                    }))
                  "
                  size="small"
                  scroll-x="400"
                  :pagination="{ pageSize: 20 }"
                />
              </NTabPane>
              <NTabPane v-if="keyValueData.type === 'set'" name="set" tab="集合操作" display-directive="show">
                <NSpace class="mb-3">
                  <NButton size="small" type="primary" @click="openAddModal(selectedKey!, 'set')">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    </template>
                    添加元素
                  </NButton>
                </NSpace>
                <NDataTable
                  :columns="setColumns(selectedKey!)"
                  :data="(Array.isArray(keyValueData.value) ? keyValueData.value : []).map((v: unknown) => ({ value: v }))"
                  size="small"
                  scroll-x="400"
                  :pagination="{ pageSize: 20 }"
                />
              </NTabPane>
              <NTabPane v-if="keyValueData.type === 'zset'" name="zset" tab="有序集合操作" display-directive="show">
                <NSpace class="mb-3">
                  <NButton size="small" type="primary" @click="openAddModal(selectedKey!, 'zset')">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    </template>
                    添加元素
                  </NButton>
                </NSpace>
                <NDataTable
                  :columns="zsetColumns(selectedKey!)"
                  :data="
                    (Array.isArray(keyValueData.value) ? keyValueData.value : []).map((v: unknown) => ({ value: v, score: 0 }))
                  "
                  size="small"
                  scroll-x="500"
                  :pagination="{ pageSize: 20 }"
                />
              </NTabPane>
              <NTabPane v-if="keyValueData.type === 'hash'" name="hash" tab="Hash 操作" display-directive="show">
                <NSpace class="mb-3">
                  <NButton size="small" type="primary" @click="openAddModal(selectedKey!, 'hash')">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    </template>
                    添加字段
                  </NButton>
                </NSpace>
                <NDataTable
                  :columns="hashColumns(selectedKey!)"
                  :data="Object.entries(keyValueData.value as Record<string, string> || {}).map(([field, value]) => ({ field, value }))"
                  size="small"
                  scroll-x="600"
                  :pagination="{ pageSize: 20 }"
                />
              </NTabPane>
            </NTabs>

            <!-- String 类型直接显示 -->
            <template v-else>
              <NDivider>值</NDivider>
              <NScrollbar style="max-height: 400px">
                <NCode
                  :code="formatValueForDisplay(keyValueData.value, keyValueData.type)"
                  language="json"
                  style="white-space: pre-wrap; word-break: break-all"
                />
                <NSpace class="mt-3">
                  <NButton
                    size="small"
                    @click="{ stringEditForm.key = selectedKey!; stringEditForm.value = String(keyValueData.value || ''); showStringEditModal = true; }"
                  >
                    编辑值
                  </NButton>
                </NSpace>
              </NScrollbar>
            </template>
          </template>
          <NEmpty v-else description="无法读取该键的值，可能已过期或不存在" />
        </NSpin>
      </NModal>
    </NSpin>

    <!-- 新建/编辑键弹窗 -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :title="editForm.isNew ? '新建键（String）' : '编辑键'"
      style="width: 600px"
    >
      <NForm label-placement="left" label-width="80">
        <NFormItem label="键名">
          <NInput v-model:value="editForm.key" placeholder="输入键名" :disabled="!editForm.isNew" />
        </NFormItem>
        <NFormItem label="值">
          <NInput
            v-model:value="editForm.value"
            type="textarea"
            placeholder="输入值"
            :autosize="{ minRows: 4, maxRows: 10 }"
          />
        </NFormItem>
        <NFormItem label="过期时间">
          <NSelect v-model:value="editForm.expire" :options="ttlPresets" placeholder="选择过期时间" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showEditModal = false">取消</NButton>
          <NButton type="primary" @click="saveKeyValue">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 批量删除 -->
    <NModal v-model:show="showBatchDeleteModal" preset="card" title="批量删除" style="width: 500px">
      <NAlert type="warning" :show-icon="true">批量删除将删除所有匹配模式的键，此操作不可恢复！</NAlert>
      <NFormItem label="匹配模式" class="mt-4">
        <NInput v-model:value="batchDeletePattern" placeholder="输入匹配模式，如: user:*" />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showBatchDeleteModal = false">取消</NButton>
          <NButton type="error" @click="batchDeleteKeys">删除</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- TTL -->
    <NModal v-model:show="showTtlModal" preset="card" title="设置过期时间" style="width: 400px">
      <NFormItem label="键名">
        <NText code>{{ ttlForm.key }}</NText>
      </NFormItem>
      <NFormItem label="过期时间">
        <NSelect v-model:value="ttlForm.ttl" :options="ttlPresets" placeholder="选择过期时间" />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showTtlModal = false">取消</NButton>
          <NButton type="primary" @click="saveTtl">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 重命名 -->
    <NModal v-model:show="showRenameModal" preset="card" title="重命名键" style="width: 500px">
      <NFormItem label="原键名">
        <NText code>{{ renameForm.oldKey }}</NText>
      </NFormItem>
      <NFormItem label="新键名"><NInput v-model:value="renameForm.newKey" placeholder="输入新键名" /></NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRenameModal = false">取消</NButton>
          <NButton type="primary" @click="doRename">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- String 编辑 -->
    <NModal v-model:show="showStringEditModal" preset="card" title="编辑 String 值" style="width: 600px">
      <NFormItem label="键名">
        <NText code>{{ stringEditForm.key }}</NText>
      </NFormItem>
      <NFormItem label="值">
        <NInput v-model:value="stringEditForm.value" type="textarea" :autosize="{ minRows: 6, maxRows: 16 }" />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showStringEditModal = false">取消</NButton>
          <NButton type="primary" @click="saveStringValue">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- List 添加 -->
    <NModal v-model:show="showListAddModal" preset="card" title="添加 List 元素" style="width: 500px">
      <NFormItem label="键名">
        <NText code>{{ listAddForm.key }}</NText>
      </NFormItem>
      <NFormItem label="元素值">
        <NInput
          v-model:value="listAddForm.value"
          type="textarea"
          placeholder="输入元素值"
          :autosize="{ minRows: 3, maxRows: 8 }"
        />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showListAddModal = false">取消</NButton>
          <NButton type="primary" @click="addListElement">添加</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Set 添加 -->
    <NModal v-model:show="showSetAddModal" preset="card" title="添加 Set 元素" style="width: 500px">
      <NFormItem label="键名">
        <NText code>{{ setAddForm.key }}</NText>
      </NFormItem>
      <NFormItem label="元素值">
        <NInput
          v-model:value="setAddForm.value"
          type="textarea"
          placeholder="输入元素值"
          :autosize="{ minRows: 3, maxRows: 8 }"
        />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSetAddModal = false">取消</NButton>
          <NButton type="primary" @click="addSetElement">添加</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- ZSet 添加 -->
    <NModal v-model:show="showZSetAddModal" preset="card" title="添加 ZSet 元素" style="width: 500px">
      <NFormItem label="键名">
        <NText code>{{ zsetAddForm.key }}</NText>
      </NFormItem>
      <NFormItem label="分值（Score）">
        <NInputNumber v-model:value="zsetAddForm.score" :precision="0" style="width: 100%" />
      </NFormItem>
      <NFormItem label="元素值">
        <NInput
          v-model:value="zsetAddForm.value"
          type="textarea"
          placeholder="输入元素值"
          :autosize="{ minRows: 3, maxRows: 8 }"
        />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showZSetAddModal = false">取消</NButton>
          <NButton type="primary" @click="addZSetElement">添加</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Hash 添加 -->
    <NModal v-model:show="showHashAddModal" preset="card" title="添加 Hash 字段" style="width: 500px">
      <NFormItem label="键名">
        <NText code>{{ hashAddForm.key }}</NText>
      </NFormItem>
      <NFormItem label="字段名"><NInput v-model:value="hashAddForm.field" placeholder="输入字段名" /></NFormItem>
      <NFormItem label="字段值">
        <NInput
          v-model:value="hashAddForm.value"
          type="textarea"
          placeholder="输入字段值"
          :autosize="{ minRows: 3, maxRows: 8 }"
        />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showHashAddModal = false">取消</NButton>
          <NButton type="primary" @click="addHashField">添加</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- LUA 脚本 -->
    <NModal v-model:show="showScriptModal" preset="card" title="LUA 脚本执行" style="width: 800px">
      <NSpace vertical :size="12">
        <NSpace>
          <NText depth="3">预设脚本:</NText>
          <NTag
            v-for="ps in presetScripts"
            :key="ps.label"
            size="small"
            round
            clickable
            @click="usePresetScript(ps.script)"
          >
            {{ ps.label }}
          </NTag>
        </NSpace>
        <NFormItem label="LUA 脚本" label-placement="top">
          <NInput
            v-model:value="scriptForm.script"
            type="textarea"
            placeholder="输入 LUA 脚本，如: return redis.call('PING')"
            :autosize="{ minRows: 6, maxRows: 12 }"
          />
        </NFormItem>
        <NSpace justify="end">
          <NButton @click="showScriptModal = false">关闭</NButton>
          <NButton type="primary" :loading="scriptLoading" @click="executeScript">
            <template #icon>
              <NIcon aria-hidden="true"><PlayOutline /></NIcon>
            </template>
            执行
          </NButton>
        </NSpace>

        <template v-if="scriptResult">
          <NAlert v-if="scriptResult.success" type="success" title="执行成功" :show-icon="true">
            <NCode
              :code="scriptResult.result || '(nil)'"
              language="bash"
              style="white-space: pre-wrap; word-break: break-all"
            />
          </NAlert>
          <NAlert v-else type="error" title="执行失败" :show-icon="true">
            {{ scriptResult.error }}
          </NAlert>
        </template>
      </NSpace>
    </NModal>

    <!-- 导出 -->
    <NModal v-model:show="showExportModal" preset="card" title="导出 Redis 数据" style="width: 500px">
      <NSpace vertical :size="12">
        <NAlert type="info" :show-icon="true">导出匹配模式下的所有键值为 JSON 格式文件</NAlert>
        <NFormItem label="匹配模式">
          <NInput v-model:value="exportForm.pattern" placeholder="* 或 user:*" />
        </NFormItem>
        <NFormItem label="最大数量">
          <NInputNumber v-model:value="exportForm.limit" :min="1" :max="10000" style="width: 100%" />
        </NFormItem>
      </NSpace>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showExportModal = false">取消</NButton>
          <NButton type="primary" :loading="exportLoading" @click="doExport">
            <template #icon>
              <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
            </template>
            导出
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 导入 -->
    <NModal v-model:show="showImportModal" preset="card" title="导入 Redis 数据" style="width: 600px">
      <NSpace vertical :size="12">
        <NAlert type="warning" :show-icon="true">导入 JSON 格式的 Redis 数据，支持通过导出功能生成的文件</NAlert>
        <NFormItem label="JSON 数据">
          <NInput
            v-model:value="importForm.data"
            type="textarea"
            placeholder="粘贴导出的 JSON 数据"
            :autosize="{ minRows: 6, maxRows: 12 }"
          />
        </NFormItem>
        <NFormItem label="覆盖已存在">
          <NSwitch v-model:value="importForm.overwrite" />
        </NFormItem>
        <template v-if="importResult">
          <NStatistic label="成功导入">{{ importResult.imported }} 个</NStatistic>
          <NStatistic label="跳过">{{ importResult.skipped }} 个</NStatistic>
          <NStatistic label="失败">{{ importResult.failed }} 个</NStatistic>
        </template>
      </NSpace>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showImportModal = false">关闭</NButton>
          <NButton type="primary" :loading="importLoading" @click="doImport">
            <template #icon>
              <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
            </template>
            导入
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Web CLI 终端 -->
    <NModal
      v-model:show="showTerminal"
      preset="card"
      title=""
      style="width: 90vw; max-width: 1000px; height: 80vh"
      body-style="padding: 0; overflow: hidden"
    >
      <template #header-extra>
        <NSpace align="center">
          <NText depth="3" style="font-size: 12px">Web CLI</NText>
        </NSpace>
      </template>
      <div style="height: calc(80vh - 80px); padding: 0">
        <RedisTerminal :visible="showTerminal" @close="showTerminal = false" />
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.redis-console {
  padding: 16px;
}
.mt-4 {
  margin-top: 16px;
}
.mb-3 {
  margin-bottom: 12px;
}
.mt-3 {
  margin-top: 12px;
}

.chart-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 12px;
}

.chart-item {
  background: var(--n-color-warning-soft);
  border-radius: 8px;
  padding: 8px;
}

.chart-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--n-text-color-3);
  margin-bottom: 4px;
  text-align: center;
}

.chart-canvas {
  width: 100%;
  height: 140px;
}

:deep(.n-card) {
  border-radius: 8px;
}
:deep(.n-statistic .n-statistic-value) {
  font-size: 18px;
  font-weight: 600;
}
</style>
