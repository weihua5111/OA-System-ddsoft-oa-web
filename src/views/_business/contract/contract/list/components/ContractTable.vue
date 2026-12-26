<script setup lang="ts">
/**
 * 合同表格组件
 *
 * 显示合同列表数据
 */
import { h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NDataTable, NIcon, NPopconfirm, NPopover, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import type { ContractDetail, ContractType, PaymentType } from '../../types';

/** 当前 naive-ui 版本未从包入口导出 RowKey，按其内部定义在视图侧补齐 */
type RowKey = string | number;

interface Props {
  /** 合同列表数据 */
  data: ContractDetail[];
  /** 加载状态 */
  loading?: boolean;
  /** 已选择的行 */
  selectedRowKeys?: RowKey[];
  /**
   * 行唯一键取值函数
   *
   * 20261105-chenweihua 这里原先是 `rowKey?: string`（默认 'id'）直接绑给
   * NDataTable 的 :row-key，而 naive-ui 该 prop 声明的是 Function，于是控制台每次渲染都报
   * 「Invalid prop: type check failed for prop "rowKey". Expected Function, got String」，
   * 更要紧的是 row-key 取不到值时表格会退化成用「行下标」当 key：勾选后翻页/刷新列表，
   * checked-row-keys 与行数据的对应关系会错位，批量删除就可能删错合同。
   * 改成函数形式后与仓库内其它表格（如 app-admin/List.vue）的写法一致。
   */
  rowKey?: (row: ContractDetail) => RowKey;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  loading: false,
  selectedRowKeys: () => [],
  // 函数类型的 prop，Vue 的 withDefaults 会把默认值原样传入（不会当工厂函数调用）；
  // 这里必须显式标注参数类型，withDefaults 的默认值对象不做上下文推断，否则 TS7006 隐式 any。
  rowKey: (row: ContractDetail) => row.id || ''
});

const emit = defineEmits<{
  (e: 'selection-change', keys: RowKey[], rows: ContractDetail[]): void;
  (e: 'view', row: ContractDetail): void;
  (e: 'edit', row: ContractDetail): void;
  (e: 'delete', row: ContractDetail): void;
}>();

const router = useRouter();

/** 表格列定义 */
const columns: DataTableColumns<ContractDetail> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: '合同名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h('div', { class: 'contract-name-cell' }, [
        h(
          'span',
          {
            class: 'contract-title-link',
            onClick: () => emit('view', row)
          },
          row.name || '-'
        )
      ]);
    }
  },
  {
    title: '负责人',
    key: 'principalName',
    width: 120,
    ellipsis: { tooltip: true },
    render(row) {
      if (row.principalName) {
        return h(
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () =>
              h('div', { class: 'user-cell' }, [
                h(NAvatar, {
                  size: 'small',
                  round: true,
                  src: row.principalImage ? `/api${row.principalImage}` : '/image/touxiang.svg'
                }),
                h('span', { class: 'user-name' }, row.principalName)
              ]),
            default: () =>
              h('div', { class: 'user-info-card' }, [
                h('div', { class: 'user-info-name' }, row.principalName),
                h('div', { class: 'user-info-role' }, '负责人')
              ])
          }
        );
      }
      return '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusMap: Record<string, { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
        '0': { label: '草稿', type: 'default' },
        '1': { label: '履行中', type: 'info' },
        '2': { label: '已违约', type: 'error' },
        '3': { label: '已到期', type: 'warning' },
        '4': { label: '已完成', type: 'success' },
        '5': { label: '已归档', type: 'default' }
      };
      const status = statusMap[row.status || '0'] || statusMap['0'];
      return h(
        NTag,
        {
          type: status.type,
          size: 'small',
          round: true
        },
        { default: () => status.label }
      );
    }
  },
  {
    title: '开始时间',
    key: 'startTime',
    width: 120,
    render(row) {
      return row.startTime ? row.startTime.substring(0, 10) : '-';
    }
  },
  {
    title: '结束时间',
    key: 'endTime',
    width: 120,
    render(row) {
      return row.endTime ? row.endTime.substring(0, 10) : '-';
    }
  },
  {
    title: '甲方',
    key: 'partyA',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '乙方',
    key: 'partyB',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '丙方',
    key: 'partyC',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.partyC || '-';
    }
  },
  {
    title: '丁方',
    key: 'partyD',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.partyD || '-';
    }
  },
  {
    title: '签署日期',
    key: 'signTime',
    width: 120,
    render(row) {
      return row.signTime ? row.signTime.substring(0, 10) : '-';
    }
  },
  {
    title: '付款类型',
    key: 'paymentType',
    width: 80,
    align: 'center',
    render(row) {
      const paymentMap: Record<string, { label: string; type: 'success' | 'info' }> = {
        '1': { label: '收款', type: 'success' },
        '2': { label: '付款', type: 'info' }
      };
      const payment = paymentMap[row.paymentType || '1'] || paymentMap['1'];
      return h(
        NTag,
        {
          type: payment.type,
          size: 'small',
          round: true
        },
        { default: () => payment.label }
      );
    }
  },
  {
    title: '合同类型',
    key: 'type',
    width: 100,
    align: 'center',
    render(row) {
      const typeMap: Record<string, { label: string; type: 'info' | 'warning' | 'default' }> = {
        '1': { label: '正式合同', type: 'info' },
        '2': { label: '临时合同', type: 'warning' },
        '3': { label: '编外合同', type: 'default' }
      };
      const type = typeMap[row.type || '1'] || typeMap['1'];
      return h(
        NTag,
        {
          type: type.type,
          size: 'small',
          round: true
        },
        { default: () => type.label }
      );
    }
  },
  {
    title: '已付款',
    key: 'payment',
    width: 100,
    align: 'right',
    render(row) {
      return row.payment ? `￥${row.payment.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '已收款',
    key: 'gathering',
    width: 100,
    align: 'right',
    render(row) {
      return row.gathering ? `￥${row.gathering.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '合同总金额',
    key: 'contractMoney',
    width: 120,
    align: 'right',
    render(row) {
      return row.contractMoney ? `￥${row.contractMoney.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => emit('view', row)
              },
              { default: () => '查看' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'warning',
                text: true,
                onClick: () => emit('edit', row)
              },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => emit('delete', row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                default: () => '确定删除该合同？'
              }
            )
          ]
        }
      );
    }
  }
];

/** 处理选择变化 */
function handleSelectionChange(keys: RowKey[], rows: ContractDetail[]) {
  emit('selection-change', keys, rows);
}

/**
 * 20261108-chenweihua：整行点击进合同详情（路由 /contract/contract/detail?id=...）。
 * 只有合同名称单元格原先绑了 view，点类型/金额等其它格子没有反应；这里把整行补成详情入口。
 * 三类元素必须排除，否则一次点击会触发两个动作：
 * 1. .contract-name-cell —— 它自己已经 emit('view')，不排除会 push 两次；
 * 2. 勾选列（.n-data-table-td--selection / .n-checkbox）—— 勾选行时不能顺手跳走，否则批量操作没法用；
 * 3. .n-button —— 操作列的查看/编辑/删除按钮各自有行为，不能被行点击覆盖。
 */
function rowProps(row: ContractDetail) {
  return {
    style: 'cursor: pointer',
    onClick: (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.contract-name-cell, .n-data-table-td--selection, .n-checkbox, .n-button')) return;
      emit('view', row);
    }
  };
}
</script>

<template>
  <div class="contract-table">
    <NDataTable
      :columns="columns"
      :data="data"
      :loading="loading"
      :row-key="rowKey"
      :row-props="rowProps"
      :checked-row-keys="selectedRowKeys"
      :pagination="false"
      :scroll="{ x: 1800, y: 500 }"
      striped
      @update:checked-row-keys="handleSelectionChange"
    />
  </div>
</template>

<style scoped>
.contract-table {
  width: 100%;
}

:deep(.contract-name-cell) {
  display: flex;
  align-items: center;
}

:deep(.contract-title-link) {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

:deep(.contract-title-link:hover) {
  text-decoration: underline;
}

:deep(.user-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
}

:deep(.user-name) {
  font-size: 13px;
  color: var(--text-1);
}

:deep(.user-info-card) {
  padding: 4px 0;
}

:deep(.user-info-name) {
  font-weight: 600;
  font-size: 14px;
}

:deep(.user-info-role) {
  font-size: 12px;
  color: var(--text-2);
}
</style>
