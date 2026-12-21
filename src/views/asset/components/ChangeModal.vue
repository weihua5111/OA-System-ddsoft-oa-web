<script setup lang="ts">
// 20261220-chenweihua：变更登记弹框（资产选择 / 变更类型 / 窗口 / 实施与回滚方案 / 影响面与窗口冲突预检）。
// 依赖：@/service/api/asset、demo（CI 关系）、demo/f1-map、itsm-change-utils。被依赖：itsm.vue。
// 约束：后台态仅提交契约字段（资产 / 描述 / 影响等级）；窗口、方案等扩展字段演示态保存，不伪造后台已受理。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addChange } from '@/service/api/asset';
import type { ChangeSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import type { Change, ChangeKind } from '../demo/f1-types';
import { IMPACT_LEVEL_CODE } from '../demo/f1-map';
import { isBackendMode } from '../demo/source';
import { analyzeAffected, changesConflict, formatWindow } from '../itsm-change-utils';

const props = defineProps<{ show: boolean; nowText: string }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void; (e: 'saved'): void }>();
defineOptions({ name: 'ChangeModal' });

const message = useMessage();
const modalStyle = { width: '700px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const KINDS: ChangeKind[] = ['标准变更', '普通变更', '紧急变更'];
const LEVELS: Change['impactLevel'][] = ['高', '中', '低'];

const form = reactive({
  assetId: '',
  changeDesc: '',
  changeType: '普通变更' as ChangeKind,
  impactLevel: '中' as Change['impactLevel'],
  riskLevel: '中' as NonNullable<Change['riskLevel']>,
  window: null as [number, number] | null,
  implementPlan: '',
  rollbackPlan: ''
});

function defaultRange(nowText: string): [number, number] {
  const d = new Date(`${nowText.slice(0, 10)}T00:00:00`);
  d.setDate(d.getDate() + 1);
  const start = d.getTime();
  return [start, start + 2 * 3600 * 1000];
}

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      assetId: '',
      changeDesc: '',
      changeType: '普通变更' as ChangeKind,
      impactLevel: '中' as Change['impactLevel'],
      riskLevel: '中' as NonNullable<Change['riskLevel']>,
      window: defaultRange(props.nowText),
      implementPlan: '',
      rollbackPlan: ''
    });
  }
);
watch(
  () => form.impactLevel,
  level => {
    form.riskLevel = level;
  }
);

const assetNames = computed(() => {
  const map = new Map<string, string>();
  db.ciRelations.forEach(r => {
    map.set(r.fromAssetId, r.fromAssetName || r.fromAssetId);
    map.set(r.toAssetId, r.toAssetName || r.toAssetId);
  });
  return map;
});
const assetOptions = computed(() =>
  [...assetNames.value.entries()].map(([value, label]) => ({ label: `${label}（${value}）`, value }))
);
const previewAffected = computed(() => (form.assetId ? analyzeAffected(form.assetId, db.ciRelations) : []));
const previewAffectedNames = computed(() =>
  previewAffected.value.map(id => `${assetNames.value.get(id) ?? id}（${id}）`)
);
const windowText = computed(() => (form.window ? formatWindow(form.window[0], form.window[1]) : ''));
const conflicts = computed(() => {
  if (!form.assetId || !form.window) return [];
  const preview: Change = {
    id: 'NEW',
    assetId: form.assetId,
    assetName: assetNames.value.get(form.assetId) ?? form.assetId,
    changeDesc: form.changeDesc,
    impactLevel: form.impactLevel,
    affectedAssetIds: previewAffected.value.join(','),
    status: '已登记',
    changeWindow: windowText.value
  };
  return db.changes
    .filter(ch => changesConflict(ch, preview).length > 0)
    .map(ch => ({ id: ch.id, desc: ch.changeDesc, window: ch.changeWindow ?? '—' }));
});

async function save(): Promise<void> {
  if (!form.assetId) {
    message.warning('请选择变更资产');
    return;
  }
  if (!form.changeDesc.trim()) {
    message.warning('请填写变更描述');
    return;
  }
  if (!form.window || !windowText.value) {
    message.warning('请选择变更窗口');
    return;
  }
  if (!form.implementPlan.trim()) {
    message.warning('请填写实施计划');
    return;
  }
  if (!form.rollbackPlan.trim()) {
    message.warning('请填写回滚方案');
    return;
  }
  const affected = previewAffected.value.join(',');
  const payload: ChangeSaveDTO = {
    assetId: form.assetId,
    changeDesc: form.changeDesc.trim(),
    impactLevel: IMPACT_LEVEL_CODE[form.impactLevel] ?? 'MEDIUM'
  };
  if (isBackendMode()) {
    try {
      await addChange(payload);
      message.success('变更已登记，影响分析已完成（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  const affectedNames = previewAffectedNames.value;
  db.changes.unshift({
    id: `CH${Date.now()}`,
    assetId: form.assetId,
    assetName: assetNames.value.get(form.assetId) ?? form.assetId,
    changeDesc: form.changeDesc.trim(),
    impactLevel: form.impactLevel,
    affectedAssetIds: affected,
    status: '已登记',
    changeType: form.changeType,
    changeWindow: windowText.value,
    riskLevel: form.riskLevel,
    implementPlan: form.implementPlan.trim(),
    rollbackPlan: form.rollbackPlan.trim(),
    cabStatus: '未提交'
  });
  emit('saved');
  showProxy.value = false;
  message.success(
    `变更已登记（${form.changeType}），影响 ${previewAffected.value.length} 个下游资产${affectedNames.length ? '，待完成影响评估' : ''}`
  );
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="登记变更" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="96" size="small">
      <div class="form-row">
        <NFormItem label="变更资产" class="form-col" required>
          <NSelect v-model:value="form.assetId" :options="assetOptions" filterable placeholder="选择 CMDB 配置项" />
        </NFormItem>
        <NFormItem label="变更类型" class="form-col">
          <NSelect v-model:value="form.changeType" :options="KINDS.map(v => ({ label: v, value: v }))" />
        </NFormItem>
      </div>
      <NFormItem label="变更描述" required>
        <NInput v-model:value="form.changeDesc" maxlength="80" placeholder="一句话说明要变更的内容与目的" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="影响等级" class="form-col">
          <NSelect v-model:value="form.impactLevel" :options="LEVELS.map(v => ({ label: v, value: v }))" />
        </NFormItem>
        <NFormItem label="风险等级" class="form-col">
          <NSelect v-model:value="form.riskLevel" :options="LEVELS.map(v => ({ label: v, value: v }))" />
        </NFormItem>
      </div>
      <NFormItem label="变更窗口" required>
        <NDatePicker
          v-model:value="form.window"
          class="window-picker"
          type="datetimerange"
          size="small"
          format="yyyy-MM-dd HH:mm"
          :clearable="false"
        />
      </NFormItem>
      <div class="preview-box">
        <div class="preview-title">影响面预检</div>
        <div v-if="form.assetId" class="preview-text">
          沿「依赖」边自动扩散到
          <b>{{ previewAffected.length }}</b>
          个下游资产
          <template v-if="previewAffectedNames.length">：{{ previewAffectedNames.join('、') }}</template>
          <template v-else>（无下游依赖）</template>
        </div>
        <div v-else class="preview-text">选择变更资产后自动计算影响范围</div>
        <div v-if="conflicts.length" class="preview-warn">
          <div v-for="c in conflicts" :key="c.id" class="preview-warn-row">
            与 {{ c.id }}「{{ c.desc }}」窗口重叠（{{ c.window }}）且共享资产，需在 CAB 说明避让或合并窗口
          </div>
        </div>
      </div>
      <NFormItem label="实施计划" required>
        <NInput
          v-model:value="form.implementPlan"
          type="textarea"
          :rows="2"
          maxlength="300"
          show-count
          placeholder="实施步骤、验证方式与业务影响控制"
        />
      </NFormItem>
      <NFormItem label="回滚方案" required>
        <NInput
          v-model:value="form.rollbackPlan"
          type="textarea"
          :rows="2"
          maxlength="300"
          show-count
          placeholder="失败判定条件、回退步骤与预计回退耗时"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">登记变更</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}
.form-col {
  flex: 1 1 0;
  min-width: 0;
}
.window-picker {
  width: 100%;
}
.preview-box {
  padding: 8px 10px;
  margin-bottom: 14px;
  font-size: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.preview-title {
  margin-bottom: 3px;
  font-weight: 600;
  color: var(--text-2);
}
.preview-text {
  line-height: 1.6;
  color: var(--text-2);
}
.preview-text b {
  color: var(--text-1);
}
.preview-warn {
  padding-top: 6px;
  margin-top: 6px;
  color: rgb(var(--warning-color));
  border-top: 1px dashed var(--line-color);
}
.preview-warn-row {
  line-height: 1.55;
}
</style>
