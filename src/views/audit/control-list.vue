<script setup lang="ts">
// 20261226：需求追溯 FE-W01-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：控制库（W1）。检索 + 分页 + 新增/编辑 + 启停/失效 + 删除 + 详情。
// 规则：自动控制必须填系统名称；关键控制不可删除、不可置为失效；已失效控制不可编辑、不可入 RCM。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PageAiAdvice from './components/PageAiAdvice.vue';
import './demo/ext/depth-advice-C03';
import { auditApi } from './api';
import { errText, toastError, toastOk } from './feedback';
import {
  CONTROL_MODE_MAP,
  CONTROL_MODE_OPTIONS,
  CONTROL_STATUS_MAP,
  CONTROL_STATUS_OPTIONS,
  CONTROL_TYPE_MAP,
  CONTROL_TYPE_OPTIONS,
  EFFECTIVENESS_MAP,
  EFFECTIVENESS_OPTIONS,
  FREQUENCY_MAP,
  FREQUENCY_OPTIONS,
  fmtDate
} from './constants';
import type { Control, ControlCmd } from './types';
import { c03Csv } from './demo/ext/depth-C03';
import AuditFilterBar from './components/AuditFilterBar.vue';

const loading = ref(false);
const err = ref('');
const rows = ref<Control[]>([]);
const total = ref(0);

// 20261225-chenweihua：下拉绑定字段用 null，NSelect 才显示占位符
const query = reactive({
  keyword: '',
  controlType: null as string | null,
  controlMode: null as string | null,
  frequency: null as string | null,
  status: null as string | null,
  isKey: null as string | null,
  pageNum: 1,
  pageSize: 10
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await auditApi.control.page({
      keyword: query.keyword.trim() || undefined,
      controlType: query.controlType || undefined,
      controlMode: query.controlMode || undefined,
      frequency: query.frequency || undefined,
      status: query.status || undefined,
      isKey: query.isKey === null || query.isKey === '' ? null : Number(query.isKey),
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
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
  query.keyword = '';
  query.controlType = null;
  query.controlMode = null;
  query.frequency = null;
  query.status = null;
  query.isKey = null;
  query.pageNum = 1;
  load();
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    code: '',
    objective: '',
    description: '',
    controlType: 'PREVENT',
    controlMode: 'MANUAL',
    frequency: 'EACH',
    systemName: '',
    ownerName: '',
    isKey: false,
    designEffectiveness: 'EFFECTIVE',
    operatingEffectiveness: 'NONE',
    remark: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    name: '',
    code: '',
    objective: '',
    description: '',
    controlType: 'PREVENT',
    controlMode: 'MANUAL',
    frequency: 'EACH',
    systemName: '',
    ownerName: '',
    isKey: false,
    designEffectiveness: 'EFFECTIVE',
    operatingEffectiveness: 'NONE',
    remark: ''
  };
  modal.show = true;
}

function openEdit(c: Control): void {
  modal.mode = 'edit';
  modal.id = c.id;
  modal.form = {
    name: c.name,
    code: c.code,
    objective: c.objective || '',
    description: c.description || '',
    controlType: c.controlType,
    controlMode: c.controlMode,
    frequency: c.frequency,
    systemName: c.systemName || '',
    ownerName: c.ownerName || '',
    isKey: Boolean(c.isKey),
    designEffectiveness: c.designEffectiveness,
    operatingEffectiveness: c.operatingEffectiveness,
    remark: c.remark || ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写控制名称');
    return;
  }
  if (f.controlMode === 'AUTO' && !f.systemName.trim()) {
    toastError('自动控制必须填写系统名称');
    return;
  }
  const cmd: ControlCmd = {
    name: f.name.trim(),
    code: f.code.trim() || undefined,
    objective: f.objective,
    description: f.description,
    controlType: f.controlType,
    controlMode: f.controlMode,
    frequency: f.frequency,
    systemName: f.systemName,
    ownerName: f.ownerName,
    isKey: f.isKey ? 1 : 0,
    designEffectiveness: f.designEffectiveness,
    operatingEffectiveness: f.operatingEffectiveness,
    remark: f.remark
  };
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await auditApi.control.create(cmd);
      toastOk('控制已创建');
    } else {
      await auditApi.control.update(modal.id, cmd);
      toastOk('控制已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function setStatus(c: Control, status: string): Promise<void> {
  try {
    await auditApi.control.changeStatus(c.id, status);
    toastOk(`已调整为「${CONTROL_STATUS_MAP[status]}」`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function remove(c: Control): Promise<void> {
  try {
    await auditApi.control.remove(c.id);
    toastOk('已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const detail = reactive({ show: false, item: null as Control | null });
function openDetail(c: Control): void {
  detail.item = c;
  detail.show = true;
}

function editFromDetail(): void {
  const c = detail.item;
  if (!c || c.status === 'INVALID') return;
  detail.show = false;
  openEdit(c);
}

function exportControl(c: Control): void {
  c03Csv(
    `控制详情-${c.code}`,
    [
      '控制编码',
      '控制名称',
      '控制类型',
      '执行方式',
      '频率',
      '状态',
      '是否关键',
      '责任人',
      '所属系统',
      '设计有效性',
      '运行有效性',
      '最近测试',
      '下次测试',
      '控制目标',
      '控制活动描述',
      '备注'
    ],
    [
      [
        c.code,
        c.name,
        CONTROL_TYPE_MAP[c.controlType] || c.controlType,
        CONTROL_MODE_MAP[c.controlMode] || c.controlMode,
        FREQUENCY_MAP[c.frequency] || c.frequency,
        CONTROL_STATUS_MAP[c.status] || c.status,
        c.isKey ? '是' : '否',
        c.ownerName || '',
        c.systemName || '',
        EFFECTIVENESS_MAP[c.designEffectiveness] || c.designEffectiveness,
        EFFECTIVENESS_MAP[c.operatingEffectiveness] || c.operatingEffectiveness,
        fmtDate(c.lastTestAt),
        fmtDate(c.nextTestAt),
        c.objective || '',
        c.description || '',
        c.remark || ''
      ]
    ]
  );
  toastOk('已导出该控制');
}

/** 按当前筛选大页拉取全量控制导出 CSV */
async function exportControls(): Promise<void> {
  try {
    const pg = await auditApi.control.page({
      keyword: query.keyword.trim() || undefined,
      controlType: query.controlType || undefined,
      controlMode: query.controlMode || undefined,
      frequency: query.frequency || undefined,
      status: query.status || undefined,
      isKey: query.isKey === null || query.isKey === '' ? null : Number(query.isKey),
      pageNum: 1,
      pageSize: 1000
    });
    const all = pg.rows || [];
    if (!all.length) {
      toastError('当前筛选条件下没有可导出的控制');
      return;
    }
    c03Csv(
      '控制库台账',
      [
        '控制编码',
        '控制名称',
        '控制类型',
        '执行方式',
        '频率',
        '状态',
        '是否关键',
        '责任人',
        '所属系统',
        '设计有效性',
        '运行有效性',
        '最近测试',
        '下次测试',
        '控制目标'
      ],
      all.map(c => [
        c.code,
        c.name,
        CONTROL_TYPE_MAP[c.controlType] || c.controlType,
        CONTROL_MODE_MAP[c.controlMode] || c.controlMode,
        FREQUENCY_MAP[c.frequency] || c.frequency,
        CONTROL_STATUS_MAP[c.status] || c.status,
        c.isKey ? '是' : '否',
        c.ownerName || '',
        c.systemName || '',
        EFFECTIVENESS_MAP[c.designEffectiveness] || c.designEffectiveness,
        EFFECTIVENESS_MAP[c.operatingEffectiveness] || c.operatingEffectiveness,
        fmtDate(c.lastTestAt),
        fmtDate(c.nextTestAt),
        c.objective || ''
      ])
    );
    toastOk(
      `已导出 ${all.length} 条控制（当前筛选全量${pg.total && pg.total > all.length ? `，服务端共 ${pg.total} 条，本次导出前 ${all.length} 条` : ''}）`
    );
  } catch (e) {
    toastError(e);
  }
}

/** 停用 / 启用 / 置失效统一二次确认，失效为不可逆程度较高操作，提示后果 */
function statusBtn(
  c: Control,
  opts: { status: string; label: string; type: 'primary' | 'success' | 'warning' | 'error' }
) {
  const { status, label, type } = opts;
  return h(
    NPopconfirm,
    { onPositiveClick: () => setStatus(c, status) },
    {
      trigger: () => h(NButton, { text: true, type, size: 'tiny' }, () => label),
      default: () =>
        status === 'INVALID'
          ? `确认将控制「${c.name}」置为失效？失效后不可编辑、不可纳入 RCM，并影响控制有效性评价。`
          : `确认将控制「${c.name}」${label}？该操作将记录操作轨迹。`
    }
  );
}

function effTagType(v: string): 'success' | 'warning' | 'error' | 'default' {
  if (v === 'EFFECTIVE') return 'success';
  if (v === 'PARTIAL') return 'warning';
  if (v === 'INEFFECTIVE') return 'error';
  return 'default';
}

const columns = [
  { title: '控制编码', key: 'code', width: 128, render: (c: Control) => h('span', { class: 'mono' }, c.code) },
  {
    title: '控制名称',
    key: 'name',
    minWidth: 200,
    render: (c: Control) =>
      h('div', { class: 'risk-name' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(c) }, () => c.name),
        c.isKey ? h(NTag, { size: 'tiny', type: 'warning', bordered: false, class: 'key-tag' }, () => '关键') : null
      ])
  },
  {
    title: '类型',
    key: 'controlType',
    width: 92,
    render: (c: Control) => CONTROL_TYPE_MAP[c.controlType] || c.controlType
  },
  {
    title: '方式',
    key: 'controlMode',
    width: 92,
    render: (c: Control) => CONTROL_MODE_MAP[c.controlMode] || c.controlMode
  },
  { title: '频率', key: 'frequency', width: 76, render: (c: Control) => FREQUENCY_MAP[c.frequency] || c.frequency },
  {
    title: '设计/运行有效性',
    key: 'effectiveness',
    width: 130,
    render: (c: Control) =>
      h('div', { class: 'eff-cell' }, [
        h(
          NTag,
          { size: 'tiny', bordered: false, type: effTagType(c.designEffectiveness) },
          () => `设计·${EFFECTIVENESS_MAP[c.designEffectiveness]}`
        ),
        h(
          NTag,
          { size: 'tiny', bordered: false, type: effTagType(c.operatingEffectiveness) },
          () => `运行·${EFFECTIVENESS_MAP[c.operatingEffectiveness]}`
        )
      ])
  },
  { title: '状态', key: 'status', width: 84, render: (c: Control) => CONTROL_STATUS_MAP[c.status] || c.status },
  {
    title: '责任人',
    key: 'ownerName',
    width: 120,
    ellipsis: { tooltip: true },
    render: (c: Control) => c.ownerName || '-'
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (c: Control) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(c) }, () => '详情'),
        c.status !== 'INVALID'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(c) }, () => '编辑')
          : null,
        c.status === 'ACTIVE' ? statusBtn(c, { status: 'INACTIVE', label: '停用', type: 'warning' }) : null,
        c.status === 'INACTIVE' ? statusBtn(c, { status: 'ACTIVE', label: '启用', type: 'success' }) : null,
        c.status !== 'INVALID' && !c.isKey ? statusBtn(c, { status: 'INVALID', label: '置失效', type: 'error' }) : null,
        !c.isKey && c.status !== 'INVALID'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => remove(c) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除控制「${c.name}」？`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="控制库"
    desc="控制活动主数据：控制类型 / 执行方式 / 频率 / 设计有效性 / 运行有效性；关键控制不可删除"
  >
    <PageAiAdvice page-key="control/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编码 / 名称 / 目标 / 责任人 / 系统"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.controlType"
          size="small"
          placeholder="控制类型"
          clearable
          :options="CONTROL_TYPE_OPTIONS as { label: string; value: string }[]"
          style="width: 120px"
        />
        <NSelect
          v-model:value="query.controlMode"
          size="small"
          placeholder="执行方式"
          clearable
          :options="CONTROL_MODE_OPTIONS as { label: string; value: string }[]"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.frequency"
          size="small"
          placeholder="频率"
          clearable
          :options="FREQUENCY_OPTIONS as { label: string; value: string }[]"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="CONTROL_STATUS_OPTIONS as { label: string; value: string }[]"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.isKey"
          size="small"
          placeholder="是否关键"
          clearable
          :options="[
            { label: '关键控制', value: '1' },
            { label: '一般控制', value: '0' }
          ]"
          style="width: 110px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportControls">导出</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增控制</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(c: Control) => c.id"
        >
          <template #empty>
            <NEmpty description="暂无控制数据" size="small">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCreate">新增控制</NButton>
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

    <!-- 新增 / 编辑 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增控制' : '编辑控制'"
      style="width: 760px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            控制名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.name"
            size="small"
            maxlength="120"
            placeholder="如：付款分级授权与系统硬控制"
          />
        </div>
        <div class="f-row">
          <label>控制编码</label>
          <NInput v-model:value="modal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>控制责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>控制类型</label>
          <NSelect
            v-model:value="modal.form.controlType"
            size="small"
            :options="CONTROL_TYPE_OPTIONS as { label: string; value: string }[]"
          />
        </div>
        <div class="f-row">
          <label>执行方式</label>
          <NSelect
            v-model:value="modal.form.controlMode"
            size="small"
            :options="CONTROL_MODE_OPTIONS as { label: string; value: string }[]"
          />
        </div>
        <div class="f-row">
          <label>执行频率</label>
          <NSelect
            v-model:value="modal.form.frequency"
            size="small"
            :options="FREQUENCY_OPTIONS as { label: string; value: string }[]"
          />
        </div>
        <div class="f-row">
          <label>系统名称</label>
          <NInput
            v-model:value="modal.form.systemName"
            size="small"
            :placeholder="modal.form.controlMode === 'MANUAL' ? '人工控制可不填' : '自动/混合控制必填'"
          />
        </div>
        <div class="f-row">
          <label>设计有效性</label>
          <NSelect
            v-model:value="modal.form.designEffectiveness"
            size="small"
            :options="EFFECTIVENESS_OPTIONS as { label: string; value: string }[]"
          />
        </div>
        <div class="f-row">
          <label>运行有效性</label>
          <NSelect
            v-model:value="modal.form.operatingEffectiveness"
            size="small"
            :options="EFFECTIVENESS_OPTIONS as { label: string; value: string }[]"
          />
        </div>
        <div class="f-row">
          <label>关键控制</label>
          <NSwitch v-model:value="modal.form.isKey" size="small" />
        </div>
        <div class="f-row">
          <label>控制目标</label>
          <NInput v-model:value="modal.form.objective" size="small" maxlength="200" />
        </div>
        <div class="f-row span2">
          <label>控制活动描述</label>
          <NInput
            v-model:value="modal.form.description"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="800"
            placeholder="谁在什么系统、以什么频率、依据什么标准执行什么动作"
          />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情 -->
    <NModal
      v-model:show="detail.show"
      preset="card"
      :title="detail.item ? `${detail.item.code} · ${detail.item.name}` : '控制详情'"
      style="width: 720px"
    >
      <template v-if="detail.item">
        <div class="d-meta">
          <NTag size="small" :bordered="false" type="info">{{ CONTROL_TYPE_MAP[detail.item.controlType] }}</NTag>
          <NTag size="small" :bordered="false">{{ CONTROL_MODE_MAP[detail.item.controlMode] }}</NTag>
          <NTag
            size="small"
            :bordered="false"
            :type="
              detail.item.status === 'ACTIVE' ? 'success' : detail.item.status === 'INACTIVE' ? 'default' : 'error'
            "
          >
            {{ CONTROL_STATUS_MAP[detail.item.status] }}
          </NTag>
          <NTag v-if="detail.item.isKey" size="small" :bordered="false" type="warning">关键控制</NTag>
          <span>频率：{{ FREQUENCY_MAP[detail.item.frequency] || detail.item.frequency }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName || '-' }}
          </div>
          <div>
            <label>系统</label>
            {{ detail.item.systemName || '人工' }}
          </div>
          <div>
            <label>最近测试</label>
            {{ fmtDate(detail.item.lastTestAt) }}
          </div>
          <div>
            <label>下次测试</label>
            {{ fmtDate(detail.item.nextTestAt) }}
          </div>
          <div>
            <label>设计有效性</label>
            {{ EFFECTIVENESS_MAP[detail.item.designEffectiveness] }}
          </div>
          <div>
            <label>运行有效性</label>
            {{ EFFECTIVENESS_MAP[detail.item.operatingEffectiveness] }}
          </div>
        </div>
        <div class="d-block">
          <label>控制目标</label>
          <p>{{ detail.item.objective || '-' }}</p>
        </div>
        <div class="d-block">
          <label>控制活动描述</label>
          <p>{{ detail.item.description || '-' }}</p>
        </div>
        <div class="d-block">
          <label>备注</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>
      </template>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton size="small" :disabled="!detail.item" @click="detail.item && exportControl(detail.item)">
            导出本控制
          </NButton>
          <NButton
            v-if="detail.item && detail.item.status !== 'INVALID'"
            size="small"
            type="primary"
            @click="editFromDetail"
          >
            编辑
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.eff-cell) {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
}
.dt :deep(.risk-name) {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.key-tag) {
  flex: 0 0 auto;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 12px 0;
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 8px;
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
}
</style>
