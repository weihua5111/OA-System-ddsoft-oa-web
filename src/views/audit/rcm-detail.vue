<script setup lang="ts">
// 20261225-chenweihua：RCM 矩阵编辑页（/audit/rcm/:id）。
// 功能：覆盖口径（总风险/关键风险覆盖率、重复映射、未覆盖清单）、明细增删改、发布（固化版本）、归档、版本历史。
// 接口：/audit/v1/rcm/{id}、{id}/versions、item/save、item/{itemId}/delete、{id}/publish、{id}/archive。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PageAiAdvice from './components/PageAiAdvice.vue';
import './demo/ext/depth-advice-C03';
import { auditApi } from './api';
import { errText, toastError, toastOk } from './feedback';
import { FREQUENCY_MAP, RCM_STATUS_MAP, TEST_METHOD_MAP, TEST_METHOD_OPTIONS, fmtTime } from './constants';
import type { RcmDetail, RcmItem, RcmItemCmd, RcmVersion, Risk } from './types';
import { c03Csv } from './demo/ext/depth-C03';

const route = useRoute();
const router = useRouter();
const rcmId = computed(() => String(route.params.id || ''));

const loading = ref(false);
const err = ref('');
const detail = ref<RcmDetail | null>(null);
const versions = ref<RcmVersion[]>([]);

async function load(): Promise<void> {
  if (!rcmId.value) return;
  loading.value = true;
  err.value = '';
  try {
    const [d, v] = await Promise.all([auditApi.rcm.detail(rcmId.value), auditApi.rcm.versions(rcmId.value)]);
    detail.value = d;
    versions.value = v || [];
  } catch (e) {
    err.value = errText(e);
    detail.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await Promise.all([load(), loadSelectors()]);
});

// 风险 / 控制 下拉
const riskOptions = ref<Array<{ label: string; value: string }>>([]);
const controlOptions = ref<Array<{ label: string; value: string }>>([]);

async function loadSelectors(): Promise<void> {
  try {
    const [rp, co] = await Promise.all([auditApi.risk.page({ pageNum: 1, pageSize: 500 }), auditApi.control.options()]);
    riskOptions.value = ((rp.rows || []) as Risk[])
      .filter(r => r.status !== 'CANCELLED')
      .map(r => ({ label: `${r.code} ${r.name}`, value: r.id }));
    controlOptions.value = (co || []).map(c => ({ label: `${c.code} ${c.name}`, value: c.id }));
  } catch {
    riskOptions.value = [];
    controlOptions.value = [];
  }
}

const rcm = computed(() => detail.value?.rcm || null);
const items = computed<RcmItem[]>(() => detail.value?.items || []);
const cov = computed(() => detail.value?.coverage || null);

function statusType(s?: string): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (s === 'PUBLISHED') return 'success';
  if (s === 'ARCHIVED') return 'default';
  if (s === 'DRAFT') return 'info';
  if (s === 'REVIEWING') return 'warning';
  return 'success';
}

// ---------------- 明细新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    id: '' as string | undefined,
    riskId: null as string | null,
    controlId: null as string | null,
    testMethod: 'INSPECTION',
    testProcedure: '',
    ownerDept: '',
    ownerPost: '',
    walkthroughRequired: false,
    sort: 1
  }
});

function openAdd(): void {
  modal.form = {
    id: undefined,
    riskId: null,
    controlId: null,
    testMethod: 'INSPECTION',
    testProcedure: '',
    ownerDept: '',
    ownerPost: '',
    walkthroughRequired: false,
    sort: items.value.length + 1
  };
  modal.show = true;
}

function openEdit(it: RcmItem): void {
  modal.form = {
    id: it.id,
    riskId: it.riskId,
    controlId: it.controlId,
    testMethod: it.testMethod || 'INSPECTION',
    testProcedure: it.testProcedure || '',
    ownerDept: it.ownerDept || '',
    ownerPost: it.ownerPost || '',
    walkthroughRequired: Boolean(it.walkthroughRequired),
    sort: it.sort || 1
  };
  modal.show = true;
}

async function submitItem(): Promise<void> {
  const f = modal.form;
  if (!f.riskId) {
    toastError('请选择风险');
    return;
  }
  if (!f.controlId) {
    toastError('请选择控制（不能是已失效控制）');
    return;
  }
  if (!f.testProcedure.trim()) {
    toastError('请填写测试程序');
    return;
  }
  const cmd: RcmItemCmd = {
    id: f.id,
    rcmId: rcmId.value,
    riskId: f.riskId,
    controlId: f.controlId,
    testMethod: f.testMethod,
    testProcedure: f.testProcedure.trim(),
    ownerDept: f.ownerDept.trim(),
    ownerPost: f.ownerPost.trim(),
    walkthroughRequired: f.walkthroughRequired ? 1 : 0,
    sort: Number(f.sort) || 1
  };
  modal.saving = true;
  try {
    await auditApi.rcm.saveItem(cmd);
    modal.show = false;
    toastOk(f.id ? '明细已保存' : '明细已添加');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeItem(it: RcmItem): Promise<void> {
  try {
    await auditApi.rcm.removeItem(it.id);
    toastOk('明细已移除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发布 / 归档 ----------------

const publishing = ref(false);
async function publish(): Promise<void> {
  if (!rcm.value) return;
  publishing.value = true;
  try {
    await auditApi.rcm.publish(rcm.value.id);
    toastOk('矩阵已发布（版本号 +1，历史版本已固化）');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    publishing.value = false;
  }
}

async function archive(): Promise<void> {
  if (!rcm.value) return;
  try {
    await auditApi.rcm.archive(rcm.value.id);
    toastOk('矩阵已归档');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const editable = computed(() => rcm.value && rcm.value.status !== 'ARCHIVED');

/** 导出当前矩阵全部 RCM 明细（真实 CSV） */
function exportItems(): void {
  if (!items.value.length) {
    toastError('当前矩阵暂无明细可导出');
    return;
  }
  c03Csv(
    `RCM明细-${rcm.value?.rcmYear || ''}-${rcm.value?.name || ''}`,
    [
      '序号',
      '风险编码',
      '风险名称',
      '控制编码',
      '控制名称',
      '控制目标',
      '控制活动',
      '频率',
      '关键控制',
      '测试方法',
      '测试程序',
      '责任部门',
      '责任岗位',
      '信息系统',
      '需穿行测试'
    ],
    items.value.map((it, idx) => [
      idx + 1,
      it.riskCode || '',
      it.riskName || '',
      it.controlCode || '',
      it.controlName || '',
      it.controlObjective || '',
      it.controlActivity || '',
      it.frequency ? FREQUENCY_MAP[it.frequency] || it.frequency : '',
      it.keyControl ? '是' : '否',
      it.testMethod ? TEST_METHOD_MAP[it.testMethod] || it.testMethod : '',
      it.testProcedure || '',
      it.ownerDept || '',
      it.ownerPost || '',
      it.systemName || '',
      it.walkthroughRequired ? '是' : '否'
    ])
  );
  toastOk(`已导出 ${items.value.length} 条 RCM 明细`);
}

const itemColumns = [
  {
    title: '序',
    key: 'sort',
    width: 44,
    render: (_r: RcmItem, idx: number) => h('span', { class: 'num' }, String(idx + 1))
  },
  {
    title: '风险',
    key: 'risk',
    width: 240,
    render: (it: RcmItem) => h('div', [h('div', { class: 'm' }, it.riskName), h('div', { class: 's' }, it.riskCode)])
  },
  {
    title: '控制活动',
    key: 'control',
    width: 240,
    render: (it: RcmItem) =>
      h('div', [
        h('div', { class: 'm' }, [
          it.controlName,
          it.keyControl ? h(NTag, { size: 'tiny', type: 'warning', bordered: false }, () => '关键') : null
        ]),
        h(
          'div',
          { class: 's' },
          `${it.controlCode} · ${FREQUENCY_MAP[it.frequency || ''] || it.frequency || '-'}${it.systemName ? ` · ${it.systemName}` : ''}`
        )
      ])
  },
  {
    title: '测试程序',
    key: 'testProcedure',
    minWidth: 220,
    render: (it: RcmItem) => h('div', { class: 'proc' }, it.testProcedure || '-')
  },
  {
    title: '方法',
    key: 'testMethod',
    width: 84,
    render: (it: RcmItem) => TEST_METHOD_MAP[it.testMethod || ''] || it.testMethod
  },
  {
    title: '责任部门/岗位',
    key: 'owner',
    width: 130,
    render: (it: RcmItem) =>
      h('div', [h('div', { class: 'm' }, it.ownerDept || '-'), h('div', { class: 's' }, it.ownerPost || '')])
  },
  {
    title: '穿行',
    key: 'walkthroughRequired',
    width: 60,
    render: (it: RcmItem) => (it.walkthroughRequired ? '是' : '否')
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (it: RcmItem) =>
      editable.value
        ? h('div', { class: 'ops' }, [
            h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(it) }, () => '编辑'),
            h(
              NPopconfirm,
              { onPositiveClick: () => removeItem(it) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '移除'),
                default: () => `确认从矩阵移除「${it.riskCode} → ${it.controlCode}」？`
              }
            )
          ])
        : h('span', { class: 'ro' }, '只读')
  }
];

const versionColumns = [
  {
    title: '版本',
    key: 'versionNo',
    width: 70,
    render: (v: RcmVersion) => h('span', { class: 'num' }, `V${v.versionNo}`)
  },
  {
    title: '明细数',
    key: 'itemCount',
    width: 80,
    render: (v: RcmVersion) => h('span', { class: 'num' }, String(v.itemCount))
  },
  { title: '发布人', key: 'publishedBy', render: (v: RcmVersion) => v.publishedBy || '-' },
  { title: '发布时间', key: 'publishedAt', render: (v: RcmVersion) => fmtTime(v.publishedAt) }
];
</script>

<template>
  <AuditPage
    :title="rcm ? rcm.name : 'RCM 控制矩阵'"
    :desc="rcm ? `${rcm.rcmYear} 年度 · ${rcm.orgName || '集团总部'} · 明细 ${items.length} 条` : ''"
  >
    <PageAiAdvice page-key="rcm/:id" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/rcm/list')">返回列表</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!items.length" @click="exportItems">导出明细</NButton>
      <NButton v-if="editable" size="small" type="primary" @click="openAdd">新增明细</NButton>
      <NPopconfirm v-if="editable" @positive-click="publish">
        <template #trigger>
          <NButton size="small" type="success" :loading="publishing" :disabled="!items.length">
            {{ rcm?.status === 'PUBLISHED' ? '重新发布（生成新版本）' : '发布矩阵' }}
          </NButton>
        </template>
        发布后固化为新版本并记录版本快照；已发布矩阵修改明细将回退为草稿，确认发布？
      </NPopconfirm>
      <NPopconfirm v-if="rcm?.status === 'PUBLISHED'" @positive-click="archive">
        <template #trigger><NButton size="small" type="warning" secondary>归档</NButton></template>
        归档后矩阵只读且不可再发布，确认归档？
      </NPopconfirm>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !detail">
      <template v-if="detail && cov && rcm">
        <!-- 概览条 -->
        <section class="summary">
          <div class="sum-card">
            <div class="s-label">状态 / 版本</div>
            <div class="s-val">
              <NTag size="small" :bordered="false" :type="statusType(rcm.status)">
                {{ RCM_STATUS_MAP[rcm.status] }}
              </NTag>
              <span class="ver">{{ rcm.versionNo > 0 ? 'V' + rcm.versionNo : '未发布' }}</span>
            </div>
            <div class="s-sub">
              最近发布：{{ fmtTime(rcm.publishedAt) }}
              <template v-if="rcm.publishedBy">· {{ rcm.publishedBy }}</template>
            </div>
          </div>
          <div class="sum-card">
            <div class="s-label">风险覆盖率</div>
            <div class="s-val big">
              {{ cov.coverageRate }}
              <small>%</small>
            </div>
            <div class="bar"><div class="bar-fill" :style="{ width: Math.min(100, cov.coverageRate) + '%' }" /></div>
            <div class="s-sub">已覆盖 {{ cov.coveredRisks }} / {{ cov.totalRisks }} 项有效风险</div>
          </div>
          <div class="sum-card">
            <div class="s-label">关键风险覆盖率</div>
            <div class="s-val big">
              {{ cov.keyCoverageRate }}
              <small>%</small>
            </div>
            <div class="bar">
              <div class="bar-fill key" :style="{ width: Math.min(100, cov.keyCoverageRate) + '%' }" />
            </div>
            <div class="s-sub">已覆盖 {{ cov.keyCovered }} / {{ cov.keyRisks }} 项关键风险</div>
          </div>
          <div class="sum-card">
            <div class="s-label">矩阵质量</div>
            <div class="s-val big">
              {{ cov.itemCount }}
              <small>条明细</small>
            </div>
            <div class="s-sub">重复映射风险 {{ cov.duplicatedRisks }} 项 · 未覆盖 {{ cov.uncovered.length }} 项</div>
          </div>
        </section>

        <!-- 明细表 -->
        <section class="card">
          <div class="card-head">
            <span class="card-title">矩阵明细（{{ items.length }}）</span>
            <span class="card-hint">
              测试方法：检查 / 询问 / 观察 / 重新执行 / 穿行测试 / 数据分析；关键控制以「关键」标识
            </span>
          </div>
          <NDataTable
            class="dt"
            :columns="itemColumns"
            :data="items"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(it: RcmItem) => it.id"
          >
            <template #empty>
              <NEmpty description="暂无明细，点击右上角「新增明细」建立 风险 → 控制 → 测试程序 的映射" size="small" />
            </template>
          </NDataTable>
        </section>

        <!-- 未覆盖 + 版本 -->
        <section class="grid-2">
          <div class="card">
            <div class="card-head">
              <span class="card-title">未覆盖风险（{{ cov.uncovered.length }}）</span>
              <span class="card-hint">有效风险中尚未映射任何有效控制的项</span>
            </div>
            <div class="chips">
              <span v-for="u in cov.uncovered" :key="u.id" class="chip" :title="u.name">
                <b>{{ u.code }}</b>
                {{ u.name }}
                <i v-if="u.isKey" class="chip-key">关键</i>
              </span>
              <div v-if="!cov.uncovered.length" class="chip-empty">
                <NEmpty description="全部有效风险均已纳入矩阵覆盖" size="small" />
              </div>
            </div>
          </div>
          <div class="card">
            <div class="card-head">
              <span class="card-title">发布版本历史（{{ versions.length }}）</span>
              <span class="card-hint">每次发布固化一条快照</span>
            </div>
            <NDataTable
              class="dt"
              :columns="versionColumns"
              :data="versions"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(v: RcmVersion) => v.id"
            >
              <template #empty>
                <NEmpty description="尚未发布过版本" size="small" />
              </template>
            </NDataTable>
          </div>
        </section>
      </template>
      <div v-else-if="!loading && !err" class="empty big"><NEmpty description="矩阵不存在" size="small" /></div>
    </NSpin>

    <!-- 明细编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.form.id ? '编辑矩阵明细' : '新增矩阵明细'"
      style="width: 720px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            风险
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.riskId"
            size="small"
            filterable
            placeholder="选择风险（编码 + 名称）"
            :options="riskOptions"
          />
        </div>
        <div class="f-row">
          <label>
            控制活动
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.controlId"
            size="small"
            filterable
            placeholder="选择控制（已失效控制不出现）"
            :options="controlOptions"
          />
        </div>
        <div class="f-row">
          <label>测试方法</label>
          <NSelect
            v-model:value="modal.form.testMethod"
            size="small"
            :options="TEST_METHOD_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          />
        </div>
        <div class="f-row">
          <label>
            测试程序
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.testProcedure"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="800"
            placeholder="写明抽样范围、样本量、检查要点，如：抽取 Q3 全部付款单据 25 笔，检查审批层级与合同一致性"
          />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="modal.form.ownerDept" size="small" placeholder="如：财务管理部" />
        </div>
        <div class="f-row">
          <label>责任岗位</label>
          <NInput v-model:value="modal.form.ownerPost" size="small" placeholder="如：资金会计" />
        </div>
        <div class="f-row">
          <label>穿行测试</label>
          <NSwitch v-model:value="modal.form.walkthroughRequired" size="small" />
        </div>
        <div class="f-row">
          <label>排序</label>
          <NInputNumber v-model:value="modal.form.sort" size="small" :min="0" :max="9999" style="width: 120px" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitItem">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.summary {
  display: grid;
  grid-template-columns: 1.1fr 1fr 1fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}
.sum-card {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.s-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.s-val {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.s-val.big {
  font-size: 24px;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}
.s-val small {
  font-size: 12px;
  font-weight: 500;
  color: var(--pv-muted);
}
.ver {
  font-size: 13px;
  color: var(--pv-text-2);
}
.bar {
  height: 6px;
  margin-top: 4px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: var(--pv-radius-sm);
  transition: width 0.3s ease;
}
.bar-fill.key {
  background: #d9622b;
}
.s-sub {
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card {
  min-width: 0;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  margin-bottom: 16px;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.card-hint {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: top;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.m) {
  color: var(--pv-text);
  line-height: 1.45;
}
.dt :deep(.s) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.proc) {
  line-height: 1.55;
  color: var(--pv-text);
}
.dt :deep(.ops) {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.ro) {
  color: var(--pv-muted);
}
.empty.big {
  display: flex;
  justify-content: center;
  padding: 32px 20px;
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-height: 180px;
  overflow-y: auto;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11px;
  color: var(--pv-text-2);
}
.chip b {
  color: var(--pv-text);
  font-weight: 600;
}
.chip-key {
  font-style: normal;
  color: #d9622b;
  font-weight: 600;
}
.chip-empty {
  display: flex;
  justify-content: center;
  width: 100%;
  padding: 8px 0;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  font-size: 12px;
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
@media (max-width: 1280px) {
  .summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
