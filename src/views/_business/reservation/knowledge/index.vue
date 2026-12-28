<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 知识库 /reservation/knowledge：左侧故障分类树 + 右侧知识卡片检索与详情弹窗。
 * 依赖：fetchFaultCodeTree、fetchKb、RsvPageHead/RsvIcon。
 * 约束：空过滤项必须传 undefined（空串会被后端当有效过滤）；故障树失败仍继续检索知识库。
 */
import { onMounted, ref } from 'vue';
import { NAlert, NButton, NCard, NCollapse, NCollapseItem, NEmpty, NInput, NModal, NSkeleton, NText } from 'naive-ui';
import { fetchFaultCodeTree, fetchKb } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { shortTime } from '../shared/meta';

const { t } = usePortalText();
const tree = ref<Api.Reservation.FaultCode[]>([]);
const activeCode = ref('');
const keyword = ref('');
const rows = ref<Api.Reservation.Kb[]>([]);
const total = ref(0);
const loading = ref(false);
const loadFailed = ref(false);
const selectedKb = ref<Api.Reservation.Kb | null>(null);

function summary(content?: string) {
  const text = String(content ?? '');
  return text.length > 96 ? `${text.slice(0, 96)}…` : text || '暂无内容';
}
function openDetail(k: Api.Reservation.Kb) {
  selectedKb.value = k;
}

async function loadKb() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await fetchKb({
      pageNum: 1,
      pageSize: 50,
      faultCodeId: activeCode.value || undefined,
      keyword: keyword.value || undefined
    });
    rows.value = res?.data?.rows ?? [];
    total.value = res?.data?.total ?? rows.value.length;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[knowledge] loadKb failed:', e);
    rows.value = [];
    total.value = 0;
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function pickCode(id: string) {
  activeCode.value = id;
  loadKb();
}

onMounted(async () => {
  try {
    const res = await fetchFaultCodeTree();
    tree.value = res?.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[knowledge] load fault code tree failed:', e);
    tree.value = [];
  }
  await loadKb();
});
</script>

<template>
  <div class="rsv-page rsv-kb">
    <RsvPageHead title="知识库" subtitle="按故障分类检索处理指引，快速定位排查步骤" icon="book" eyebrow="履约执行">
      <template #actions>
        <NButton secondary :loading="loading" @click="loadKb">
          <template #icon><RsvIcon name="refresh" :size="15" /></template>
          刷新
        </NButton>
      </template>
    </RsvPageHead>

    <div class="rsv-kb__body">
      <aside class="rsv-panel rsv-kb__tree">
        <div class="rsv-kb__tree-title">
          <RsvIcon name="layers" :size="15" />
          故障分类
        </div>
        <NButton block quaternary size="small" :type="!activeCode ? 'primary' : 'default'" @click="pickCode('')">
          全部
        </NButton>
        <NCollapse arrow-placement="right" display-directive="show" :default-expanded-names="tree.map(n => n.id)">
          <NCollapseItem v-for="n in tree" :key="n.id" :name="n.id">
            <!-- 20261228-chenweihua：naive-ui 的 NCollapseItem 只有 #header 插槽，#title 会被忽略导致分类名空白 -->
            <template #header>
              <span class="rsv-kb__node" :class="{ 'is-active': activeCode === n.id }" @click.stop="pickCode(n.id)">
                {{ n.name }}
              </span>
            </template>
            <div class="rsv-kb__children">
              <NButton
                v-for="c in n.children ?? []"
                :key="c.id"
                block
                quaternary
                size="small"
                :type="activeCode === c.id ? 'primary' : 'default'"
                @click="pickCode(c.id)"
              >
                {{ c.name }}
              </NButton>
            </div>
          </NCollapseItem>
        </NCollapse>
      </aside>

      <section class="rsv-kb__main">
        <div class="rsv-panel rsv-kb__toolbar">
          <NInput
            :value="keyword"
            class="rsv-toolbar__grow rsv-kb__search"
            :placeholder="t('nav', 'f_search')"
            @update:value="(v: string) => (keyword = v)"
            @keyup.enter="loadKb"
          >
            <template #prefix><RsvIcon name="search" :size="15" /></template>
          </NInput>
          <NButton secondary @click="loadKb">检索</NButton>
          <span class="rsv-kb__count">
            命中
            <strong>{{ total }}</strong>
            条
          </span>
        </div>

        <div v-if="loading && !rows.length" class="rsv-kb__list">
          <div v-for="n in 3" :key="n" class="rsv-panel rsv-kb__sk">
            <NSkeleton text width="42%" :height="18" />
            <NSkeleton text :repeat="2" />
          </div>
        </div>
        <template v-else>
          <NAlert v-if="loadFailed && !rows.length" type="error" title="知识条目加载失败" class="rsv-kb__alert">
            请检查网络后重试，或切换分类重新检索。
          </NAlert>
          <div v-if="rows.length" class="rsv-kb__list">
            <NCard v-for="k in rows" :key="k.id" size="small" class="rsv-kb__item" @click="openDetail(k)">
              <div class="rsv-kb__item-head">
                <span class="rsv-kb__item-ico"><RsvIcon name="book" :size="17" /></span>
                <h3>{{ k.name }}</h3>
                <span v-if="k.faultCodeName" class="rsv-chip rsv-chip--primary">{{ k.faultCodeName }}</span>
              </div>
              <NText depth="2" class="rsv-kb__content">{{ summary(k.content) }}</NText>
              <div class="rsv-kb__item-foot">
                <span>{{ k.faultCodeName || '综合知识' }} · 创建 {{ shortTime(k.createTime) }}</span>
                <button type="button" class="rsv-kb__more" @click.stop="openDetail(k)">查看详情 →</button>
              </div>
            </NCard>
          </div>
          <NEmpty v-if="!rows.length" description="--" class="rsv-kb__empty" />
        </template>
      </section>
    </div>

    <NModal
      :show="!!selectedKb"
      preset="card"
      :title="selectedKb?.name || '知识详情'"
      class="rsv-kb__modal--md"
      @update:show="(v: boolean) => !v && (selectedKb = null)"
    >
      <div v-if="selectedKb" class="rsv-kb__detail">
        <div class="rsv-kb__detail-meta">
          <span v-if="selectedKb.faultCodeName" class="rsv-chip rsv-chip--primary">{{ selectedKb.faultCodeName }}</span>
          <span class="rsv-chip">创建 {{ shortTime(selectedKb.createTime) }}</span>
        </div>
        <p class="rsv-kb__detail-content">{{ selectedKb.content || '暂无内容' }}</p>
      </div>
      <template #footer>
        <div class="rsv-kb__detail-foot">
          <NButton size="small" secondary @click="selectedKb = null">关闭</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.rsv-kb__body {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.rsv-kb__tree {
  width: 230px;
  flex: none;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rsv-kb__tree-title {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 4px 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pv-muted);
  border-bottom: 1px solid var(--pv-border-soft);
}
.rsv-kb__node {
  display: inline-block;
  padding: 1px 4px;
  border-radius: 4px;
  font-size: 13px;
  color: var(--pv-text-2);
  cursor: pointer;
}
.rsv-kb__node:hover,
.rsv-kb__node.is-active {
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.rsv-kb__children {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 2px 0 4px 6px;
}
.rsv-kb__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rsv-kb__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
}
.rsv-kb__search {
  min-width: 200px;
}
.rsv-kb__count {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.rsv-kb__count strong {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.rsv-kb__alert {
  margin-bottom: 2px;
}
.rsv-kb__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rsv-kb__sk {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
}
.rsv-kb__item {
  cursor: pointer;
  border-radius: calc(var(--pv-radius) + 4px);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
}
.rsv-kb__item:hover {
  transform: translateY(-1px);
  border-color: var(--pv-primary);
  box-shadow: var(--pv-shadow-md);
}
.rsv-kb__item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.rsv-kb__item-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 8px;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.rsv-kb__item h3 {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 14.5px;
  font-weight: 650;
  color: var(--pv-text);
}
.rsv-kb__content {
  display: block;
  margin: 9px 0 0;
  font-size: 12.5px;
  line-height: 1.65;
  white-space: pre-wrap;
}
.rsv-kb__item-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 11.5px;
  color: var(--pv-faint);
}
.rsv-kb__more {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
}
.rsv-kb__more:hover {
  text-decoration: underline;
}
.rsv-kb__empty {
  padding: 44px 0;
}
.rsv-kb__detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rsv-kb__detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.rsv-kb__detail-content {
  margin: 0;
  padding: 12px 14px;
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  font-size: 13px;
  line-height: 1.75;
  color: var(--pv-text-2);
  white-space: pre-wrap;
}
.rsv-kb__detail-foot {
  display: flex;
  justify-content: flex-end;
}
@media (max-width: 820px) {
  .rsv-kb__body {
    flex-direction: column;
  }
  .rsv-kb__tree {
    width: 100%;
  }
  .rsv-kb__count {
    margin-left: 0;
  }
}
</style>

<style>
/* 20261228-chenweihua：弹层内容被 teleport 到 body，scoped 样式作用不到，统一用唯一前缀类控制宽度 */
.rsv-kb__modal--md {
  width: 560px;
}
</style>
