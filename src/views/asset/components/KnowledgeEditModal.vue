<script setup lang="ts">
// F0-7：知识条目编辑 / 从工单转入弹框（故障码 / 原因 / 措施 / 备件 / 耗时）。
// 依赖：@/service/api/asset、demo/index、demo/source。被依赖：maintenance.vue。
// 约束：标题/故障码/原因/措施必填前端先校验；发布/失效属状态变更，提交后由后端按引用计数排序。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { knowledgeFromWorkOrder, updateKnowledge } from '@/service/api/asset';
import type { KnowledgeFromWoDTO, KnowledgeSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';

const props = defineProps<{ show: boolean; mode: 'edit' | 'fromWo'; record?: KnowledgeRow | null }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'KnowledgeEditModal' });

interface KnowledgeRow {
  id: string;
  title: string;
  faultCode: string;
  cause: string;
  action: string;
  spares: string;
  avgHours: number;
  status: string;
}
const modalStyle = { width: '640px' };
const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  id: '',
  workOrderId: '',
  title: '',
  faultCode: '',
  cause: '',
  action: '',
  spares: '',
  avgHours: 2,
  status: '生效'
});

watch(
  () => props.show,
  v => {
    if (v) {
      Object.assign(form, {
        id: '',
        workOrderId: '',
        title: '',
        faultCode: '',
        cause: '',
        action: '',
        spares: '',
        avgHours: 2,
        status: '生效'
      });
      if (props.mode === 'edit' && props.record) {
        Object.assign(form, {
          id: props.record.id,
          title: props.record.title,
          faultCode: props.record.faultCode,
          cause: props.record.cause,
          action: props.record.action,
          spares: props.record.spares,
          avgHours: props.record.avgHours,
          status: props.record.status
        });
      }
    }
  }
);

const faultOptions = computed(() => {
  const codes = db.faultCodes.flatMap(g => g.children.map(c => ({ label: `${c.code} ${c.name}`, value: c.code })));
  return codes;
});

const workOrderOptions = computed(() =>
  db.workOrders.filter(w => w.status === '已关闭').map(w => ({ label: `${w.orderNo} · ${w.faultName}`, value: w.id }))
);

function applyWorkOrder(id: string): void {
  const wo = db.workOrders.find(w => w.id === id);
  if (!wo) return;
  // 从工单带入诊断经验，减少重复录入；已手工填写的字段不覆盖。
  if (!form.title) form.title = wo.faultName;
  if (!form.faultCode) form.faultCode = wo.faultCode;
  if (!form.cause) form.cause = wo.cause ?? '';
  if (!form.action) form.action = wo.action ?? '';
}

function validate(): string | null {
  if (!form.title.trim()) return '标题为必填项';
  if (!form.faultCode.trim()) return '故障码为必填项';
  if (!form.cause.trim() || !form.action.trim()) return '原因与措施为必填项';
  return null;
}

async function save(): Promise<void> {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  if (props.mode === 'fromWo') {
    // 20261220-chenweihua：按后端 FromWoDTO 真实字段补齐，faultCode/solution/woNo 缺一即丢数据。
    const wo = db.workOrders.find(w => w.id === form.workOrderId);
    const spare = form.spares.trim();
    const solution = form.action.trim();
    const payload: KnowledgeFromWoDTO & {
      woNo: string;
      faultCode: string;
      solution: string;
      spareParts?: string;
      laborMinutes: string;
    } = {
      workOrderId: form.workOrderId,
      title: form.title.trim(),
      cause: form.cause.trim(),
      action: solution,
      spares: spare || undefined,
      woNo: wo?.orderNo ?? form.workOrderId,
      faultCode: form.faultCode.trim(),
      solution,
      spareParts: spare || undefined,
      laborMinutes: String(Math.round(form.avgHours * 60))
    };
    if (isBackendMode()) {
      try {
        await knowledgeFromWorkOrder(payload);
        message.success('已从工单转入知识库（已同步后台）');
        showProxy.value = false;
        emit('saved');
      } catch {
        // 请求层已原样弹出后端错误
      }
      return;
    }
    db.knowledgeBase.unshift({
      id: `KB${Date.now()}`,
      faultCode: form.faultCode,
      title: form.title.trim(),
      cause: form.cause.trim(),
      action: form.action.trim(),
      spares: form.spares.trim() || '—',
      avgHours: form.avgHours,
      uses: 0,
      rating: 0,
      status: '生效'
    });
    showProxy.value = false;
    emit('saved');
    message.success('已从工单转入知识库（演示数据仅存于当前会话）');
    return;
  }
  // 20261220-chenweihua：编辑入参同时带后端字段名 solution/spareParts/laborMinutes，避免保存被忽略。
  const spare = form.spares.trim();
  const payload: KnowledgeSaveDTO & { solution: string; spareParts?: string; laborMinutes: string } = {
    title: form.title.trim(),
    faultCode: form.faultCode.trim(),
    cause: form.cause.trim(),
    action: form.action.trim(),
    spares: spare || undefined,
    avgHours: form.avgHours,
    status: form.status === '生效' ? 'ACTIVE' : 'INACTIVE',
    solution: form.action.trim(),
    spareParts: spare || undefined,
    laborMinutes: String(Math.round(form.avgHours * 60))
  };
  if (isBackendMode()) {
    try {
      await updateKnowledge(form.id, payload);
      message.success('知识条目已保存（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  const row = db.knowledgeBase.find(k => k.id === form.id);
  if (row) {
    Object.assign(row, {
      title: payload.title,
      faultCode: payload.faultCode,
      cause: payload.cause,
      action: payload.action,
      spares: payload.spares ?? '—',
      avgHours: payload.avgHours,
      status: form.status
    });
  }
  showProxy.value = false;
  emit('saved');
  message.success('知识条目已保存（演示数据仅存于当前会话）');
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'fromWo' ? '从工单转入知识库' : '编辑知识条目'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="84" size="small">
      <NFormItem v-if="mode === 'fromWo'" label="来源工单">
        <NSelect
          v-model:value="form.workOrderId"
          filterable
          tag
          :options="workOrderOptions"
          placeholder="选择已关闭工单，或直接输入工单号"
          @update:value="applyWorkOrder"
        />
      </NFormItem>
      <NFormItem label="标题"><NInput v-model:value="form.title" placeholder="如：贴片头真空异常排查" /></NFormItem>
      <NFormItem label="故障码">
        <NSelect
          v-model:value="form.faultCode"
          filterable
          clearable
          tag
          :options="faultOptions"
          placeholder="选择或输入故障码"
        />
      </NFormItem>
      <NFormItem label="常见原因"><NInput v-model:value="form.cause" type="textarea" :rows="2" /></NFormItem>
      <NFormItem label="处理措施"><NInput v-model:value="form.action" type="textarea" :rows="3" /></NFormItem>
      <NFormItem label="关联备件">
        <NInput v-model:value="form.spares" placeholder="备件编码，多个用 / 分隔" />
      </NFormItem>
      <NFormItem label="平均耗时(小时)"><NInputNumber v-model:value="form.avgHours" :min="0" :step="0.5" /></NFormItem>
      <NFormItem v-if="mode === 'edit'" label="状态">
        <NSelect v-model:value="form.status" :options="['生效', '已失效'].map(v => ({ label: v, value: v }))" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
