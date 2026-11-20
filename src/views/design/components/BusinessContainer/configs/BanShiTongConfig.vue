<script lang="ts" setup>
/**
 * 20260915-chenweihua-办事通配置面板（一行六列）
 */
import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type {
  BanShiTongConfig,
  BanShiTongFooterConfig,
  BanShiTongHeroCustomColors
} from '@/views/design/types/businessContainer';
import {
  BAN_SHI_TONG_HERO_BG_PRESETS,
  buildBanShiTongCustomHeroBgCss,
  defaultBanShiTongConfig
} from '@/views/design/types/businessContainer';
import { mockAppList } from '@/views/design/mocks/businessContainer';
import { uploadDesignAsset } from '@/views/design/api/file';

const props = defineProps<{
  modelValue: BanShiTongConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: BanShiTongConfig): void;
}>();

const heroBgPresets = BAN_SHI_TONG_HERO_BG_PRESETS;
/** 20260915-chenweihua-本期用模拟应用库多选，后续换正式应用选择器 */
const mockApps = mockAppList;

function mergeFooter(src?: Partial<BanShiTongFooterConfig> | null): BanShiTongFooterConfig {
  const d = defaultBanShiTongConfig.footer;
  const s = src || {};
  return {
    ...d,
    ...s,
    quickLinks:
      Array.isArray(s.quickLinks) && s.quickLinks.length
        ? s.quickLinks.map(l => ({ ...l }))
        : d.quickLinks.map(l => ({ ...l })),
    supportLinks:
      Array.isArray(s.supportLinks) && s.supportLinks.length
        ? s.supportLinks.map(l => ({ ...l }))
        : d.supportLinks.map(l => ({ ...l }))
  };
}

function mergeLocal(val?: Partial<BanShiTongConfig> | null): BanShiTongConfig {
  const d = defaultBanShiTongConfig;
  const src = val || {};
  return {
    ...d,
    ...src,
    heroBackground: {
      ...d.heroBackground,
      ...(src.heroBackground || {}),
      customColors: {
        ...d.heroBackground.customColors,
        ...((src.heroBackground as any)?.customColors || {})
      }
    },
    themeCategory: {
      ...d.themeCategory,
      ...(src.themeCategory || {}),
      appIds: Array.isArray(src.themeCategory?.appIds) ? [...src.themeCategory.appIds] : [...d.themeCategory.appIds]
    },
    hotMatters: {
      ...d.hotMatters,
      ...(src.hotMatters || {}),
      appIds: Array.isArray(src.hotMatters?.appIds) ? [...src.hotMatters.appIds] : [...d.hotMatters.appIds]
    },
    integrated: {
      ...d.integrated,
      ...(src.integrated || {}),
      appIds: Array.isArray(src.integrated?.appIds) ? [...src.integrated.appIds] : [...d.integrated.appIds]
    },
    hotAppIds: Array.isArray(src.hotAppIds) ? [...src.hotAppIds] : [...d.hotAppIds],
    hotMattersMoreText: src.hotMattersMoreText ?? d.hotMattersMoreText,
    hotMattersMoreColor: src.hotMattersMoreColor || d.hotMattersMoreColor,
    hotMattersMoreUrl: src.hotMattersMoreUrl ?? d.hotMattersMoreUrl,
    contentBackground: src.contentBackground || d.contentBackground,
    showFooter: typeof src.showFooter === 'boolean' ? src.showFooter : d.showFooter,
    sloganColor: src.sloganColor || d.sloganColor,
    introColor: src.introColor || d.introColor,
    searchPlaceholder: src.searchPlaceholder || d.searchPlaceholder,
    searchInputColor: src.searchInputColor || d.searchInputColor,
    searchPlaceholderColor: src.searchPlaceholderColor || d.searchPlaceholderColor,
    hotTagsLabel: src.hotTagsLabel ?? d.hotTagsLabel,
    hotTagsLabelColor: src.hotTagsLabelColor || d.hotTagsLabelColor,
    hotTagColor: src.hotTagColor || d.hotTagColor,
    progressQueryLabel: src.progressQueryLabel ?? d.progressQueryLabel,
    progressQueryLabelColor: src.progressQueryLabelColor || d.progressQueryLabelColor,
    progressQueryPlaceholder: src.progressQueryPlaceholder ?? d.progressQueryPlaceholder,
    progressQueryPlaceholderColor: src.progressQueryPlaceholderColor || d.progressQueryPlaceholderColor,
    progressQueryButtonText: src.progressQueryButtonText ?? d.progressQueryButtonText,
    footer: mergeFooter(src.footer),
    dynamicStats:
      Array.isArray(src.dynamicStats) && src.dynamicStats.length
        ? src.dynamicStats.map(s => ({ ...s }))
        : d.dynamicStats.map(s => ({ ...s }))
  };
}

const local = reactive<BanShiTongConfig>(mergeLocal(props.modelValue));
const logoInputRef = ref<HTMLInputElement | null>(null);
const bgInputRef = ref<HTMLInputElement | null>(null);
const uploadBusy = ref(false);
const bgUploadBusy = ref(false);
let syncing = false;

const customPreviewCss = computed(() => buildBanShiTongCustomHeroBgCss(local.heroBackground.customColors));

watch(
  () => props.modelValue,
  val => {
    syncing = true;
    const next = mergeLocal(val);
    local.logoUrl = next.logoUrl;
    local.systemName = next.systemName;
    local.platformName = next.platformName;
    local.slogan = next.slogan;
    local.intro = next.intro;
    local.sloganColor = next.sloganColor;
    local.introColor = next.introColor;
    local.searchPlaceholder = next.searchPlaceholder;
    local.searchInputColor = next.searchInputColor;
    local.searchPlaceholderColor = next.searchPlaceholderColor;
    local.hotTagsLabel = next.hotTagsLabel;
    local.hotTagsLabelColor = next.hotTagsLabelColor;
    local.hotTagColor = next.hotTagColor;
    Object.assign(local.heroBackground, next.heroBackground);
    Object.assign(local.heroBackground.customColors, next.heroBackground.customColors);
    local.hotAppsMode = next.hotAppsMode;
    local.hotAppIds = next.hotAppIds;
    Object.assign(local.themeCategory, next.themeCategory);
    local.themeCategory.appIds = [...next.themeCategory.appIds];
    Object.assign(local.hotMatters, next.hotMatters);
    local.hotMatters.appIds = [...next.hotMatters.appIds];
    Object.assign(local.integrated, next.integrated);
    local.integrated.appIds = [...next.integrated.appIds];
    local.hotMattersMoreText = next.hotMattersMoreText;
    local.hotMattersMoreColor = next.hotMattersMoreColor;
    local.hotMattersMoreUrl = next.hotMattersMoreUrl;
    local.contentBackground = next.contentBackground;
    local.showFooter = next.showFooter;
    Object.assign(local.footer, next.footer);
    local.footer.quickLinks.splice(0, local.footer.quickLinks.length, ...next.footer.quickLinks.map(l => ({ ...l })));
    local.footer.supportLinks.splice(
      0,
      local.footer.supportLinks.length,
      ...next.footer.supportLinks.map(l => ({ ...l }))
    );
    local.progressQueryLabel = next.progressQueryLabel;
    local.progressQueryLabelColor = next.progressQueryLabelColor;
    local.progressQueryPlaceholder = next.progressQueryPlaceholder;
    local.progressQueryPlaceholderColor = next.progressQueryPlaceholderColor;
    local.progressQueryButtonText = next.progressQueryButtonText;
    local.dynamicStats.splice(0, local.dynamicStats.length, ...next.dynamicStats.map(s => ({ ...s })));
    syncing = false;
  },
  { deep: true }
);

function emitUpdate() {
  if (syncing) return;
  emit('update:modelValue', mergeLocal(local));
}

function patchCustomColor(key: keyof BanShiTongHeroCustomColors, c: string | null) {
  if (!c) return;
  local.heroBackground.customColors[key] = c;
  emitUpdate();
}

/** 20260915-chenweihua-顶层文案色拖动实时刷画布 */
function patchColor(
  key:
    | 'sloganColor'
    | 'introColor'
    | 'searchInputColor'
    | 'searchPlaceholderColor'
    | 'hotTagsLabelColor'
    | 'hotTagColor'
    | 'hotMattersMoreColor'
    | 'progressQueryLabelColor'
    | 'progressQueryPlaceholderColor',
  c: string | null
) {
  if (!c) return;
  local[key] = c;
  emitUpdate();
}

function patchSectionColor(
  section: 'themeCategory' | 'hotMatters' | 'integrated',
  key: 'tagColor' | 'titleColor' | 'introColor',
  c: string | null
) {
  if (!c) return;
  local[section][key] = c;
  emitUpdate();
}

function patchFooterColor(
  key:
    | 'background'
    | 'brandColor'
    | 'descColor'
    | 'colTitleColor'
    | 'linkColor'
    | 'hotlineLabelColor'
    | 'hotlineNumberColor',
  c: string | null
) {
  if (!c) return;
  local.footer[key] = c;
  emitUpdate();
}

function onHeroBgTypeChange() {
  emitUpdate();
}

function pickPreset(id: string) {
  local.heroBackground.type = 'preset';
  local.heroBackground.presetId = id;
  emitUpdate();
}

async function onHeroBgFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  bgUploadBusy.value = true;
  try {
    const url = await uploadDesignAsset(file);
    if (url) {
      local.heroBackground.type = 'image';
      local.heroBackground.imageUrl = url;
      emitUpdate();
      ElMessage.success('背景图上传成功');
    }
  } catch (e) {
    console.error(e);
    ElMessage.error('背景图上传失败');
  } finally {
    bgUploadBusy.value = false;
  }
}

function clearHeroBgImage() {
  local.heroBackground.imageUrl = '';
  local.heroBackground.type = 'preset';
  emitUpdate();
}

async function onLogoFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  uploadBusy.value = true;
  try {
    const url = await uploadDesignAsset(file);
    if (url) {
      local.logoUrl = url;
      emitUpdate();
      ElMessage.success('上传成功');
    }
  } catch (e) {
    console.error(e);
    ElMessage.error('上传失败');
  } finally {
    uploadBusy.value = false;
  }
}

function clearLogo() {
  local.logoUrl = '';
  emitUpdate();
}

function addStat() {
  local.dynamicStats.push({
    id: `${Date.now()}`,
    name: '新动态数据',
    apiUrl: '',
    fallbackValue: '—'
  });
  emitUpdate();
}

function removeStat(idx: number) {
  if (local.dynamicStats.length <= 1) return;
  local.dynamicStats.splice(idx, 1);
  emitUpdate();
}

function addFooterLink(kind: 'quick' | 'support') {
  const list = kind === 'quick' ? local.footer.quickLinks : local.footer.supportLinks;
  list.push({
    id: `${Date.now()}`,
    label: kind === 'quick' ? '新入口' : '新链接',
    url: '',
    anchor: kind === 'quick' ? 'hot' : ''
  });
  emitUpdate();
}

function removeFooterLink(kind: 'quick' | 'support', idx: number) {
  const list = kind === 'quick' ? local.footer.quickLinks : local.footer.supportLinks;
  if (list.length <= 1) return;
  list.splice(idx, 1);
  emitUpdate();
}
</script>

<template>
  <!-- 20260915-chenweihua-办事通设置：一行三列；改完立刻刷画布，点保存才落库 -->
  <div class="bst-config">
    <div class="section-title">品牌 / 首屏</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">Logo</span>
        <div class="ctrl-inline">
          <img v-if="local.logoUrl" class="logo-preview" :src="local.logoUrl" alt="" />
          <ElButton size="small" :loading="uploadBusy" @click="logoInputRef?.click()">上传</ElButton>
          <ElButton v-if="local.logoUrl" size="small" text type="danger" @click="clearLogo">清除</ElButton>
          <input ref="logoInputRef" type="file" accept="image/*" hidden @change="onLogoFile" />
        </div>
      </div>
      <div class="field">
        <span class="label">系统名称</span>
        <ElInput v-model="local.systemName" maxlength="20" class="ctrl" @change="emitUpdate" />
      </div>
      <div class="field">
        <span class="label">平台名称</span>
        <ElInput v-model="local.platformName" maxlength="40" class="ctrl" @change="emitUpdate" />
      </div>
      <div class="field span-2">
        <span class="label">平台标语</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.slogan" maxlength="40" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.sloganColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchColor('sloganColor', c)"
          />
        </div>
      </div>
      <div class="field span-4">
        <span class="label">平台介绍</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.intro" type="textarea" :rows="2" maxlength="200" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.introColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchColor('introColor', c)"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">搜索提示</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.searchPlaceholder" maxlength="60" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.searchPlaceholderColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchColor('searchPlaceholderColor', c)"
          />
        </div>
      </div>
      <div class="field">
        <span class="label">搜索字色</span>
        <ElColorPicker
          v-model="local.searchInputColor"
          show-alpha
          @change="emitUpdate"
          @active-change="(c: string | null) => patchColor('searchInputColor', c)"
        />
      </div>
      <div class="field span-2">
        <span class="label">热门前缀</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.hotTagsLabel" maxlength="10" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.hotTagsLabelColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchColor('hotTagsLabelColor', c)"
          />
        </div>
      </div>
      <div class="field">
        <span class="label">标签字色</span>
        <ElColorPicker
          v-model="local.hotTagColor"
          show-alpha
          @change="emitUpdate"
          @active-change="(c: string | null) => patchColor('hotTagColor', c)"
        />
      </div>
      <div class="field">
        <span class="label">背景类型</span>
        <ElRadioGroup v-model="local.heroBackground.type" class="ctrl" @change="onHeroBgTypeChange">
          <ElRadio value="preset">预设色</ElRadio>
          <ElRadio value="color">自定义渐变</ElRadio>
          <ElRadio value="image">背景图</ElRadio>
        </ElRadioGroup>
      </div>
      <template v-if="local.heroBackground.type === 'color'">
        <div class="field">
          <span class="label">右上光晕</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.heroBackground.customColors.radialTop"
              @change="emitUpdate"
              @active-change="(c: string | null) => patchCustomColor('radialTop', c)"
            />
            <ElInput v-model="local.heroBackground.customColors.radialTop" class="ctrl" @change="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">左下光晕</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.heroBackground.customColors.radialBottom"
              @change="emitUpdate"
              @active-change="(c: string | null) => patchCustomColor('radialBottom', c)"
            />
            <ElInput v-model="local.heroBackground.customColors.radialBottom" class="ctrl" @change="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">主色起点</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.heroBackground.customColors.linearStart"
              @change="emitUpdate"
              @active-change="(c: string | null) => patchCustomColor('linearStart', c)"
            />
            <ElInput v-model="local.heroBackground.customColors.linearStart" class="ctrl" @change="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">主色中点</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.heroBackground.customColors.linearMid"
              @change="emitUpdate"
              @active-change="(c: string | null) => patchCustomColor('linearMid', c)"
            />
            <ElInput v-model="local.heroBackground.customColors.linearMid" class="ctrl" @change="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">主色终点</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.heroBackground.customColors.linearEnd"
              @change="emitUpdate"
              @active-change="(c: string | null) => patchCustomColor('linearEnd', c)"
            />
            <ElInput v-model="local.heroBackground.customColors.linearEnd" class="ctrl" @change="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">预览</span>
          <div class="custom-preview" :style="{ background: customPreviewCss }" />
        </div>
        <p class="tip span-6">
          五色按固定结构合成：radial(右上) + radial(左下) + linear(168deg 起/中/终)，与政务蓝预设同公式
        </p>
      </template>
      <div v-if="local.heroBackground.type === 'image'" class="field span-3">
        <span class="label">背景图</span>
        <div class="ctrl-inline">
          <img v-if="local.heroBackground.imageUrl" class="bg-preview" :src="local.heroBackground.imageUrl" alt="" />
          <ElButton size="small" :loading="bgUploadBusy" @click="bgInputRef?.click()">上传</ElButton>
          <ElButton v-if="local.heroBackground.imageUrl" size="small" text type="danger" @click="clearHeroBgImage">
            清除
          </ElButton>
          <input ref="bgInputRef" type="file" accept="image/*" hidden @change="onHeroBgFile" />
        </div>
      </div>
      <div v-if="local.heroBackground.type === 'preset'" class="field span-6">
        <span class="label">预设色</span>
        <div class="preset-row">
          <button
            v-for="p in heroBgPresets"
            :key="p.id"
            type="button"
            class="preset-swatch"
            :class="{ active: local.heroBackground.presetId === p.id }"
            :title="p.label"
            :style="{ background: p.swatch }"
            @click="pickPreset(p.id)"
          >
            <span>{{ p.label }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="section-title">热门应用</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">展示方式</span>
        <ElRadioGroup v-model="local.hotAppsMode" class="ctrl" @change="emitUpdate">
          <ElRadio value="recent">最近使用</ElRadio>
          <ElRadio value="specified">指定应用</ElRadio>
        </ElRadioGroup>
      </div>
      <div v-if="local.hotAppsMode === 'specified'" class="field span-4">
        <span class="label">应用选择</span>
        <ElSelect
          v-model="local.hotAppIds"
          multiple
          filterable
          collapse-tags
          collapse-tags-tooltip
          placeholder="多选应用（模拟应用库）"
          class="ctrl"
          @change="emitUpdate"
        >
          <ElOption v-for="app in mockApps" :key="app.id" :label="app.name" :value="app.id" />
        </ElSelect>
      </div>
      <p v-else class="tip span-6">最近使用模式：画布暂用模拟热门标签；指定应用时可多选。</p>
    </div>

    <div class="section-title">内容区背景</div>
    <div class="form-grid">
      <div class="field span-2">
        <span class="label">统一底色</span>
        <div class="ctrl-inline">
          <ElColorPicker
            v-model="local.contentBackground"
            @change="emitUpdate"
            @active-change="
              (c: string | null) => {
                if (c) {
                  local.contentBackground = c;
                  emitUpdate();
                }
              }
            "
          />
          <ElInput v-model="local.contentBackground" class="ctrl" @change="emitUpdate" />
        </div>
      </div>
      <p class="tip span-4">统计条、主题/高频/集成办等区块共用此底色（默认 #FAF9F6，可改）</p>
    </div>

    <div class="section-title">主题分类</div>
    <div class="form-grid">
      <div class="field span-2">
        <span class="label">文案</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.themeCategory.tag" maxlength="20" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.themeCategory.tagColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('themeCategory', 'tagColor', c)"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">标题</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.themeCategory.title" maxlength="40" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.themeCategory.titleColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('themeCategory', 'titleColor', c)"
          />
        </div>
      </div>
      <div class="field span-1">
        <span class="label">介绍</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.themeCategory.intro" maxlength="120" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.themeCategory.introColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('themeCategory', 'introColor', c)"
          />
        </div>
      </div>
      <div class="field span-1">
        <span class="label">应用</span>
        <ElSelect
          v-model="local.themeCategory.appIds"
          multiple
          filterable
          collapse-tags
          collapse-tags-tooltip
          placeholder="多选"
          class="ctrl"
          @change="emitUpdate"
        >
          <ElOption v-for="app in mockApps" :key="app.id" :label="app.name" :value="app.id" />
        </ElSelect>
      </div>
    </div>

    <div class="section-title">高频事项</div>
    <div class="form-grid">
      <div class="field span-2">
        <span class="label">文案</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.hotMatters.tag" maxlength="20" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.hotMatters.tagColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('hotMatters', 'tagColor', c)"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">标题</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.hotMatters.title" maxlength="40" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.hotMatters.titleColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('hotMatters', 'titleColor', c)"
          />
        </div>
      </div>
      <div class="field span-1">
        <span class="label">介绍</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.hotMatters.intro" maxlength="120" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.hotMatters.introColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('hotMatters', 'introColor', c)"
          />
        </div>
      </div>
      <div class="field span-1">
        <span class="label">应用</span>
        <ElSelect
          v-model="local.hotMatters.appIds"
          multiple
          filterable
          collapse-tags
          collapse-tags-tooltip
          placeholder="多选"
          class="ctrl"
          @change="emitUpdate"
        >
          <ElOption v-for="app in mockApps" :key="app.id" :label="app.name" :value="app.id" />
        </ElSelect>
      </div>
      <div class="field span-2">
        <span class="label">全部文案</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.hotMattersMoreText" maxlength="20" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.hotMattersMoreColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchColor('hotMattersMoreColor', c)"
          />
        </div>
      </div>
      <div class="field span-4">
        <span class="label">全部 URL</span>
        <ElInput
          v-model="local.hotMattersMoreUrl"
          placeholder="https://... 空则预览仅提示"
          class="ctrl"
          @change="emitUpdate"
        />
      </div>
    </div>

    <div class="section-title">集成办</div>
    <div class="form-grid">
      <div class="field span-2">
        <span class="label">文案</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.integrated.tag" maxlength="20" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.integrated.tagColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('integrated', 'tagColor', c)"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">标题</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.integrated.title" maxlength="40" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.integrated.titleColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('integrated', 'titleColor', c)"
          />
        </div>
      </div>
      <div class="field span-1">
        <span class="label">介绍</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.integrated.intro" maxlength="120" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.integrated.introColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchSectionColor('integrated', 'introColor', c)"
          />
        </div>
      </div>
      <div class="field span-1">
        <span class="label">应用</span>
        <ElSelect
          v-model="local.integrated.appIds"
          multiple
          filterable
          collapse-tags
          collapse-tags-tooltip
          placeholder="多选"
          class="ctrl"
          @change="emitUpdate"
        >
          <ElOption v-for="app in mockApps" :key="app.id" :label="app.name" :value="app.id" />
        </ElSelect>
      </div>
    </div>

    <div class="section-title">办件进度查询</div>
    <div class="form-grid">
      <div class="field span-2">
        <span class="label">查询文案</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.progressQueryLabel" maxlength="30" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.progressQueryLabelColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchColor('progressQueryLabelColor', c)"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">提示文字</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.progressQueryPlaceholder" maxlength="60" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.progressQueryPlaceholderColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchColor('progressQueryPlaceholderColor', c)"
          />
        </div>
      </div>
      <div class="field">
        <span class="label">按钮文案</span>
        <ElInput v-model="local.progressQueryButtonText" maxlength="20" class="ctrl" @change="emitUpdate" />
      </div>
    </div>

    <div class="section-title">
      动态数据
      <ElButton type="primary" plain size="small" class="add-btn" @click="addStat">增加</ElButton>
    </div>
    <p class="tip">每项：名称 + 数据来源接口；接口空则显示备用值</p>
    <div v-for="(stat, idx) in local.dynamicStats" :key="stat.id" class="stat-block">
      <div class="stat-head">
        <span>数据 {{ idx + 1 }}</span>
        <ElButton
          size="small"
          text
          type="danger"
          class="link-del-btn"
          :disabled="local.dynamicStats.length <= 1"
          @click="removeStat(idx)"
        >
          删
        </ElButton>
      </div>
      <div class="form-grid">
        <div class="field">
          <span class="label">名称</span>
          <ElInput v-model="stat.name" maxlength="20" class="ctrl" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">数据接口</span>
          <ElInput
            v-model="stat.apiUrl"
            placeholder="https://... 返回 value/data 或纯文本"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">备用值</span>
          <ElInput v-model="stat.fallbackValue" maxlength="20" class="ctrl" @change="emitUpdate" />
        </div>
      </div>
    </div>

    <div class="section-title">页脚 / 热线</div>
    <div class="form-grid">
      <div class="field span-2">
        <span class="label">显示底部</span>
        <ElSwitch v-model="local.showFooter" @change="emitUpdate" />
      </div>
      <div class="field span-2">
        <span class="label">背景色</span>
        <div class="ctrl-inline">
          <ElColorPicker
            v-model="local.footer.background"
            @change="emitUpdate"
            @active-change="(c: string | null) => patchFooterColor('background', c)"
          />
          <ElInput v-model="local.footer.background" class="ctrl" @change="emitUpdate" />
        </div>
      </div>
      <div class="field">
        <span class="label">品牌字色</span>
        <ElColorPicker
          v-model="local.footer.brandColor"
          show-alpha
          @change="emitUpdate"
          @active-change="(c: string | null) => patchFooterColor('brandColor', c)"
        />
      </div>
      <div class="field">
        <span class="label">栏目标题色</span>
        <ElColorPicker
          v-model="local.footer.colTitleColor"
          show-alpha
          @change="emitUpdate"
          @active-change="(c: string | null) => patchFooterColor('colTitleColor', c)"
        />
      </div>
      <div class="field">
        <span class="label">链接字色</span>
        <ElColorPicker
          v-model="local.footer.linkColor"
          show-alpha
          @change="emitUpdate"
          @active-change="(c: string | null) => patchFooterColor('linkColor', c)"
        />
      </div>
      <div class="field span-4">
        <span class="label">介绍文案</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.footer.desc" maxlength="120" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.footer.descColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchFooterColor('descColor', c)"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">入口标题</span>
        <ElInput v-model="local.footer.quickTitle" maxlength="20" class="ctrl" @change="emitUpdate" />
      </div>
      <div class="field span-2">
        <span class="label">支持标题</span>
        <ElInput v-model="local.footer.supportTitle" maxlength="20" class="ctrl" @change="emitUpdate" />
      </div>
      <div class="field span-2">
        <span class="label">热线说明</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.footer.hotlineLabel" maxlength="40" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.footer.hotlineLabelColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchFooterColor('hotlineLabelColor', c)"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">热线号码</span>
        <div class="ctrl-inline">
          <ElInput v-model="local.footer.hotlineNumber" maxlength="30" class="ctrl" @change="emitUpdate" />
          <ElColorPicker
            v-model="local.footer.hotlineNumberColor"
            show-alpha
            @change="emitUpdate"
            @active-change="(c: string | null) => patchFooterColor('hotlineNumberColor', c)"
          />
        </div>
      </div>
      <p class="tip span-6">热线展示在页脚左栏介绍下方</p>
    </div>
    <p class="tip">快捷入口链接（文案 / 锚点或 URL）</p>
    <div v-for="(link, idx) in local.footer.quickLinks" :key="link.id" class="form-grid link-row">
      <div class="field span-2">
        <span class="label">文案</span>
        <ElInput v-model="link.label" maxlength="20" class="ctrl" @change="emitUpdate" />
      </div>
      <div class="field span-2">
        <span class="label">锚点</span>
        <ElSelect v-model="link.anchor" clearable placeholder="页内" class="ctrl" @change="emitUpdate">
          <ElOption label="高频事项" value="hot" />
          <ElOption label="集成办" value="things" />
          <ElOption label="进度查询" value="track" />
        </ElSelect>
      </div>
      <div class="field span-2">
        <span class="label">URL</span>
        <div class="ctrl-inline">
          <ElInput v-model="link.url" placeholder="有 URL 优先外链" class="ctrl" @change="emitUpdate" />
          <ElButton
            size="small"
            text
            type="danger"
            class="link-del-btn"
            :disabled="local.footer.quickLinks.length <= 1"
            @click="removeFooterLink('quick', idx)"
          >
            删
          </ElButton>
        </div>
      </div>
    </div>
    <ElButton type="primary" plain size="small" class="mb-8" @click="addFooterLink('quick')">增加快捷入口</ElButton>
    <p class="tip">支持区链接</p>
    <div v-for="(link, idx) in local.footer.supportLinks" :key="link.id" class="form-grid link-row">
      <div class="field span-2">
        <span class="label">文案</span>
        <ElInput v-model="link.label" maxlength="20" class="ctrl" @change="emitUpdate" />
      </div>
      <div class="field span-4">
        <span class="label">URL</span>
        <div class="ctrl-inline">
          <ElInput v-model="link.url" placeholder="空则演示提示" class="ctrl" @change="emitUpdate" />
          <ElButton
            size="small"
            text
            type="danger"
            class="link-del-btn"
            :disabled="local.footer.supportLinks.length <= 1"
            @click="removeFooterLink('support', idx)"
          >
            删
          </ElButton>
        </div>
      </div>
    </div>
    <ElButton type="primary" plain size="small" @click="addFooterLink('support')">增加支持链接</ElButton>
  </div>
</template>

<style scoped>
.bst-config {
  padding: 4px 0 12px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 14px 0 8px;
}

.section-title:first-child {
  margin-top: 0;
}

.add-btn {
  margin-left: auto;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px 12px;
}

.field {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.span-1 {
  grid-column: span 1;
}

.span-2 {
  grid-column: span 2;
}

.span-3 {
  grid-column: span 3;
}

.span-4 {
  grid-column: span 4;
}

.span-6 {
  grid-column: 1 / -1;
}

/* 20260915-chenweihua-标签按文字宽度，缩小到输入框间距 */
.label {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  line-height: 28px;
  white-space: nowrap;
}

.ctrl {
  flex: 1;
  min-width: 0;
}

.ctrl-inline {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.logo-preview {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  object-fit: cover;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.bg-preview {
  width: 56px;
  height: 28px;
  border-radius: 6px;
  object-fit: cover;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.custom-preview {
  flex: 1;
  min-width: 0;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.preset-row {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.preset-swatch {
  position: relative;
  height: 36px;
  border-radius: 8px;
  border: 2px solid transparent;
  cursor: pointer;
  overflow: hidden;
  padding: 0;
  font-family: inherit;
}

.preset-swatch span {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
  background: rgba(0, 0, 0, 0.12);
}

.preset-swatch.active {
  border-color: #409eff;
  box-shadow: 0 0 0 1px #409eff;
}

.tip {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.5;
}

.tip-inline {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}

.stat-block {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 8px;
  padding: 8px 12px 10px;
  margin-bottom: 10px;
  background: var(--fill-2, rgb(247, 248, 250));
}

.stat-head {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.link-row {
  margin-bottom: 8px;
  align-items: center;
}

/* 20260915-chenweihua-删紧贴 URL 输入框，左右少留空 */
.link-del-btn {
  flex: none;
  margin: 0;
  padding: 0 4px;
  min-width: auto;
}

.mb-8 {
  margin-bottom: 8px;
}
</style>
