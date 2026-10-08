<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 知识库页 /reservation/knowledge：按故障码树检索知识条目（工单/报修场景）。
 * UI：NaiveUI（NInput/NCollapse/NCard/NButton/NEmpty/NText）
 */
import { onMounted, ref } from 'vue';
import { fetchFaultCodeTree, fetchKb } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const tree = ref<Api.Reservation.FaultCode[]>([]);
const activeCode = ref('');
const keyword = ref('');
const rows = ref<Api.Reservation.Kb[]>([]);

async function loadKb() {
  try {
    const res = await fetchKb({
      pageNum: 1,
      pageSize: 50,
      faultCodeId: activeCode.value || undefined,
      keyword: keyword.value || undefined
    });
    rows.value = res.data?.rows ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[knowledge] loadKb failed:', e);
    rows.value = [];
  }
}

function pickCode(id: string) {
  activeCode.value = id;
  loadKb();
}

onMounted(async () => {
  try {
    const res = await fetchFaultCodeTree();
    tree.value = res.data ?? [];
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
  <div class="rsv-kb">
    <aside class="rsv-kb__tree">
      <NButton block quaternary size="small" :type="!activeCode ? 'primary' : 'default'" @click="pickCode('')">
        All
      </NButton>
      <NCollapse arrow-placement="right" display-directive="show">
        <NCollapseItem v-for="n in tree" :key="n.id" :title="n.name" :name="n.id">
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
        </NCollapseItem>
      </NCollapse>
    </aside>

    <div class="rsv-kb__main">
      <NInput
        :value="keyword"
        :placeholder="t('nav', 'f_search')"
        class="rsv-kb__search"
        @update:value="(v: any) => (keyword = v)"
        @keyup.enter="loadKb"
      />
      <NCard v-for="k in rows" :key="k.id" size="small" class="rsv-kb__item">
        <h3>{{ k.name }}</h3>
        <NText depth="2" class="rsv-kb__content">{{ k.content }}</NText>
      </NCard>
      <NEmpty v-if="!rows.length" description="--" class="rsv-kb__empty" />
    </div>
  </div>
</template>

<style scoped>
.rsv-kb {
  display: flex;
  gap: 20px;
}
.rsv-kb__tree {
  width: 200px;
  flex-shrink: 0;
}
.rsv-kb__main {
  flex: 1;
}
.rsv-kb__search {
  max-width: 380px;
  margin-bottom: 14px;
}
.rsv-kb__item {
  margin-bottom: 10px;
}
.rsv-kb__item h3 {
  margin: 0 0 6px;
  font-size: 14px;
}
.rsv-kb__content {
  font-size: 13px;
  white-space: pre-wrap;
}
.rsv-kb__empty {
  padding: 40px 0;
}
</style>
