<script setup lang="ts">
// 20261220-chenweihua：权限角色新建/编辑弹框，按模块配置角色权限级别。
// 依赖：naive-ui。被依赖：setting.vue。
// 约束：仅演示态配置；后台态由父页拦截。角色名必填且不可重名（由父页校验）。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';

interface PermRowDraft {
  role: string;
  ledger: string;
  master: string;
  bill: string;
  finance: string;
  ops: string;
  inventory: string;
  alert: string;
  audit: string;
  builtin?: boolean;
}

const props = defineProps<{ show: boolean; role: PermRowDraft | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', payload: PermRowDraft): void;
}>();
defineOptions({ name: 'PermRoleModal' });

const message = useMessage();
const modalStyle = { width: '620px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const PERM_MODULES = [
  { key: 'ledger', label: '台账' },
  { key: 'master', label: '主数据' },
  { key: 'bill', label: '单据' },
  { key: 'finance', label: '财务' },
  { key: 'ops', label: '运维' },
  { key: 'inventory', label: '盘点' },
  { key: 'alert', label: '预警' },
  { key: 'audit', label: '审计' }
] as const;

const LEVELS = ['—', '只读', '查看', '读写', '创建/提交', '审批', '处理', '读写/导出', '管理'];
const LEVEL_OPTIONS = LEVELS.map(v => ({ label: v, value: v }));

const form = reactive<PermRowDraft>({
  role: '',
  ledger: '只读',
  master: '只读',
  bill: '—',
  finance: '—',
  ops: '—',
  inventory: '—',
  alert: '查看',
  audit: '—'
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    const r = props.role;
    Object.assign(form, {
      role: r?.role ?? '',
      ledger: r?.ledger ?? '只读',
      master: r?.master ?? '只读',
      bill: r?.bill ?? '—',
      finance: r?.finance ?? '—',
      ops: r?.ops ?? '—',
      inventory: r?.inventory ?? '—',
      alert: r?.alert ?? '查看',
      audit: r?.audit ?? '—'
    });
  }
);

const isBuiltin = computed(() => Boolean(props.role?.builtin));

function submit(): void {
  if (!form.role.trim()) {
    message.warning('请填写角色名称');
    return;
  }
  emit('submit', { ...form, role: form.role.trim(), builtin: props.role?.builtin });
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="role ? (isBuiltin ? '调整内置角色权限' : '编辑角色权限') : '新建角色'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="84" size="small">
      <NFormItem label="角色名称" required>
        <NInput v-model:value="form.role" :disabled="isBuiltin" maxlength="20" placeholder="如 数据中心值班员" />
      </NFormItem>
      <div class="perm-grid">
        <NFormItem v-for="m in PERM_MODULES" :key="m.key" :label="m.label" label-placement="left" label-width="56">
          <NSelect v-model:value="(form as any)[m.key]" :options="LEVEL_OPTIONS" />
        </NFormItem>
      </div>
    </NForm>
    <div class="perm-hint">演示配置：用于核对岗位职责与模块权限划分，实际按钮级授权以后台 RBAC 角色为准。</div>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">{{ role ? '保存修改' : '创建角色' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.perm-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}
.perm-hint {
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-3);
  background: var(--hover-bg-color);
  border-radius: 6px;
}
</style>
