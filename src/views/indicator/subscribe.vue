<script setup lang="ts">
/**
 * 指标在线动态监测 — 订阅与通知（规划文档 FE-P0-12 / D8·D9）
 *
 * 依赖：data/service 的 subscriptions / notifyChannels / indicators
 * 被依赖：路由 /indicator/subscribe
 * 约束：① 渠道可用性由后端决定，不可用渠道置灰且不可勾选，界面必须写明原因；
 *       ② 校验失败不关闭弹窗，失败原因原文展示，不静默吞掉。
 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NSwitch, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorRow, NotifyChannel, Subscription } from '@/types/api/indicator';
import ImPage from '@/views/indicator/components/ImPage.vue';
import ImState from '@/views/indicator/components/ImState.vue';
import { DS } from '@/views/indicator/data/service';

defineOptions({ name: 'IndicatorSubscribe' });

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const list = ref<Subscription[]>([]);
const channels = ref<NotifyChannel[]>([]);
const indicators = ref<IndicatorRow[]>([]);
const showForm = ref(false);
const editing = ref<Subscription | null>(null);
const form = ref({
  name: '',
  targetType: '指标' as Subscription['targetType'],
  targetId: '',
  condition: '亮灯为「预警」时立即推送',
  frequency: '实时',
  channels: [] as string[],
  receivers: '' as string
});

const CONDITIONS = [
  '亮灯为「预警」时立即推送',
  '亮灯为「预警」或「关注」时立即推送',
  '每日 08:00 汇总推送',
  '每周一 09:00 汇总推送'
];
const FREQUENCIES = ['实时', '每日 08:00', '每周一 09:00', '每月 1 日'];

/** NCheckboxGroup 回传 (string | number)[]，渠道 key 统一收敛成 string */
function onChannelsChange(values: (string | number)[]) {
  form.value.channels = values.map(v => String(v));
}

const enabledCount = computed(() => list.value.filter(s => s.enabled).length);
const channelName = computed(() => new Map(channels.value.map(c => [c.key, c.name])));
const availableChannels = computed(() => channels.value.filter(c => c.available));
const targetOptions = computed(() => indicators.value.map(i => ({ label: `${i.name}（${i.code}）`, value: i.id })));

/** 开关防重：连点两次会发两次取反请求，状态回到原值，用户以为「没生效」 */
/** 开关防重：连点两次会发两次取反请求，状态回到原值，用户以为「没生效」 */
const pendingIds = ref<string[]>([]);

const columns = computed<DataTableColumns<Subscription>>(() => [
  {
    title: '订阅名称',
    key: 'name',
    minWidth: 170,
    render: row => h('span', { class: 'im-sub__name' }, row.name)
  },
  {
    title: '订阅对象',
    key: 'targetName',
    minWidth: 160,
    render: row =>
      h('div', { class: 'im-sub__target' }, [
        h('span', row.targetName),
        h('span', { class: 'im-sub__target-type' }, row.targetType)
      ])
  },
  { title: '触发条件', key: 'condition', minWidth: 200 },
  { title: '推送频率', key: 'frequency', width: 110 },
  {
    title: '渠道',
    key: 'channels',
    minWidth: 140,
    render: row =>
      h(
        'div',
        { class: 'im-sub__channels' },
        row.channels.map(key =>
          h(
            NTag,
            { size: 'small', type: 'info', bordered: false, key },
            { default: () => channelName.value.get(key) ?? key }
          )
        )
      )
  },
  { title: '接收人', key: 'receivers', minWidth: 140, render: row => row.receivers.join('、') || '--' },
  {
    title: '最近 / 下次推送',
    key: 'times',
    minWidth: 170,
    render: row => `${row.lastSentAt || '--'} / ${row.nextAt || '--'}`
  },
  {
    title: '状态',
    key: 'enabled',
    width: 80,
    align: 'center',
    render: row =>
      h(NSwitch, {
        size: 'small',
        value: row.enabled,
        disabled: pendingIds.value.includes(row.id),
        onUpdateValue: () => toggle(row)
      })
  },
  {
    title: '操作',
    key: 'op',
    width: 110,
    fixed: 'right',
    render: row =>
      h('div', { class: 'im-sub__ops' }, [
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
                targetType: row.targetType,
                targetId: row.targetId,
                condition: row.condition,
                frequency: row.frequency,
                channels: [...row.channels],
                receivers: row.receivers.join('、')
              };
              showForm.value = true;
            }
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          { text: true, type: 'error', size: 'tiny', onClick: () => confirmRemove(row) },
          { default: () => '删除' }
        )
      ])
  }
]);

function errText(err: unknown) {
  return err instanceof Error ? err.message : '操作失败';
}

async function load() {
  loading.value = true;
  try {
    const [subs, chans, page] = await Promise.all([
      DS.get('subscriptions'),
      DS.get('notifyChannels'),
      DS.get('indicators', { page: 1, pageSize: 100, status: '启用' })
    ]);
    list.value = subs;
    channels.value = chans;
    indicators.value = page.list;
  } catch (err) {
    message.error(errText(err));
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  editing.value = null;
  form.value = {
    name: '',
    targetType: '指标',
    targetId: '',
    condition: CONDITIONS[0],
    frequency: FREQUENCIES[0],
    channels: ['inbox'],
    receivers: ''
  };
  showForm.value = true;
}

async function save() {
  if (!form.value.name.trim()) {
    message.warning('请填写订阅名称');
    return;
  }
  if (!form.value.targetId) {
    message.warning('请选择订阅对象');
    return;
  }
  if (!form.value.channels.length) {
    message.warning('请至少选择一个通知渠道');
    return;
  }
  const receivers = form.value.receivers
    .split(/[、,，]/)
    .map(s => s.trim())
    .filter(Boolean);
  if (!receivers.length) {
    message.warning('请至少填写一位接收人');
    return;
  }
  const target = indicators.value.find(i => i.id === form.value.targetId);
  const payload: Subscription = {
    id: editing.value?.id ?? `SUB${Date.now() % 100000}`,
    name: form.value.name.trim(),
    targetType: form.value.targetType,
    targetId: form.value.targetId,
    targetName: target?.name ?? form.value.targetId,
    condition: form.value.condition,
    frequency: form.value.frequency,
    channels: [...form.value.channels],
    receivers,
    enabled: editing.value?.enabled ?? true,
    lastSentAt: editing.value?.lastSentAt ?? '',
    nextAt: editing.value?.nextAt ?? ''
  };
  try {
    await DS.mutate('subscriptionSave', { subscription: payload });
    message.success('订阅已保存');
    showForm.value = false;
    await load();
  } catch (err) {
    message.error(errText(err));
  }
}

/** 开关防重：连点两次会发两次取反请求，状态回到原值，用户以为「没生效」 */
/** 开关防重：连点两次会发两次取反请求，状态回到原值，用户以为「没生效」 */
async function toggle(row: Subscription) {
  if (pendingIds.value.includes(row.id)) return;
  pendingIds.value = [...pendingIds.value, row.id];
  try {
    await DS.mutate('subscriptionToggle', { id: row.id });
    await load();
  } catch (err) {
    message.error(errText(err));
  } finally {
    pendingIds.value = pendingIds.value.filter(id => id !== row.id);
  }
}

function confirmRemove(row: Subscription) {
  dialog.warning({
    title: '删除订阅',
    content: () =>
      h('div', [
        h('p', { style: { margin: '0' } }, [h('span', '确定删除订阅「'), h('b', row.name), h('span', '」？')])
      ]),
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      // 后端尚未提供删除端点（契约里只有 status 切换），给出可执行替代动作而不是死路
      message.info('当前版本暂不支持物理删除，可将该订阅置为「停用」以停止推送');
    }
  });
}

onMounted(load);
</script>

<template>
  <ImPage title="订阅与通知" subtitle="按指标订阅异常推送；渠道可用性由平台统一开关控制">
    <NCard size="small" :bordered="false">
      <div class="im-sub__toolbar">
        <NButton type="primary" size="small" @click="openCreate">＋ 新建订阅</NButton>
        <span class="im-sub__count">共 {{ list.length }} 条订阅，已启用 {{ enabledCount }} 条</span>
      </div>
    </NCard>

    <NSpin :show="loading">
      <NCard size="small" :bordered="false">
        <NDataTable
          :columns="columns"
          :data="list"
          :bordered="false"
          size="small"
          :scroll-x="1420"
          :row-key="row => row.id"
        >
          <template #empty>
            <ImState status="empty" text="还没有订阅" hint="点击右上角「新建订阅」，选择指标与通知渠道即可" />
          </template>
        </NDataTable>
      </NCard>

      <NCard size="small" :bordered="false" title="通知渠道">
        <p class="im-sub__hint">当前仅站内消息、待办中心、Webhook 可用；其余渠道需后端完成对接后开放。</p>
        <div class="im-sub__channels-grid">
          <div
            v-for="c in channels"
            :key="c.key"
            class="im-sub__channel"
            :class="{ 'im-sub__channel--off': !c.available }"
          >
            <div class="im-sub__channel-head">
              <span class="im-sub__channel-name">{{ c.name }}</span>
              <NTag size="small" :type="c.available ? 'success' : 'default'" :bordered="false">
                {{ c.available ? '可用' : '未接通' }}
              </NTag>
            </div>
            <p class="im-sub__channel-desc">{{ c.desc }}</p>
          </div>
        </div>
      </NCard>
    </NSpin>

    <NModal
      :show="showForm"
      preset="card"
      :title="editing ? '编辑订阅' : '新建订阅'"
      class="im-sub__modal"
      :bordered="false"
      @update:show="showForm = $event"
    >
      <NForm label-placement="left" label-width="86" size="small">
        <NFormItem label="名称" required>
          <NInput :value="form.name" placeholder="如：利润总额 · 异常推送" @update:value="form.name = $event" />
        </NFormItem>
        <NFormItem label="对象类型" required>
          <NSelect
            :value="form.targetType"
            :options="[
              { label: '指标', value: '指标' },
              { label: '场景', value: '场景' },
              { label: '分类', value: '分类' }
            ]"
            @update:value="form.targetType = $event"
          />
        </NFormItem>
        <NFormItem label="订阅对象" required>
          <NSelect
            :value="form.targetId"
            :options="targetOptions"
            filterable
            placeholder="选择指标"
            @update:value="form.targetId = $event"
          />
        </NFormItem>
        <NFormItem label="触发条件" required>
          <NSelect
            :value="form.condition"
            :options="CONDITIONS.map(v => ({ label: v, value: v }))"
            @update:value="form.condition = $event"
          />
        </NFormItem>
        <NFormItem label="推送频率" required>
          <NSelect
            :value="form.frequency"
            :options="FREQUENCIES.map(v => ({ label: v, value: v }))"
            @update:value="form.frequency = $event"
          />
        </NFormItem>
        <NFormItem label="通知渠道" required>
          <NCheckboxGroup :value="form.channels" @update:value="onChannelsChange">
            <NSpace>
              <NCheckbox v-for="c in availableChannels" :key="c.key" :value="c.key" :label="c.name" />
            </NSpace>
          </NCheckboxGroup>
        </NFormItem>
        <NFormItem label="接收人" required>
          <NInput :value="form.receivers" placeholder="多人用「、」分隔" @update:value="form.receivers = $event" />
        </NFormItem>
      </NForm>
      <div class="im-sub__modal-actions">
        <NButton size="small" @click="showForm = false">取消</NButton>
        <NButton type="primary" size="small" @click="save">保存</NButton>
      </div>
    </NModal>
  </ImPage>
</template>

<style scoped>
.im-sub__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.im-sub__count {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-sub__hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-sub__channels-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.im-sub__channel {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid rgb(var(--base-text-color) / 0.1);
  border-radius: 6px;
}

.im-sub__channel--off {
  opacity: 0.55;
}

.im-sub__channel-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.im-sub__channel-name {
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}

.im-sub__channel-desc {
  margin: 0;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-sub__modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.im-sub__modal {
  width: 520px;
}

:deep(.im-sub__name) {
  font-weight: 600;
}

:deep(.im-sub__target) {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 6px;
}

:deep(.im-sub__target-type) {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

:deep(.im-sub__channels) {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 4px;
}

:deep(.im-sub__ops) {
  display: flex;
  gap: 10px;
}
</style>
