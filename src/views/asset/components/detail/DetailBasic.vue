<script setup lang="ts">
// 20261220-chenweihua：资产详情「基本信息」九组字段（含财务/运维/扩展属性/停用属性标注）。
// 依赖：asset-detail 分类属性接口、use-asset-detail 格式化。被依赖：ledger-detail.vue。
// 约束：字段缺失按「—」；extJson 解析失败必须给出可见提示；停用模板属性标注「已停用属性」。
import { computed, ref, watch } from 'vue';
import { getAssetDetailCategoryAttrs } from '@/service/api/asset-detail';
import type { AssetCardVO, AssetCategoryAttrVO } from '@/types/api/asset-detail';
import { demoCategoryAttrs } from '../../demo/detail';
import { isBackendMode } from '../../demo/source';
import {
  assetStatusLabel,
  assetStatusTone,
  boolText,
  criticalityLabel,
  criticalityTone,
  depMethodLabel,
  errorText,
  fmtMoneyValue,
  fmtNumberValue,
  fmtRate,
  formatExtValue,
  lookupLabel,
  parseExtJson,
  textOrDash,
  useStatusLabel,
  warrantyState
} from '../../composables/use-asset-detail';

const props = defineProps<{
  card: AssetCardVO | null;
  loading: boolean;
  error: string;
}>();

const emit = defineEmits<{ (e: 'retry'): void }>();

const attrs = ref<AssetCategoryAttrVO[]>([]);
const attrsError = ref('');
let attrSeq = 0;

// 属性模板用于把 extJson 的 key 映射成显示名并识别已停用属性（R-MD-022）
watch(
  [() => props.card?.categoryId, () => isBackendMode()],
  async ([categoryId, backend]) => {
    attrSeq += 1;
    const current = attrSeq;
    attrs.value = [];
    attrsError.value = '';
    if (!categoryId) return;
    if (!backend) {
      // 演示态读演示种子的分类属性模板，不发任何后端请求
      attrs.value = demoCategoryAttrs(categoryId);
      return;
    }
    try {
      const rows = await getAssetDetailCategoryAttrs(categoryId);
      if (current !== attrSeq) return;
      attrs.value = Array.isArray(rows) ? rows : [];
    } catch (e) {
      if (current !== attrSeq) return;
      attrsError.value = errorText(e);
    }
  },
  { immediate: true }
);

const attrMap = computed(() => {
  const map = new Map<string, AssetCategoryAttrVO>();
  attrs.value.forEach(item => {
    if (item.attrKey) map.set(item.attrKey, item);
  });
  return map;
});

const extParsed = computed(() => parseExtJson(props.card?.extJson));

const extEntries = computed(() => {
  const data = extParsed.value.data;
  if (!data) return [];
  return Object.entries(data).map(([key, value]) => {
    const attr = attrMap.value.get(key);
    return {
      key,
      label: attr?.attrName || key,
      value: formatExtValue(value),
      unit: attr?.unit ?? '',
      disabled: attr?.status === '1'
    };
  });
});

const warrantyText = computed(() => {
  const state = warrantyState(props.card?.warrantyEnd);
  if (state === 'yes') return '在保';
  if (state === 'no') return '已过保';
  return '—';
});

const meterText = computed(() => {
  const card = props.card;
  if (!card) return '—';
  const value = card.meterValue;
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  return `${value}${card.meterUnit ? ` ${card.meterUnit}` : ''}`;
});

const depMethodText = computed(() => {
  const raw = props.card?.depreciationMethod;
  return lookupLabel(depMethodLabel, raw);
});

const statusRaw = computed(() => props.card?.status ?? '');
const statusText = computed(() => lookupLabel(assetStatusLabel, statusRaw.value));
const statusTone = computed(() => assetStatusTone[statusRaw.value] ?? 'default');
const useStatusText = computed(() => lookupLabel(useStatusLabel, props.card?.useStatus));
const criticalityRaw = computed(() => props.card?.criticality ?? '');
const criticalityText = computed(() => lookupLabel(criticalityLabel, criticalityRaw.value));
const criticalityTagTone = computed(() => criticalityTone[criticalityRaw.value] ?? 'default');
</script>

<template>
  <div class="basic-panel">
    <div v-if="loading && !card" class="state-box">
      <NSpin size="medium" />
      <span>正在加载基本信息…</span>
    </div>

    <div v-else-if="!card" class="state-box">
      <NAlert type="error" :bordered="false" title="资产档案加载失败">
        {{ error || '请求失败，请稍后重试' }}
      </NAlert>
      <NButton size="small" type="primary" @click="emit('retry')">重试</NButton>
    </div>

    <template v-else>
      <section class="info-group">
        <h4 class="group-title">标识与分类</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="资产编码">{{ textOrDash(card.assetNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="资产名称">{{ textOrDash(card.assetName) }}</NDescriptionsItem>
          <NDescriptionsItem label="所属分类">
            {{ textOrDash(card.categoryPath ?? card.categoryName) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="外部系统">{{ textOrDash(card.externalSystem) }}</NDescriptionsItem>
          <NDescriptionsItem label="外部编号">{{ textOrDash(card.externalNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="序列号">{{ textOrDash(card.serialNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="RFID 标签号">{{ textOrDash(card.rfidNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="条码 / 二维码值">{{ textOrDash(card.barcode) }}</NDescriptionsItem>
        </NDescriptions>
      </section>

      <section class="info-group">
        <h4 class="group-title">规格属性</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="品牌">{{ textOrDash(card.brandName) }}</NDescriptionsItem>
          <NDescriptionsItem label="规格型号">{{ textOrDash(card.model) }}</NDescriptionsItem>
          <NDescriptionsItem label="计量单位">{{ textOrDash(card.unit) }}</NDescriptionsItem>
          <NDescriptionsItem label="数量">{{ textOrDash(card.quantity) }}</NDescriptionsItem>
          <NDescriptionsItem label="是否固定资产">{{ boolText(card.isFixedAsset) }}</NDescriptionsItem>
          <NDescriptionsItem label="是否 IT 资产">{{ boolText(card.isItAsset) }}</NDescriptionsItem>
        </NDescriptions>
      </section>

      <section class="info-group">
        <h4 class="group-title">归属与位置</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="所属部门">{{ textOrDash(card.deptName) }}</NDescriptionsItem>
          <NDescriptionsItem label="责任人">{{ textOrDash(card.ownerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="使用人">
            {{ textOrDash(card.userName ?? card.userId) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="保管人">
            {{ textOrDash(card.keeperName ?? card.keeperUserId) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="成本中心">{{ textOrDash(card.costCenter) }}</NDescriptionsItem>
          <NDescriptionsItem label="位置路径">{{ textOrDash(card.locationPath) }}</NDescriptionsItem>
        </NDescriptions>
      </section>

      <section class="info-group">
        <h4 class="group-title">状态</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="资产状态">
            <NTag v-if="card.status" size="small" :bordered="false" :type="statusTone">
              {{ statusText }}
            </NTag>
            <span v-else>—</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="使用状态">{{ useStatusText }}</NDescriptionsItem>
          <NDescriptionsItem label="关键度">
            <NTag v-if="card.criticality" size="small" :bordered="false" :type="criticalityTagTone">
              {{ criticalityText }}
            </NTag>
            <span v-else>—</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="闲置天数">{{ fmtNumberValue(card.idleDays, ' 天') }}</NDescriptionsItem>
          <NDescriptionsItem label="是否在保">{{ warrantyText }}</NDescriptionsItem>
          <NDescriptionsItem label="币种">{{ textOrDash(card.currency) }}</NDescriptionsItem>
        </NDescriptions>
      </section>

      <section class="info-group">
        <h4 class="group-title">价值与折旧</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="原值">{{ fmtMoneyValue(card.originalValue) }}</NDescriptionsItem>
          <NDescriptionsItem label="累计折旧">
            {{ fmtMoneyValue(card.accumulatedDepreciation) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="减值准备">{{ fmtMoneyValue(card.impairment) }}</NDescriptionsItem>
          <NDescriptionsItem label="净值">{{ fmtMoneyValue(card.netValue) }}</NDescriptionsItem>
          <NDescriptionsItem label="预计净残值">{{ fmtMoneyValue(card.salvageValue) }}</NDescriptionsItem>
          <NDescriptionsItem label="折旧方法">{{ depMethodText }}</NDescriptionsItem>
          <NDescriptionsItem label="预计使用年限">
            {{ fmtNumberValue(card.usefulLife, ' 个月') }}
          </NDescriptionsItem>
          <NDescriptionsItem label="残值率">{{ fmtRate(card.salvageRate) }}</NDescriptionsItem>
          <NDescriptionsItem label="折旧起始期间">
            {{ textOrDash(card.depreciationStartPeriod) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="购置日期">{{ textOrDash(card.purchaseDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="启用日期">{{ textOrDash(card.enableDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="价值已确认">{{ boolText(card.valueConfirmed) }}</NDescriptionsItem>
        </NDescriptions>
      </section>

      <section class="info-group">
        <h4 class="group-title">采购与质保</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="供应商">
            {{ textOrDash(card.supplierName ?? card.supplierId) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="采购合同号">{{ textOrDash(card.purchaseContractNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="采购订单号">{{ textOrDash(card.purchaseOrderNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="发票号">{{ textOrDash(card.invoiceNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="验收单号">{{ textOrDash(card.acceptBillNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="质保起始">{{ textOrDash(card.warrantyStart) }}</NDescriptionsItem>
          <NDescriptionsItem label="质保到期">{{ textOrDash(card.warrantyEnd) }}</NDescriptionsItem>
          <NDescriptionsItem label="质保条款">{{ textOrDash(card.warrantyTerms) }}</NDescriptionsItem>
        </NDescriptions>
      </section>

      <section class="info-group">
        <h4 class="group-title">运维</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="维保周期">
            {{ fmtNumberValue(card.maintCycle, ' 天') }}
          </NDescriptionsItem>
          <NDescriptionsItem label="维保合同">{{ textOrDash(card.maintContractId) }}</NDescriptionsItem>
          <NDescriptionsItem label="上次维保日期">{{ textOrDash(card.lastMaintDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="下次维保日期">{{ textOrDash(card.nextMaintDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="上次巡检日期">{{ textOrDash(card.lastInspectDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="累计维修次数">
            {{ fmtNumberValue(card.repairCount, ' 次') }}
          </NDescriptionsItem>
          <NDescriptionsItem label="累计维修费用">{{ fmtMoneyValue(card.repairCost) }}</NDescriptionsItem>
          <NDescriptionsItem label="累计停机时长">
            {{ fmtNumberValue(card.downtimeHours, ' 小时') }}
          </NDescriptionsItem>
          <NDescriptionsItem label="计量读数">{{ meterText }}</NDescriptionsItem>
        </NDescriptions>
      </section>

      <section class="info-group">
        <h4 class="group-title">附件与扩展</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="主图文件 ID">{{ textOrDash(card.mainImageFileId) }}</NDescriptionsItem>
        </NDescriptions>
        <div class="ext-block">
          <div class="ext-title">扩展属性（分类模板驱动）</div>
          <NAlert v-if="extParsed.error" type="warning" :bordered="false" class="ext-alert">
            扩展属性 JSON 解析失败：{{ extParsed.error }}（原始内容：{{ card.extJson }}）
          </NAlert>
          <div v-else-if="attrsError" class="ext-hint">
            分类属性模板加载失败：{{ attrsError }}（已停用属性标注不可用）
          </div>
          <div v-if="extEntries.length" class="ext-grid">
            <div v-for="entry in extEntries" :key="entry.key" class="ext-item">
              <span class="ext-key">{{ entry.label }}</span>
              <span class="ext-val">{{ entry.value }}{{ entry.unit ? ` ${entry.unit}` : '' }}</span>
              <NTag v-if="entry.disabled" size="tiny" :bordered="false" type="warning">已停用属性</NTag>
            </div>
          </div>
          <div v-else-if="extParsed.empty" class="ext-hint">暂无扩展属性</div>
          <div v-else-if="!extParsed.error" class="ext-hint">扩展属性为空对象</div>
        </div>
      </section>

      <section class="info-group">
        <h4 class="group-title">通用</h4>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="备注" :span="2">{{ textOrDash(card.remark) }}</NDescriptionsItem>
          <NDescriptionsItem label="版本号">{{ textOrDash(card.revision) }}</NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ textOrDash(card.createBy) }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ textOrDash(card.createTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="更新人">{{ textOrDash(card.updateBy) }}</NDescriptionsItem>
          <NDescriptionsItem label="更新时间">{{ textOrDash(card.updateTime) }}</NDescriptionsItem>
        </NDescriptions>
      </section>
    </template>
  </div>
</template>

<style scoped>
.basic-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.state-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 0;
  font-size: 13px;
  color: var(--text-2);
}

.info-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.ext-block {
  padding: 10px 12px;
  background: var(--fill-2);
  border-radius: 6px;
}

.ext-title {
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}

.ext-alert {
  margin-bottom: 8px;
}

.ext-hint {
  font-size: 12px;
  color: var(--text-3);
}

.ext-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
}

.ext-item {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}

.ext-key {
  color: var(--text-3);
}

.ext-val {
  color: var(--text-1);
  word-break: break-all;
}
</style>
