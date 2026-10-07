<!--
  2026-10-06 chenweihua
  BanShiTongConfigBlock — 办事通设置块
  对齐 design/BanShiTongConfig.vue（1154 行）全部配置面，按极简原则重构：
    1) 区块数据驱动（主题分类/高频事项/集成办共用一套字段渲染，零重复）；
    2) 所有颜色统一 color picker + 文本双绑定；
    3) 配置即提交，渲染层即时生效；无本地中间态，杜绝回显漂移。
  契约键与 studio 渲染层 useBanShiTong.ts 完全一致（顶层扁平结构）。
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import type { BanShiTongConfig, BanShiTongHeroBackground, SectionColors } from '../../biz/banShiTong/useBanShiTong';
import { BST_HERO_PRESETS, BST_MOCK_APPS, banShiTongDefaults } from '../../biz/banShiTong/useBanShiTong';
import './config-block.css';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

/** 配置对象（缺省回退默认值，保证渲染层 merge 前后一致） */
const cfg = computed(() => props.config as Partial<BanShiTongConfig>);
const val = <K extends keyof BanShiTongConfig>(key: K): BanShiTongConfig[K] =>
  cfg.value[key] ?? banShiTongDefaults[key];

/** 顶层字段提交 */
function commit(key: string, value: unknown) {
  emit('commit', { [key]: value });
}

/** 区块通用字段（tag/title/intro + 三色 + 应用多选），三个区块同构复用 */
const SECTIONS: Array<{ key: 'themeCategory' | 'hotMatters' | 'integrated'; label: string }> = [
  { key: 'themeCategory', label: '主题分类' },
  { key: 'hotMatters', label: '高频事项' },
  { key: 'integrated', label: '集成办' }
];

const section = (key: 'themeCategory' | 'hotMatters' | 'integrated') => ({
  ...banShiTongDefaults[key],
  ...(cfg.value[key] || {})
});

function commitSection(key: 'themeCategory' | 'hotMatters' | 'integrated', patch: Partial<SectionColors>) {
  emit('commit', { [key]: { ...section(key), ...patch } });
}

/** 首屏背景（类型/预设/自定义五色/图片） */
const hero = computed<
  BanShiTongHeroBackground & { customColors: NonNullable<BanShiTongHeroBackground['customColors']> }
>(() => ({
  ...banShiTongDefaults.heroBackground,
  ...(cfg.value.heroBackground || {}),
  customColors: {
    ...banShiTongDefaults.heroBackground.customColors,
    ...(cfg.value.heroBackground?.customColors || {})
  }
}));

const HeroKeys: Array<{
  key: 'radialTop' | 'radialBottom' | 'linearStart' | 'linearMid' | 'linearEnd';
  label: string;
}> = [
  { key: 'radialTop', label: '右上光晕' },
  { key: 'radialBottom', label: '左下光晕' },
  { key: 'linearStart', label: '主色起点' },
  { key: 'linearMid', label: '主色中点' },
  { key: 'linearEnd', label: '主色终点' }
];

function commitHero(patch: Partial<BanShiTongHeroBackground>) {
  emit('commit', { heroBackground: { ...hero.value, ...patch } });
}

function pickPreset(id: string) {
  commitHero({ type: 'preset', presetId: id });
}

/** 动态统计（可增删，id 用时间戳保证唯一） */
function addStat() {
  const list = val('dynamicStats');
  emit('commit', {
    dynamicStats: [...list, { id: `${Date.now()}`, name: '新动态数据', apiUrl: '', fallbackValue: '—' }]
  });
}

function removeStat(idx: number) {
  const list = val('dynamicStats');
  if (list.length <= 1) return;
  emit('commit', { dynamicStats: list.filter((_, i) => i !== idx) });
}

function patchStat(idx: number, field: 'name' | 'apiUrl' | 'fallbackValue', value: string) {
  const list = val('dynamicStats');
  emit('commit', { dynamicStats: list.map((s, i) => (i === idx ? { ...s, [field]: value } : s)) });
}

/* ---------- 页脚 ---------- */
const FOOTER = banShiTongDefaults.footer;
const footer = computed(() => ({ ...FOOTER, ...(cfg.value.footer || {}) }));

function patchFooterKey(key: string, value: unknown) {
  emit('commit', { footer: { ...footer.value, [key]: value } });
}

function patchFooterQuickLink(idx: number, field: string, value: string) {
  const list = footer.value.quickLinks;
  emit('commit', {
    footer: { ...footer.value, quickLinks: list.map((l, i) => (i === idx ? { ...l, [field]: value } : l)) }
  });
}

function patchFooterSupportLink(idx: number, field: string, value: string) {
  const list = footer.value.supportLinks;
  emit('commit', {
    footer: { ...footer.value, supportLinks: list.map((l, i) => (i === idx ? { ...l, [field]: value } : l)) }
  });
}

function addFooterLink(kind: 'quick' | 'support') {
  const listKey = kind === 'quick' ? 'quickLinks' : 'supportLinks';
  const next = {
    quick: { label: '新快捷入口', anchor: '' },
    support: { label: '新支持链接', url: '' }
  }[kind];
  emit('commit', {
    footer: {
      ...footer.value,
      [listKey]: [...footer.value[listKey], { ...next, id: `${Date.now()}` }]
    }
  });
}

function removeFooterLink(kind: 'quick' | 'support', idx: number) {
  const listKey = kind === 'quick' ? 'quickLinks' : 'supportLinks';
  const list = footer.value[listKey];
  if (list.length <= 1) return;
  emit('commit', {
    footer: { ...footer.value, [listKey]: list.filter((_, i) => i !== idx) }
  });
}

/* ---------- 上传（Logo / 背景图，走公共附件服务，与 design 同后端） ---------- */
const logoInputRef = ref<HTMLInputElement | null>(null);
const bgInputRef = ref<HTMLInputElement | null>(null);
const busy = ref(false);

async function uploadAsset(file: File): Promise<string> {
  const { uploadFile } = await import('@/service/api/system/personal-setting');
  const { resolveImStaticUrl } = await import('@/views/_business/im/im/utils/media-url');
  const uploaded = await uploadFile(file, 'common');
  const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  const href = info && typeof info === 'object' ? (info as { fileHref?: string }).fileHref : '';
  if (!href) throw new Error('上传未返回文件路径');
  return resolveImStaticUrl(href) || href;
}

async function onLogoFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  busy.value = true;
  try {
    commit('logoUrl', await uploadAsset(file));
  } catch (e) {
    // eslint-disable-next-line no-console -- 配置面板文件上传失败需输出调试信息
    console.error('[BanShiTong] Logo 上传失败', e);
  } finally {
    busy.value = false;
  }
}

async function onBgFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  busy.value = true;
  try {
    commitHero({ type: 'image', imageUrl: await uploadAsset(file) });
  } catch (e) {
    // eslint-disable-next-line no-console -- 配置面板文件上传失败需输出调试信息
    console.error('[BanShiTong] 背景图上传失败', e);
  } finally {
    busy.value = false;
  }
}

/** 是否显示双臂表单类控件（标签 + 颜色） */
</script>

<template>
  <div class="bst-config">
    <!-- ============ 品牌 / 首屏 ============ -->
    <div class="bst-section">品牌 / 首屏</div>
    <div class="bcfg-field">
      <label class="bcfg-label">Logo</label>
      <div class="bcfg-row">
        <img v-if="val('logoUrl')" class="bst-logo" :src="val('logoUrl')" alt="" />
        <button type="button" class="bcfg-list-add bcfg-refresh" :disabled="busy" @click="logoInputRef?.click()">
          {{ busy ? '上传中' : '上传' }}
        </button>
        <button v-if="val('logoUrl')" type="button" class="bcfg-list-action" @click="commit('logoUrl', '')">
          清除
        </button>
        <input ref="logoInputRef" type="file" accept="image/*" hidden @change="onLogoFile" />
      </div>
    </div>

    <div class="bcfg-field">
      <label class="bcfg-label">系统名称</label>
      <input
        type="text"
        class="bcfg-input"
        maxlength="20"
        :value="val('systemName')"
        @change="commit('systemName', ($event.target as HTMLInputElement).value)"
      />
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">平台名称</label>
      <input
        type="text"
        class="bcfg-input"
        maxlength="40"
        :value="val('platformName')"
        @change="commit('platformName', ($event.target as HTMLInputElement).value)"
      />
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">平台标语</label>
      <div class="bcfg-row">
        <input
          type="text"
          class="bcfg-input"
          maxlength="40"
          :value="val('slogan')"
          @change="commit('slogan', ($event.target as HTMLInputElement).value)"
        />
        <span class="bcfg-color">
          <input
            type="color"
            :value="val('sloganColor')"
            @input="commit('sloganColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
      </div>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">平台介绍</label>
      <textarea
        class="bst-textarea"
        rows="2"
        maxlength="200"
        :value="val('intro')"
        @change="commit('intro', ($event.target as HTMLTextAreaElement).value)"
      />
      <span class="bcfg-color">
        <input
          type="color"
          :value="val('introColor')"
          @input="commit('introColor', ($event.target as HTMLInputElement).value)"
        />
      </span>
    </div>

    <!-- ---------- 首屏背景 ---------- -->
    <div class="bcfg-field">
      <label class="bcfg-label">背景类型</label>
      <div class="bcfg-radio-group">
        <label
          v-for="opt in [
            { value: 'preset', label: '预设色' },
            { value: 'color', label: '自定义渐变' },
            { value: 'image', label: '背景图' }
          ]"
          :key="opt.value"
          class="bcfg-radio"
          :class="{ 'is-active': hero.type === opt.value }"
        >
          <input
            type="radio"
            :value="opt.value"
            :checked="hero.type === opt.value"
            @change="commitHero({ type: opt.value as any })"
          />
          <span>{{ opt.label }}</span>
        </label>
      </div>
    </div>

    <template v-if="hero.type === 'preset'">
      <div class="bcfg-field">
        <label class="bcfg-label">预设色</label>
        <div class="bst-presets">
          <button
            v-for="p in BST_HERO_PRESETS"
            :key="p.id"
            type="button"
            class="bst-preset"
            :class="{ 'is-active': hero.presetId === p.id }"
            :title="p.label"
            :style="{ background: p.swatch }"
            @click="pickPreset(p.id)"
          >
            <span>{{ p.label }}</span>
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="hero.type === 'color'">
      <div v-for="c in HeroKeys" :key="c.key" class="bcfg-field">
        <label class="bcfg-label">{{ c.label }}</label>
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            :value="hero.customColors[c.key]"
            @change="
              commitHero({ customColors: { ...hero.customColors, [c.key]: ($event.target as HTMLInputElement).value } })
            "
          />
          <span class="bcfg-color">
            <input
              type="color"
              :value="hero.customColors[c.key]"
              @input="
                commitHero({
                  customColors: { ...hero.customColors, [c.key]: ($event.target as HTMLInputElement).value }
                })
              "
            />
          </span>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="bcfg-field">
        <label class="bcfg-label">背景图</label>
        <div class="bcfg-row">
          <button type="button" class="bcfg-list-add bcfg-refresh" :disabled="busy" @click="bgInputRef?.click()">
            {{ busy ? '上传中' : '上传' }}
          </button>
          <button
            v-if="hero.imageUrl"
            type="button"
            class="bcfg-list-action"
            @click="commitHero({ type: 'preset', presetId: 'blue', imageUrl: '' })"
          >
            清除
          </button>
          <input ref="bgInputRef" type="file" accept="image/*" hidden @change="onBgFile" />
        </div>
        <img v-if="hero.imageUrl" class="bst-bg-preview" :src="hero.imageUrl" alt="" />
      </div>
    </template>

    <!-- ---------- 首屏搜索 / 热门标签 ---------- -->
    <div class="bcfg-field">
      <label class="bcfg-label">搜索提示</label>
      <div class="bcfg-row">
        <input
          type="text"
          class="bcfg-input"
          maxlength="60"
          :value="val('searchPlaceholder')"
          @change="commit('searchPlaceholder', ($event.target as HTMLInputElement).value)"
        />
        <span class="bcfg-color">
          <input
            type="color"
            :value="val('searchPlaceholderColor')"
            @input="commit('searchPlaceholderColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
      </div>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">搜索字色</label>
      <span class="bcfg-color">
        <input
          type="color"
          :value="val('searchInputColor')"
          @input="commit('searchInputColor', ($event.target as HTMLInputElement).value)"
        />
      </span>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">热门前缀</label>
      <div class="bcfg-row">
        <input
          type="text"
          class="bcfg-input"
          maxlength="10"
          :value="val('hotTagsLabel')"
          @change="commit('hotTagsLabel', ($event.target as HTMLInputElement).value)"
        />
        <span class="bcfg-color">
          <input
            type="color"
            :value="val('hotTagsLabelColor')"
            @input="commit('hotTagsLabelColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
      </div>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">标签字色</label>
      <span class="bcfg-color">
        <input
          type="color"
          :value="val('hotTagColor')"
          @input="commit('hotTagColor', ($event.target as HTMLInputElement).value)"
        />
      </span>
    </div>

    <!-- ============ 热门应用 ============ -->
    <div class="bst-section">热门应用</div>
    <div class="bcfg-field">
      <label class="bcfg-label">展示方式</label>
      <div class="bcfg-radio-group">
        <label
          v-for="opt in [
            { value: 'recent', label: '最近使用' },
            { value: 'specified', label: '指定应用' }
          ]"
          :key="opt.value"
          class="bcfg-radio"
          :class="{ 'is-active': val('hotAppsMode') === opt.value }"
        >
          <input
            type="radio"
            :value="opt.value"
            :checked="val('hotAppsMode') === opt.value"
            @change="commit('hotAppsMode', opt.value)"
          />
          <span>{{ opt.label }}</span>
        </label>
      </div>
    </div>
    <div v-if="val('hotAppsMode') === 'specified'" class="bcfg-field">
      <label class="bcfg-label">应用选择</label>
      <div class="bcfg-check-group">
        <label v-for="app in BST_MOCK_APPS" :key="app.id" class="bcfg-check">
          <input
            type="checkbox"
            :checked="val('hotAppIds').includes(app.id)"
            @change="
              (ev: Event) => {
                const checked = (ev.target as HTMLInputElement).checked;
                const next = checked ? [...val('hotAppIds'), app.id] : val('hotAppIds').filter(id => id !== app.id);
                commit('hotAppIds', next);
              }
            "
          />
          <span>{{ app.name }}</span>
        </label>
      </div>
    </div>
    <p class="bcfg-hint">最近使用模式：画布显示模拟热门标签；指定应用时多选生效。</p>

    <!-- ============ 内容区背景 ============ -->
    <div class="bst-section">内容区背景</div>
    <div class="bcfg-field">
      <label class="bcfg-label">统一底色</label>
      <div class="bcfg-row">
        <input
          type="text"
          class="bcfg-input"
          :value="val('contentBackground')"
          @change="commit('contentBackground', ($event.target as HTMLInputElement).value)"
        />
        <span class="bcfg-color">
          <input
            type="color"
            :value="val('contentBackground')"
            @input="commit('contentBackground', ($event.target as HTMLInputElement).value)"
          />
        </span>
      </div>
      <p class="bcfg-hint">统计条、主题/高频/集成办等区块共用此底色</p>
    </div>

    <!-- ============ 三大区块（主题分类 / 高频事项 / 集成办，同构渲染） ============ -->
    <div v-for="sec in SECTIONS" :key="sec.key" class="bst-section-group">
      <div class="bst-section">
        {{ sec.label }}
        <template v-if="sec.key === 'hotMatters'">
          <span class="bst-section-ext">
            <input
              type="text"
              class="bcfg-input bst-inline-input"
              maxlength="20"
              :value="val('hotMattersMoreText')"
              placeholder="查看全部文案"
              @change="commit('hotMattersMoreText', ($event.target as HTMLInputElement).value)"
            />
            <span class="bcfg-color">
              <input
                type="color"
                :value="val('hotMattersMoreColor')"
                @input="commit('hotMattersMoreColor', ($event.target as HTMLInputElement).value)"
              />
            </span>
            <input
              type="text"
              class="bcfg-input bst-inline-input"
              :value="val('hotMattersMoreUrl')"
              placeholder="查看全部 URL（空则演示提示）"
              @change="commit('hotMattersMoreUrl', ($event.target as HTMLInputElement).value)"
            />
          </span>
        </template>
      </div>
      <div class="bcfg-field">
        <label class="bcfg-label">标签</label>
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            maxlength="20"
            :value="section(sec.key).tag"
            @change="commitSection(sec.key, { tag: ($event.target as HTMLInputElement).value })"
          />
          <span class="bcfg-color">
            <input
              type="color"
              :value="section(sec.key).tagColor"
              @input="commitSection(sec.key, { tagColor: ($event.target as HTMLInputElement).value })"
            />
          </span>
        </div>
      </div>
      <div class="bcfg-field">
        <label class="bcfg-label">标题</label>
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            maxlength="40"
            :value="section(sec.key).title"
            @change="commitSection(sec.key, { title: ($event.target as HTMLInputElement).value })"
          />
          <span class="bcfg-color">
            <input
              type="color"
              :value="section(sec.key).titleColor"
              @input="commitSection(sec.key, { titleColor: ($event.target as HTMLInputElement).value })"
            />
          </span>
        </div>
      </div>
      <div class="bcfg-field">
        <label class="bcfg-label">介绍</label>
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            maxlength="120"
            :value="section(sec.key).intro"
            @change="commitSection(sec.key, { intro: ($event.target as HTMLInputElement).value })"
          />
          <span class="bcfg-color">
            <input
              type="color"
              :value="section(sec.key).introColor"
              @input="commitSection(sec.key, { introColor: ($event.target as HTMLInputElement).value })"
            />
          </span>
        </div>
      </div>
      <div class="bcfg-field">
        <label class="bcfg-label">应用多选（可留空，空 = 全量）</label>
        <div class="bcfg-check-group">
          <label v-for="app in BST_MOCK_APPS" :key="app.id" class="bcfg-check">
            <input
              type="checkbox"
              :checked="section(sec.key).appIds.includes(app.id)"
              @change="
                (ev: Event) => {
                  const checked = (ev.target as HTMLInputElement).checked;
                  const next = checked
                    ? [...section(sec.key).appIds, app.id]
                    : section(sec.key).appIds.filter(id => id !== app.id);
                  commitSection(sec.key, { appIds: next });
                }
              "
            />
            <span>{{ app.name }}</span>
          </label>
        </div>
      </div>
    </div>

    <!-- ============ 办件进度查询 ============ -->
    <div class="bst-section">办件进度查询</div>
    <div class="bcfg-field">
      <label class="bcfg-label">查询文案</label>
      <div class="bcfg-row">
        <input
          type="text"
          class="bcfg-input"
          maxlength="30"
          :value="val('progressQueryLabel')"
          @change="commit('progressQueryLabel', ($event.target as HTMLInputElement).value)"
        />
        <span class="bcfg-color">
          <input
            type="color"
            :value="val('progressQueryLabelColor')"
            @input="commit('progressQueryLabelColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
      </div>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">提示文字</label>
      <div class="bcfg-row">
        <input
          type="text"
          class="bcfg-input"
          maxlength="60"
          :value="val('progressQueryPlaceholder')"
          @change="commit('progressQueryPlaceholder', ($event.target as HTMLInputElement).value)"
        />
        <span class="bcfg-color">
          <input
            type="color"
            :value="val('progressQueryPlaceholderColor')"
            @input="commit('progressQueryPlaceholderColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
      </div>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">按钮文案</label>
      <input
        type="text"
        class="bcfg-input"
        maxlength="20"
        :value="val('progressQueryButtonText')"
        @change="commit('progressQueryButtonText', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- ============ 动态数据 ============ -->
    <div class="bst-section">
      动态数据
      <button type="button" class="bcfg-list-add bcfg-refresh" @click="addStat">增加</button>
    </div>
    <p class="bcfg-hint">每项：名称 + 数据来源接口；接口空则显示备用值</p>
    <div v-for="(stat, idx) in val('dynamicStats')" :key="stat.id" class="bst-stat">
      <div class="bcfg-row">
        <span class="bst-stat-idx">数据 {{ idx + 1 }}</span>
        <button
          type="button"
          class="bcfg-list-action"
          :disabled="val('dynamicStats').length <= 1"
          @click="removeStat(idx)"
        >
          删
        </button>
      </div>
      <div class="bcfg-field bcfg-field--tight">
        <label class="bcfg-label">名称</label>
        <input
          type="text"
          class="bcfg-input"
          maxlength="20"
          :value="stat.name"
          @change="patchStat(idx, 'name', ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="bcfg-field bcfg-field--tight">
        <label class="bcfg-label">数据接口</label>
        <input
          type="text"
          class="bcfg-input"
          placeholder="https://..."
          :value="stat.apiUrl"
          @change="patchStat(idx, 'apiUrl', ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="bcfg-field bcfg-field--tight">
        <label class="bcfg-label">备用值</label>
        <input
          type="text"
          class="bcfg-input"
          maxlength="20"
          :value="stat.fallbackValue"
          @change="patchStat(idx, 'fallbackValue', ($event.target as HTMLInputElement).value)"
        />
      </div>
    </div>

    <!-- ============ 页脚 / 热线 ============ -->
    <div class="bst-section">页脚 / 热线</div>
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input
          type="checkbox"
          :checked="val('showFooter')"
          @change="commit('showFooter', ($event.target as HTMLInputElement).checked)"
        />
        <span>显示底部</span>
      </label>
    </div>
    <div v-if="val('showFooter')" class="bst-footer">
      <div class="bcfg-field bcfg-field--tight">
        <label class="bcfg-label">背景色</label>
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            :value="footer.background"
            @change="patchFooterKey('background', ($event.target as HTMLInputElement).value)"
          />
          <span class="bcfg-color">
            <input
              type="color"
              :value="footer.background"
              @input="patchFooterKey('background', ($event.target as HTMLInputElement).value)"
            />
          </span>
        </div>
      </div>
      <div class="bcfg-row">
        <span class="bcfg-color">
          <label class="bcfg-hint">品牌</label>
          <input
            type="color"
            :value="footer.brandColor"
            @input="patchFooterKey('brandColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
        <span class="bcfg-color">
          <label class="bcfg-hint">栏目标题</label>
          <input
            type="color"
            :value="footer.colTitleColor"
            @input="patchFooterKey('colTitleColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
        <span class="bcfg-color">
          <label class="bcfg-hint">链接</label>
          <input
            type="color"
            :value="footer.linkColor"
            @input="patchFooterKey('linkColor', ($event.target as HTMLInputElement).value)"
          />
        </span>
      </div>
      <div class="bcfg-field bcfg-field--tight">
        <label class="bcfg-label">介绍文案</label>
        <input
          type="text"
          class="bcfg-input"
          maxlength="120"
          :value="footer.desc"
          @change="patchFooterKey('desc', ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="bcfg-row">
        <input
          type="text"
          class="bcfg-input"
          maxlength="20"
          placeholder="快捷入口标题"
          :value="footer.quickTitle"
          @change="patchFooterKey('quickTitle', ($event.target as HTMLInputElement).value)"
        />
        <input
          type="text"
          class="bcfg-input"
          maxlength="20"
          placeholder="支持标题"
          :value="footer.supportTitle"
          @change="patchFooterKey('supportTitle', ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="bcfg-field bcfg-field--tight">
        <label class="bcfg-label">热线说明</label>
        <input
          type="text"
          class="bcfg-input"
          maxlength="40"
          :value="footer.hotlineLabel"
          @change="patchFooterKey('hotlineLabel', ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="bcfg-field bcfg-field--tight">
        <label class="bcfg-label">热线号码</label>
        <input
          type="text"
          class="bcfg-input"
          maxlength="30"
          :value="footer.hotlineNumber"
          @change="patchFooterKey('hotlineNumber', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <!-- 快捷入口链接 -->
      <p class="bcfg-hint">快捷入口链接（文案 / 锚点或 URL）</p>
      <div v-for="(link, idx) in footer.quickLinks" :key="link.id" class="bcfg-list">
        <div class="bcfg-list-item">
          <input
            type="text"
            class="bcfg-input"
            maxlength="20"
            placeholder="文案"
            :value="link.label"
            @change="patchFooterQuickLink(idx, 'label', ($event.target as HTMLInputElement).value)"
          />
          <select
            class="bcfg-select"
            :value="link.anchor"
            @change="patchFooterQuickLink(idx, 'anchor', ($event.target as HTMLSelectElement).value)"
          >
            <option value="">页内跳转</option>
            <option value="hot">高频事项</option>
            <option value="things">集成办</option>
            <option value="track">进度查询</option>
          </select>
          <button
            type="button"
            class="bcfg-list-action"
            :disabled="footer.quickLinks.length <= 1"
            @click="removeFooterLink('quick', idx)"
          >
            删
          </button>
        </div>
      </div>
      <button type="button" class="bcfg-list-add" @click="addFooterLink('quick')">增加快捷入口</button>

      <!-- 支持区链接 -->
      <p class="bcfg-hint">支持区链接（文案 + 外链）</p>
      <div v-for="(link, idx) in footer.supportLinks" :key="link.id" class="bcfg-list">
        <div class="bcfg-list-item">
          <input
            type="text"
            class="bcfg-input"
            maxlength="20"
            placeholder="文案"
            :value="link.label"
            @change="patchFooterSupportLink(idx, 'label', ($event.target as HTMLInputElement).value)"
          />
          <input
            type="text"
            class="bcfg-input"
            placeholder="URL（空则演示提示）"
            :value="link.url"
            @change="patchFooterSupportLink(idx, 'url', ($event.target as HTMLInputElement).value)"
          />
          <button
            type="button"
            class="bcfg-list-action"
            :disabled="footer.supportLinks.length <= 1"
            @click="removeFooterLink('support', idx)"
          >
            删
          </button>
        </div>
      </div>
      <button type="button" class="bcfg-list-add" @click="addFooterLink('support')">增加支持链接</button>
    </div>
  </div>
</template>

<style scoped>
.bst-config {
  padding: 4px 0 12px;
}

.bst-section {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin: 14px 0 8px;
}
.bst-section:first-child {
  margin-top: 0;
}
.bst-section-ext {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 400;
}
.bst-inline-input {
  width: 120px;
  height: 26px;
  margin-top: 0;
  padding: 0 6px;
  font-size: 12px;
}

.bst-logo {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  object-fit: contain;
  border: 1px solid #e5e7eb;
}
.bst-bg-preview {
  display: block;
  width: 100%;
  max-height: 120px;
  margin-top: 8px;
  border-radius: 6px;
  object-fit: cover;
  border: 1px solid #e5e7eb;
}

.bst-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}
.bst-preset {
  width: 64px;
  height: 40px;
  border: 2px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  overflow: hidden;
  padding: 0;
}
.bst-preset.is-active {
  border-color: #3b82f6;
}
.bst-preset span {
  display: block;
  width: 100%;
  height: 100%;
  line-height: 36px;
  font-size: 12px;
  text-align: center;
  color: #fff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
}

.bst-textarea {
  width: 100%;
  padding: 6px 8px;
  font-size: 13px;
  color: #1f2937;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  outline: none;
  box-sizing: border-box;
  resize: vertical;
  margin-bottom: 6px;
}
.bst-textarea:focus {
  border-color: #3b82f6;
}

.bst-stat {
  padding: 8px;
  margin-bottom: 8px;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 6px;
}
.bst-stat-idx {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
}
.bcfg-field--tight {
  margin-bottom: 8px;
}
.bcfg-field--tight .bcfg-input {
  margin-top: 4px;
}

.bst-footer .bcfg-hint {
  margin: 10px 0 2px;
}
</style>
