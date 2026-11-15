<script setup lang="ts">
// 20261115-chenweihua：单据通用抽屉。编辑（草稿/驳回）+状态按钮+模拟审批标注+审批记录。
// 依赖：demo/mode、demo/store(hdb 留痕只读)、共享组件 hr-form/hr-status-tag/hr-timeline。被依赖：全部 hr 单据页。
import { computed, ref } from 'vue';
import type { HrDocBase } from '@/types/api/hr/core';
import { demoMode } from '../demo/mode';
import { hdb } from '../demo/store';
import HrForm from './hr-form.vue';
import type { HrSection } from './hr-form.vue';
import HrStatusTag from './hr-status-tag.vue';
import HrTimeline from './hr-timeline.vue';

const props = defineProps<{
  show: boolean;
  doc: HrDocBase | null;
  sections: HrSection[];
  modelValue: Record<string, any>;
  canApprove: boolean;
  effectLabel?: string;
}>();
const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'update:modelValue', v: Record<string, any>): void;
  (e: 'action', action: 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit', comment: string): void;
  (e: 'effect'): void;
}>();

const editable = computed(() => props.doc?.status === 'draft' || props.doc?.status === 'rejected');
// 20261115-chenweihua：R28——审批时间线由 changeLogs 留痕只读构建，不再由当前 status 反推：
// 驳回→重提→再通过的循环里，当前 status 会把历史动作错显（如把上次「审批通过」标成「驳回」），
// 且 doc 快照只存最后一次审批；留痕逐条含 operator/时刻/意见，按时间正序完整回放。
const approvalItems = computed(() => {
  const doc = props.doc;
  if (!doc) return [];
  return hdb.changeLogs
    .filter(c => c.entityId === doc.id && c.field === 'status' && (c.after === 'approved' || c.after === 'rejected'))
    .map(c => ({
      time: c.time,
      title: `${c.operator} ${c.after === 'rejected' ? '驳回' : '审批通过'}`,
      detail: c.sourceDoc
    }))
    .sort((a, b) => a.time.localeCompare(b.time));
});
const formRef = ref<any>();
// 20261115-chenweihua：doc 是 hdb 共享 reactive 行，审批意见按 R3 直接写回该行供 applyDocAction 读取；
// 故用 :value+@update:value 受控绑定经局部别名写入，而非 v-model 直改 prop（vue/no-mutating-props）。
function setComment(v: string) {
  const row = props.doc;
  if (row) row.approvalComment = v;
}
// 20261115-chenweihua：R42——submit/resubmit 共用同一校验口径：editable 态（草稿/驳回）须先过
// 必填校验才进单据流，堵住 rejected 单清空必填直接重新送审的绕过路径（T15 审查证实）。
function emitValidated(action: 'submit' | 'resubmit') {
  if (editable.value && formRef.value && !formRef.value.validate()) return;
  emit('action', action, '');
}
</script>

<template>
  <NDrawer :show="show" :width="640" @update:show="v => emit('update:show', v)">
    <NDrawerContent :title="`单据详情 ${doc?.id ?? ''}`" closable>
      <template v-if="doc">
        <NSpace align="center" style="margin-bottom: 12px">
          <HrStatusTag :status="doc.status" />
          <NTag v-if="demoMode && doc.status === 'pending'" size="small" type="warning">演示：模拟审批</NTag>
          <NTag size="small" :bordered="false">审批系统未对接（预留）</NTag>
        </NSpace>
        <HrForm
          v-if="editable"
          ref="formRef"
          :sections="sections"
          :model-value="modelValue"
          @update:model-value="v => emit('update:modelValue', v)"
        />
        <div v-else class="hr-doc__readonly">
          <div v-for="s in sections" :key="s.title">
            <h4>{{ s.title }}</h4>
            <div v-for="f in s.fields.filter(x => x.type !== 'rows')" :key="f.key" class="hr-doc__field">
              <span class="hr-doc__label">{{ f.label }}</span>
              <span>{{ modelValue[f.key] ?? '—' }}</span>
            </div>
          </div>
        </div>
        <h4>审批记录</h4>
        <HrTimeline :items="approvalItems" />
        <NInput
          v-if="doc.status === 'pending' && canApprove"
          :value="doc.approvalComment"
          type="textarea"
          placeholder="审批意见"
          :rows="2"
          @update:value="setComment"
        />
      </template>
      <template #footer>
        <!--
          20261115-chenweihua：R42——footer 条件按钮加稳定唯一 key，且不再用 NSpace 承载：
          本仓 naive-ui 2.45.3（vue-jsx-vapor 编译产物）Space 内部给每个包装 div 硬编码 key:1，
          ≥2 个子节点更新即触发「Duplicate keys found during update: 1」，插槽侧加 key 无法消除；
          改用等价 flex 容器（gap 与 Space medium 同值 8px 12px），key 仍按分支稳定唯一保留。
        -->
        <div v-if="doc" class="hr-doc__footer">
          <NButton v-if="doc.status === 'draft'" key="submit" type="primary" @click="emitValidated('submit')">
            提交送审
          </NButton>
          <NButton v-if="doc.status === 'rejected'" key="resubmit" @click="emitValidated('resubmit')">重新提交</NButton>
          <template v-if="doc.status === 'pending' && canApprove">
            <NButton key="approve-pass" type="success" @click="emit('action', 'approve', doc.approvalComment)">
              模拟审批通过
            </NButton>
            <NButton key="approve-reject" type="error" @click="emit('action', 'reject', doc.approvalComment)">
              模拟审批驳回
            </NButton>
          </template>
          <NButton v-if="doc.status === 'approved'" key="effect" type="primary" @click="emit('effect')">
            {{ effectLabel ?? '生效' }}
          </NButton>
          <NButton
            v-if="['draft', 'pending', 'approved', 'rejected'].includes(doc.status)"
            key="cancel"
            @click="emit('action', 'cancel', '')"
          >
            撤销
          </NButton>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.hr-doc__footer {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}
.hr-doc__field {
  display: flex;
  gap: 10px;
  padding: 4px 0;
  font-size: 13px;
}
.hr-doc__label {
  width: 110px;
  opacity: 0.65;
  flex-shrink: 0;
}
h4 {
  font-size: 13px;
  margin: 14px 0 6px;
}
</style>
