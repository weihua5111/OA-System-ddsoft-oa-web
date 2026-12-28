<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 2——跨境合规筛查矩阵。
// FCPA / UKBA / 当地反腐败法 / 制裁与出口管制 / 数据跨境 / 劳工 / 环保等检查项，
// 带命中结果、风险等级与筛查涉及金额（合规口径，非问题金额），支持下钻证据缺口与 CSV 导出。
import { computed, reactive, ref } from 'vue';
import { NButton, NModal, NSelect, NTag } from 'naive-ui';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import { toastError, toastOk } from '../../../feedback';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';
import {
  OVS_COMPLIANCE,
  OVS_COMPLIANCE_RESULT_MAP,
  OVS_COMPLIANCE_RESULT_OPTIONS,
  OVS_LEVEL_MAP,
  OVS_LEVEL_OPTIONS,
  type OvsComplianceItem,
  type OvsComplianceResult,
  type OvsLevel,
  filterCompliance,
  fmtWan
} from './overseas-bench-data';

defineOptions({ name: 'OvsCompliance' });

const domainOptions = [...new Set(OVS_COMPLIANCE.map(c => c.domain))].map(d => ({ label: d, value: d }));

const filters = reactive({
  domain: null as string | null,
  result: null as OvsComplianceResult | null,
  level: null as OvsLevel | null,
  keyword: ''
});

const filtered = computed(() => filterCompliance(OVS_COMPLIANCE, filters));
const hitCount = computed(() => OVS_COMPLIANCE.filter(c => c.result === 'HIT').length);
const hitAmount = computed(() => OVS_COMPLIANCE.filter(c => c.result === 'HIT').reduce((s, c) => s + c.amountWan, 0));

const detail = ref<OvsComplianceItem | null>(null);
const detailShow = ref(false);

function openDetail(row: OvsComplianceItem): void {
  detail.value = row;
  detailShow.value = true;
}

function resultTagType(r: OvsComplianceResult): 'error' | 'warning' | 'success' | 'default' {
  if (r === 'HIT') return 'error';
  if (r === 'WATCH') return 'warning';
  if (r === 'PASS') return 'success';
  return 'default';
}

function resetFilters(): void {
  filters.domain = null;
  filters.result = null;
  filters.level = null;
  filters.keyword = '';
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空，无法导出');
    return;
  }
  exportTableCsv<OvsComplianceItem>(
    `境外跨境合规筛查矩阵-${fileStamp()}.csv`,
    [
      { title: '演示编号', key: 'id' },
      { title: '合规领域', key: 'domain' },
      { title: '依据法规', key: 'law' },
      { title: '适用范围', key: 'scope' },
      { title: '检查项', key: 'checkItem' },
      { title: '筛查结果', render: r => OVS_COMPLIANCE_RESULT_MAP[r.result] },
      { title: '风险等级', render: r => OVS_LEVEL_MAP[r.level] },
      { title: '命中数', key: 'hits' },
      { title: '筛查涉及金额(万元，合规口径)', key: 'amountWan' },
      { title: '责任方', key: 'owner' },
      { title: '整改期限', key: 'dueDate' },
      { title: '关联审计程序', key: 'programCode' },
      { title: '发现描述', key: 'finding' },
      { title: '已具备证据', render: r => r.evidenceReady.join('；') },
      { title: '待补充证据', render: r => r.evidenceMissing.join('；') }
    ],
    filtered.value
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 项合规检查（CSV，BOM）`);
}
</script>

<template>
  <section id="ovsb-sec-compliance" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">2</span>
      <h3 class="ovsb-sec-title">跨境合规筛查矩阵</h3>
      <p class="ovsb-sec-desc">
        覆盖 FCPA / UKBA /
        当地反腐败法、制裁与出口管制、数据跨境、劳工与环保；命中项可下钻事实、证据缺口与关联程序（P-03/P-06/P-07）。
      </p>
    </div>

    <div class="ovsb-card">
      <AuditFilterBar class="ovsb-filters">
        <NSelect
          v-model:value="filters.domain"
          size="small"
          placeholder="合规领域"
          clearable
          :options="domainOptions"
          class="ovsb-u422ad29c"
        />
        <NSelect
          v-model:value="filters.result"
          size="small"
          placeholder="筛查结果"
          clearable
          :options="OVS_COMPLIANCE_RESULT_OPTIONS"
          class="ovsb-u41be3f96"
        />
        <NSelect
          v-model:value="filters.level"
          size="small"
          placeholder="风险等级"
          clearable
          :options="OVS_LEVEL_OPTIONS"
          class="ovsb-u41ac2715"
        />
        <NInput
          v-model:value="filters.keyword"
          size="small"
          placeholder="法规 / 范围 / 检查项 / 发现"
          clearable
          class="ovsb-u442580b8"
        />
        <NButton size="small" @click="resetFilters">重置</NButton>
        <span class="spacer" />
        <span class="ovsb-chip danger">命中 {{ hitCount }} 项</span>
        <span class="ovsb-chip warn">命中筛查涉及金额 {{ fmtWan(hitAmount) }} 万元（合规口径）</span>
        <NButton size="small" type="primary" ghost @click="exportCsv">导出筛选结果 CSV</NButton>
      </AuditFilterBar>

      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>领域 / 依据</th>
              <th>范围与检查项</th>
              <th>结果</th>
              <th>等级</th>
              <th class="ovsb-num">命中</th>
              <th class="ovsb-num">涉及金额(万元)</th>
              <th>责任方 / 期限</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in filtered" :key="c.id">
              <td class="ovsb-mono">{{ c.id }}</td>
              <td class="ovsb-u67d3ba0b">
                <div class="ovsb-strong">{{ c.domain }}</div>
                <div class="ovsb-note ovsb-ue88d0792">{{ c.law }}</div>
              </td>
              <td class="ovsb-u69ce6827">
                <div>{{ c.checkItem }}</div>
                <div class="ovsb-note ovsb-ue88d0792">{{ c.scope }}</div>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="resultTagType(c.result)">
                  {{ OVS_COMPLIANCE_RESULT_MAP[c.result] }}
                </NTag>
              </td>
              <td>
                <span class="ovsb-tag" :class="c.level.toLowerCase()">{{ OVS_LEVEL_MAP[c.level] }}</span>
              </td>
              <td class="ovsb-num">{{ c.hits }}</td>
              <td class="ovsb-num">{{ c.amountWan ? fmtWan(c.amountWan) : '—' }}</td>
              <td>
                <div>{{ c.owner }}</div>
                <div class="ovsb-note ovsb-ue88d0792">{{ c.dueDate }} · {{ c.programCode }}</div>
              </td>
              <td><button type="button" class="ovsb-link-btn" @click="openDetail(c)">下钻</button></td>
            </tr>
            <tr v-if="!filtered.length">
              <td colspan="9" class="ovsb-empty">当前筛选条件下暂无合规检查项</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="ovsb-note">
        “筛查涉及金额”为该检查项覆盖的合同/交易/业务规模口径，与专项问题台账的“问题金额”（WT-2026-191 至
        197）不同，不得混用；命中不等于最终违规认定，须经现场核查与法律意见确认。
      </p>
    </div>

    <NModal
      v-model:show="detailShow"
      preset="card"
      :title="detail ? `${detail.id} · ${detail.domain}` : '合规检查详情'"
      class="ovsb-u604ac77e"
    >
      <div v-if="detail" class="ovsb-detail">
        <div class="ovsb-chips ovsb-ufd235b03">
          <NTag size="small" :bordered="false" :type="resultTagType(detail.result)">
            {{ OVS_COMPLIANCE_RESULT_MAP[detail.result] }}
          </NTag>
          <span class="ovsb-tag" :class="detail.level.toLowerCase()">{{ OVS_LEVEL_MAP[detail.level] }}风险</span>
          <span class="ovsb-chip">关联程序 {{ detail.programCode }}</span>
          <span class="ovsb-chip">期限 {{ detail.dueDate }}</span>
          <span class="ovsb-chip">
            筛查涉及金额
            <b>{{ detail.amountWan ? `${fmtWan(detail.amountWan)} 万元` : '不适用' }}</b>
          </span>
        </div>
        <div class="ovsb-card ovsb-ufd2473c5">
          <h4 class="ovsb-card-title">检查项与依据</h4>
          <p class="ovsb-ucad7a4f8">
            <b>{{ detail.checkItem }}</b>
          </p>
          <p class="ovsb-note ovsb-u59e79c16">适用范围：{{ detail.scope }}</p>
          <p class="ovsb-note ovsb-u3c284788">依据：{{ detail.law }}</p>
        </div>
        <div class="ovsb-card ovsb-ufd2473c5">
          <h4 class="ovsb-card-title">命中事实（演示）</h4>
          <p class="ovsb-u56733a03">
            {{ detail.finding }}
          </p>
          <p class="ovsb-note ovsb-u721804d8">责任方：{{ detail.owner }}</p>
        </div>
        <div class="ovsb-drill-grid">
          <div class="ovsb-evidence-col">
            <span class="col-title">已具备证据（{{ detail.evidenceReady.length }}）</span>
            <ul v-if="detail.evidenceReady.length">
              <li v-for="e in detail.evidenceReady" :key="e">{{ e }}</li>
            </ul>
            <span v-else class="ovsb-note">暂无已归集证据</span>
          </div>
          <div class="ovsb-evidence-col missing">
            <span class="col-title">待补充 / 需核验证据（{{ detail.evidenceMissing.length }}）</span>
            <ul v-if="detail.evidenceMissing.length">
              <li v-for="e in detail.evidenceMissing" :key="e">{{ e }}</li>
            </ul>
            <span v-else class="ovsb-note">证据链基本完整</span>
          </div>
        </div>
      </div>
    </NModal>
  </section>
</template>
