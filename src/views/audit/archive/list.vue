<script setup lang="ts">
// 20261226：需求追溯 FE-W03-08（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：G2-审计档案归档。
// 年度 / 状态 / 关键词筛选；分页；提交归档、验收通过、退回重整理（填写原因）；详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ARCHIVE_STATUS_MAP } from '../demo/ext/finding-report';
import type { ArchiveRecord, ArchiveStatus } from '../demo/ext/finding-report';
import { c05Advice, downloadCsv, fileStamp } from '../demo/ext/depth-C05';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditArchiveList' });

const aiAdvice = c05Advice('archive/list');

const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const rows = ref<ArchiveRecord[]>([]);
const total = ref(0);

const query = reactive({
  year: null as number | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const yearOptions = [2025, 2026].map(y => ({ label: `${y} 年`, value: y }));
const statusOptions = Object.entries(ARCHIVE_STATUS_MAP).map(([value, label]) => ({ label, value }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(s: ArchiveStatus): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (s === 'ACCEPTED') return 'success';
  if (s === 'SUBMITTED') return 'info';
  if (s === 'RETURNED') return 'warning';
  if (s === 'ORGANIZING') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await findingReportApi.archive.page({
      year: query.year || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.year = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ArchiveRecord | null });

async function openDetail(row: ArchiveRecord): Promise<void> {
  detail.item = null;
  detail.show = true;
  try {
    detail.item = await findingReportApi.archive.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(id: string): Promise<void> {
  try {
    detail.item = await findingReportApi.archive.get(id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建 / 编辑 / 删除 / 导出 ----------------

const archiveModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    projectId: '',
    projectName: '',
    year: 2026,
    retention: '10 年',
    volumes: 1,
    fileCount: 0,
    archiver: '',
    note: ''
  }
});

const retentionOptions = ['永久', '30 年', '10 年'].map(v => ({ label: v, value: v }));

function openCreate(): void {
  archiveModal.editingId = '';
  archiveModal.form = {
    projectId: `PRJ-2026-${String(Math.floor(Math.random() * 90) + 10)}`,
    projectName: '',
    year: 2026,
    retention: '10 年',
    volumes: 1,
    fileCount: 0,
    archiver: '',
    note: ''
  };
  archiveModal.show = true;
}

function openEdit(row: ArchiveRecord): void {
  archiveModal.editingId = row.id;
  archiveModal.form = {
    projectId: row.projectId,
    projectName: row.projectName,
    year: row.year,
    retention: row.retention,
    volumes: row.volumes,
    fileCount: row.fileCount,
    archiver: row.archiver,
    note: row.note
  };
  archiveModal.show = true;
}

async function submitArchive(): Promise<void> {
  const f = archiveModal.form;
  if (!f.projectName.trim()) {
    toastError('请填写所属审计项目名称');
    return;
  }
  if (!f.year || f.year < 2000 || f.year > 2100) {
    toastError('归档年度不合法');
    return;
  }
  if (!f.archiver.trim()) {
    toastError('请填写归档人');
    return;
  }
  if (f.volumes < 0 || f.fileCount < 0) {
    toastError('案卷册数与电子文件数不能为负');
    return;
  }
  archiveModal.saving = true;
  try {
    if (archiveModal.editingId) {
      await findingReportApi.archive.update(archiveModal.editingId, { ...f });
      toastOk('档案信息已更新');
      if (detail.item?.id === archiveModal.editingId) await refreshDetail(archiveModal.editingId);
    } else {
      const id = await findingReportApi.archive.create({ ...f, projectId: f.projectId.trim() });
      toastOk(`档案 ${id} 已建立（待归档）`);
    }
    archiveModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    archiveModal.saving = false;
  }
}

async function removeRow(row: ArchiveRecord): Promise<void> {
  try {
    await findingReportApi.archive.remove(row.id);
    toastOk(`档案 ${row.id} 已删除`);
    if (detail.item?.id === row.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await findingReportApi.archive.page({
      year: query.year || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的档案');
      return;
    }
    downloadCsv(
      `审计档案清单-${fileStamp()}.csv`,
      [
        '档案编号',
        '项目编号',
        '项目名称',
        '年度',
        '保管期限',
        '案卷册数',
        '电子文件数',
        '归档人',
        '归档日期',
        '质检得分',
        '状态',
        '备注'
      ],
      list.map(r => [
        r.id,
        r.projectId,
        r.projectName,
        r.year,
        r.retention,
        r.volumes,
        r.fileCount,
        r.archiver,
        r.archiveDate || '',
        r.qualityScore || '',
        ARCHIVE_STATUS_MAP[r.status],
        r.note
      ])
    );
    toastOk(`已导出当前筛选全量 ${list.length} 条档案（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  } finally {
    exporting.value = false;
  }
}

// ---------------- 业务动作（确认 + 会话级审批留痕） ----------------

interface TrailEntry {
  time: string;
  actor: string;
  action: string;
  opinion?: string;
}

const trailMap = reactive<Record<string, TrailEntry[]>>({});

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function pushTrail(id: string, action: string, opinion?: string): void {
  let list = trailMap[id];
  if (!list) {
    list = [];
    trailMap[id] = list;
  }
  list.unshift({ time: nowText(), actor: '当前审计人员', action, opinion });
}

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function submit(row: ArchiveRecord): Promise<void> {
  try {
    await findingReportApi.archive.submit(row.id);
    pushTrail(row.id, '提交归档验收');
    toastOk('已提交归档验收，流转记录已留痕');
    await load();
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

async function accept(row: ArchiveRecord): Promise<void> {
  const score = row.qualityScore || 90;
  try {
    await findingReportApi.archive.accept(row.id, score);
    pushTrail(row.id, '验收通过', `质检得分 ${score} 分`);
    toastOk(`验收通过（${score} 分），已留痕`);
    await load();
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

const returnModal = reactive({ show: false, saving: false, id: '', reason: '' });

function openReturn(row: ArchiveRecord): void {
  returnModal.id = row.id;
  returnModal.reason = '';
  returnModal.show = true;
}

async function submitReturn(): Promise<void> {
  if (!returnModal.reason.trim()) {
    toastError('请填写退回原因');
    return;
  }
  returnModal.saving = true;
  try {
    await findingReportApi.archive.return(returnModal.id, returnModal.reason.trim());
    pushTrail(returnModal.id, '退回重整理', returnModal.reason.trim());
    toastOk('已退回重整理，退回原因已留痕');
    returnModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    returnModal.saving = false;
  }
}

// ---------------- 审计包真实导出（Word HTML .doc：封面 + 案卷清单 + 流转记录） ----------------

function exportPackage(row: ArchiveRecord): void {
  const trails = trailMap[row.id] || [];
  const trailHtml = trails.length
    ? trails.map(t => `<li>[${t.time}] ${t.actor} ${t.action}${t.opinion ? `：${t.opinion}` : ''}</li>`).join('')
    : '<li>暂无本会话流转记录（历史流转以档案系统为准）</li>';
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>审计档案包-${row.id}</title>
<style>body{font-family:'SimSun',serif;font-size:11pt;line-height:1.7}h1{font-size:18pt;text-align:center}h2{font-size:13pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px;font-size:10pt}.meta{color:#444}</style>
</head><body>
<h1>审计档案包（归档清单）</h1>
<p class="meta">档案编号：${row.id} 年度：${row.year} 状态：${ARCHIVE_STATUS_MAP[row.status]}</p>
<h2>一、案卷基本信息</h2>
<table><tbody>
<tr><th>项目名称</th><td>${row.projectName}</td><th>项目编号</th><td>${row.projectId}</td></tr>
<tr><th>保管期限</th><td>${row.retention}</td><th>案卷册数</th><td>${row.volumes}</td></tr>
<tr><th>电子文件数</th><td>${row.fileCount}</td><th>质检得分</th><td>${row.qualityScore ? `${row.qualityScore} 分` : '待验收'}</td></tr>
<tr><th>归档人</th><td>${row.archiver || '-'}</td><th>归档日期</th><td>${row.archiveDate || '-'}</td></tr>
<tr><th>备注 / 退回原因</th><td colspan="3">${row.note || '-'}</td></tr>
</tbody></table>
<h2>二、审计包内容目录</h2>
<table><thead><tr><th>序号</th><th>内容类别</th><th>数量 / 说明</th></tr></thead><tbody>
<tr><td>1</td><td>审计报告及附件</td><td>随项目审计报告正本与签发稿</td></tr>
<tr><td>2</td><td>审计工作底稿</td><td>${row.volumes} 册（含索引、复核记录）</td></tr>
<tr><td>3</td><td>审计证据材料</td><td>电子文件 ${row.fileCount} 份</td></tr>
<tr><td>4</td><td>问题整改与复核记录</td><td>发现、整改、复核与归档验收记录</td></tr>
</tbody></table>
<h2>三、本次会话流转记录</h2><ul>${trailHtml}</ul>
<p class="meta">导出时间：${nowText()} 导出人：当前审计人员（演示环境）</p>
</body></html>`;
  downloadBlob(`审计档案包-${row.id}-${row.projectName}.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('审计包清单已导出（Word .doc）');
}

const columns = [
  { title: '档案编号', key: 'id', width: 130, render: (row: ArchiveRecord) => h('span', { class: 'mono' }, row.id) },
  {
    title: '项目名称',
    key: 'projectName',
    minWidth: 180,
    render: (row: ArchiveRecord) =>
      h('div', [
        h('button', { class: 'link', onClick: () => openDetail(row) }, () => row.projectName),
        h('div', { class: 'sub-text' }, row.projectId)
      ])
  },
  { title: '年度', key: 'year', width: 90 },
  { title: '保管期限', key: 'retention', width: 90 },
  {
    title: '册数',
    key: 'volumes',
    width: 80,
    render: (row: ArchiveRecord) => h('span', { class: 'num' }, row.volumes)
  },
  {
    title: '电子文件',
    key: 'fileCount',
    width: 90,
    render: (row: ArchiveRecord) => h('span', { class: 'num' }, row.fileCount)
  },
  { title: '归档人', key: 'archiver', width: 100, render: (row: ArchiveRecord) => row.archiver || '-' },
  { title: '归档日期', key: 'archiveDate', width: 100, render: (row: ArchiveRecord) => row.archiveDate || '-' },
  {
    title: '质检得分',
    key: 'qualityScore',
    width: 90,
    render: (row: ArchiveRecord) => h('span', { class: 'num' }, row.qualityScore || '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: ArchiveRecord) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => ARCHIVE_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    fixed: 'right' as const,
    render: (row: ArchiveRecord) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情'),
        row.status !== 'SUBMITTED' && row.status !== 'ACCEPTED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        row.status === 'ORGANIZING' || row.status === 'RETURNED' || row.status === 'PENDING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => submit(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '提交归档'),
                default: () => '提交前将按 R-PRJ-004 校验案卷、电子文件与报告签发状态，确认提交归档验收？'
              }
            )
          : null,
        row.status === 'SUBMITTED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => accept(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '验收通过'),
                default: () => `确认按质检得分 ${row.qualityScore || 90} 分验收通过？验收后案卷状态更新为已验收。`
              }
            )
          : null,
        row.status === 'SUBMITTED'
          ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReturn(row) }, () => '退回')
          : null,
        row.status === 'PENDING' || row.status === 'RETURNED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除档案「${row.projectName}」？已提交 / 已验收案卷不可删除。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="审计档案归档" desc="审计项目卷宗归档：案卷册数、电子文件、保管期限、质检得分与验收流转状态">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="archive/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="归档年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="档案编号 / 项目 / 归档人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建档案</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" text @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1240"
          :row-key="(row: ArchiveRecord) => row.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的档案记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新建档案</NButton>
                <NButton size="small" @click="reset">清空筛选</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 新建 / 编辑档案 -->
    <NDrawer v-model:show="archiveModal.show" :width="600" placement="right">
      <NDrawerContent :title="archiveModal.editingId ? `编辑档案 ${archiveModal.editingId}` : '新建审计档案'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>项目编号</label>
            <NInput v-model:value="archiveModal.form.projectId" size="small" placeholder="如 PRJ-2026-01" />
          </div>
          <div class="f-row">
            <label>
              归档年度
              <i>*</i>
            </label>
            <NSelect v-model:value="archiveModal.form.year" size="small" :options="yearOptions" />
          </div>
          <div class="f-row span2">
            <label>
              项目名称
              <i>*</i>
            </label>
            <NInput
              v-model:value="archiveModal.form.projectName"
              size="small"
              maxlength="120"
              placeholder="如：华南区域分公司 2025 年度财务收支审计"
            />
          </div>
          <div class="f-row">
            <label>保管期限</label>
            <NSelect v-model:value="archiveModal.form.retention" size="small" :options="retentionOptions" />
          </div>
          <div class="f-row">
            <label>
              归档人
              <i>*</i>
            </label>
            <NInput v-model:value="archiveModal.form.archiver" size="small" placeholder="请输入归档人" />
          </div>
          <div class="f-row">
            <label>案卷册数</label>
            <NInputNumber
              v-model:value="archiveModal.form.volumes"
              size="small"
              :min="0"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row">
            <label>电子文件数</label>
            <NInputNumber
              v-model:value="archiveModal.form.fileCount"
              size="small"
              :min="0"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>备注</label>
            <NInput
              v-model:value="archiveModal.form.note"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="卷宗说明、缺项或移交备注"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="archiveModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="archiveModal.saving" @click="submitArchive">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 退回 -->
    <NDrawer v-model:show="returnModal.show" :width="480" placement="right">
      <NDrawerContent title="退回重整理" closable>
        <div class="f-row span2">
          <label>退回原因</label>
          <NInput
            v-model:value="returnModal.reason"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="说明卷宗缺项、索引不全、文件缺失等事项"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="returnModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="returnModal.saving" @click="submitReturn">确认退回</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.projectName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ARCHIVE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>归档年度</label>
            {{ detail.item.year }}
          </div>
          <div>
            <label>保管期限</label>
            {{ detail.item.retention }}
          </div>
          <div>
            <label>案卷册数</label>
            {{ detail.item.volumes }}
          </div>
          <div>
            <label>电子文件数</label>
            {{ detail.item.fileCount }}
          </div>
          <div>
            <label>归档人</label>
            {{ detail.item.archiver || '-' }}
          </div>
          <div>
            <label>归档日期</label>
            {{ detail.item.archiveDate || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>质检得分</label>
          <p>{{ detail.item.qualityScore ? `${detail.item.qualityScore} 分` : '待验收' }}</p>
        </div>
        <div class="d-block">
          <label>备注 / 退回原因</label>
          <p>{{ detail.item.note || '-' }}</p>
        </div>
        <div class="d-block">
          <label>本次会话流转记录</label>
          <ul v-if="trailMap[detail.item.id] && trailMap[detail.item.id].length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i">
              <span class="mono">{{ t.time }}</span>
              {{ t.actor }} {{ t.action }}
              <span v-if="t.opinion" class="trail-op">：{{ t.opinion }}</span>
            </li>
          </ul>
          <p v-else class="sub-text">暂无本会话操作记录</p>
        </div>
        <template #footer>
          <div class="m-foot detail-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              v-if="detail.item.status !== 'SUBMITTED' && detail.item.status !== 'ACCEPTED'"
              size="small"
              @click="openEdit(detail.item)"
            >
              编辑
            </NButton>
            <NButton
              v-if="
                detail.item.status === 'PENDING' ||
                detail.item.status === 'RETURNED' ||
                detail.item.status === 'ORGANIZING'
              "
              size="small"
              type="warning"
              @click="submit(detail.item)"
            >
              提交归档
            </NButton>
            <NButton v-if="detail.item.status === 'SUBMITTED'" size="small" type="success" @click="accept(detail.item)">
              验收通过
            </NButton>
            <NButton
              v-if="detail.item.status === 'SUBMITTED'"
              size="small"
              type="error"
              @click="openReturn(detail.item)"
            >
              退回
            </NButton>
            <NButton
              v-if="detail.item.status === 'PENDING' || detail.item.status === 'RETURNED'"
              size="small"
              type="error"
              @click="removeRow(detail.item)"
            >
              删除
            </NButton>
            <NButton size="small" type="primary" @click="exportPackage(detail.item)">导出审计包（Word）</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.sub-text,
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.detail-foot {
  flex-wrap: wrap;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.trail-list {
  margin: 0;
  padding-left: 18px;
  color: var(--pv-text-2);
  line-height: 1.8;
}
.trail-list .mono {
  margin-right: 6px;
}
.trail-op {
  color: var(--pv-muted);
}
</style>
