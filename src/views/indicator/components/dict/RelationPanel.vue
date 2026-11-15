<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标关系维护面板（规划文档 FE-P0-04 / A4）
 *
 * 依赖：data/service
 * 被依赖：components/dict/DictDetailDrawer.vue
 * 约束：关系是血缘「衍生关系」的来源，因此增删必须落到关系表而不是只做展示；
 *       删除关系前提示其会同时改变血缘图与影响面分析结果。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorRelation, IndicatorRow, RelationType } from '@/types/api/indicator';
import ImState from '@/views/indicator/components/ImState.vue';
import { DS } from '@/views/indicator/data/service';

const props = defineProps<{ indicatorId: string }>();

const message = useMessage();
const dialog = useDialog();
const loading = ref(false);
const relations = ref<IndicatorRelation[]>([]);
const candidates = ref<IndicatorRow[]>([]);
const showForm = ref(false);
const editing = ref<IndicatorRelation | null>(null);
const form = ref<{ type: RelationType; targetId: string; weight: number; note: string }>({
  type: '关联',
  targetId: '',
  weight: 0,
  note: ''
});

const REL_TAG: Record<RelationType, 'info' | 'warning' | 'success'> = {
  构成: 'warning',
  关联: 'info',
  层级: 'success'
};

const targetOptions = computed(() =>
  candidates.value.filter(i => i.id !== props.indicatorId).map(i => ({ label: `${i.name}（${i.code}）`, value: i.id }))
);

const columns = computed<DataTableColumns<IndicatorRelation>>(() => [
  {
    title: '关系类型',
    key: 'type',
    width: 90,
    render: row => h(NTag, { size: 'small', type: REL_TAG[row.type], bordered: false }, { default: () => row.type })
  },
  { title: '目标指标', key: 'targetName', minWidth: 160 },
  {
    title: '构成权重',
    key: 'weight',
    width: 100,
    align: 'right',
    render: row => (row.weight === undefined ? '--' : `${row.weight}%`)
  },
  { title: '说明', key: 'note', minWidth: 160, render: row => row.note || '--' },
  {
    title: '操作',
    key: 'op',
    width: 130,
    fixed: 'right',
    render: row =>
      h('div', { class: 'im-rel__ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => {
              editing.value = row;
              form.value = { type: row.type, targetId: row.targetId, weight: row.weight ?? 0, note: row.note };
              showForm.value = true;
            }
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          { text: true, type: 'error', size: 'tiny', onClick: () => confirmRemove(row) },
          { default: () => '解除' }
        )
      ])
  }
]);

function errText(err: unknown) {
  return err instanceof Error ? err.message : '操作失败';
}

async function load() {
  if (!props.indicatorId) return;
  loading.value = true;
  try {
    const [rels, page] = await Promise.all([
      DS.get('indicatorRelations', { id: props.indicatorId }),
      DS.get('indicators', { page: 1, pageSize: 100, status: '启用' })
    ]);
    relations.value = rels;
    candidates.value = page.list;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  editing.value = null;
  form.value = { type: '关联', targetId: '', weight: 0, note: '' };
  showForm.value = true;
}

async function save() {
  if (!form.value.targetId) {
    message.warning('请选择目标指标');
    return;
  }
  const target = candidates.value.find(i => i.id === form.value.targetId);
  const payload: IndicatorRelation = {
    id: editing.value?.id ?? `REL-${props.indicatorId}-${Date.now() % 100000}`,
    type: form.value.type,
    targetId: form.value.targetId,
    targetName: target?.name ?? form.value.targetId,
    weight: form.value.type === '构成' ? form.value.weight : undefined,
    note: form.value.note
  };
  try {
    await DS.mutate('relationSave', { id: props.indicatorId, relation: payload });
    message.success('关系已保存');
    showForm.value = false;
    await load();
  } catch (err) {
    message.error(errText(err));
  }
}

function confirmRemove(row: IndicatorRelation) {
  dialog.warning({
    title: '解除指标关系',
    content: () =>
      h('div', [
        h('p', { style: { margin: '0' } }, [
          h('span', '确定解除与「'),
          h('b', row.targetName),
          h('span', '」的关系？')
        ]),
        h(
          'p',
          { style: { margin: '6px 0 0', fontSize: '12px', opacity: '0.65' } },
          '解除后血缘图的衍生关系与变更影响面分析结果会同步变化。'
        )
      ]),
    positiveText: '解除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await DS.mutate('relationSave', { id: props.indicatorId, relation: row, remove: true });
        message.success('关系已解除');
        await load();
      } catch (err) {
        message.error(errText(err));
      }
    }
  });
}

onMounted(load);
watch(() => props.indicatorId, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-rel">
      <div class="im-rel__bar">
        <NButton type="primary" size="small" @click="openCreate">＋ 新增关系</NButton>
        <span class="im-rel__hint">关系决定血缘图的衍生分支，也决定口径变更时的影响面。</span>
      </div>

      <NDataTable :columns="columns" :data="relations" :bordered="false" size="small" :scroll-x="860">
        <template #empty>
          <ImState status="empty" text="该指标暂无关联关系" hint="点击「新增关系」登记构成、关联或层级关系" />
        </template>
      </NDataTable>

      <NModal
        :show="showForm"
        preset="card"
        :title="editing ? '编辑指标关系' : '新增指标关系'"
        class="im-rel__modal"
        :bordered="false"
        @update:show="showForm = $event"
      >
        <NForm label-placement="left" label-width="90" size="small">
          <NFormItem label="关系类型" required>
            <NSelect
              :value="form.type"
              :options="['构成', '关联', '层级'].map(v => ({ label: v, value: v }))"
              @update:value="form.type = $event"
            />
          </NFormItem>
          <NFormItem label="目标指标" required>
            <NSelect
              :value="form.targetId"
              :options="targetOptions"
              filterable
              @update:value="form.targetId = $event"
            />
          </NFormItem>
          <NFormItem v-if="form.type === '构成'" label="构成权重">
            <NInputNumber
              :value="form.weight"
              :min="0"
              :max="100"
              :step="1"
              class="im-rel__weight"
              @update:value="form.weight = $event ?? 0"
            >
              <template #suffix>%</template>
            </NInputNumber>
          </NFormItem>
          <NFormItem label="说明">
            <NInput
              :value="form.note"
              type="textarea"
              :rows="2"
              placeholder="关系说明"
              @update:value="form.note = $event"
            />
          </NFormItem>
        </NForm>
        <div class="im-rel__modal-actions">
          <NButton size="small" @click="showForm = false">取消</NButton>
          <NButton type="primary" size="small" @click="save">保存</NButton>
        </div>
      </NModal>
    </div>
  </NSpin>
</template>

<style scoped>
.im-rel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-rel__bar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.im-rel__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-rel__modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.im-rel__modal {
  width: 480px;
}

.im-rel__weight {
  width: 100%;
}

:deep(.im-rel__ops) {
  display: flex;
  gap: 10px;
}
</style>
