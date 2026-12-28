<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 3——汇率与汇兑损益测算。
// 外币敞口（万外币/折算万元）、套保比例、未套保敞口；支持汇率变动幅度输入与 -5%~+5% 敏感性表。
// 简化确定性模型：损益影响 = 未套保净敞口（折人民币）× 变动幅度，未考虑衍生品公允价值与期限错配。
import { computed, ref } from 'vue';
import { NInputNumber, NTag } from 'naive-ui';
import {
  OVS_FX_EXPOSURES,
  fmtWan,
  fxExposureCny,
  fxImpactAt,
  fxSensitivity,
  fxUnhedgedCny
} from './overseas-bench-data';

defineOptions({ name: 'OvsFx' });

const shift = ref<number | null>(3);
const shiftValue = computed(() => shift.value ?? 0);
const currentImpact = computed(() => fxImpactAt(shiftValue.value));
const sensitivity = computed(() => fxSensitivity());

const totalCny = computed(() => OVS_FX_EXPOSURES.reduce((s, r) => s + fxExposureCny(r), 0));
const totalUnhedged = computed(() => OVS_FX_EXPOSURES.reduce((s, r) => s + fxUnhedgedCny(r), 0));

function rowImpact(unhedged: number): number {
  return unhedged * (shiftValue.value / 100);
}

function impactClass(v: number): string {
  if (v < 0) return 'ovsb-sens-neg';
  if (v > 0) return 'ovsb-sens-pos';
  return '';
}
</script>

<template>
  <section id="ovsb-sec-fx" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">3</span>
      <h3 class="ovsb-sec-title">汇率敞口与汇兑损益测算</h3>
      <p class="ovsb-sec-desc">
        按币种列示净敞口、套保比例与未套保敞口；输入汇率变动幅度实时测算损益影响，并提供 ±5% 敏感性表（演示简化模型）。
      </p>
    </div>

    <div class="ovsb-grid-3">
      <div class="ovsb-card ovsb-u3c284788">
        <h4 class="ovsb-card-title">测算输入</h4>
        <div class="ovsb-calc-row">
          <span>一篮子外币汇率变动（%，正为外币升值）</span>
          <NInputNumber v-model:value="shift" size="small" :min="-10" :max="10" :step="0.5" class="ovsb-u41be3f96" />
        </div>
        <div class="ovsb-calc-result ovsb-ua519aa83">
          <span class="l">当前情景汇兑损益影响（万元）</span>
          <span class="v" :class="currentImpact < 0 ? 'loss' : currentImpact > 0 ? 'gain' : ''">
            {{ currentImpact > 0 ? '+' : '' }}{{ fmtWan(currentImpact) }}
          </span>
          <span class="l">负值为汇兑损失（净外币资产在人民币升值时受损）</span>
        </div>
        <p class="ovsb-note">
          外币敞口合计折人民币 {{ fmtWan(totalCny) }} 万元，其中未套保 {{ fmtWan(totalUnhedged) }} 万元。
        </p>
      </div>

      <div class="ovsb-card ovsb-u0c8bd702">
        <h4 class="ovsb-card-title">
          汇率敏感性表
          <span class="sub">未套保净敞口 × 变动幅度（万元）</span>
        </h4>
        <div class="ovsb-table-wrap ovsb-u7e874268">
          <table class="ovsb-table ovsb-u849e5f9b">
            <thead>
              <tr>
                <th>汇率变动</th>
                <th v-for="s in sensitivity" :key="s.shift" class="ovsb-num">
                  {{ s.shift > 0 ? `+${s.shift}` : s.shift }}%
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="ovsb-strong">汇兑损益影响</td>
                <td v-for="s in sensitivity" :key="s.shift" class="ovsb-num" :class="impactClass(s.impactWan)">
                  {{ s.impactWan > 0 ? '+' : '' }}{{ fmtWan(s.impactWan) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="ovsb-note">
          敏感性为线性简化测算，未考虑套保衍生品公允价值变动、外币负债对冲、期限错配及当地外汇管制导致的敞口不可汇出。
        </p>
      </div>
    </div>

    <div class="ovsb-card">
      <h4 class="ovsb-card-title">
        分币种敞口明细
        <span class="sub">汇率为演示值（1 外币兑人民币），敞口单位：万外币 / 万元人民币</span>
      </h4>
      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>币种</th>
              <th>适用机构</th>
              <th class="ovsb-num">净敞口(万外币)</th>
              <th class="ovsb-num">演示汇率</th>
              <th class="ovsb-num">折人民币(万元)</th>
              <th class="ovsb-num">套保比例</th>
              <th class="ovsb-num">未套保(万元)</th>
              <th class="ovsb-num">当前情景影响(万元)</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in OVS_FX_EXPOSURES" :key="r.id">
              <td>
                <NTag size="small" :bordered="false" type="info">{{ r.currency }}</NTag>
              </td>
              <td>{{ r.entity }}</td>
              <td class="ovsb-num">{{ fmtWan(r.exposedForeign) }}</td>
              <td class="ovsb-num">{{ r.cnyRate }}</td>
              <td class="ovsb-num ovsb-strong">{{ fmtWan(fxExposureCny(r)) }}</td>
              <td class="ovsb-num">{{ r.hedgedPct }}%</td>
              <td class="ovsb-num">{{ fmtWan(fxUnhedgedCny(r)) }}</td>
              <td class="ovsb-num" :class="impactClass(rowImpact(fxUnhedgedCny(r)))">
                {{ rowImpact(fxUnhedgedCny(r)) > 0 ? '+' : '' }}{{ fmtWan(rowImpact(fxUnhedgedCny(r))) }}
              </td>
              <td class="ovsb-note ovsb-u3c284788">{{ r.note }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
