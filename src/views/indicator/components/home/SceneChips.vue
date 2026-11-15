<script setup lang="ts">
/**
 * 指标在线动态监测 — 首页主题场景入口
 * 依赖：../../data/service、../../constants
 * 被依赖：home.vue
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { Scene } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { DOMAIN_COLOR, TREND_COLOR } from '../../constants';

const props = defineProps<{ scenes: Scene[] }>();

const router = useRouter();
const message = useMessage();

const tab = ref('fav');
const showPicker = ref(false);
const picked = ref<string[]>([]);
const saving = ref(false);

const permitted = computed(() => props.scenes.filter(s => s.perm));
const followed = computed(() => permitted.value.filter(s => s.followed));
const recent = computed(() => permitted.value.slice(0, 4));

/** 20261115-chenweihua：页签移到卡片头部后，内容区按当前页签直接取对应列表 */
const visible = computed(() => (tab.value === 'fav' ? followed.value : recent.value));

const emptyText = computed(() => (tab.value === 'fav' ? '暂无关注主题' : '暂无可查看主题'));

function setTab(value: string | number) {
  tab.value = String(value);
}

function openScene(id: string) {
  router.push(`/indicator/scene?id=${id}`);
}

function openPicker() {
  picked.value = permitted.value.filter(s => s.followed).map(s => s.id);
  showPicker.value = true;
}

function setPicked(value: (string | number)[]) {
  picked.value = value.map(String);
}

function setShowPicker(value: boolean) {
  showPicker.value = value;
}

async function saveFollows() {
  saving.value = true;
  try {
    const changes = permitted.value.filter(s => s.followed !== picked.value.includes(s.id));
    await Promise.all(changes.map(s => DS.mutate('sceneFollow', { id: s.id, followed: picked.value.includes(s.id) })));
    message.success('关注主题已更新');
    showPicker.value = false;
  } catch (err) {
    message.error(err instanceof Error ? err.message : '保存关注失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NCard size="small" :bordered="false">
    <!-- 20261115-chenweihua：页签从内容区提到卡片头部，和「主题场景」标题同一行，减少纵向占用 -->
    <template #header>
      <div class="im-scene__head">
        <span class="im-scene__title">主题场景</span>
        <NTabs :value="tab" type="line" size="small" class="im-scene__tabs" @update:value="setTab">
          <!-- 只借用页签条，内容在下方单独渲染；20261115-chenweihua：标签文字必须走 #tab 插槽，仅传 tab 会渲染成空白 -->
          <NTabPane name="fav">
            <template #tab>我的关注</template>
          </NTabPane>
          <NTabPane name="recent">
            <template #tab>最近查看</template>
          </NTabPane>
        </NTabs>
      </div>
    </template>
    <template #header-extra>
      <NButton size="tiny" @click="openPicker">＋ 自定义</NButton>
    </template>

    <div class="im-scene__chips">
      <NButton v-for="s in visible" :key="s.id" size="small" secondary class="im-scene__chip" @click="openScene(s.id)">
        <template #icon>
          <span class="im-scene__badge" :style="{ background: DOMAIN_COLOR[s.domain] ?? TREND_COLOR.cum }">
            {{ s.name.slice(0, 1) }}
          </span>
        </template>
        {{ s.name }}
      </NButton>
      <NButton v-if="tab === 'fav'" size="small" dashed class="im-scene__chip im-scene__chip--add" @click="openPicker">
        ＋ 自定义关注
      </NButton>
      <NEmpty v-if="!visible.length" :description="emptyText" class="im-scene__empty" />
    </div>

    <NModal
      :show="showPicker"
      preset="card"
      title="自定义关注主题"
      class="im-scene__modal"
      @update:show="setShowPicker"
    >
      <NCheckboxGroup :value="picked" @update:value="setPicked">
        <NSpace vertical>
          <NCheckbox v-for="s in permitted" :key="s.id" :value="s.id">
            <b>{{ s.name }}</b>
            <span class="im-scene__sub">{{ s.domain }} · {{ s.level }}</span>
          </NCheckbox>
        </NSpace>
      </NCheckboxGroup>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="setShowPicker(false)">取消</NButton>
          <NButton type="primary" :loading="saving" @click="saveFollows">保存关注</NButton>
        </NSpace>
      </template>
    </NModal>
  </NCard>
</template>

<style scoped>
.im-scene__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.im-scene__title {
  flex: none;
}

.im-scene__tabs {
  flex: 1 1 auto;
  min-width: 0;
}

/* 20261115-chenweihua：非 animated 时页签面板是 .n-tabs 的直接子节点（.n-tab-pane，带 8px 上内边距），
   只隐藏 .n-tabs-pane-wrapper 无效，空面板会把页签文字顶高，这里直接隐藏面板本身 */
.im-scene__tabs :deep(.n-tab-pane) {
  display: none;
}

.im-scene__chips {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 76px;
}

/* 双类选择器压过 Naive 的 .n-button 单类规则，避免运行时注入顺序决定胜负 */
.im-scene__chips .im-scene__chip {
  height: auto;
  padding: 5px 12px 5px 6px;
  font-size: 12px;
  border-radius: var(--app-radius, 8px);
}

.im-scene__chips .im-scene__chip--add {
  padding: 5px 12px;
}

.im-scene__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  font-size: 11px;
  color: #fff;
  border-radius: 6px;
}

.im-scene__empty {
  width: 100%;
}

.im-scene__sub {
  margin-left: 8px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-scene__modal {
  width: 460px;
}
</style>
