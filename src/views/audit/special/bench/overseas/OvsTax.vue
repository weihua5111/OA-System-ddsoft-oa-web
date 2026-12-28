<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 4——税务风险。
// 转让定价、常设机构、预提所得税、税收优惠、CFC、协定待遇与间接转让；
// 金额区分“涉税业务涉及金额（税务口径）”与“潜在补税罚款敞口测算”，支持下钻。
import { computed, ref } from 'vue';
import { NModal, NTag } from 'naive-ui';
import {
  OVS_LEVEL_MAP,
  OVS_TAX_RISKS,
  OVS_TAX_STATUS_MAP,
  type OvsTaxRisk,
  fmtWan,
  taxStats
} from './overseas-bench-data';

defineOptions({ name: 'OvsTax' });

const stats = computed(() => taxStats());
const detail = ref<OvsTaxRisk | null>(null);
const detailShow = ref(false);

function openDetail(row: OvsTaxRisk): void {
  detail.value = row;
  detailShow.value = true;
}

function statusType(s: OvsTaxRisk['status']): 'error' | 'warning' | 'info' | 'success' {
  if (s === 'HIGH_RISK') return 'error';
  if (s === 'DOC_MISSING') return 'warning';
  if (s === 'DECLARED') return 'info';
  return 'success';
}
</script>

<template>
  <section id="ovsb-sec-tax" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">4</span>
      <h3 class="ovsb-sec-title">境外税务风险与转让定价</h3>
      <p class="ovsb-sec-desc">
        覆盖转让定价、常设机构、预提所得税、税收优惠适用、受控外国企业（CFC）、税收协定与间接转让；敞口为演示测算，不构成税务意见。
      </p>
    </div>

    <div class="ovsb-kpi-grid">
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num">{{ stats.total }}</span>
        <span class="ovsb-kpi-label">税务风险点（项）</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num danger">{{ stats.high }}</span>
        <span class="ovsb-kpi-label">高风险项</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num warn">{{ fmtWan(stats.exposureWan) }}</span>
        <span class="ovsb-kpi-label">潜在补税/滞纳金/罚款敞口测算（万元，税务口径）</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num primary">{{ fmtWan(stats.relatedWan) }}</span>
        <span class="ovsb-kpi-label">涉税业务涉及金额（万元，税务口径）</span>
      </div>
    </div>

    <div class="ovsb-card">
      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>风险领域</th>
              <th>主体 / 国家</th>
              <th>等级</th>
              <th>状态</th>
              <th class="ovsb-num">涉税业务金额(万元)</th>
              <th class="ovsb-num">敞口测算(万元)</th>
              <th>主要结论</th>
              <th>期限</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="t in OVS_TAX_RISKS" :key="t.id">
              <td class="ovsb-mono">{{ t.id }}</td>
              <td class="ovsb-strong ovsb-u354480eb">{{ t.area }}</td>
              <td class="ovsb-u67af8909">
                <div>{{ t.entity }}</div>
                <div class="ovsb-note ovsb-ue88d0792">{{ t.country }}</div>
              </td>
              <td>
                <span class="ovsb-tag" :class="t.level.toLowerCase()">{{ OVS_LEVEL_MAP[t.level] }}</span>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="statusType(t.status)">
                  {{ OVS_TAX_STATUS_MAP[t.status] }}
                </NTag>
              </td>
              <td class="ovsb-num">{{ fmtWan(t.relatedAmountWan) }}</td>
              <td class="ovsb-num ovsb-strong ovsb-udd51114a">{{ fmtWan(t.exposureWan) }}</td>
              <td class="ovsb-u6a16ca2b">
                <div class="ovsb-ub7af126d">
                  {{ t.result }}
                </div>
              </td>
              <td class="ovsb-mono">{{ t.dueDate }}</td>
              <td><button type="button" class="ovsb-link-btn" @click="openDetail(t)">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="ovsb-note">
        “涉税业务涉及金额”为关联交易/涉税业务规模；“敞口测算”为潜在补税、滞纳金及罚款的情景估计，二者均为税务模块独立口径，不等于专项问题金额（WT
        台账口径）。
      </p>
    </div>

    <NModal
      v-model:show="detailShow"
      preset="card"
      :title="detail ? `${detail.id} · ${detail.area}` : '税务风险详情'"
      class="ovsb-u62c65341"
    >
      <div v-if="detail">
        <div class="ovsb-chips ovsb-ufd235b03">
          <span class="ovsb-tag" :class="detail.level.toLowerCase()">{{ OVS_LEVEL_MAP[detail.level] }}风险</span>
          <NTag size="small" :bordered="false" :type="statusType(detail.status)">
            {{ OVS_TAX_STATUS_MAP[detail.status] }}
          </NTag>
          <span class="ovsb-chip">{{ detail.entity }} · {{ detail.country }}</span>
          <span class="ovsb-chip">期限 {{ detail.dueDate }}</span>
        </div>
        <div class="ovsb-card ovsb-ufd2473c5">
          <h4 class="ovsb-card-title">检查结果</h4>
          <p class="ovsb-u56733a03">
            {{ detail.result }}
          </p>
        </div>
        <div class="ovsb-drill-grid">
          <div class="ovsb-evidence-col">
            <span class="col-title">依据</span>
            <span class="ovsb-u48eaac9c">{{ detail.basis }}</span>
          </div>
          <div class="ovsb-evidence-col missing">
            <span class="col-title">审计建议 / 整改动作</span>
            <span class="ovsb-u48eaac9c">{{ detail.action }}</span>
          </div>
        </div>
        <div class="ovsb-chips ovsb-ua519aa83">
          <span class="ovsb-chip">
            涉税业务涉及金额
            <b>{{ fmtWan(detail.relatedAmountWan) }} 万元</b>
          </span>
          <span class="ovsb-chip danger">
            敞口测算
            <b>{{ fmtWan(detail.exposureWan) }} 万元</b>
          </span>
        </div>
      </div>
    </NModal>
  </section>
</template>
