<script setup lang="ts">
// 20261115-mavis：供应商详情抽屉（采购视角：可投标段、黑名单与不良行为、资质有效期预警）。
// 依赖：demo/procurement.ts（pdb/字典/查询函数）、naive-ui。被依赖：procurement/suppliers/index.vue。
// 约束：只读采购数据层，不改供应商状态；资质台账不在此维护，变更提示跳转主数据；
//       状态与分级一律映射中文，不渲染英文枚举。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import {
  PROJECT_CATEGORIES,
  lotOf,
  pdb,
  projectCategoryLabel,
  projectOf,
  registrationStatusLabel
} from '../../demo/procurement';
import type { TenderSupplier } from '../../demo/procurement';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from '../../components/PvHelpTip.vue';

const props = defineProps<{ show: boolean; supplier: TenderSupplier | null }>();

const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

/** 资质到期预警阈值（天） */
const EXPIRING_DAYS = 90;

const GRADE_LABEL: Record<TenderSupplier['grade'], string> = {
  A: 'A级',
  B: 'B级',
  C: 'C级',
  D: 'D级'
};

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 剩余天数：负数表示已过期 */
function daysLeft(value: string): number {
  return Math.ceil((new Date(value).getTime() - Date.now()) / 86400000);
}

/** 资质预警状态：有效 / 临期 / 已过期 */
function qualState(value: string): 'valid' | 'expiring' | 'expired' {
  const left = daysLeft(value);
  if (left < 0) return 'expired';
  if (left <= EXPIRING_DAYS) return 'expiring';
  return 'valid';
}

const QUAL_LABEL = { valid: '有效', expiring: '临期', expired: '已过期' } as const;
const QUAL_TAG_TYPE = { valid: 'success', expiring: 'warning', expired: 'error' } as const;

/** 供应商报名记录（含报名状态中文） */
const registrationRows = computed(() => {
  const supplier = props.supplier;
  if (!supplier) return [];
  return pdb.registrations
    .filter(r => r.supplierId === supplier.id)
    .map(r => {
      const lot = lotOf(r.lotId);
      const project = lot ? projectOf(lot.projectId) : undefined;
      return {
        id: r.id,
        lotLabel: lot ? `${lot.lotNo} ${lot.title}` : r.lotId,
        projectName: project ? project.name : '—',
        statusLabel: registrationStatusLabel[r.status],
        appliedAt: formatDate(r.appliedAt),
        rejectReason: r.rejectReason ?? ''
      };
    });
});

/** 不良行为：资格审核不通过的记录 */
const badRecords = computed(() => registrationRows.value.filter(r => r.rejectReason !== ''));

/** 可投标标段：项目品类落在该供应商准入品类内 */
const bidableLots = computed(() => {
  const supplier = props.supplier;
  if (!supplier) return [];
  return pdb.lots
    .filter(lot => {
      const project = projectOf(lot.projectId);
      return project ? supplier.categories.includes(project.category) : false;
    })
    .map(lot => {
      const project = projectOf(lot.projectId);
      return {
        id: lot.id,
        lotLabel: `${lot.lotNo} ${lot.title}`,
        projectName: project ? project.name : '—',
        categoryLabel: project ? projectCategoryLabel[project.category] : '—',
        budget: lot.budget
      };
    });
});

/** 准入品类中文 */
const categoryLabels = computed(() => {
  const supplier = props.supplier;
  if (!supplier) return [];
  return PROJECT_CATEGORIES.filter(c => supplier.categories.includes(c)).map(c => projectCategoryLabel[c]);
});

function close(): void {
  emit('update:show', false);
}
</script>

<template>
  <NDrawer
    :show="props.show"
    :width="620"
    placement="right"
    :title="props.supplier ? `${props.supplier.name} · 采购档案` : '供应商详情'"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <div v-if="props.supplier" class="pq-detail">
      <NDescriptions label-placement="left" label-width="88" size="small" bordered>
        <NDescriptionsItem label="简称">{{ props.supplier.shortName }}</NDescriptionsItem>
        <NDescriptionsItem label="分级">{{ GRADE_LABEL[props.supplier.grade] }}</NDescriptionsItem>
        <NDescriptionsItem label="信用分">{{ props.supplier.creditScore }}</NDescriptionsItem>
        <NDescriptionsItem label="组织类型">{{ props.supplier.orgType }}</NDescriptionsItem>
        <NDescriptionsItem label="联系人">{{ props.supplier.contact }}</NDescriptionsItem>
        <NDescriptionsItem label="准入品类">
          <span class="cat-line">{{ categoryLabels.join(' / ') || '未准入' }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="黑名单">
          <NTag :type="props.supplier.blacklisted ? 'error' : 'default'" size="small" :bordered="false">
            {{ props.supplier.blacklisted ? '在册黑名单' : '未列入黑名单' }}
          </NTag>
        </NDescriptionsItem>
      </NDescriptions>

      <section class="blk">
        <h3 class="blk-title">可投标标段范围</h3>
        <NEmpty v-if="bidableLots.length === 0" description="该供应商准入品类下暂无标段" size="small" />
        <div v-else class="list">
          <div v-for="lot in bidableLots" :key="lot.id" class="list-row">
            <div class="row-main">
              <span class="row-title">{{ lot.lotLabel }}</span>
              <span class="row-sub">{{ lot.projectName }} · {{ lot.categoryLabel }} · 预算 {{ lot.budget }} 万元</span>
            </div>
          </div>
        </div>
      </section>

      <section class="blk">
        <h3 class="blk-title">报名与资格审核</h3>
        <NEmpty v-if="registrationRows.length === 0" description="暂无报名记录" size="small" />
        <div v-else class="list">
          <div v-for="row in registrationRows" :key="row.id" class="list-row">
            <div class="row-main">
              <span class="row-title">{{ row.lotLabel }}</span>
              <span class="row-sub">{{ row.projectName }} · 报名于 {{ row.appliedAt }}</span>
            </div>
            <NTag :type="row.statusLabel === '资格不合格' ? 'error' : 'default'" size="small" :bordered="false">
              {{ row.statusLabel }}
            </NTag>
          </div>
        </div>
      </section>

      <section class="blk">
        <h3 class="blk-title">不良行为记录</h3>
        <NAlert v-if="props.supplier.blacklisted" type="error" :bordered="false" title="在册黑名单，禁止参与投标">
          该供应商在合规风控黑名单内，报名与投标动作将被拦截，解除以合规风控台账为准。
        </NAlert>
        <NEmpty v-if="badRecords.length === 0" description="无资格审核不通过记录" size="small" />
        <div v-else class="list">
          <div v-for="row in badRecords" :key="row.id" class="list-row">
            <div class="row-main">
              <span class="row-title">{{ row.lotLabel }}</span>
              <span class="row-sub">{{ row.rejectReason }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="blk">
        <!-- 20261226-chenweihua：口径说明由整块文字收进标题后的问号悬停提示，不再占版面 -->
        <div class="blk-head">
          <h3 class="blk-title">资质有效期与到期预警</h3>
          <PvHelpTip>本页只做采购视角的有效期提示，资质变更请在资质台账维护。</PvHelpTip>
        </div>
        <div class="list">
          <div v-for="qual in props.supplier.qualifications" :key="qual.name" class="list-row">
            <div class="row-main">
              <span class="row-title">{{ qual.name }}</span>
              <span class="row-sub">
                有效期至 {{ formatDate(qual.validTo) }} · 剩余 {{ daysLeft(qual.validTo) }} 天
              </span>
            </div>
            <NTag :type="QUAL_TAG_TYPE[qualState(qual.validTo)]" size="small" :bordered="false">
              {{ QUAL_LABEL[qualState(qual.validTo)] }}
            </NTag>
          </div>
        </div>
        <NButton size="small" @click="close">关闭</NButton>
      </section>
    </div>
  </NDrawer>
</template>

<style scoped>
.pq-detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cat-line {
  font-size: 13px;
  color: var(--pv-text-2);
}
.blk {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.blk-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261226-chenweihua：小标题 + 问号悬停提示同行对齐 */
.blk-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.list {
  display: flex;
  flex-direction: column;
}
.list-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  transition: background-color 0.15s ease;
}
.list-row:hover {
  background: var(--pv-fill);
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.row-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.row-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
