<script setup lang="ts">
// 20261114-chenweihua：QBR 改进项表格（新增/编辑/标记闭环 + 逾期未闭环标红）。
// 依赖：demo/governance(saveQbrItem/unclosedQbrItems/QbrItem)、demo/store(pushToast)。被依赖：qbr.vue。
// 约束：闭环必须写结论（结论为空不算闭环）；未闭环（open/doing）且已过期到期日的改进项标红。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NSpace } from 'naive-ui';
import { saveQbrItem, unclosedQbrItems } from '../demo/governance';
import type { QbrItem } from '../demo/governance';
import { pushToast } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const props = defineProps<{ qbrId: string; items: QbrItem[] }>();
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 6 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 6, count: () => props.items.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const statusLabel: Record<QbrItem['status'], string> = {
  open: '待启动',
  doing: '进行中',
  done: '已完成',
  closed: '已闭环'
};
const statusOptions = Object.entries(statusLabel).map(([value, label]) => ({ label, value }));

const modalShow = ref(false);
const form = reactive({
  id: '',
  title: '',
  category: '',
  owner: '',
  due: '',
  status: 'open',
  conclusion: ''
});

function today(): string {
  return new Date().toISOString().slice(0, 10);
}
/** 未闭环与逾期均取数据层同一口径：open + doing 都算未闭环，页面不另写状态判断 */
const unclosedIds = computed(() => new Set(unclosedQbrItems().map(i => i.id)));
/** 逾期 = 未闭环且到期日已过 —— 逾期未闭环，是 QBR 失效的信号 */
const overdueIds = computed(
  () =>
    new Set(
      unclosedQbrItems()
        .filter(i => i.due < today())
        .map(i => i.id)
    )
);
function overdue(item: QbrItem): boolean {
  return overdueIds.value.has(item.id);
}
function unclosed(item: QbrItem): boolean {
  return unclosedIds.value.has(item.id);
}

function openAdd(): void {
  Object.assign(form, {
    id: `qi_new_${Date.now()}`,
    title: '',
    category: '',
    owner: '',
    due: '',
    status: 'open',
    conclusion: ''
  });
  modalShow.value = true;
}

function openEdit(item: QbrItem): void {
  Object.assign(form, {
    id: item.id,
    title: item.title,
    category: item.category,
    owner: item.owner,
    due: item.due,
    status: item.status,
    conclusion: item.conclusion
  });
  modalShow.value = true;
}

function openClose(item: QbrItem): void {
  Object.assign(form, {
    id: item.id,
    title: item.title,
    category: item.category,
    owner: item.owner,
    due: item.due,
    status: 'closed',
    conclusion: item.conclusion
  });
  modalShow.value = true;
}

function setText(field: 'title' | 'category' | 'owner' | 'due' | 'conclusion', v: string | null): void {
  form[field] = v ?? '';
}

async function submit(): Promise<void> {
  if (!form.title.trim() || !form.owner.trim() || !form.due.trim()) {
    pushToast('warning', '改进项标题、责任人与到期日必填');
    return;
  }
  if (form.status === 'closed' && !form.conclusion.trim()) {
    pushToast('warning', '闭环必须写结论，否则不算闭环');
    return;
  }
  const item: QbrItem = {
    id: form.id,
    title: form.title.trim(),
    category: form.category.trim(),
    owner: form.owner.trim(),
    due: form.due.trim(),
    status: form.status as QbrItem['status'],
    conclusion: form.conclusion.trim()
  };
  await saveQbrItem(props.qbrId, item);
  modalShow.value = false;
}

const columns = computed<DataTableColumns<QbrItem>>(() => [
  {
    title: '改进项',
    key: 'title',
    minWidth: 200,
    render: i =>
      h('div', { class: 'i-title' }, [h('strong', i.title), h('span', i.category ? `类别：${i.category}` : '')])
  },
  { title: '责任人', key: 'owner', width: 120 },
  {
    title: '到期日',
    key: 'due',
    width: 110,
    render: i => h('span', { class: overdue(i) ? 'i-overdue' : 'i-due' }, i.due)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: i => h('span', { class: `i-status st-${i.status}` }, statusLabel[i.status])
  },
  {
    title: '结论',
    key: 'conclusion',
    minWidth: 180,
    render: i => h('span', { class: 'i-conclusion' }, i.conclusion || '—')
  },
  {
    title: '操作',
    key: 'act',
    width: 150,
    fixed: 'right',
    render: i =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(i) }, () => '编辑'),
        unclosed(i)
          ? h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'success', onClick: () => openClose(i) },
              () => '标记闭环'
            )
          : null
      ])
  }
]);
</script>

<template>
  <div class="items">
    <!-- 20261226-chenweihua：改进项口径由工具栏说明文字收成行末的问号悬停提示，不再占版面 -->
    <div class="items-bar">
      <NButton size="small" type="primary" @click="openAdd">＋ 新增改进项</NButton>
      <PvHelpTip>QBR 要产改进项，只复盘不产改进项的 QBR 是状态会。改进项必须有责任人、到期日与闭环结论。</PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="items"
      :row-key="(r: QbrItem) => r.id"
      :pagination="pagination"
      :max-height="320"
    />

    <NModal
      :show="modalShow"
      preset="card"
      class="pv-modal-narrow"
      title="改进项"
      @update:show="(v: boolean) => (modalShow = v)"
    >
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="标题">
          <NInput
            :value="form.title"
            placeholder="如：交付准时率提升至 96%"
            @update:value="(v: string | null) => setText('title', v)"
          />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="类别">
              <NInput
                :value="form.category"
                placeholder="交付 / 成本 / 协同"
                @update:value="(v: string | null) => setText('category', v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="责任人">
              <NInput
                :value="form.owner"
                placeholder="对方生产经理"
                @update:value="(v: string | null) => setText('owner', v)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="到期日">
              <NInput
                :value="form.due"
                placeholder="YYYY-MM-DD"
                @update:value="(v: string | null) => setText('due', v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="状态">
              <NSelect
                :value="form.status"
                :options="statusOptions"
                @update:value="(v: string | number | null) => (form.status = String(v))"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="结论">
          <NInput
            :value="form.conclusion"
            type="textarea"
            :rows="2"
            placeholder="闭环结论（标记闭环时必填）"
            @update:value="(v: string | null) => setText('conclusion', v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submit">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.items-bar {
  display: flex;
  gap: 12px;
  align-items: center;
}
/* 弹窗宽度走类而不是内联 style：本域禁静态内联样式 */
.pv-modal-narrow {
  width: 560px;
}
:deep(.i-title) {
  display: flex;
  flex-direction: column;
}
:deep(.i-title strong) {
  font-size: 13px;
  color: var(--pv-text);
}
:deep(.i-title span) {
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.i-due) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.i-overdue) {
  font-size: 12px;
  font-weight: 700;
  color: var(--pv-error);
}
:deep(.i-status) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.i-status.st-doing) {
  color: var(--pv-primary);
}
:deep(.i-status.st-done),
:deep(.i-status.st-closed) {
  color: var(--pv-success);
}
:deep(.i-conclusion) {
  font-size: 12px;
  color: var(--pv-text-2);
}
</style>
