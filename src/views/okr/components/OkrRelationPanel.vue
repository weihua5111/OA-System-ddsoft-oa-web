<script setup lang="ts">
/**
 * OKR · 通用关联面板（目标详情页 / KR 详情页共用）
 *
 * 20261110-chenweihua：为什么是「一张卡片自带入口按钮」而不是页面各写一遍
 * 目标页和 KR 页要的是一模一样的东西：一个「+ 关联业务对象」按钮、一个多选选择器、
 * 一份关联清单、一个移除动作。拆成两份的话，将来任何一处交互调整都要改两个文件，
 * 而这两处最容易漏改的恰恰是「写完之后怎么让列表刷新」。
 *
 * 🔴 任务（task）走的是**另一张表**，这是本组件最重要的一条分支：
 * KR 关联任务早就有 `fe_okr_task_link`（带 linkType / milestoneFlag / sortOrder 等业务列），
 * 链路视图、里程碑达成率、`/okr/link/profile` 的统计全都读它。通用关联表 `fe_okr_relation`
 * 只有「谁指向谁」。所以选择器里勾中的任务**不写新表**，而是 `emit('linkTasks')` 交回
 * 父页沿用既有的 `linkTask` 接口 —— 把老表的写入并进新表，等于让上面那些统计静默失去数据。
 *
 * 刷新口径：写成功后只调 `store.notifyWritten()`（它内部 bump version），
 * 本组件 watch version 重取列表，因此父页不需要为关联做任何回调编排。
 */
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { addOkrRelations, fetchOkrRelations, removeOkrRelation } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import RelatePickerModal from '@/components/RelatePickerModal.vue';
import type { RelatePickedItem, RelateType } from '@/components/relate-picker/modules';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import { notifyError } from '@/views/okr/utils/notify';
import {
  fromRelateTargetCode,
  loadRelateTitles,
  relateFallbackTitle,
  relateKey,
  relateTargetRoute,
  relateTypeLabel,
  toRelateTargetCode
} from '@/views/okr/utils/relateTarget';
import type { OkrRelationInput, OkrRelationSourceType } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 关联的发起方类型：目标 / KR（后端只认这两档） */
    sourceType: OkrRelationSourceType;
    /** 关联的发起方 id */
    sourceId: string;
    /** 本页面允许关联的业务类型 */
    modules: RelateType[];
    /** 选择器里要隐藏的记录 id（目标页用它排除自己） */
    excludeIds?: string[];
  }>(),
  { excludeIds: () => [] }
);

const emit = defineEmits<{
  /** 选择器里勾中的任务：交回父页写 `fe_okr_task_link` */
  (e: 'linkTasks', items: RelatePickedItem[]): void;
}>();

// 标题链接的 href 由 router.resolve 生成：手拼 URL 在 hash 模式下会 404，与 okr/graph 同一口径
const router = useRouter();
const store = useOkrStore();

const loading = ref(false);
const showPicker = ref(false);
/** 正在移除的关联行 id：禁用重复点击 */
const pendingId = ref<string | null>(null);

/** 面板直接消费的行模型：文案与链接在取数时就装配好，模板里不再算 */
interface RelationRow {
  id: string;
  label: string;
  title: string;
  href: string | null;
}

const rows = ref<RelationRow[]>([]);

/**
 * 取关联清单并补标题。
 *
 * 🔴 标题是**第二次网络往返**（关系表不存标题），刻意放在清单到达之后串行做：
 * 先渲染「类型 · #尾号」再逐条替换标题会让整行抖动，而 N 条关联的标题请求本来就是
 * 并发发出的，多等一次的代价远小于界面闪烁。取不到标题不影响这一行能否被移除。
 */
async function load(): Promise<void> {
  if (!props.sourceId) {
    rows.value = [];
    return;
  }
  loading.value = true;
  try {
    const list = (await fetchOkrRelations(props.sourceType, props.sourceId)).data ?? [];
    const mapped = list.map(item => ({ item, type: fromRelateTargetCode(item.targetType) }));
    // 只给认得的类型取标题；未知类型码没有对应的详情端点可查，直接走兜底文案
    const titles = await loadRelateTitles(
      mapped.flatMap(({ item, type }) => (type ? [{ type, id: item.targetId }] : []))
    );
    rows.value = mapped.map(({ item, type }) => {
      // 未知类型码原样显示后端码：一行真实存在的关联不能因为前端词表落后就凭空消失（消失了也没法移除）
      const label = type ? relateTypeLabel(type) : item.targetType;
      return {
        id: item.id,
        label,
        title: (type && titles.get(relateKey(type, item.targetId))) || relateFallbackTitle(label, item.targetId),
        href: type ? safeResolveHref(type, item.targetId) : null
      };
    });
  } catch (reason) {
    rows.value = [];
    notifyError(reason);
  } finally {
    loading.value = false;
  }
}

/** 解析站内路由为地址；路由表里没有该路径时退化为无链接，绝不让整张卡片报错 */
function safeResolveHref(type: RelateType, id: string): string | null {
  const to = relateTargetRoute(type, id);
  if (!to) return null;
  try {
    return router.resolve(to).href;
  } catch {
    return null;
  }
}

watch([() => props.sourceId, () => store.version], load, { immediate: true });

/**
 * 选择器确认：任务分流回老表，其余一次批量写。
 *
 * 🔴 不在前端预检「是否已关联过」—— 后端 `RelationApplicationService` 有唯一性校验并会返回
 * 「该关联已存在，请勿重复添加」，前端再算一份就变成两套规则，迟早和后端不一致。
 * 一次 batch 请求整批落库，失败整批回滚，界面不会出现半截成功。
 */
async function handleConfirm(items: RelatePickedItem[]): Promise<void> {
  showPicker.value = false;
  const tasks = items.filter(item => item.type === 'task');
  if (tasks.length) emit('linkTasks', tasks);

  const inputs: OkrRelationInput[] = items
    .filter(item => item.type !== 'task' && item.id)
    .map(item => ({
      sourceType: props.sourceType,
      sourceId: props.sourceId,
      // modules 传进来的都是 RelateType，映射表全覆盖，这里的 ?? 只是让类型收敛
      targetType: toRelateTargetCode(item.type)!,
      targetId: item.id
    }));
  if (!inputs.length) return;

  try {
    await addOkrRelations(inputs);
    store.notifyWritten(`已关联 ${inputs.length} 个业务对象`);
  } catch (reason) {
    notifyError(reason);
  }
}

/** 移除只删这条边，被关联的业务对象本身不动（后端 `remove` 是关系表逻辑删除） */
async function handleRemove(row: RelationRow): Promise<void> {
  if (pendingId.value) return;
  pendingId.value = row.id;
  try {
    await removeOkrRelation(row.id);
    store.notifyWritten('已移除关联');
  } catch (reason) {
    notifyError(reason);
  } finally {
    pendingId.value = null;
  }
}
</script>

<template>
  <SectionCard title="关联业务对象" :loading="loading">
    <template #extra>
      <!-- size 用 small（28px）与卡片头部其它按钮（新建 KR / 去打卡 / 周期管理…）对齐 -->
      <NButton size="small" type="primary" :disabled="!sourceId" @click="showPicker = true">+ 关联业务对象</NButton>
    </template>

    <EmptyState
      v-if="!loading && !rows.length"
      description="还没有关联的业务对象，点右上角选择任务、项目、合同等数据"
      size="small"
    />

    <ul v-else class="okr-relation-panel__list">
      <li v-for="row in rows" :key="row.id" class="okr-relation-panel__item">
        <NTag size="tiny" :bordered="false">{{ row.label }}</NTag>
        <!--
          有站内详情路由的类型把标题本身做成新开窗口的链接（与 okr/graph「看完别把原页面冲掉」
          同一取向）；日程、流程实例没有按 id 的详情页，只显示文本，不给点了白屏的链接。
        -->
        <a
          v-if="row.href"
          class="okr-relation-panel__title okr-relation-panel__title--link"
          :href="row.href"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ row.title }}
        </a>
        <span v-else class="okr-relation-panel__title">{{ row.title }}</span>
        <span class="okr-relation-panel__spacer" />
        <NButton
          size="tiny"
          quaternary
          :loading="pendingId === row.id"
          :disabled="pendingId !== null && pendingId !== row.id"
          @click="handleRemove(row)"
        >
          移除
        </NButton>
      </li>
    </ul>

    <RelatePickerModal
      :show="showPicker"
      :modules="modules"
      :exclude-ids="excludeIds"
      multiple
      title="选择要关联的业务对象"
      @update:show="showPicker = $event"
      @confirm="handleConfirm"
    />
  </SectionCard>
</template>

<style scoped>
.okr-relation-panel__list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-relation-panel__item {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
  padding: var(--okr-space-field);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
}

.okr-relation-panel__title {
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--okr-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.okr-relation-panel__title--link {
  color: var(--okr-primary);
  text-decoration: none;
}

.okr-relation-panel__title--link:hover {
  text-decoration: underline;
}

.okr-relation-panel__spacer {
  flex: 1;
}
</style>
