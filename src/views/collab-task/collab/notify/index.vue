<script setup lang="ts">
/**
 * 通知与提醒（§6.4.5 / §6.4.6⑥）
 * 通知中心：合并推送 / 重要性分级（强提醒/普通）/ 规则自定义（提前 N 小时、免打扰）
 */

import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBadge,
  NButton,
  NCard,
  NEmpty,
  NForm,
  NFormItem,
  NInputNumber,
  NList,
  NListItem,
  NModal,
  NSpace,
  NSwitch,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { fetchNotifies, fetchNotifyRules, markNotifyRead, saveNotifyRule } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { NotifyItem } from '@/types/api/collab-task';

defineOptions({ name: 'CollabTaskCollabNotify' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
const notifies = ref<NotifyItem[]>([]);
const showRule = ref(false);
/** 提醒规则（P1-14：服务端持久化，提醒引擎按 advanceDays/免打扰/合并消费） */
const ruleId = ref<string | undefined>(undefined);
const advanceDays = ref(3);
const quietMode = ref(false);
const mergePush = ref(true);
const savingRule = ref(false);

async function load() {
  notifies.value = (await fetchNotifies()).data;
}

async function loadRule() {
  const rules = (await fetchNotifyRules()).data;
  if (rules.length) {
    const r = rules[0];
    ruleId.value = r.ruleId;
    advanceDays.value = r.advanceDays;
    mergePush.value = r.mergeFlag === 1;
    quietMode.value = Boolean(r.dndStart && r.dndEnd);
  }
}

async function saveRule() {
  savingRule.value = true;
  try {
    await saveNotifyRule({
      ruleId: ruleId.value,
      advanceDays: advanceDays.value,
      mergeFlag: mergePush.value ? 1 : 0,
      enabled: 1,
      dndStart: quietMode.value ? '22:00:00' : undefined,
      dndEnd: quietMode.value ? '08:00:00' : undefined
    });
    showRule.value = false;
    await loadRule();
  } finally {
    savingRule.value = false;
  }
}

onMounted(() => {
  load();
  loadRule();
});
watch(() => store.version, load);

const unreadCount = computed(() => notifies.value.filter(n => !n.read).length);

async function openItem(n: NotifyItem) {
  if (!n.read) {
    await markNotifyRead(n.id);
    load();
  }
  if (n.taskId) router.push({ name: 'collab-task_report_detail', params: { id: n.taskId } });
}

async function readAll() {
  for (const n of notifies.value.filter(x => !x.read)) await markNotifyRead(n.id);
  load();
  message.success('全部已读');
}
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" justify="space-between" style="width: 100%">
        <NSpace align="center">
          <span>通知与提醒</span>
          <NBadge :value="unreadCount" :max="99" :show-zero="false" />
        </NSpace>
        <NSpace>
          <NButton size="small" secondary @click="readAll">全部已读</NButton>
          <NButton size="small" secondary @click="showRule = true">提醒规则</NButton>
        </NSpace>
      </NSpace>
    </template>

    <NEmpty v-if="!notifies.length" description="暂无通知" />
    <NList v-else>
      <NListItem
        v-for="n in notifies"
        :key="n.id"
        style="cursor: pointer"
        :class="{ unread: !n.read }"
        @click="openItem(n)"
      >
        <div style="display: flex; align-items: center; gap: 10px">
          <NTag size="tiny" :bordered="false" :color="{ color: '#e8f3ff', textColor: '#2080f0' }">{{ n.title }}</NTag>
          <NText depth="2" ellipsis style="max-width: 420px">{{ n.content }}</NText>
          <span style="margin-left: auto">
            <NTag v-if="n.level === 'STRONG'" size="tiny" :bordered="false" type="error">强提醒</NTag>
            <NTag v-else size="tiny" :bordered="false">普通</NTag>
            <NText depth="3" style="font-size: 12px; margin-left: 8px">{{ n.createTime }}</NText>
          </span>
        </div>
      </NListItem>
    </NList>
  </NCard>

  <!-- 提醒规则 -->
  <NModal v-model:show="showRule" preset="card" title="提醒规则设置" style="width: 440px">
    <NForm label-placement="left" label-width="140">
      <NFormItem label="提前提醒天数">
        <NInputNumber :value="advanceDays" :min="0" :max="30" @update:value="(v: number | null) => (advanceDays = v ?? 0)" />
      </NFormItem>
      <NFormItem label="同任务通知合并推送">
        <NSwitch v-model:value="mergePush" />
      </NFormItem>
      <NFormItem label="免打扰（22:00-08:00）">
        <NSwitch v-model:value="quietMode" />
      </NFormItem>
      <NText depth="3" style="font-size: 12px">
        触发场景：任务分配 / 状态变更 / 评论@ / 验收结果 / 临近截止 / 逾期升级（三档递进，每档每日至多一条）
      </NText>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showRule = false">取消</NButton>
        <NButton type="primary" :loading="savingRule" @click="saveRule">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.unread {
  background: rgb(var(--primary-color) / 0.06);
}
</style>
