<script setup lang="ts">
/**
 * 指标在线动态监测 — 场景库（FR-SCENE-01~05）
 * 依赖：components/scene/SceneDetailDrawer.vue、data/service
 * 路由：/indicator/scene，?id=xxx 直达场景详情抽屉
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { Scene } from '@/types/api/indicator';
import ImPage from './components/ImPage.vue';
import SceneDetailDrawer from './components/scene/SceneDetailDrawer.vue';
import { DS } from './data/service';
import { useIndicatorStore } from './store';
import { DOMAINS, DOMAIN_COLOR } from './constants';
import { errText, fmtNum } from './utils';

defineOptions({ name: 'IndicatorScene' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const store = useIndicatorStore();

const CATS = ['管制', '非管制', '共性', '个性'];

const catOptions = [{ label: '分类：全部', value: '全部' }, ...CATS.map(c => ({ label: c, value: c }))];
const domainOptions = [{ label: '指标域：全部', value: '' }, ...DOMAINS.map(d => ({ label: d, value: d }))];

const loading = ref(false);
const scenes = ref<Scene[]>([]);
const keyword = ref('');
const cat = ref('全部');
const domain = ref('');
const onlyPerm = ref(false);
const activeId = ref('');

const activeScene = computed(() => scenes.value.find(s => s.id === activeId.value) ?? null);
const followedCount = computed(() => scenes.value.filter(s => s.followed).length);

const rows = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return scenes.value.filter(sc => {
    if (cat.value !== '全部' && sc.cat !== cat.value) return false;
    if (domain.value && sc.domain !== domain.value) return false;
    if (onlyPerm.value && !sc.perm) return false;
    if (q && !sc.name.toLowerCase().includes(q)) return false;
    return true;
  });
});

async function load() {
  loading.value = true;
  try {
    scenes.value = await DS.get('scenes');
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
  }
}

function iconColor(sc: Scene) {
  return DOMAIN_COLOR[sc.domain] ?? 'rgb(var(--primary-color))';
}

function openDetail(sc: Scene) {
  if (!sc.perm) {
    message.warning('当前角色无该场景权限，请联系运监管理员申请');
    return;
  }
  activeId.value = sc.id;
  router.replace({ path: '/indicator/scene', query: { ...route.query, id: sc.id } });
}

function closeDetail() {
  activeId.value = '';
  const query = { ...route.query };
  delete query.id;
  router.replace({ path: '/indicator/scene', query });
}

function onDrawerShow(value: boolean) {
  if (!value) closeDetail();
}

async function toggleFollow(sc: Scene) {
  /* 先取目标态：DS 写操作会直接改同一对象，回调里再取反会拿到旧值的反面 */
  const next = !sc.followed;
  try {
    await DS.mutate('sceneFollow', { id: sc.id, followed: next });
    sc.followed = next;
    message.success(next ? `已关注「${sc.name}」，首页场景入口同步更新` : `已取消关注「${sc.name}」`);
    store.bump();
  } catch (e) {
    message.error((e as Error).message, { duration: 6000 });
  }
}

onMounted(async () => {
  await load();
  const id = route.query.id;
  if (typeof id === 'string' && id) {
    const sc = scenes.value.find(x => x.id === id);
    if (sc) openDetail(sc);
  }
});

watch(() => store.version, load);

watch(
  () => route.query.id,
  id => {
    if (typeof id !== 'string' || !id) {
      activeId.value = '';
      return;
    }
    const sc = scenes.value.find(x => x.id === id);
    if (sc && sc.perm) activeId.value = sc.id;
  }
);
</script>

<template>
  <ImPage title="场景库" subtitle="主题场景 · 共性 / 个性 · 关注后同步首页场景入口">
    <NCard size="small" :bordered="false">
      <div class="im-scene__toolbar">
        <NInput
          :value="keyword"
          placeholder="搜索场景名称"
          clearable
          class="im-scene__search"
          @update:value="keyword = $event"
        />
        <NSelect :value="cat" :options="catOptions" class="im-scene__select" @update:value="cat = $event" />
        <NSelect :value="domain" :options="domainOptions" class="im-scene__select" @update:value="domain = $event" />
        <NCheckbox :checked="onlyPerm" @update:checked="onlyPerm = $event">只看有权限</NCheckbox>
        <span class="im-scene__count">共 {{ rows.length }} 个场景 · 已关注 {{ followedCount }} 个</span>
      </div>

      <NSpin :show="loading">
        <div v-if="rows.length" class="im-scene__grid">
          <NCard
            v-for="sc in rows"
            :key="sc.id"
            size="small"
            hoverable
            class="im-scene__card"
            :class="[{ 'im-scene__card--noperm': !sc.perm }]"
          >
            <div class="im-scene__head">
              <span class="im-scene__icon" :style="{ background: iconColor(sc) }">{{ sc.name.charAt(0) }}</span>
              <div class="im-scene__title">
                <h4>{{ sc.name }}</h4>
                <p>{{ sc.domain }} · {{ sc.cat }}类 · {{ sc.level }}</p>
              </div>
            </div>
            <div class="im-scene__stats">
              <span>
                访问
                <b>{{ fmtNum(sc.visits, 0) }}</b>
              </span>
              <span>
                应用
                <b>{{ sc.applies }}</b>
              </span>
              <span>
                收藏
                <b>{{ sc.favorites }}</b>
              </span>
            </div>
            <div class="im-scene__foot">
              <NButton
                v-if="sc.perm"
                size="small"
                :type="sc.followed ? 'primary' : 'default'"
                @click="toggleFollow(sc)"
              >
                {{ sc.followed ? '★ 已关注' : '☆ 关注' }}
              </NButton>
              <NTag v-else size="small" :bordered="false">无权限</NTag>
              <NButton text type="primary" size="small" @click="openDetail(sc)">场景详情 →</NButton>
            </div>
          </NCard>
        </div>
        <NEmpty v-else description="未找到匹配的场景" class="im-scene__empty" />
      </NSpin>
    </NCard>

    <SceneDetailDrawer :show="Boolean(activeId)" :scene="activeScene" @update:show="onDrawerShow" />
  </ImPage>
</template>

<style scoped>
.im-scene__toolbar {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.im-scene__search {
  width: 220px;
}

.im-scene__select {
  width: 160px;
}

.im-scene__count {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-scene__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  min-height: 180px;
}

.im-scene__card--noperm {
  opacity: 0.62;
}

.im-scene__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}

.im-scene__icon {
  display: flex;
  flex: 0 0 38px;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  border-radius: var(--app-radius, 8px);
}

.im-scene__title {
  min-width: 0;
}

.im-scene__title h4 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.im-scene__title p {
  margin: 2px 0 0;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-scene__stats {
  display: flex;
  flex-direction: row;
  gap: 14px;
  margin-top: 12px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-scene__stats b {
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-scene__foot {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgb(var(--base-text-color) / 0.09);
}

.im-scene__empty {
  padding: 40px 0;
}
</style>
