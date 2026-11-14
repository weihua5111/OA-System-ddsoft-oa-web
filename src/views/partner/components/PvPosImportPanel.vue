<script setup lang="ts">
// 20261114-chenweihua：POS 导入管理（文件解析状态 / 成功失败行数 / 失败可执行原因 / 重新解析）。
// 依赖：demo/incentive(idb.posImports、importPos)、demo/store(db.partners)。被依赖：channel-stock.vue。
// 约束：失败必须给出可执行原因（格式不支持需转 CSV 等），未上传（pending）只提示「经销商尚未上传」，
//       不提供「重新解析」按钮 —— 没有文件可解析，按钮点了只会误导伙伴以为已提交。
import { computed, h } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm, NTag, NTooltip } from 'naive-ui';
import type { PosImport } from '../demo/incentive';
import { idb, importPos } from '../demo/incentive';
import { db } from '../demo/store';

const props = withDefaults(defineProps<{ onlyPending?: boolean }>(), { onlyPending: false });
const emit = defineEmits<{ (e: 'clearFilter'): void }>();

function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? '—';
}

const rows = computed(() => (props.onlyPending ? idb.posImports.filter(p => p.status !== 'parsed') : idb.posImports));

const statusLabel: Record<PosImport['status'], string> = {
  pending: '待伙伴上传',
  parsed: '已解析',
  failed: '解析失败'
};
const statusType: Record<PosImport['status'], 'success' | 'error' | 'warning'> = {
  pending: 'warning',
  parsed: 'success',
  failed: 'error'
};

function statusTag(status: PosImport['status']) {
  return h(NTag, { size: 'small', type: statusType[status], bordered: false }, () => statusLabel[status]);
}

/** 失败原因要能直接照着做：格式问题给转换动作，校验问题给改哪一列 */
function noteOf(p: PosImport): { text: string; kind: string } {
  if (p.status === 'failed') return { text: p.parseNote || '解析失败，未返回原因', kind: 'is-error' };
  if (p.status === 'pending') return { text: p.parseNote || '经销商尚未上传', kind: 'is-warning' };
  return { text: p.parseNote || '解析完成', kind: 'is-muted' };
}

const columns: DataTableColumns<PosImport> = [
  { title: '文件', key: 'fileName', minWidth: 220 },
  { title: '伙伴', key: 'partnerId', minWidth: 170, render: p => h('span', { class: 'p-name' }, pName(p.partnerId)) },
  { title: '周期', key: 'period', width: 90 },
  { title: '总行数', key: 'totalRows', width: 90, render: p => h('span', { class: 'num' }, String(p.totalRows)) },
  { title: '成功', key: 'successRows', width: 80, render: p => h('span', { class: 'num ok' }, String(p.successRows)) },
  {
    title: '错误',
    key: 'errorRows',
    width: 80,
    render: p => h('span', { class: p.errorRows > 0 ? 'num bad' : 'num' }, String(p.errorRows))
  },
  { title: '状态', key: 'status', width: 110, render: p => statusTag(p.status) },
  {
    title: '导入时间',
    key: 'importTime',
    width: 110,
    render: p => h('span', { class: 'num' }, p.importTime || '—')
  },
  {
    title: '解析说明',
    key: 'parseNote',
    minWidth: 240,
    render: p => {
      const note = noteOf(p);
      return h('span', { class: `note ${note.kind}` }, note.text);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    fixed: 'right',
    render: p => {
      if (p.status === 'pending') {
        return h(
          NTooltip,
          { placement: 'top' },
          {
            trigger: () => h(NButton, { size: 'tiny', disabled: true }, () => '待伙伴上传'),
            default: () => '经销商尚未上传文件，收到文件后才能解析'
          }
        );
      }
      return h(
        NPopconfirm,
        { onPositiveClick: () => importPos(p.id) },
        {
          trigger: () =>
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: p.status === 'failed' ? 'warning' : 'primary' },
              () => '重新解析'
            ),
          default: () =>
            p.status === 'failed'
              ? '确认重新解析该文件？格式不支持需先转 CSV，否则仍会失败。'
              : '确认重新解析该文件？将覆盖上次的解析结果。'
        }
      );
    }
  }
];
</script>

<template>
  <div class="pos-panel">
    <div class="p-head">
      渠道 POS 导入管理
      <NButton v-if="onlyPending" size="tiny" quaternary type="primary" @click="emit('clearFilter')">
        查看全部导入
      </NButton>
    </div>
    <p class="rule-note">
      POS 动销文件是 sell-through 计提的唯一数据来源：
      <strong>未导入动销数据不计提、不得回退 sell-in</strong>
      。 解析失败必须给出可执行原因（格式不支持需转 CSV 后重新导入），并展示成功 / 错误行数。
    </p>
    <NDataTable
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="rows"
      :row-key="(p: PosImport) => p.id"
      :pagination="false"
      :max-height="380"
    />
  </div>
</template>

<style scoped>
.pos-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.p-head {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.rule-note {
  margin: 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
  background: var(--pv-primary-softer);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.rule-note strong {
  color: var(--pv-warning);
}
:deep(.p-name) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.num.ok) {
  color: var(--pv-success);
}
:deep(.num.bad) {
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.note) {
  font-size: 12px;
  line-height: 1.5;
}
:deep(.note.is-error) {
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.note.is-warning) {
  color: var(--pv-warning);
}
:deep(.note.is-muted) {
  color: var(--pv-muted);
}
</style>
