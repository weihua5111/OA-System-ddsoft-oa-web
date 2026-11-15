<script setup lang="ts">
/**
 * 指标在线动态监测 — 口径版本管理面板（规划文档 FE-P0-02 / A2）
 *
 * 依赖：data/service
 * 被依赖：components/dict/DictDetailDrawer.vue
 * 约束：口径变更必须留版本号与生效期（FR-CALIBER-01 / FR-LIFE-03）；
 *       比率类口径默认可加性为「不可加」，界面显性提示，避免跨维度相加出错。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorCaliber } from '@/types/api/indicator';
import ImState from '@/views/indicator/components/ImState.vue';
import { DS } from '@/views/indicator/data/service';

const props = defineProps<{ indicatorId: string }>();

const message = useMessage();
const loading = ref(false);
const calibers = ref<IndicatorCaliber[]>([]);
const versions = ref<{ version: string; effectiveFrom: string; effectiveTo: string; note: string; operator: string }[]>(
  []
);
const current = ref('');
const showForm = ref(false);
const editing = ref<IndicatorCaliber | null>(null);

const form = ref({ name: '', version: 'v1.0', effectiveFrom: '2026-01-01', owner: '', note: '' });

const ADDITIVE_LABEL: Record<string, string> = {
  additive: '可加',
  semi: '半可加',
  'non-additive': '不可加'
};

/** NDatePicker 走时间戳，口径生效期按 'YYYY-MM-DD' 存取，这里做一次转换 */
function dateValue(text: string): number | null {
  if (!text) return null;
  const t = new Date(text.replace(/-/g, '/')).getTime();
  return Number.isNaN(t) ? null : t;
}

function onEffectiveFromChange(value: number | [number, number] | null) {
  if (typeof value !== 'number') {
    form.value.effectiveFrom = '';
    return;
  }
  const d = new Date(value);
  const p = (n: number) => `${n}`.padStart(2, '0');
  form.value.effectiveFrom = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const caliberColumns = computed<DataTableColumns<IndicatorCaliber>>(() => [
  {
    title: '口径名称',
    key: 'name',
    minWidth: 130,
    render: row =>
      h('div', { class: 'im-cal__name' }, [
        h('span', row.name),
        row.isDefault ? h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => '默认' }) : null
      ])
  },
  { title: '版本', key: 'version', width: 80, render: row => row.version ?? '--' },
  {
    title: '生效期',
    key: 'effective',
    minWidth: 170,
    render: row => `${row.effectiveFrom ?? '--'} ~ ${row.effectiveTo || '长期'}`
  },
  {
    title: '可加性',
    key: 'additive',
    width: 90,
    align: 'center',
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.additive === 'non-additive' ? 'warning' : 'default', bordered: false },
        { default: () => ADDITIVE_LABEL[row.additive ?? 'additive'] }
      )
  },
  { title: '责任人', key: 'owner', width: 110, render: row => row.owner ?? '--' },
  { title: '说明', key: 'note', minWidth: 140, render: row => row.note || '--' },
  {
    title: '操作',
    key: 'op',
    width: 130,
    fixed: 'right',
    render: row =>
      h('div', { class: 'im-cal__ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => {
              current.value = row.name;
              loadVersions();
            }
          },
          { default: () => '版本' }
        ),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => {
              editing.value = row;
              form.value = {
                name: row.name,
                version: row.version ?? 'v1.0',
                effectiveFrom: row.effectiveFrom ?? '2026-01-01',
                owner: row.owner ?? '',
                note: row.note ?? ''
              };
              showForm.value = true;
            }
          },
          { default: () => '编辑' }
        )
      ])
  }
]);

const versionColumns: DataTableColumns<{
  version: string;
  effectiveFrom: string;
  effectiveTo: string;
  note: string;
  operator: string;
}> = [
  { title: '版本', key: 'version', width: 80 },
  { title: '生效起', key: 'effectiveFrom', width: 110 },
  { title: '生效止', key: 'effectiveTo', width: 110, render: row => row.effectiveTo || '长期' },
  { title: '变更说明', key: 'note', minWidth: 160 },
  { title: '操作人', key: 'operator', width: 100 }
];

function errText(err: unknown) {
  return err instanceof Error ? err.message : '操作失败';
}

async function load() {
  if (!props.indicatorId) return;
  loading.value = true;
  try {
    const res = await DS.get('caliberList', { id: props.indicatorId });
    calibers.value = res;
    if (!current.value && res.length) current.value = res[0].name;
    if (current.value) await loadVersions();
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
  }
}

async function loadVersions() {
  if (!props.indicatorId || !current.value) return;
  try {
    versions.value = await DS.get('caliberVersions', { id: props.indicatorId, cid: current.value });
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  }
}

function openCreate() {
  editing.value = null;
  form.value = { name: '', version: 'v1.0', effectiveFrom: '2026-01-01', owner: '', note: '' };
  showForm.value = true;
}

async function save() {
  if (!form.value.name.trim()) {
    message.warning('请填写口径名称');
    return;
  }
  try {
    await DS.mutate('caliberSave', {
      id: props.indicatorId,
      caliber: {
        name: form.value.name.trim(),
        version: form.value.version,
        effectiveFrom: form.value.effectiveFrom,
        owner: form.value.owner,
        note: form.value.note
      }
    });
    message.success('口径已保存');
    showForm.value = false;
    await load();
  } catch (err) {
    message.error(errText(err));
  }
}

onMounted(load);
watch(() => props.indicatorId, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-cal">
      <div class="im-cal__bar">
        <NButton type="primary" size="small" @click="openCreate">＋ 新增口径</NButton>
        <span class="im-cal__hint">口径变更须留版本与生效期，历史数据按当时口径复现。</span>
      </div>

      <NDataTable
        :columns="caliberColumns"
        :data="calibers"
        :bordered="false"
        size="small"
        :scroll-x="960"
        @row-props="
          (row: IndicatorCaliber) => ({
            style: 'cursor: pointer',
            onClick: () => {
              current = row.name;
              loadVersions();
            }
          })
        "
      >
        <template #empty>
          <ImState status="empty" text="该指标暂无口径" hint="点击「新增口径」登记统计口径及其责任人" />
        </template>
      </NDataTable>

      <NDivider title-placement="left">版本历史 · {{ current || '--' }}</NDivider>
      <NDataTable :columns="versionColumns" :data="versions" :bordered="false" size="small">
        <template #empty>
          <ImState status="empty" text="暂无版本记录" hint="口径变更后会自动留痕，记录版本号与生效时间" />
        </template>
      </NDataTable>

      <NModal
        :show="showForm"
        preset="card"
        :title="editing ? '编辑口径' : '新增口径'"
        class="im-cal__modal"
        :bordered="false"
        @update:show="showForm = $event"
      >
        <NForm label-placement="left" label-width="90" size="small">
          <NFormItem label="口径名称" required>
            <NInput :value="form.name" placeholder="如：统计快报口径" @update:value="form.name = $event" />
          </NFormItem>
          <NFormItem label="版本号" required>
            <NInput :value="form.version" placeholder="如：v1.2" @update:value="form.version = $event" />
          </NFormItem>
          <NFormItem label="生效日期" required>
            <NDatePicker
              :value="dateValue(form.effectiveFrom)"
              type="date"
              class="im-cal__date"
              @update:value="onEffectiveFromChange"
            />
          </NFormItem>
          <NFormItem label="责任人">
            <NInput :value="form.owner" placeholder="口径业务责任人" @update:value="form.owner = $event" />
          </NFormItem>
          <NFormItem label="说明">
            <NInput
              :value="form.note"
              type="textarea"
              :rows="3"
              placeholder="变更原因与范围"
              @update:value="form.note = $event"
            />
          </NFormItem>
        </NForm>
        <div class="im-cal__modal-actions">
          <NButton size="small" @click="showForm = false">取消</NButton>
          <NButton type="primary" size="small" @click="save">保存</NButton>
        </div>
      </NModal>
    </div>
  </NSpin>
</template>

<style scoped>
.im-cal {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-cal__bar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.im-cal__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-cal__modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.im-cal__modal {
  width: 480px;
}

.im-cal__date {
  width: 100%;
}

:deep(.im-cal__name) {
  display: flex;
  align-items: center;
  gap: 6px;
}

:deep(.im-cal__ops) {
  display: flex;
  gap: 10px;
}
</style>
