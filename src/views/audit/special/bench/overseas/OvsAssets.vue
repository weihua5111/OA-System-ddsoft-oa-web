<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 5——境外资产安全与资金跨境。
// 境外资产台账（产权登记/保管）、境外账户与资金归集（集中度/双人控制）、
// 跨境资金审批与限额检查（超权限/税务备案/担保外汇登记）。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import {
  OVS_ACCOUNTS,
  OVS_ASSETS,
  OVS_ASSET_TYPE_MAP,
  OVS_PAYMENTS,
  OVS_PAYMENT_STATUS_MAP,
  accountPoolStats,
  fmtWan,
  paymentStats
} from './overseas-bench-data';

defineOptions({ name: 'OvsAssets' });

const assetTotal = computed(() => OVS_ASSETS.reduce((s, a) => s + a.bookValueWan, 0));
const unregistered = computed(() => OVS_ASSETS.filter(a => !a.registered && a.type !== 'RECEIVABLE'));
const unregisteredWan = computed(() => unregistered.value.reduce((s, a) => s + a.bookValueWan, 0));
const pool = computed(() => accountPoolStats());
const pay = computed(() => paymentStats());
const pooledRatio = computed(() => pool.value.ratio);

function payStatusType(s: keyof typeof OVS_PAYMENT_STATUS_MAP): 'error' | 'warning' | 'success' {
  if (s === 'APPROVED') return 'success';
  if (s === 'OVER_LIMIT' || s === 'GUARANTEE_UNREGISTERED') return 'error';
  return 'warning';
}
</script>

<template>
  <section id="ovsb-sec-assets" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">5</span>
      <h3 class="ovsb-sec-title">境外资产安全与资金跨境</h3>
      <p class="ovsb-sec-desc">
        核查境外资产产权登记与保管、账户纳入资金系统与双人控制、跨境支付审批权限/限额、税务备案与跨境担保外汇登记。
      </p>
    </div>

    <div class="ovsb-kpi-grid">
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num">{{ fmtWan(assetTotal) }}</span>
        <span class="ovsb-kpi-label">境外资产账面值合计（万元，资产台账口径）</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num danger">{{ unregistered.length }} 项 / {{ fmtWan(unregisteredWan) }} 万元</span>
        <span class="ovsb-kpi-label">未完成产权登记资产（矿权/股权/不动产等）</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num primary">{{ pooledRatio.toFixed(1) }}%</span>
        <span class="ovsb-kpi-label">样本账户资金集中度（{{ OVS_ACCOUNTS.length }} 户，非全平台口径）</span>
        <div class="ovsb-bar-track ovsb-ua7eb1632">
          <div
            class="ovsb-bar-fill"
            :class="pooledRatio >= 90 ? 'low' : pooledRatio >= 70 ? 'mid' : 'high'"
            :style="{ width: `${pooledRatio}%` }"
          />
        </div>
        <span class="ovsb-kpi-sub">
          未归集 {{ pool.unpooledCount }} 户 · 单人控制 {{ pool.singleControlCount }} 户 · 样本余额
          {{ fmtWan(pool.totalWan) }} 万元
        </span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num warn">{{ pay.exceptionCount }} 笔 / {{ fmtWan(pay.exceptionWan) }} 万元</span>
        <span class="ovsb-kpi-label">
          跨境支付异常（超权限/待备案/担保未登记），共 {{ OVS_PAYMENTS.length }} 笔 {{ fmtWan(pay.totalWan) }} 万元
        </span>
      </div>
    </div>

    <div class="ovsb-card">
      <h4 class="ovsb-card-title">
        境外资产台账
        <span class="sub">账面值为演示台账口径（万元），与专项问题金额不混用</span>
      </h4>
      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>资产名称</th>
              <th>持有主体</th>
              <th>国家</th>
              <th>类型</th>
              <th class="ovsb-num">账面值(万元)</th>
              <th>产权登记</th>
              <th>保管方</th>
              <th>风险与问题</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in OVS_ASSETS" :key="a.id">
              <td class="ovsb-mono">{{ a.id }}</td>
              <td class="ovsb-strong">{{ a.name }}</td>
              <td>{{ a.entity }}</td>
              <td>{{ a.country }}</td>
              <td>{{ OVS_ASSET_TYPE_MAP[a.type] }}</td>
              <td class="ovsb-num">{{ fmtWan(a.bookValueWan) }}</td>
              <td>
                <NTag size="small" :bordered="false" :type="a.registered ? 'success' : 'error'">
                  {{ a.registered ? '已登记' : '未登记' }}
                </NTag>
              </td>
              <td>{{ a.custodian }}</td>
              <td class="ovsb-u69ce6827">{{ a.issue }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="ovsb-card">
      <h4 class="ovsb-card-title">
        境外账户与资金归集
        <span class="sub">样本 7 户；全平台资金集中度口径以专项指标 I-02（72.0%）为准</span>
      </h4>
      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>开户银行</th>
              <th>国家</th>
              <th>账号</th>
              <th>币种</th>
              <th class="ovsb-num">余额(折万元)</th>
              <th>纳入资金系统</th>
              <th>双人控制</th>
              <th>风险说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="acc in OVS_ACCOUNTS" :key="acc.id">
              <td class="ovsb-mono">{{ acc.id }}</td>
              <td>{{ acc.bank }}</td>
              <td>{{ acc.country }}</td>
              <td class="ovsb-mono">{{ acc.accountNo }}</td>
              <td>
                <NTag size="small" :bordered="false" type="info">{{ acc.currency }}</NTag>
              </td>
              <td class="ovsb-num">{{ fmtWan(acc.balanceWan) }}</td>
              <td>
                <NTag size="small" :bordered="false" :type="acc.inPool ? 'success' : 'error'">
                  {{ acc.inPool ? '已归集' : '未归集' }}
                </NTag>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="acc.dualControl ? 'success' : 'error'">
                  {{ acc.dualControl ? '双人复核' : '单人控制' }}
                </NTag>
              </td>
              <td class="ovsb-u69ce6827">{{ acc.note }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="ovsb-card">
      <h4 class="ovsb-card-title">
        跨境资金审批与限额检查
        <span class="sub">区域单笔权限 5,000 万元等值；年度额度 100,000 万元（演示授权口径）</span>
      </h4>
      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>日期</th>
              <th>主体</th>
              <th>资金类型</th>
              <th class="ovsb-num">金额(万元)</th>
              <th>审批层级</th>
              <th>检查结果</th>
              <th>限额 / 备案说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in OVS_PAYMENTS" :key="p.id">
              <td class="ovsb-mono">{{ p.id }}</td>
              <td class="ovsb-mono">{{ p.date }}</td>
              <td>{{ p.entity }}</td>
              <td>{{ p.type }}</td>
              <td class="ovsb-num ovsb-strong">{{ fmtWan(p.amountWan) }}</td>
              <td>{{ p.approvalLevel }}</td>
              <td>
                <NTag size="small" :bordered="false" :type="payStatusType(p.status)">
                  {{ OVS_PAYMENT_STATUS_MAP[p.status] }}
                </NTag>
              </td>
              <td class="ovsb-u69ce6827">{{ p.limitCheck }}；{{ p.note }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="ovsb-note">
        跨境担保（内保外贷/外保内贷）须按外汇管理规定办理登记；对外支付须完成税务备案与扣缴判断。以上均为前端演示内存数据，不触发真实支付或审批。
      </p>
    </div>
  </section>
</template>
