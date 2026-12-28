<script setup lang="ts">
// 20261225-chenweihua：指标×风险联动中心（W28 指标字典 ↔ W1 风险库 ↔ W1 控制库 ↔ W28-05 预警）。
// 依赖：api-grc.ts（演示/接口双态）、demo/grc-store（亮灯口径只在此计算，页面不重写阈值）。
// 被依赖：GRC 驾驶舱（跳转本页定位指标）；导航「GRC 一体化」。
// 约束：页面零业务规则——亮灯、风险分、预警单均来自数据源字段；AI 面板只出建议不改事实。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import type { LinkCmd } from './demo/grc-store';
import type { AiAdviceData, IndicatorRiskLink, Light } from './types-grc';
import AuditFilterBar from './components/AuditFilterBar.vue';

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<IndicatorRiskLink[]>([]);
const lightFilter = ref<'ALL' | Light>('ALL');
const orgFilter = ref<string | null>(null);
const selectedId = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await grcApi.linkage.list();
    if (!selectedId.value && rows.value.length) selectedId.value = rows.value[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const orgOptions = computed(() => {
  const names = Array.from(new Set(rows.value.map(r => r.orgName)));
  return names.map(n => ({ label: n, value: n }));
});

const filtered = computed(() =>
  rows.value.filter(r => {
    if (lightFilter.value !== 'ALL' && r.light !== lightFilter.value) return false;
    if (orgFilter.value && r.orgName !== orgFilter.value) return false;
    return true;
  })
);

const selected = computed(() => rows.value.find(r => r.id === selectedId.value) || rows.value[0]);

const stats = computed(() => {
  const all = rows.value;
  return {
    total: all.length,
    red: all.filter(i => i.light === 'RED').length,
    yellow: all.filter(i => i.light === 'YELLOW').length,
    green: all.filter(i => i.light === 'GREEN').length,
    warns: all.filter(i => Boolean(i.warnTicketNo)).length,
    risks: new Set(all.map(i => i.linkedRiskCode)).size,
    controls: new Set(all.map(i => i.controlCode)).size
  };
});

const LIGHT_TONE: Record<Light, 'red' | 'yellow' | 'green'> = { RED: 'red', YELLOW: 'yellow', GREEN: 'green' };
const LIGHT_TEXT: Record<Light, string> = { RED: '红灯', YELLOW: '黄灯', GREEN: '绿灯' };
const LIGHT_DESC: Record<Light, string> = { RED: '已突破红线', YELLOW: '处于黄线区间', GREEN: '处于绿灯区间' };
function lightTone(l: Light): 'red' | 'yellow' | 'green' {
  return LIGHT_TONE[l];
}
function lightText(l: Light): string {
  return LIGHT_TEXT[l];
}

const columns = computed<DataTableColumns<IndicatorRiskLink>>(() => [
  { type: 'selection' },
  {
    title: '指标',
    key: 'indicatorName',
    minWidth: 190,
    fixed: 'left',
    render: row =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'cell-title' }, row.indicatorName),
        h('span', { class: 'cell-sub' }, `${row.indicatorCode} · ${row.orgName}`)
      ])
  },
  {
    title: '本期值 / 阈值',
    key: 'value',
    width: 170,
    render: row =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'cell-title num' }, `${row.value.toLocaleString()} ${row.unit}`),
        h(
          'span',
          { class: 'cell-sub' },
          `黄 ${row.yellowAt} / 红 ${row.redAt} · 取${row.direction === 'HIGH_BAD' ? '≥' : '≤'}`
        )
      ])
  },
  {
    title: '亮灯',
    key: 'light',
    width: 76,
    render: row => h(LightTag, { tone: lightTone(row.light), text: lightText(row.light) })
  },
  {
    title: '指标反推风险',
    key: 'linkedRiskName',
    minWidth: 240,
    render: row =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'cell-title' }, row.linkedRiskName),
        h('span', { class: 'cell-sub' }, `${row.linkedRiskCode} · 风险等级 ${row.riskLevel}`)
      ])
  },
  {
    title: '风险贡献分',
    key: 'riskScore',
    width: 140,
    render: row => h(RiskBar, { value: row.riskScore })
  },
  {
    title: '关联控制',
    key: 'controlName',
    minWidth: 210,
    render: row =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'cell-title' }, row.controlName),
        h('span', { class: 'cell-sub' }, row.controlCode)
      ])
  },
  {
    title: '预警单',
    key: 'warnTicketNo',
    width: 140,
    render: row =>
      row.warnTicketNo
        ? h(LightTag, { tone: 'red', text: row.warnTicketNo })
        : h('span', { class: 'cell-sub' }, '未触发')
  },
  {
    title: '操作',
    key: 'op',
    width: 168,
    fixed: 'right',
    render: row =>
      h('div', { class: 'row-ops' }, [
        h(
          NButton,
          {
            size: 'tiny',
            text: true,
            type: 'primary',
            onClick: () => {
              selectedId.value = row.id;
            }
          },
          { default: () => '详情' }
        ),
        h(
          NButton,
          { size: 'tiny', text: true, type: 'primary', onClick: () => openEdit(row) },
          { default: () => '编辑阈值' }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeLink(row.id) },
          {
            default: () => `确认删除指标「${row.indicatorName}」的联动映射？（演示内存态，刷新复位）`,
            trigger: () => h(NButton, { size: 'tiny', text: true, type: 'error' }, { default: () => '删除' })
          }
        )
      ])
  }
]);

const advice = computed<AiAdviceData | null>(() => {
  const s = selected.value;
  if (!s) return null;
  const t = stats.value;
  return {
    title: `${s.indicatorName} 联动解读`,
    text:
      `${s.orgName} ${s.indicatorName} 本期 ${s.value.toLocaleString()}${s.unit}，` +
      `${LIGHT_DESC[s.light]}；` +
      `该指标已登记映射至「${s.linkedRiskName}」，由控制「${s.controlName}」负责应对` +
      `${s.warnTicketNo ? `，当前预警单 ${s.warnTicketNo} 已生成` : '，尚未生成预警单'}。` +
      `全局共 ${t.red} 项红灯指标，建议优先核对红灯对应的控制有效性测试与整改计划（建议，需人工确认）。`,
    basis: [
      `口径登记：${s.metricContract}`,
      `阈值规则：${s.direction === 'HIGH_BAD' ? '越高越差' : '越低越差'}，黄线 ${s.yellowAt}，红线 ${s.redAt}`,
      '数据来源：W28 指标字典 + W1 风险库/控制库映射，未使用模型推断数值'
    ],
    confidence: 0.86,
    mode: '规则取数 + 模板生成 · 演示口径'
  };
});

const trendMax = computed(() => Math.max(1, ...(selected.value?.trend || [1])));

function goDebt(): void {
  router.push('/audit/quant/debt');
}

// ---------------- C06：映射新增 / 阈值编辑 / 删除 / 导出 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editId: null as string | null,
  form: {
    indicatorCode: '',
    indicatorName: '',
    unit: '%',
    period: '2026-12',
    value: 0,
    direction: 'HIGH_BAD' as 'HIGH_BAD' | 'LOW_BAD',
    yellowAt: 0,
    redAt: 0,
    linkedRiskCode: '',
    linkedRiskName: '',
    riskLevel: '中',
    controlCode: '',
    controlName: '',
    orgName: '',
    owner: ''
  }
});

function blankForm(): typeof modal.form {
  return {
    indicatorCode: '',
    indicatorName: '',
    unit: '%',
    period: '2026-12',
    value: 0,
    direction: 'HIGH_BAD',
    yellowAt: 0,
    redAt: 0,
    linkedRiskCode: '',
    linkedRiskName: '',
    riskLevel: '中',
    controlCode: '',
    controlName: '',
    orgName: '',
    owner: ''
  };
}

function openCreate(): void {
  modal.editId = null;
  modal.form = blankForm();
  modal.show = true;
}

function openEdit(row: IndicatorRiskLink): void {
  modal.editId = row.id;
  modal.form = {
    indicatorCode: row.indicatorCode,
    indicatorName: row.indicatorName,
    unit: row.unit,
    period: row.period,
    value: row.value,
    direction: row.direction,
    yellowAt: row.yellowAt,
    redAt: row.redAt,
    linkedRiskCode: row.linkedRiskCode,
    linkedRiskName: row.linkedRiskName,
    riskLevel: row.riskLevel,
    controlCode: row.controlCode,
    controlName: row.controlName,
    orgName: row.orgName,
    owner: row.owner
  };
  modal.show = true;
}

async function submitModal(): Promise<void> {
  const f = modal.form;
  if (!f.indicatorCode.trim() || !f.indicatorName.trim()) {
    toastError('请填写指标编码与名称');
    return;
  }
  if (!f.linkedRiskCode.trim() || !f.linkedRiskName.trim()) {
    toastError('请填写关联风险编码与名称');
    return;
  }
  if (f.direction === 'HIGH_BAD' && !(f.redAt > f.yellowAt)) {
    toastError('越高越差方向要求红灯阈值大于黄灯阈值');
    return;
  }
  if (f.direction === 'LOW_BAD' && !(f.redAt < f.yellowAt)) {
    toastError('越低越差方向要求红灯阈值小于黄灯阈值');
    return;
  }
  const payload: LinkCmd = { ...f };
  modal.saving = true;
  try {
    if (modal.editId) {
      await grcApi.linkage.update(modal.editId, payload);
      toastOk('联动映射与阈值已保存，亮灯与风险贡献分已重算（演示内存态）');
    } else {
      const created = await grcApi.linkage.create(payload);
      selectedId.value = created.id;
      toastOk('联动映射已新增并按阈值完成亮灯判定（演示内存态）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeLink(id: string): Promise<void> {
  try {
    await grcApi.linkage.remove(id);
    toastOk('联动映射已删除（演示内存态）');
    if (selectedId.value === id) selectedId.value = '';
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：台账批量勾选删除（仅删选中行，删后清勾）
const checkedRowKeys = ref<string[]>([]);
function onCheckedRowKeys(keys: Array<string | number>): void {
  checkedRowKeys.value = keys.map(String);
}
async function batchRemoveLinks(): Promise<void> {
  const ids = [...checkedRowKeys.value];
  if (!ids.length) return;
  // 并发删除选中行；allSettled 保证单条失败不影响其余行
  const results = await Promise.allSettled(ids.map(id => grcApi.linkage.remove(id)));
  const failedCount = results.filter(r => r.status === 'rejected').length;
  checkedRowKeys.value = [];
  if (selectedId.value && ids.includes(selectedId.value)) selectedId.value = '';
  await load();
  if (failedCount) toastError(`批量删除完成：成功 ${ids.length - failedCount}/${ids.length} 条，${failedCount} 条失败`);
  else toastOk(`已批量删除 ${ids.length} 条联动映射（演示内存态）`);
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选下无映射可导出');
    return;
  }
  downloadCsv(
    `指标风险联动映射-${fileStamp()}.csv`,
    [
      '指标编码',
      '指标名称',
      '单位',
      '期间',
      '本期值',
      '方向',
      '黄灯阈值',
      '红灯阈值',
      '亮灯',
      '风险编码',
      '风险名称',
      '风险等级',
      '风险贡献分',
      '控制编码',
      '控制名称',
      '责任单位',
      '责任人',
      '预警单号'
    ],
    filtered.value.map(r => [
      r.indicatorCode,
      r.indicatorName,
      r.unit,
      r.period,
      r.value,
      r.direction === 'HIGH_BAD' ? '越高越差' : '越低越差',
      r.yellowAt,
      r.redAt,
      lightText(r.light),
      r.linkedRiskCode,
      r.linkedRiskName,
      r.riskLevel,
      r.riskScore,
      r.controlCode,
      r.controlName,
      r.orgName,
      r.owner,
      r.warnTicketNo || ''
    ])
  );
  toastOk(`已导出当前筛选 ${filtered.value.length} 条映射（CSV）`);
}
</script>

<template>
  <AuditPage
    title="指标×风险联动中心"
    desc="风险由指标反映、指标驱动预警：指标字典 → KRI 阈值 → 风险库 → 控制库 → 预警工单"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="orgFilter"
          size="small"
          :options="orgOptions"
          clearable
          placeholder="全部责任单位"
          style="width: 190px"
        />
        <div class="seg">
          <button
            v-for="opt in ['ALL', 'RED', 'YELLOW', 'GREEN'] as const"
            :key="opt"
            type="button"
            class="seg-btn"
            :class="{ on: lightFilter === opt }"
            @click="lightFilter = opt"
          >
            {{ opt === 'ALL' ? '全部' : lightText(opt) }}
          </button>
        </div>
      </AuditFilterBar>
      <NButton size="small" @click="goDebt">债务穿透</NButton>
      <NButton size="small" @click="exportCsv">导出映射（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增映射</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !rows.length">
      <PanelCard title="联动口径链路" extra="同一指标口径同时服务于风险监测、内控测试与预警派单，不在页面另写阈值">
        <div class="chain">
          <div class="chain-node">
            <span class="chain-k">指标字典</span>
            <b class="chain-v">{{ stats.total }} 项</b>
            <span class="chain-s">W28-01 · 含分层倍率/授权屏蔽</span>
          </div>
          <span class="chain-arrow">→</span>
          <div class="chain-node">
            <span class="chain-k">KRI 阈值规则</span>
            <b class="chain-v">{{ stats.red + stats.yellow }} 项预警</b>
            <span class="chain-s">黄线 {{ stats.yellow }} · 红线 {{ stats.red }}</span>
          </div>
          <span class="chain-arrow">→</span>
          <div class="chain-node">
            <span class="chain-k">风险库</span>
            <b class="chain-v">{{ stats.risks }} 项风险</b>
            <span class="chain-s">W1 · 由指标反推风险贡献分</span>
          </div>
          <span class="chain-arrow">→</span>
          <div class="chain-node">
            <span class="chain-k">控制库 / RCM</span>
            <b class="chain-v">{{ stats.controls }} 项控制</b>
            <span class="chain-s">W1 · 控制有效性回写</span>
          </div>
          <span class="chain-arrow">→</span>
          <div class="chain-node">
            <span class="chain-k">预警 / 工单</span>
            <b class="chain-v">{{ stats.warns }} 单</b>
            <span class="chain-s">W28-05 · 数据修正/业务纠偏</span>
          </div>
        </div>
      </PanelCard>

      <div class="layout">
        <PanelCard title="指标风险映射台账">
          <template #extra>
            <span class="pc-extra-text">共 {{ filtered.length }} 项（点击行查看详情）</span>
            <NPopconfirm @positive-click="batchRemoveLinks">
              <template #trigger>
                <NButton size="tiny" type="error" ghost :disabled="!checkedRowKeys.length">
                  批量删除
                  <template v-if="checkedRowKeys.length">（{{ checkedRowKeys.length }}）</template>
                </NButton>
              </template>
              确认删除选中的 {{ checkedRowKeys.length }} 条联动映射？仅删除勾选行，删除后不可恢复（演示内存态）。
            </NPopconfirm>
          </template>
          <NDataTable
            :columns="columns"
            :data="filtered"
            :bordered="false"
            size="small"
            :max-height="560"
            :row-key="(r: IndicatorRiskLink) => r.id"
            :checked-row-keys="checkedRowKeys"
            @update:checked-row-keys="onCheckedRowKeys"
          />
          <NEmpty v-if="!filtered.length && !loading" description="当前筛选下暂无指标映射" size="small" />
        </PanelCard>

        <div class="side">
          <PanelCard
            v-if="selected"
            :title="`${selected.indicatorName} · ${selected.period}`"
            :extra="selected.orgName"
          >
            <div class="kv">
              <div class="kv-item">
                <span class="kv-k">本期值</span>
                <b class="kv-v num">{{ selected.value.toLocaleString() }} {{ selected.unit }}</b>
              </div>
              <div class="kv-item">
                <span class="kv-k">亮灯</span>
                <LightTag :tone="lightTone(selected.light)" :text="lightText(selected.light)" />
              </div>
              <div class="kv-item">
                <span class="kv-k">反推风险</span>
                <b class="kv-v">{{ selected.riskLevel }}</b>
              </div>
            </div>

            <div class="block">
              <div class="block-h">近 6 期趋势（口径：{{ selected.metricContract }}）</div>
              <div class="trend">
                <div
                  v-for="(v, i) in selected.trend"
                  :key="i"
                  class="trend-col"
                  :title="`第 ${i + 1} 期：${v}${selected.unit}`"
                >
                  <span class="trend-val">{{ v }}</span>
                  <span
                    class="trend-bar"
                    :class="{ hot: v === Math.max(...selected.trend) }"
                    :style="{ height: `${Math.max(8, Math.round((v / trendMax) * 100))}%` }"
                  />
                </div>
              </div>
            </div>

            <div class="block">
              <div class="block-h">关联对象</div>
              <div class="rel">
                <span class="rel-k">风险</span>
                <span class="rel-v">{{ selected.linkedRiskName }}（{{ selected.linkedRiskCode }}）</span>
              </div>
              <div class="rel">
                <span class="rel-k">控制</span>
                <span class="rel-v">{{ selected.controlName }}（{{ selected.controlCode }}）</span>
              </div>
              <div class="rel">
                <span class="rel-k">责任</span>
                <span class="rel-v">{{ selected.owner }}</span>
              </div>
              <div class="rel">
                <span class="rel-k">预警单</span>
                <span class="rel-v">{{ selected.warnTicketNo || '未触发（观察中）' }}</span>
              </div>
            </div>

            <div class="side-actions">
              <NButton size="small" type="primary" secondary @click="openEdit(selected)">维护阈值 / 映射</NButton>
              <NPopconfirm @positive-click="removeLink(selected.id)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除映射</NButton>
                </template>
                确认删除该联动映射？（演示内存态，刷新复位）
              </NPopconfirm>
            </div>
          </PanelCard>
        </div>
      </div>
    </NSpin>

    <!-- 新增 / 编辑联动映射与阈值 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '维护联动阈值 / 映射' : '新增指标×风险联动映射'"
      style="width: 720px"
    >
      <div class="link-form">
        <div class="f-row">
          <label>
            指标编码
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.indicatorCode" size="small" placeholder="如 KRI-DEBT-01" />
        </div>
        <div class="f-row">
          <label>
            指标名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.indicatorName" size="small" />
        </div>
        <div class="f-row">
          <label>单位</label>
          <NInput v-model:value="modal.form.unit" size="small" />
        </div>
        <div class="f-row">
          <label>期间</label>
          <NInput v-model:value="modal.form.period" size="small" placeholder="2026-12" />
        </div>
        <div class="f-row">
          <label>本期值</label>
          <NInputNumber v-model:value="modal.form.value" size="small" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>方向</label>
          <NSelect
            v-model:value="modal.form.direction"
            size="small"
            :options="[
              { label: '越高越差（如负债率）', value: 'HIGH_BAD' },
              { label: '越低越差（如流动比率）', value: 'LOW_BAD' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>黄灯阈值</label>
          <NInputNumber v-model:value="modal.form.yellowAt" size="small" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>红灯阈值</label>
          <NInputNumber v-model:value="modal.form.redAt" size="small" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>
            风险编码
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.linkedRiskCode" size="small" />
        </div>
        <div class="f-row">
          <label>
            风险名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.linkedRiskName" size="small" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NInput v-model:value="modal.form.riskLevel" size="small" />
        </div>
        <div class="f-row">
          <label>控制编码</label>
          <NInput v-model:value="modal.form.controlCode" size="small" />
        </div>
        <div class="f-row">
          <label>控制名称</label>
          <NInput v-model:value="modal.form.controlName" size="small" />
        </div>
        <div class="f-row">
          <label>责任单位</label>
          <NInput v-model:value="modal.form.orgName" size="small" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.owner" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitModal">
            保存（亮灯自动重算）
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.chain {
  display: flex;
  align-items: stretch;
  gap: 12px;
  flex-wrap: wrap;
}
.chain-node {
  flex: 1 1 150px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
}
.chain-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.chain-v {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.chain-s {
  font-size: 12px;
  color: var(--pv-muted);
}
.chain-arrow {
  align-self: center;
  color: var(--pv-muted);
  font-size: 14px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side > .pc,
.side > .aa {
  flex: 1 1 0;
}
.filters {
  display: flex;
  align-items: center;
  gap: 12px;
}
.seg {
  display: inline-flex;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  overflow: hidden;
}
.seg-btn {
  height: 28px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.seg-btn + .seg-btn {
  border-left: 1px solid var(--pv-border-soft);
}
.seg-btn:hover {
  background: var(--pv-fill);
}
.seg-btn.on {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
:deep(.cell-main) {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
:deep(.cell-title) {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.cell-sub) {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.cell-title.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.n-data-table) {
  background: transparent;
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
.kv {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
}
.kv-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.kv-v {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.num {
  font-variant-numeric: tabular-nums;
}
.block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.block-h {
  font-size: 12px;
  color: var(--pv-muted);
}
.trend {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 110px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.trend-col {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  height: 100%;
}
.trend-val {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trend-bar {
  display: block;
  width: 100%;
  max-width: 26px;
  border-radius: var(--pv-radius-sm) var(--pv-radius-sm) 0 0;
  background: rgb(var(--primary-color) / 0.55);
}
.trend-bar.hot {
  background: rgb(var(--error-color));
}
.rel {
  display: flex;
  gap: 12px;
  font-size: 12px;
  line-height: 1.7;
}
.rel-k {
  flex: 0 0 52px;
  color: var(--pv-muted);
}
.rel-v {
  min-width: 0;
  color: var(--pv-text-2);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.row-ops {
  display: flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}
.side-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.link-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.link-form .f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.link-form label {
  font-size: 12px;
  color: var(--pv-muted);
}
.link-form label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
