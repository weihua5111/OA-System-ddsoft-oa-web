<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务广场 /reservation：分类树（按 bizForm 分组）+ 卡片墙 + 搜索。
 *
 * 依赖：service 目录接口、portal hooks
 * 约束：零业务文案；卡片点击进服务详情。
 * UI：NaiveUI（NInput/NCard/NButton/NEmpty/NSpin）
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchServiceCatalog } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const router = useRouter();
const { t } = usePortalText();

const keyword = ref('');
const sceneId = ref<string>('');
const services = ref<Api.Reservation.ServiceCatalogItem[]>([]);
const loading = ref(false);

const sceneTabs = computed(() => {
  const map = new Map<string, string>();
  for (const s of services.value) {
    if (s.sceneId && !map.has(s.sceneId)) map.set(s.sceneId, s.sceneName ?? '');
  }
  return [...map.entries()].map(([id, name]) => ({ id, name }));
});

const filtered = computed(() =>
  services.value.filter(
    s => (!sceneId.value || s.sceneId === sceneId.value) && (!keyword.value || s.name.includes(keyword.value))
  )
);

async function load() {
  loading.value = true;
  try {
    const res = await fetchServiceCatalog({ pageNum: 1, pageSize: 50 });
    services.value = res.data?.rows ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[reservation] load failed:', e);
    services.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openDetail(id: string) {
  router.push(`/reservation/detail?serviceId=${id}`);
}
</script>

<template>
  <div class="rsv-plaza">
    <aside class="rsv-plaza__aside">
      <NButton block quaternary size="small" :type="!sceneId ? 'primary' : 'default'" @click="sceneId = ''">
        {{ t('nav', 'services') }}
      </NButton>
      <NButton
        v-for="c in sceneTabs"
        :key="c.id"
        block
        quaternary
        size="small"
        :type="sceneId === c.id ? 'primary' : 'default'"
        @click="sceneId = c.id"
      >
        {{ c.name }}
      </NButton>
    </aside>

    <div class="rsv-plaza__main">
      <div class="rsv-plaza__toolbar">
        <NInput
          :value="keyword"
          :placeholder="t('nav', 'services')"
          class="rsv-plaza__search"
          @update:value="(v: any) => (keyword = v)"
        />
      </div>
      <NSpin :show="loading">
        <div class="rsv-plaza__cards">
          <NCard v-for="s in filtered" :key="s.id" size="small" class="rsv-plaza__card" @click="openDetail(s.id)">
            <img v-if="s.coverUrl" :src="s.coverUrl" alt="" class="rsv-plaza__cover" />
            <strong>{{ s.name }}</strong>
            <NText depth="3" class="rsv-plaza__meta">{{ s.summary || s.sceneName }}</NText>
          </NCard>
          <NEmpty v-if="!filtered.length && !loading" description="--" class="rsv-plaza__empty" />
        </div>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.rsv-plaza {
  display: flex;
  gap: 20px;
  min-height: 60vh;
}
.rsv-plaza__aside {
  width: 180px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.rsv-plaza__main {
  flex: 1;
}
.rsv-plaza__toolbar {
  margin-bottom: 16px;
}
.rsv-plaza__search {
  max-width: 420px;
}
.rsv-plaza__cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px;
}
.rsv-plaza__card {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.rsv-plaza__cover {
  width: 100%;
  height: 110px;
  object-fit: cover;
  border-radius: 4px;
  background: var(--fill-3);
}
.rsv-plaza__card strong {
  font-size: 15px;
}
.rsv-plaza__meta {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-plaza__empty {
  grid-column: 1 / -1;
  padding: 32px 0;
}
</style>
