<script setup lang="ts">
/**
 * 任务分享（§6.4.2 / §6.4.6④）
 * 链接分享（有效期/密码/水印）；精细化权限；访问日志；到期失效/手动撤销
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopover,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { createShare, fetchShares, fetchTaskPage, revokeShare } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ShareLink, Task } from '@/types/api/collab-task';

defineOptions({ name: 'CollabTaskCollabShare' });

const store = useCollabTaskStore();
const message = useMessage();
const shares = ref<ShareLink[]>([]);
const tasks = ref<Task[]>([]);
const showCreate = ref(false);

const form = ref({
  taskId: '',
  perm: 'VIEW' as ShareLink['perm'],
  password: '',
  expireAt: null as string | null,
  watermark: true
});

async function load() {
  shares.value = (await fetchShares()).data;
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

const taskName = (id: string) => tasks.value.find(t => t.id === id)?.title || id;

async function doCreate() {
  if (!form.value.taskId) return message.warning('请选择任务');
  const res = await createShare(form.value.taskId, {
    perm: form.value.perm,
    password: form.value.password || undefined,
    expireAt: form.value.expireAt || undefined,
    watermark: form.value.watermark
  });
  message.success(`分享链接已生成：${location.origin}/share/${res.data.token}`);
  showCreate.value = false;
  load();
  store.bump();
}

async function doRevoke(id: string) {
  await revokeShare(id);
  message.success('已撤销分享');
  load();
}

const permLabel: Record<ShareLink['perm'], string> = {
  VIEW: '仅查看',
  COMMENT: '可评论',
  UPLOAD: '可上传',
  EDIT: '可编辑'
};

/** 密码默认掩码：分享密码明文列展示等于把门禁钥匙贴在门上，点击「显示」才可见 */
const revealedIds = ref<Set<string>>(new Set());

function toggleReveal(id: string) {
  const next = new Set(revealedIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  revealedIds.value = next;
}

const columns = computed(() => [
  {
    title: '任务',
    key: 'taskId',
    ellipsis: { tooltip: true },
    render: (r: ShareLink) => taskName(r.taskId)
  },
  {
    title: '权限',
    key: 'perm',
    width: 90,
    render: (r: ShareLink) =>
      h(
        NTag,
        // naive-ui 2.45 的 NTag color 仅接受 TagColor 对象
        {
          size: 'small',
          bordered: false,
          color: { color: '#e8f3ff', textColor: '#2080f0' }
        },
        { default: () => permLabel[r.perm] }
      )
  },
  {
    title: '密码',
    key: 'password',
    width: 110,
    render: (r: ShareLink) => {
      if (!r.password) return '无';
      const revealed = revealedIds.value.has(r.id);
      return h(
        NSpace,
        { size: 4, align: 'center', wrap: false },
        {
          default: () => [
            h('span', revealed ? r.password : '••••••'),
            h(
              NButton,
              {
                size: 'tiny',
                text: true,
                type: 'primary',
                onClick: () => toggleReveal(r.id)
              },
              { default: () => (revealed ? '隐藏' : '显示') }
            )
          ]
        }
      );
    }
  },
  {
    title: '水印',
    key: 'watermark',
    width: 70,
    render: (r: ShareLink) => (r.watermark ? '开启' : '关闭')
  },
  {
    title: '有效期',
    key: 'expireAt',
    width: 110,
    render: (r: ShareLink) => r.expireAt || '永久'
  },
  {
    title: '状态',
    key: 'revoked',
    width: 80,
    render: (r: ShareLink) =>
      h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: r.revoked ? 'error' : 'success'
        },
        { default: () => (r.revoked ? '已撤销' : '生效中') }
      )
  },
  {
    title: '访问日志',
    key: 'log',
    width: 140,
    render: (r: ShareLink) =>
      h(
        NPopover,
        { trigger: 'hover' },
        {
          trigger: () =>
            h(
              NText,
              { style: 'font-size:12px;color:#2080f0;cursor:pointer' },
              { default: () => `${r.accessLog.length} 次访问` }
            ),
          default: () =>
            r.accessLog.length
              ? r.accessLog.map(l => h('div', { style: 'font-size:12px' }, `${l.who}｜${l.when}`))
              : h('div', { style: 'font-size:12px' }, '暂无访问记录')
        }
      )
  },
  { title: '创建时间', key: 'createTime', width: 140 },
  {
    title: '操作',
    key: 'actions',
    width: 90,
    fixed: 'right' as const,
    render: (r: ShareLink) =>
      h(
        NButton,
        {
          size: 'tiny',
          type: 'error',
          text: true,
          disabled: r.revoked,
          onClick: () => doRevoke(r.id)
        },
        { default: () => (r.revoked ? '已撤销' : '撤销') }
      )
  }
]);
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>任务分享管理（外链 / 权限 / 安全管控）</span>
        <NButton type="primary" size="small" secondary @click="showCreate = true">创建分享</NButton>
      </NSpace>
    </template>
    <NDataTable :columns="columns" :data="shares" :row-key="r => r.id" :pagination="{ pageSize: 10 }" size="small" />
  </NCard>

  <NModal v-model:show="showCreate" preset="card" title="创建分享链接" style="width: 480px">
    <NForm label-placement="left" label-width="90">
      <NFormItem label="任务" required>
        <NSelect
          v-model:value="form.taskId"
          :options="tasks.map(t => ({ label: t.title, value: t.id }))"
          filterable
          placeholder="选择要分享的任务"
        />
      </NFormItem>
      <NFormItem label="权限">
        <NSelect
          v-model:value="form.perm"
          :options="Object.entries(permLabel).map(([v, l]) => ({ label: l, value: v }))"
        />
      </NFormItem>
      <NFormItem label="访问密码">
        <NInput v-model:value="form.password" placeholder="留空则无需密码" />
      </NFormItem>
      <NFormItem label="有效期">
        <!-- naive DatePicker 的 value 类型为 number 时间戳，value-format 字符串模型在类型层未联动，边界断言 -->
        <NDatePicker
          :value="form.expireAt as unknown as number | null"
          value-format="yyyy-MM-dd"
          type="date"
          placeholder="留空则永久有效"
          style="width: 100%"
          @update:value="form.expireAt = $event as unknown as string | null"
        />
      </NFormItem>
      <NFormItem label="访问水印">
        <NSwitch v-model:value="form.watermark" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showCreate = false">取消</NButton>
        <NButton type="primary" @click="doCreate">生成链接</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
