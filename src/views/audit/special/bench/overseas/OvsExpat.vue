<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 6——人员派遣与外派合规。
// 外派/当地雇员清单、签证与工作许可、薪酬个税、社保与安全培训检查。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { OVS_EXPATS, expatStats } from './overseas-bench-data';

defineOptions({ name: 'OvsExpat' });

const stats = computed(() => expatStats());

function flagType(ok: boolean): 'success' | 'error' {
  return ok ? 'success' : 'error';
}
</script>

<template>
  <section id="ovsb-sec-expat" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">6</span>
      <h3 class="ovsb-sec-title">人员派遣与外派合规</h3>
      <p class="ovsb-sec-desc">
        核查外派人员签证/工作许可有效性、境外所得个税申报、社保缴纳与安全培训，覆盖高风险国别人员保障。
      </p>
    </div>

    <div class="ovsb-kpi-grid">
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num">{{ stats.total }}</span>
        <span class="ovsb-kpi-label">
          人员样本（外派 {{ stats.expat }} 人 / 当地雇佣 {{ stats.total - stats.expat }} 人）
        </span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num danger">{{ stats.visaAbnormal }}</span>
        <span class="ovsb-kpi-label">签证 / 工作许可异常</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num warn">{{ stats.taxMissing }}</span>
        <span class="ovsb-kpi-label">境外所得个税待补申报</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num warn">{{ stats.insuranceMissing }} / {{ stats.trainingMissing }}</span>
        <span class="ovsb-kpi-label">社保缺失 / 安全培训缺失（人）</span>
      </div>
      <div class="ovsb-kpi">
        <span class="ovsb-kpi-num danger">{{ stats.high }}</span>
        <span class="ovsb-kpi-label">高风险人员（项）</span>
      </div>
    </div>

    <div class="ovsb-card">
      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>姓名 / 岗位</th>
              <th>派驻机构 / 国家</th>
              <th>用工形式</th>
              <th>签证类型 / 到期</th>
              <th>工作许可</th>
              <th>个税</th>
              <th>社保</th>
              <th>安全培训</th>
              <th>风险与问题</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in OVS_EXPATS" :key="e.id">
              <td class="ovsb-mono">{{ e.id }}</td>
              <td>
                <div class="ovsb-strong">{{ e.name }}</div>
                <div class="ovsb-note ovsb-ue88d0792">{{ e.position }}</div>
              </td>
              <td>
                <div>{{ e.entity }}</div>
                <div class="ovsb-note ovsb-ue88d0792">{{ e.country }}</div>
              </td>
              <td>{{ e.contractType === 'EXPAT' ? '境内外派' : '当地雇佣' }}</td>
              <td>
                <div>{{ e.visaType }}</div>
                <div class="ovsb-mono ovsb-ua7eb1632">{{ e.visaExpiry }}</div>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="flagType(e.permitOk)">
                  {{ e.permitOk ? '合规' : '异常' }}
                </NTag>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="flagType(e.taxFiled)">
                  {{ e.taxFiled ? '已申报' : '待补' }}
                </NTag>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="flagType(e.socialInsured)">
                  {{ e.socialInsured ? '已参保' : '缺失' }}
                </NTag>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="flagType(e.safetyTrained)">
                  {{ e.safetyTrained ? '已培训' : '缺失' }}
                </NTag>
              </td>
              <td class="ovsb-u69f29929">
                <span class="ovsb-tag ovsb-ud67f2d01" :class="e.level.toLowerCase()">
                  {{ e.level === 'HIGH' ? '高' : e.level === 'MID' ? '中' : '低' }}
                </span>
                {{ e.issue }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="ovsb-note">
        签证到期日按演示基准日 2026-12-27
        列示；实际执行以护照、签证及当地移民法要求为准。人员数据为演示内存态，不对应真实员工。
      </p>
    </div>
  </section>
</template>
