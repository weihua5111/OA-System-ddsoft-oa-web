<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 1——境外机构/项目分布与风险画像。
// 按国家/地区、机构类型、持股比例、经营状态展示清单与风险热度条（纯 CSS，不引地图库）。
// 数据为 ovsb- 前缀独立演示种子；CSV 按当前筛选全量真实导出（BOM）。
import { computed, reactive } from 'vue';
import { NButton, NInput, NSelect, NTag } from 'naive-ui';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import { toastError, toastOk } from '../../../feedback';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';
import {
  OVS_ENTITIES,
  OVS_ENTITY_STATUS_MAP,
  OVS_LEVEL_OPTIONS,
  OVS_ORG_TYPE_MAP,
  OVS_REGION_ORDER,
  type OvsEntity,
  type OvsEntityStatus,
  type OvsLevel,
  type OvsOrgType,
  entityTypeStats,
  filterEntities,
  regionStats
} from './overseas-bench-data';

defineOptions({ name: 'OvsProfile' });

const filters = reactive({
  region: null as string | null,
  orgType: null as OvsOrgType | null,
  level: null as OvsLevel | null,
  keyword: ''
});

const regionOptions = OVS_REGION_ORDER.map(r => ({ label: r, value: r }));
const orgTypeOptions = (Object.keys(OVS_ORG_TYPE_MAP) as OvsOrgType[]).map(k => ({
  label: OVS_ORG_TYPE_MAP[k],
  value: k
}));

const regionRows = computed(() => regionStats());
const typeRows = computed(() => entityTypeStats());
const filtered = computed(() => filterEntities(OVS_ENTITIES, filters));

const beltCount = computed(() => OVS_ENTITIES.filter(e => e.beltRoad).length);
const totalHeadcount = computed(() => OVS_ENTITIES.reduce((s, e) => s + e.headcount, 0));
const maxRegionCount = computed(() => Math.max(1, ...regionRows.value.map(r => r.count)));
const maxTypeCount = computed(() => Math.max(1, ...typeRows.value.map(r => r.count)));

function riskLevel(score: number): OvsLevel {
  if (score >= 80) return 'HIGH';
  if (score >= 60) return 'MID';
  return 'LOW';
}

function heatClass(score: number): string {
  return riskLevel(score).toLowerCase();
}

function statusTagType(status: OvsEntityStatus): 'default' | 'info' | 'warning' | 'error' | 'success' {
  if (status === 'OPERATING') return 'success';
  if (status === 'SETUP') return 'info';
  if (status === 'LOSS') return 'error';
  return 'warning';
}

function resetFilters(): void {
  filters.region = null;
  filters.orgType = null;
  filters.level = null;
  filters.keyword = '';
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空，无法导出');
    return;
  }
  exportTableCsv<OvsEntity>(
    `境外机构分布与风险画像-${fileStamp()}.csv`,
    [
      { title: '演示编号', key: 'code' },
      { title: '机构/项目名称', key: 'name' },
      { title: '国家/地区', key: 'country' },
      { title: '区域', key: 'region' },
      { title: '一带一路沿线', render: r => (r.beltRoad ? '是' : '否') },
      { title: '机构类型', render: r => OVS_ORG_TYPE_MAP[r.orgType] },
      { title: '持股比例(%)', key: 'stakePct' },
      { title: '经营状态', render: r => OVS_ENTITY_STATUS_MAP[r.status] },
      { title: '风险热度', key: 'riskScore' },
      { title: '员工人数', key: 'headcount' },
      { title: '记账币种', key: 'currency' },
      { title: '负责人', key: 'manager' },
      { title: '设立时间', key: 'established' },
      { title: '备注', key: 'note' }
    ],
    filtered.value
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 个境外机构/项目（CSV，BOM）`);
}
</script>

<template>
  <section id="ovsb-sec-profile" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">1</span>
      <h3 class="ovsb-sec-title">境外机构 / 项目分布与风险画像</h3>
      <p class="ovsb-sec-desc">
        按区域、机构类型、持股与经营状态呈现全球布局，风险热度为确定性演示评分（≥80 高 / 60–79 中 / &lt;60 低），纯 CSS
        条带表达，不接入第三方地图。
      </p>
    </div>

    <div class="ovsb-card">
      <div class="ovsb-grid-2">
        <div>
          <h4 class="ovsb-card-title">
            区域分布与风险热度
            <span class="sub">共 {{ regionRows.length }} 个区域 · 一带一路沿线 {{ beltCount }} 个机构/项目</span>
          </h4>
          <div class="ovsb-region-list">
            <div v-for="r in regionRows" :key="r.region" class="ovsb-region-row">
              <span class="ovsb-region-name">{{ r.region }}</span>
              <div class="ovsb-bar-track">
                <div
                  class="ovsb-bar-fill"
                  :class="r.high ? 'high' : r.avgScore >= 60 ? 'mid' : 'low'"
                  :style="{ width: `${(r.count / maxRegionCount) * 100}%` }"
                />
              </div>
              <span class="ovsb-region-meta">{{ r.count }} 家 · 高 {{ r.high }} · 均热 {{ r.avgScore }}</span>
            </div>
          </div>
        </div>
        <div>
          <h4 class="ovsb-card-title">
            机构类型结构
            <span class="sub">员工合计 {{ totalHeadcount.toLocaleString('zh-CN') }} 人（演示口径）</span>
          </h4>
          <div class="ovsb-dist-list">
            <div v-for="t in typeRows" :key="t.type" class="ovsb-dist-row">
              <span class="ovsb-region-name">{{ OVS_ORG_TYPE_MAP[t.type] }}</span>
              <div class="ovsb-bar-track">
                <div class="ovsb-bar-fill" :style="{ width: `${(t.count / maxTypeCount) * 100}%` }" />
              </div>
              <span class="ovsb-num ovsb-strong">{{ t.count }}</span>
            </div>
          </div>
          <p class="ovsb-note">
            持股比例：全资子公司/分公司/项目部/代表处按 100%
            列示，合资公司按集团实际持股（40%–70%）列示；代表处不具独立法人资格。
          </p>
        </div>
      </div>
    </div>

    <div class="ovsb-card">
      <AuditFilterBar class="ovsb-filters">
        <NSelect
          v-model:value="filters.region"
          size="small"
          placeholder="区域"
          clearable
          :options="regionOptions"
          class="ovsb-u41be3f96"
        />
        <NSelect
          v-model:value="filters.orgType"
          size="small"
          placeholder="机构类型"
          clearable
          :options="orgTypeOptions"
          class="ovsb-u41d05817"
        />
        <NSelect
          v-model:value="filters.level"
          size="small"
          placeholder="风险热度"
          clearable
          :options="OVS_LEVEL_OPTIONS"
          class="ovsb-u41ac2715"
        />
        <NInput
          v-model:value="filters.keyword"
          size="small"
          placeholder="名称 / 国家 / 编号 / 负责人"
          clearable
          class="ovsb-u442580b8"
        />
        <NButton size="small" @click="resetFilters">重置</NButton>
        <span class="spacer" />
        <NButton size="small" type="primary" ghost @click="exportCsv">导出筛选结果 CSV</NButton>
      </AuditFilterBar>

      <div class="ovsb-table-wrap">
        <table class="ovsb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>机构 / 项目</th>
              <th>国家/地区</th>
              <th>区域</th>
              <th>类型</th>
              <th class="ovsb-num">持股</th>
              <th>状态</th>
              <th>风险热度</th>
              <th class="ovsb-num">人数</th>
              <th>负责人</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in filtered" :key="e.id">
              <td class="ovsb-mono">{{ e.code }}</td>
              <td>
                <div class="ovsb-strong">{{ e.name }}</div>
                <div class="ovsb-note ovsb-ue88d0792">{{ e.note }}</div>
              </td>
              <td>
                {{ e.country }}
                <NTag v-if="e.beltRoad" size="tiny" :bordered="false" type="info" class="ovsb-u697bc2ec">一带一路</NTag>
              </td>
              <td>{{ e.region }}</td>
              <td>{{ OVS_ORG_TYPE_MAP[e.orgType] }}</td>
              <td class="ovsb-num">{{ e.stakePct }}%</td>
              <td>
                <NTag size="small" :bordered="false" :type="statusTagType(e.status)">
                  {{ OVS_ENTITY_STATUS_MAP[e.status] }}
                </NTag>
              </td>
              <td>
                <div class="ovsb-heat-line">
                  <div class="ovsb-bar-track">
                    <div class="ovsb-bar-fill" :class="heatClass(e.riskScore)" :style="{ width: `${e.riskScore}%` }" />
                  </div>
                  <span class="ovsb-heat-num">{{ e.riskScore }}</span>
                </div>
              </td>
              <td class="ovsb-num">{{ e.headcount }}</td>
              <td>{{ e.manager }}</td>
            </tr>
            <tr v-if="!filtered.length">
              <td colspan="10" class="ovsb-empty">当前筛选条件下暂无境外机构/项目</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="ovsb-note">
        共 {{ filtered.length }} 条（筛选全量导出，非当前页）；风险热度为演示规则评分，不代表真实国别风险评级。
      </p>
    </div>
  </section>
</template>
