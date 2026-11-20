<!--
  20261008-chenweihua
  BanShiTongConfigBlock — 办事通设置块
  对齐 design/BanShiTongConfig.vue（1154 行）全部配置面，按极简原则重构：
    1) 区块数据驱动（主题分类/高频事项/集成办共用一套字段渲染，零重复）；
    2) 所有颜色统一 color picker + 文本双绑定；
    3) 配置即提交，渲染层即时生效；无本地中间态，杜绝回显漂移。
  契约键与 studio 渲染层 useBanShiTong.ts 完全一致（顶层扁平结构）。
  布局：config-row 行式（label 左 70px 右对齐），控件全部替换为 naive-ui
    （NRadioGroup/NRadio/NCheckbox/NColorPicker/NInput/NSelect/NButton）。
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { NButton, NCheckbox, NColorPicker, NInput, NRadio, NRadioGroup, NSelect } from 'naive-ui';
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

/** 20261009-chenweihua：对齐 design businessContainer.config.ts #hex → rgba（非法回退白） */
function hexToRgba(hex: string | undefined, alpha: number): string | null {
  const normalizedAlpha = Math.max(0, Math.min(1, alpha));
  const raw = String(hex ?? '')
    .trim()
    .replace(/^#+/, '');
  let r = 255;
  let g = 255;
  let b = 255;
  let valid = false;
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    r = Number.parseInt(raw[0] + raw[0], 16);
    g = Number.parseInt(raw[1] + raw[1], 16);
    b = Number.parseInt(raw[2] + raw[2], 16);
    valid = true;
  } else if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    r = Number.parseInt(raw.slice(0, 2), 16);
    g = Number.parseInt(raw.slice(2, 4), 16);
    b = Number.parseInt(raw.slice(4, 6), 16);
    valid = true;
  }
  if (!valid) {
    return null;
  }
  return `rgba(${r}, ${g}, ${b}, ${normalizedAlpha})`;
}

/** 20261009-chenweihua：对齐 design buildBanShiTongCustomHeroBgCss，五色按固定结构合成渐变（与政务蓝预设同公式） */
const heroPreviewCss = computed(() => {
  const c = hero.value.customColors;
  const top = hexToRgba(c.radialTop, 0.34) ?? hexToRgba('#7c60ff', 0.34);
  const bottom = hexToRgba(c.radialBottom, 0.14) ?? hexToRgba('#e0a84c', 0.14);
  return [
    `radial-gradient(900px 520px at 82% -10%, ${top}, transparent 62%)`,
    `radial-gradient(760px 460px at 8% 118%, ${bottom}, transparent 60%)`,
    `linear-gradient(168deg, ${c.linearStart || '#007eff'} 0%, ${c.linearMid || '#004aff'} 55%, ${c.linearEnd || '#0066ff'} 100%)`
  ].join(', ');
});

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
    quick: { label: '新快捷入口', anchor: 'hot', url: '' },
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
</script>

<template>
  <div class="bst-config">
    <!-- ============ 品牌 / 首屏 ============ -->
    <div class="bst-section">品牌 / 首屏</div>
    <div class="bst-fields">
      <div class="config-row">
        <span class="config-label">Logo：</span>
        <img v-if="val('logoUrl')" class="bst-logo" :src="val('logoUrl')" alt="" />
        <input ref="logoInputRef" type="file" accept="image/*" hidden @change="onLogoFile" />
        <NButton size="small" :loading="busy" @click="logoInputRef?.click()">{{ busy ? '上传中' : '上传' }}</NButton>
        <NButton v-if="val('logoUrl')" size="small" text type="error" @click="commit('logoUrl', '')">清除</NButton>
      </div>
      <div class="config-row">
        <span class="config-label">系统名称：</span>
        <NInput
          :value="val('systemName')"
          size="small"
          maxlength="20"
          class="flex-1"
          @update:value="v => commit('systemName', v)"
        />
      </div>
      <div class="config-row">
        <span class="config-label">平台名称：</span>
        <NInput
          :value="val('platformName')"
          size="small"
          maxlength="40"
          class="flex-1"
          @update:value="v => commit('platformName', v)"
        />
      </div>
      <div class="config-row">
        <span class="config-label">平台标语：</span>
        <NInput
          :value="val('slogan')"
          size="small"
          maxlength="40"
          class="flex-1"
          @update:value="v => commit('slogan', v)"
        />
        <NColorPicker
          :value="val('sloganColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('sloganColor', v)"
        />
      </div>
      <div class="config-row wide">
        <span class="config-label">平台介绍：</span>
        <NInput
          :value="val('intro')"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 4 }"
          maxlength="200"
          class="flex-1"
          @update:value="v => commit('intro', v)"
        />
        <NColorPicker
          :value="val('introColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('introColor', v)"
        />
      </div>

      <!-- 首屏背景 -->
      <div class="config-row wide">
        <span class="config-label">背景类型：</span>
        <NRadioGroup :value="hero.type" @update:value="v => commitHero({ type: v as any })">
          <NRadio value="preset">预设色</NRadio>
          <NRadio value="color">自定义渐变</NRadio>
          <NRadio value="image">背景图</NRadio>
        </NRadioGroup>
      </div>
      <div v-if="hero.type === 'preset'" class="config-row wide">
        <span class="config-label">预设色：</span>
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
      <template v-else-if="hero.type === 'color'">
        <div v-for="c in HeroKeys" :key="c.key" class="config-row">
          <span class="config-label">{{ c.label }}：</span>
          <NColorPicker
            :value="hero.customColors[c.key]"
            size="small"
            :show-alpha="false"
            @update:value="v => v && commitHero({ customColors: { ...hero.customColors, [c.key]: v } })"
          />
          <NInput
            :value="hero.customColors[c.key]"
            size="small"
            class="flex-1"
            @update:value="v => commitHero({ customColors: { ...hero.customColors, [c.key]: v } })"
          />
        </div>
        <div class="config-row wide">
          <span class="config-label">预览：</span>
          <div class="bst-custom-preview" :style="{ background: heroPreviewCss }" />
        </div>
        <div class="config-row wide">
          <span class="config-label"></span>
          <span class="bst-hint">
            五色按固定结构合成：radial(右上) + radial(左下) + linear(168deg 起/中/终)，与政务蓝预设同公式
          </span>
        </div>
      </template>
      <template v-else>
        <div class="config-row wide">
          <span class="config-label">背景图：</span>
          <input ref="bgInputRef" type="file" accept="image/*" hidden @change="onBgFile" />
          <NButton size="small" :loading="busy" @click="bgInputRef?.click()">{{ busy ? '上传中' : '上传' }}</NButton>
          <NButton
            v-if="hero.imageUrl"
            size="small"
            text
            type="error"
            @click="commitHero({ type: 'preset', presetId: 'blue', imageUrl: '' })"
          >
            清除
          </NButton>
        </div>
        <img v-if="hero.imageUrl" class="bst-bg-preview" :src="hero.imageUrl" alt="" />
      </template>

      <!-- 首屏搜索 / 热门标签 -->
      <div class="config-row">
        <span class="config-label">搜索提示：</span>
        <NInput
          :value="val('searchPlaceholder')"
          size="small"
          maxlength="60"
          class="flex-1"
          @update:value="v => commit('searchPlaceholder', v)"
        />
        <NColorPicker
          :value="val('searchPlaceholderColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('searchPlaceholderColor', v)"
        />
      </div>
      <div class="config-row">
        <span class="config-label">搜索字色：</span>
        <NColorPicker
          :value="val('searchInputColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('searchInputColor', v)"
        />
      </div>
      <div class="config-row">
        <span class="config-label">热门前缀：</span>
        <NInput
          :value="val('hotTagsLabel')"
          size="small"
          maxlength="10"
          class="flex-1"
          @update:value="v => commit('hotTagsLabel', v)"
        />
        <NColorPicker
          :value="val('hotTagsLabelColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('hotTagsLabelColor', v)"
        />
      </div>
      <div class="config-row">
        <span class="config-label">标签字色：</span>
        <NColorPicker
          :value="val('hotTagColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('hotTagColor', v)"
        />
      </div>
    </div>

    <!-- ============ 热门应用 ============ -->
    <div class="bst-section">热门应用</div>
    <div class="bst-fields">
      <div class="config-row">
        <span class="config-label">展示方式：</span>
        <NRadioGroup :value="val('hotAppsMode')" @update:value="v => commit('hotAppsMode', v)">
          <NRadio value="recent">最近使用</NRadio>
          <NRadio value="specified">指定应用</NRadio>
        </NRadioGroup>
      </div>
      <div v-if="val('hotAppsMode') === 'specified'" class="config-row wide">
        <span class="config-label">应用选择：</span>
        <div class="bst-check-group">
          <NCheckbox
            v-for="app in BST_MOCK_APPS"
            :key="app.id"
            :checked="val('hotAppIds').includes(app.id)"
            size="small"
            @update:checked="
              checked => {
                const next = checked ? [...val('hotAppIds'), app.id] : val('hotAppIds').filter(id => id !== app.id);
                commit('hotAppIds', next);
              }
            "
          >
            {{ app.name }}
          </NCheckbox>
        </div>
      </div>
      <div class="config-row wide">
        <span class="config-label"></span>
        <span class="bst-hint">最近使用模式：画布显示模拟热门标签；指定应用时多选生效。</span>
      </div>
    </div>

    <!-- ============ 内容区背景 ============ -->
    <div class="bst-section">内容区背景</div>
    <div class="bst-fields">
      <div class="config-row">
        <span class="config-label">统一底色：</span>
        <NColorPicker
          :value="val('contentBackground')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('contentBackground', v)"
        />
        <NInput
          :value="val('contentBackground')"
          size="small"
          class="flex-1"
          @update:value="v => commit('contentBackground', v)"
        />
      </div>
      <div class="config-row wide">
        <span class="config-label"></span>
        <span class="bst-hint">统计条、主题/高频/集成办等区块共用此底色</span>
      </div>
    </div>

    <!-- ============ 三大区块（主题分类 / 高频事项 / 集成办，同构渲染） ============ -->
    <template v-for="sec in SECTIONS" :key="sec.key">
      <div class="bst-section">
        <span class="bst-section-text">{{ sec.label }}</span>
        <template v-if="sec.key === 'hotMatters'">
          <span class="bst-section-ext">
            <NInput
              :value="val('hotMattersMoreText')"
              size="small"
              maxlength="20"
              placeholder="查看全部文案"
              class="bst-inline-input"
              @update:value="v => commit('hotMattersMoreText', v)"
            />
            <NColorPicker
              :value="val('hotMattersMoreColor')"
              size="small"
              :show-alpha="false"
              @update:value="v => v && commit('hotMattersMoreColor', v)"
            />
            <NInput
              :value="val('hotMattersMoreUrl')"
              size="small"
              placeholder="查看全部 URL（空则演示提示）"
              class="bst-inline-input"
              @update:value="v => commit('hotMattersMoreUrl', v)"
            />
          </span>
        </template>
      </div>
      <div class="bst-fields">
        <div class="config-row">
          <span class="config-label">标签：</span>
          <NInput
            :value="section(sec.key).tag"
            size="small"
            maxlength="20"
            class="flex-1"
            @update:value="v => commitSection(sec.key, { tag: v })"
          />
          <NColorPicker
            :value="section(sec.key).tagColor"
            size="small"
            :show-alpha="false"
            @update:value="v => v && commitSection(sec.key, { tagColor: v })"
          />
        </div>
        <div class="config-row">
          <span class="config-label">标题：</span>
          <NInput
            :value="section(sec.key).title"
            size="small"
            maxlength="40"
            class="flex-1"
            @update:value="v => commitSection(sec.key, { title: v })"
          />
          <NColorPicker
            :value="section(sec.key).titleColor"
            size="small"
            :show-alpha="false"
            @update:value="v => v && commitSection(sec.key, { titleColor: v })"
          />
        </div>
        <div class="config-row wide">
          <span class="config-label">介绍：</span>
          <NInput
            :value="section(sec.key).intro"
            size="small"
            maxlength="120"
            class="flex-1"
            @update:value="v => commitSection(sec.key, { intro: v })"
          />
          <NColorPicker
            :value="section(sec.key).introColor"
            size="small"
            :show-alpha="false"
            @update:value="v => v && commitSection(sec.key, { introColor: v })"
          />
        </div>
        <div class="config-row wide">
          <span class="config-label">应用多选：</span>
          <div class="bst-check-group">
            <NCheckbox
              v-for="app in BST_MOCK_APPS"
              :key="app.id"
              :checked="section(sec.key).appIds.includes(app.id)"
              size="small"
              @update:checked="
                checked => {
                  const next = checked
                    ? [...section(sec.key).appIds, app.id]
                    : section(sec.key).appIds.filter(id => id !== app.id);
                  commitSection(sec.key, { appIds: next });
                }
              "
            >
              {{ app.name }}
            </NCheckbox>
          </div>
        </div>
      </div>
    </template>

    <!-- ============ 办件进度查询 ============ -->
    <div class="bst-section">办件进度查询</div>
    <div class="bst-fields">
      <div class="config-row">
        <span class="config-label">查询文案：</span>
        <NInput
          :value="val('progressQueryLabel')"
          size="small"
          maxlength="30"
          class="flex-1"
          @update:value="v => commit('progressQueryLabel', v)"
        />
        <NColorPicker
          :value="val('progressQueryLabelColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('progressQueryLabelColor', v)"
        />
      </div>
      <div class="config-row">
        <span class="config-label">提示文字：</span>
        <NInput
          :value="val('progressQueryPlaceholder')"
          size="small"
          maxlength="60"
          class="flex-1"
          @update:value="v => commit('progressQueryPlaceholder', v)"
        />
        <NColorPicker
          :value="val('progressQueryPlaceholderColor')"
          size="small"
          :show-alpha="false"
          @update:value="v => v && commit('progressQueryPlaceholderColor', v)"
        />
      </div>
      <div class="config-row">
        <span class="config-label">按钮文案：</span>
        <NInput
          :value="val('progressQueryButtonText')"
          size="small"
          maxlength="20"
          class="flex-1"
          @update:value="v => commit('progressQueryButtonText', v)"
        />
      </div>
    </div>

    <!-- ============ 动态数据 ============ -->
    <div class="bst-section">
      <span class="bst-section-text">动态数据</span>
      <NButton size="small" class="bst-section-action" @click="addStat">增加</NButton>
    </div>
    <div class="bst-fields bst-stats-grid">
      <div class="bst-stats-hint config-row wide">
        <span class="config-label"></span>
        <span class="bst-hint">每项：名称 + 数据来源接口；接口空则显示备用值</span>
      </div>
      <div v-for="(stat, idx) in val('dynamicStats')" :key="stat.id" class="bst-stat">
        <div class="bst-stat-head">
          <span class="bst-stat-idx">数据 {{ idx + 1 }}</span>
          <NButton size="small" text type="error" :disabled="val('dynamicStats').length <= 1" @click="removeStat(idx)">
            删
          </NButton>
        </div>
        <div class="bst-stat-row">
          <span class="config-label">名称：</span>
          <NInput
            :value="stat.name"
            size="small"
            maxlength="20"
            class="flex-1"
            @update:value="v => patchStat(idx, 'name', v)"
          />
        </div>
        <div class="bst-stat-row">
          <span class="config-label">数据接口：</span>
          <NInput
            :value="stat.apiUrl"
            size="small"
            placeholder="https://..."
            class="flex-1"
            @update:value="v => patchStat(idx, 'apiUrl', v)"
          />
        </div>
        <div class="bst-stat-row">
          <span class="config-label">备用值：</span>
          <NInput
            :value="stat.fallbackValue"
            size="small"
            maxlength="20"
            class="flex-1"
            @update:value="v => patchStat(idx, 'fallbackValue', v)"
          />
        </div>
      </div>
    </div>

    <!-- ============ 页脚 / 热线 ============ -->
    <div class="bst-section">页脚 / 热线</div>
    <div class="bst-fields">
      <div class="config-row">
        <span class="config-label">显示底部：</span>
        <NCheckbox :checked="val('showFooter')" @update:checked="v => commit('showFooter', v)" />
      </div>
      <template v-if="val('showFooter')">
        <div class="config-row">
          <span class="config-label">背景色：</span>
          <NColorPicker
            :value="footer.background"
            size="small"
            :show-alpha="false"
            @update:value="v => v && patchFooterKey('background', v)"
          />
          <NInput
            :value="footer.background"
            size="small"
            class="flex-1"
            @update:value="v => patchFooterKey('background', v)"
          />
        </div>
        <div class="config-row wide">
          <span class="config-label">文字配色：</span>
          <div class="bst-color-trio">
            <NColorPicker
              :value="footer.brandColor"
              size="small"
              :show-alpha="false"
              @update:value="v => v && patchFooterKey('brandColor', v)"
            />
            <span class="bst-sub-label">栏目标题：</span>
            <NColorPicker
              :value="footer.colTitleColor"
              size="small"
              :show-alpha="false"
              @update:value="v => v && patchFooterKey('colTitleColor', v)"
            />
            <span class="bst-sub-label">链接：</span>
            <NColorPicker
              :value="footer.linkColor"
              size="small"
              :show-alpha="false"
              @update:value="v => v && patchFooterKey('linkColor', v)"
            />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">介绍文案：</span>
          <NInput
            :value="footer.desc"
            size="small"
            maxlength="120"
            class="flex-1"
            @update:value="v => patchFooterKey('desc', v)"
          />
          <NColorPicker
            :value="footer.descColor"
            size="small"
            :show-alpha="false"
            @update:value="v => v && patchFooterKey('descColor', v)"
          />
        </div>
        <div class="config-row">
          <span class="config-label">快捷入口标题：</span>
          <NInput
            :value="footer.quickTitle"
            size="small"
            maxlength="20"
            class="flex-1"
            @update:value="v => patchFooterKey('quickTitle', v)"
          />
        </div>
        <div class="config-row">
          <span class="config-label">支持标题：</span>
          <NInput
            :value="footer.supportTitle"
            size="small"
            maxlength="20"
            class="flex-1"
            @update:value="v => patchFooterKey('supportTitle', v)"
          />
        </div>
        <div class="config-row">
          <span class="config-label">热线说明：</span>
          <NInput
            :value="footer.hotlineLabel"
            size="small"
            maxlength="40"
            class="flex-1"
            @update:value="v => patchFooterKey('hotlineLabel', v)"
          />
          <NColorPicker
            :value="footer.hotlineLabelColor"
            size="small"
            :show-alpha="false"
            @update:value="v => v && patchFooterKey('hotlineLabelColor', v)"
          />
        </div>
        <div class="config-row">
          <span class="config-label">热线号码：</span>
          <NInput
            :value="footer.hotlineNumber"
            size="small"
            maxlength="30"
            class="flex-1"
            @update:value="v => patchFooterKey('hotlineNumber', v)"
          />
          <NColorPicker
            :value="footer.hotlineNumberColor"
            size="small"
            :show-alpha="false"
            @update:value="v => v && patchFooterKey('hotlineNumberColor', v)"
          />
        </div>

        <!-- 快捷入口链接 -->
        <div class="config-row wide">
          <span class="config-label"></span>
          <span class="bst-hint">快捷入口链接（文案 / 锚点或 URL）</span>
        </div>
        <div v-for="(link, idx) in footer.quickLinks" :key="link.id" class="config-row wide">
          <span class="config-label"></span>
          <NInput
            :value="link.label"
            size="small"
            maxlength="20"
            placeholder="文案"
            class="flex-1"
            @update:value="v => patchFooterQuickLink(idx, 'label', v)"
          />
          <NSelect
            :value="link.anchor"
            size="small"
            :options="[
              { label: '页内跳转', value: '' },
              { label: '高频事项', value: 'hot' },
              { label: '集成办', value: 'things' },
              { label: '进度查询', value: 'track' }
            ]"
            class="bst-anchor-select"
            @update:value="v => patchFooterQuickLink(idx, 'anchor', v)"
          />
          <NInput
            :value="link.url ?? ''"
            size="small"
            placeholder="URL（有 URL 优先外链）"
            class="flex-1"
            @update:value="v => patchFooterQuickLink(idx, 'url', v)"
          />
          <NButton
            size="small"
            text
            type="error"
            :disabled="footer.quickLinks.length <= 1"
            @click="removeFooterLink('quick', idx)"
          >
            删
          </NButton>
        </div>
        <div class="config-row wide">
          <span class="config-label"></span>
          <NButton size="small" @click="addFooterLink('quick')">增加快捷入口</NButton>
        </div>

        <!-- 支持区链接 -->
        <div class="config-row wide">
          <span class="config-label"></span>
          <span class="bst-hint">支持区链接（文案 + 外链）</span>
        </div>
        <div v-for="(link, idx) in footer.supportLinks" :key="link.id" class="config-row wide">
          <span class="config-label"></span>
          <NInput
            :value="link.label"
            size="small"
            maxlength="20"
            placeholder="文案"
            class="flex-1"
            @update:value="v => patchFooterSupportLink(idx, 'label', v)"
          />
          <NInput
            :value="link.url"
            size="small"
            placeholder="URL（空则演示提示）"
            class="flex-1"
            @update:value="v => patchFooterSupportLink(idx, 'url', v)"
          />
          <NButton
            size="small"
            text
            type="error"
            :disabled="footer.supportLinks.length <= 1"
            @click="removeFooterLink('support', idx)"
          >
            删
          </NButton>
        </div>
        <div class="config-row wide">
          <span class="config-label"></span>
          <NButton size="small" @click="addFooterLink('support')">增加支持链接</NButton>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* ============================================================
 * 2026-10-10 chenweihua：办事通设置块布局
 *
 * 结构：bst-section（区块标题） + bst-fields（区块独立两列网格）
 *      + bst-stat（动态数据卡，区块内 3 列网格排版）
 *
 * 与全局 config-block.css 的关系：
 *   - 全局 .title-config / .config-row / .config-label 不再被本组件使用；
 *     本组件改用自己的 .bst-config / .bst-fields / .config-row。
 *   - 避免「scoped .title-config 与全局 .title-config 同名」的优先级歧义。
 *   - 全局 .config-row 仍可被本组件复用（display:flex + gap:8px 与本组件需求一致），
 *     但本组件的 label 宽度/字号/换行等由 .bst-config 内部 .config-label 重新定义。
 * ============================================================ */

/* 根容器：竖排，所有区块依次向下排 */
.bst-config {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 0;
}

/* 区块标题：浅灰底 + 蓝色左侧分隔 */
.bst-section {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 4px 0 0;
  padding: 8px 12px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-left: 3px solid var(--st-accent, #3b82f6);
  border-radius: 6px;
}
.bst-section:first-child {
  margin-top: 0;
}

/* 区块内的两列网格容器 */
.bst-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
  padding: 0;
  align-items: start;
}

/* 区块标题内嵌的右侧扩展控件（仅高频事项用到） */
.bst-section-text {
  flex-shrink: 0;
}
.bst-section-ext {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 400;
  margin-left: auto;
}
.bst-section-action {
  margin-left: auto;
}
.bst-inline-input {
  width: 140px;
  flex-shrink: 0;
}

/* 区块内的行式控件（label + 控件同行），label 左对齐、禁止换行 */
.bst-fields :deep(.config-row) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* 区块内的宽行（宽控件 / 提示 / 多控件组合等）跨两列 */
/* 颜色选择器统一窄宽度：只约束**外层** .n-color-picker。
 * ⚠️ 色块本体 .n-color-picker__fill 是 absolute + left/right:4px 内缩，
 * 给它写 width 会向右溢出圆角框（2026-10-10 用户截图反馈的就是这个）。 */
/* ⚠️ 2026-10-10：控件宽度收敛（input 吃满剩余宽度 / 色块恒 36px /
 *    色值文字隐藏 / 单选组不摊满）已全部上移到全局 config-block.css 的
 *    「铁律①②③」。原因见该文件详述：naive-ui 控件根节点自带 width:100%，
 *    而 **scoped + :deep() 的优先级打不过 naive-ui 运行时注入的 cssr 样式** ——
 *    实测这些规则在编译产物与 dev server 下发内容里都存在，运行时仍被压过
 *    （用户截图里色块依旧横贯整行、中文标签被挤成竖排单字）。
 *    ⇒ 全局 + !important 是唯一稳定解，本文件不再重复定义。 */

/* Logo / 背景图预览 */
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
  margin: 4px 0 0;
  border-radius: 6px;
  object-fit: cover;
  border: 1px solid #e5e7eb;
}

/* 自定义渐变预览条 */
.bst-custom-preview {
  flex: 1;
  min-width: 0;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

/* 颜色预设色板 */
.bst-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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

/* 复选组 */
.bst-check-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
}

/* 提示文本 */
.bst-hint {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.5;
}

/* 行内第二级 label（"栏目标题："、"链接：" 等） */
.bst-sub-label {
  width: auto;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  flex-shrink: 0;
  white-space: nowrap;
}

/* 页脚"文字配色"行的三色 picker 容器 */
.bst-color-trio {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

/* 锚点选择（快捷入口的下拉） */
.bst-anchor-select {
  width: 110px;
  flex-shrink: 0;
}

/* ============= 动态数据卡：区块内 3 列网格 ============= */
.bst-stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.bst-stats-grid .bst-stats-hint {
  grid-column: 1 / -1;
  margin: 0 0 4px;
}

.bst-stat {
  padding: 8px 12px;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 6px;
}
.bst-stat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.bst-stat-idx {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
}
.bst-stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  min-width: 0;
}
/* 动态数据卡是**三列网格**，每列仅约 180px 宽，所以 label 锁 56px
 * （不是主表单的 110px），否则输入框被挤到只剩几十像素。
 * 用 width + flex + max-width 三锁，保证「名称/数据接口/备用值」三行起点对齐。 */
.bst-stat-row .config-label {
  width: 56px;
  flex: 0 0 56px;
  max-width: 56px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  text-align: left;
  white-space: nowrap;
  overflow: visible;
}
/* 卡内输入框吃掉剩余宽度；width:auto !important 打掉 naive-ui 的 width:100%，
 * 否则会与 flex 抢宽度把卡片撑破（见 config-block.css「铁律①」）。 */
.bst-stat-row .n-input {
  flex: 1 1 0 !important;
  width: auto !important;
  min-width: 0 !important;
}
</style>
