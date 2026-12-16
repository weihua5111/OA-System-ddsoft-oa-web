<!--
  2026-10-08 chenweihua
  MenuConfigBlock — 菜单组件设置块
  对齐 design/editor MenuConfig.vue 全量配置项：
    帮助弹窗(600px 四节说明) / 选择菜单 / 显示搜索 / 启用用户头像 /
    显示Logo(启用+上传+文字+颜色+字号12-24+宽16-200+高16-200) /
    菜单布局(顶部|左侧 / 顶部:menuAlign 居左|居中) /
    显示应用(仅顶部:启用+appUrl+windowSize mode 默认|自定义+宽高100-2000 px/%+appIconColor) /
    默认|选中菜单文字(mode 默认|隐藏|自定义+字号+颜色[颜色模式 默认|自定义]) /
    默认|选中背景(mode+类型 纯色|渐变+色+方向) /
    菜单项高度(mode 默认|自定义+20-100 px，20261216 从「选中菜单文字」下方挪到「默认背景」之后) /
    指示条颜色 / 分级菜单样式(一|二|三级, 复用 MenuLevelStyleEditorBlock) / 显示容器(业务容器枚举)
  布局：config-row 行式（label 左 110px 右对齐，覆盖公共 70px）；
  控件替换为 naive-ui（NRadioGroup/NRadio/NCheckbox/NColorPicker/NInput/NInputNumber/NSelect/NButton/NModal）。
  20261216-chenweihua：左侧的 leftMenuConfig.defaultState（默认收起 | 默认展开）按要求暂时下线 ——
  面板不再渲染该控件，也不再回写这个字段（存量数据里残留的值由 ...base 原样透传，不做迁移）；
  渲染层已改为恒按展开态初始化；菜单底部那个「收起菜单」运行时切换条随后也按要求移除，
  至此收起形态在界面上没有任何入口（窄栏模板与悬浮面板样式保留在 MenuViewer 内备恢复）。
  日后要恢复：加回本地 ref + watch 同步 + leftMenuConfigPatch 里的 defaultState + 这一行控件，
  并在 MenuViewer 里把 collapsed 改回可写状态（配置监听或底部切换条二选一）。
  20261216-chenweihua：底部「内容展示容器」按要求改名为「显示容器」并真正接通渲染层 ——
  原先 contentContainerId 只有设置端在写、MenuViewer 一个字节都没读，属于纯装饰控件。
  现在的语义：绑定了业务容器 → 点菜单把目标地址注入该容器（走 stores/containerNav.ts 的运行态
  通道，不进文档、不落库、不污染撤销栈与协同）；未绑定 / 容器已删 / 地址不能嵌 iframe
  → 回落到新浏览器标签页打开，即原有行为。下拉项命名对齐右面板头 nodeHead 的「名称(id)」格式。
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NCheckbox, NColorPicker, NInput, NInputNumber, NModal, NRadio, NRadioGroup, NSelect } from 'naive-ui';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import { materialTypeLabel } from '../../../materials';
import { useDocumentStore } from '../../../stores';
import { BUSINESS_CONTAINER_CONTENT_TYPES } from '../../../types/business';
import type { BusinessComponentConfig } from '../../../types/business';
import MenuLevelStyleEditorBlock, { type MenuLevelStyle } from './MenuLevelStyleEditorBlock.vue';
import './config-block.css';

type MenuTextStyle = { mode?: string; fontSize?: number; color?: string };
type MenuBgStyle = {
  mode?: string;
  type?: string;
  color?: string;
  gradientStart?: string;
  gradientEnd?: string;
  gradientDirection?: string;
};
type MenuLike = {
  menuId?: string;
  menuName?: string;
  showSearch?: boolean;
  showAvatar?: boolean;
  mode?: 'top' | 'left';
  menuAlign?: 'left' | 'center';
  leftMenuConfig?: {
    defaultState?: 'collapsed' | 'expanded';
    showApp?: boolean;
    appUrl?: string;
    windowSize?: { mode: string; width: number; widthUnit: string; height: number; heightUnit: string };
    appIconColor?: string;
  };
  showLogo?: boolean;
  logoUrl?: string;
  logoText?: string;
  logoTextColor?: string;
  logoTextSize?: number;
  logoWidth?: number;
  logoHeight?: number;
  defaultTextStyle?: MenuTextStyle;
  selectedTextStyle?: MenuTextStyle;
  menuItemHeight?: { mode: string; value: number };
  defaultBackground?: MenuBgStyle;
  selectedBackground?: MenuBgStyle;
  selectedIndicatorColor?: string;
  contentContainerId?: string;
  level1Style?: MenuLevelStyle;
  level2Style?: MenuLevelStyle;
  level3Style?: MenuLevelStyle;
};

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

const document = useDocumentStore();
const cfg = () => props.config as unknown as MenuLike;

const fontSizes = [12, 13, 14, 15, 16, 18, 20, 22, 24];
const dirOptions = [
  { value: 'leftToRight', label: '从左到右' },
  { value: 'rightToLeft', label: '从右到左' },
  { value: 'topToBottom', label: '从上到下' },
  { value: 'bottomToTop', label: '从下到上' }
];

/** 字体数字(用于 NSelect options) */
const fontOptions = fontSizes.map(s => ({ label: `${s}px`, value: s }));
const dirSelectOptions = dirOptions.map(d => ({ label: d.label, value: d.value }));

const defaultLevelStyle = (): MenuLevelStyle => ({
  defaultBackground: { mode: 'default' },
  defaultTextStyle: { mode: 'default' },
  selectedBackground: { mode: 'default' },
  selectedTextStyle: { mode: 'default' },
  indicatorColor: ''
});

/* 本地状态（design 默认值对齐） */
const menuId = ref(cfg().menuId ?? '');
const menuName = ref(cfg().menuName ?? '');
const showSearch = ref(cfg().showSearch ?? false);
const showAvatar = ref(cfg().showAvatar ?? false);
const mode = ref(cfg().mode ?? 'left');
const menuAlign = ref(cfg().menuAlign ?? 'left');
const showApp = ref(cfg().leftMenuConfig?.showApp ?? false);
const appUrl = ref(cfg().leftMenuConfig?.appUrl ?? '');
const windowSizeMode = ref(cfg().leftMenuConfig?.windowSize?.mode ?? 'default');
const windowWidth = ref(cfg().leftMenuConfig?.windowSize?.width ?? 800);
const windowWidthUnit = ref(cfg().leftMenuConfig?.windowSize?.widthUnit ?? 'px');
const windowHeight = ref(cfg().leftMenuConfig?.windowSize?.height ?? 600);
const windowHeightUnit = ref(cfg().leftMenuConfig?.windowSize?.heightUnit ?? 'px');
const appIconColor = ref(cfg().leftMenuConfig?.appIconColor ?? '#666666');
const showLogo = ref(cfg().showLogo ?? true);
const logoUrl = ref(cfg().logoUrl ?? '');
const logoText = ref(cfg().logoText ?? '');
const logoTextColor = ref(cfg().logoTextColor ?? '#007AFF');
const logoTextSize = ref(cfg().logoTextSize ?? 16);
const logoWidth = ref(cfg().logoWidth ?? 28);
const logoHeight = ref(cfg().logoHeight ?? 28);
const defaultTextStyle = ref<MenuTextStyle>(
  cfg().defaultTextStyle ?? { mode: 'custom', fontSize: 14, color: '#333333' }
);
const selectedTextStyle = ref<MenuTextStyle>(
  cfg().selectedTextStyle ?? { mode: 'custom', fontSize: 14, color: '#007AFF' }
);
const menuItemHeightMode = ref(cfg().menuItemHeight?.mode ?? 'default');
// 20261216-chenweihua：预填 41 → 32，与渲染层「默认」档的 32px 对齐（切到自定义不再跳高）
const menuItemHeightValue = ref(cfg().menuItemHeight?.value ?? 32);
const defaultBackground = ref<MenuBgStyle>(
  cfg().defaultBackground ?? {
    mode: 'custom',
    type: 'gradient',
    color: '#ffffff',
    gradientStart: '#ffffff',
    gradientEnd: '#ffffff',
    gradientDirection: 'leftToRight'
  }
);
const selectedBackground = ref<MenuBgStyle>(
  cfg().selectedBackground ?? {
    mode: 'custom',
    type: 'gradient',
    color: '#ffffff',
    gradientStart: '#ffffff',
    gradientEnd: '#007AFF',
    gradientDirection: 'leftToRight'
  }
);
const selectedIndicatorColor = ref(cfg().selectedIndicatorColor ?? '#007AFF');
const contentContainerId = ref(cfg().contentContainerId ?? '');
const level1Style = ref<MenuLevelStyle>(cfg().level1Style ?? defaultLevelStyle());
const level2Style = ref<MenuLevelStyle>(cfg().level2Style ?? defaultLevelStyle());
const level3Style = ref<MenuLevelStyle>(cfg().level3Style ?? defaultLevelStyle());

/** 字体颜色模式（本地态，不持久化，对齐 design defaultTextColorMode/selectedTextColorMode） */
const defaultTextColorMode = ref('custom');
const selectedTextColorMode = ref('custom');

const showHelpDialog = ref(false);
const menuTypeList = ref<{ id: string; name: string }[]>([]);
const logoInputRef = ref<HTMLInputElement | null>(null);

/**
 * 显示容器候选（20261216-chenweihua 重写）
 *
 * 命名口径与右面板头 nodeHead 一致：`名称(节点id)`，名称取图层名，无名旧数据回落素材中文名，
 * 这样下拉里能一眼对上画布上那个容器（原先只显示图层名，多个容器重名就无法区分）。
 *
 * 只有「页面」内容类型的容器能被注入地址 —— 其余桶（菜单/轮播图/应用/文件夹/文章列表/搜索）
 * 没有 url 语义，没有东西可覆盖，因此置灰不可选，避免配了却不生效的死绑定；
 * 内容类型缺失/非法按业务容器的回落口径算作 page，与 BusinessContainerViewer 判定保持一致。
 */
const containerOptions = computed(() => [
  { label: '-- 新标签页打开 --', value: '' },
  ...document.orderedComponents
    .filter(n => n.type === 'biz-businessContainer')
    .map(n => {
      const raw = (n.props?.config as { contentType?: string } | undefined)?.contentType;
      const contentType = BUSINESS_CONTAINER_CONTENT_TYPES.some(item => item.value === raw) ? raw : 'page';
      const name = (n.name || '').trim() || materialTypeLabel(n.type);
      return { label: `${name}(${n.id})`, value: n.id, disabled: contentType !== 'page' };
    })
]);

onMounted(async () => {
  try {
    const res = await fetchGetMenuTypeList();
    const list = Array.isArray(res) ? res : ((res as any)?.data ?? []);
    menuTypeList.value = list
      .map((item: any) => ({
        // 20261216-chenweihua：菜单套 ID 是雪花 Long，必须优先取后端专为精度丢失返回的 idStr。
        // 原先以 item.id 优先，number 在 JSON.parse 阶段已经丢精度（末几位被抹成 0），
        // 存进 config.menuId 后拿去查节点必然查不到 → 设置里选了菜单、画布却出不来。
        // 与 MenuSelectorModal、fetchGetDefaultMenu 的取值口径保持一致（idStr 优先）。
        id: String(item.idStr ?? item.id ?? ''),
        name: String(item.name ?? item.menuName ?? '')
      }))
      .filter((m: any) => m.id && m.name);
  } catch {
    menuTypeList.value = [];
  }
});

watch(cfg, val => {
  menuId.value = val.menuId ?? '';
  menuName.value = val.menuName ?? '';
  showSearch.value = val.showSearch ?? false;
  showAvatar.value = val.showAvatar ?? false;
  mode.value = val.mode ?? 'left';
  menuAlign.value = val.menuAlign ?? 'left';
  showApp.value = val.leftMenuConfig?.showApp ?? false;
  appUrl.value = val.leftMenuConfig?.appUrl ?? '';
  windowSizeMode.value = val.leftMenuConfig?.windowSize?.mode ?? 'default';
  windowWidth.value = val.leftMenuConfig?.windowSize?.width ?? 800;
  windowWidthUnit.value = val.leftMenuConfig?.windowSize?.widthUnit ?? 'px';
  windowHeight.value = val.leftMenuConfig?.windowSize?.height ?? 600;
  windowHeightUnit.value = val.leftMenuConfig?.windowSize?.heightUnit ?? 'px';
  appIconColor.value = val.leftMenuConfig?.appIconColor ?? '#666666';
  showLogo.value = val.showLogo ?? true;
  logoUrl.value = val.logoUrl ?? '';
  logoText.value = val.logoText ?? '';
  logoTextColor.value = val.logoTextColor ?? '#007AFF';
  logoTextSize.value = val.logoTextSize ?? 16;
  logoWidth.value = val.logoWidth ?? 28;
  logoHeight.value = val.logoHeight ?? 28;
  defaultTextStyle.value = val.defaultTextStyle ?? { mode: 'custom', fontSize: 14, color: '#333333' };
  selectedTextStyle.value = val.selectedTextStyle ?? { mode: 'custom', fontSize: 14, color: '#007AFF' };
  menuItemHeightMode.value = val.menuItemHeight?.mode ?? 'default';
  menuItemHeightValue.value = val.menuItemHeight?.value ?? 32;
  defaultBackground.value = val.defaultBackground ?? {
    mode: 'custom',
    type: 'gradient',
    color: '#ffffff',
    gradientStart: '#ffffff',
    gradientEnd: '#ffffff',
    gradientDirection: 'leftToRight'
  };
  selectedBackground.value = val.selectedBackground ?? {
    mode: 'custom',
    type: 'gradient',
    color: '#ffffff',
    gradientStart: '#ffffff',
    gradientEnd: '#007AFF',
    gradientDirection: 'leftToRight'
  };
  selectedIndicatorColor.value = val.selectedIndicatorColor ?? '#007AFF';
  contentContainerId.value = val.contentContainerId ?? '';
  level1Style.value = val.level1Style ?? defaultLevelStyle();
  level2Style.value = val.level2Style ?? defaultLevelStyle();
  level3Style.value = val.level3Style ?? defaultLevelStyle();
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function onMenuId(val: string) {
  menuId.value = val;
  const selected = menuTypeList.value.find(m => m.id === val);
  const name = selected?.name ?? '';
  menuName.value = name;
  // 对齐 design handleMenuChange：logo 文字为空时自动取菜单名
  const patch: Record<string, unknown> = { menuId: val, menuName: name };
  if (!logoText.value && name) patch.logoText = name;
  commit(patch);
}

async function onLogoUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  /**
   * 20261216-chenweihua：修「已经选了文件，仍提示请选择要上传的文件」。
   * input.files 是绑在 input 上的「活」FileList，一旦把 input.value 清空就会被掏空。
   * 旧写法在同步末尾就执行了 input.value = ''，而取 files[0] 要等 await import(...) 回来 ——
   * 那时 FileList 已经空了，传进去的是 undefined，FormData 里没有文件字段，
   * 后端自然回「请选择要上传的文件」，等于选没选文件都必然失败（迁进 Studio 起就没通过）。
   * 现在先同步把 File 快照出来（File 是独立对象，不受 FileList 清空影响），
   * 紧接着复位 input.value —— 顺带保证连续选同一个文件也能再次触发 change。
   */
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const url = await uploadDesignAsset(file);
    if (url) commit({ logoUrl: url });
  } catch {
    // 上传失败静默（错误提示由请求层统一给出）
  }
}

function leftMenuConfigPatch(patch: Record<string, unknown>) {
  const base = cfg().leftMenuConfig ?? {};
  // 20261216-chenweihua：原来把 base 摊在本地字段之后，等于「已存的旧值」覆盖「面板里刚改的新值」。
  // 窗口尺寸那 5 个输入框走的是 leftMenuConfigPatch({})（改动只落在本地 ref 上），
  // patch 为空 → 新 windowSize 被 base 里的旧值原样盖回 → 改了不生效。
  // 正确顺序：base 只用于保留面板不认识的多余字段，本地字段（面板的唯一真源）在后，patch 收尾。
  commit({
    leftMenuConfig: {
      ...base,
      // 20261216-chenweihua：defaultState（默认收起/默认展开）已按要求下线，面板不再回写这个字段；
      // 存量数据里若存有旧值，由上面的 ...base 原样透传（渲染层已不读取，不做数据迁移）。
      showApp: showApp.value,
      appUrl: appUrl.value,
      appIconColor: appIconColor.value,
      windowSize: {
        mode: windowSizeMode.value,
        width: windowWidth.value,
        widthUnit: windowWidthUnit.value,
        height: windowHeight.value,
        heightUnit: windowHeightUnit.value
      },
      ...patch
    }
  });
}
</script>

<template>
  <div class="menu-config-block config-stack">
    <!-- 帮助按钮 -->
    <button type="button" class="mc-help-btn" title="配置说明" @click="showHelpDialog = true">
      <svg width="14" height="14" viewBox="0 0 1024 1024" fill="currentColor">
        <path
          d="M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm0 820c-205.4 0-372-166.6-372-372s166.6-372 372-372 372 166.6 372 372-166.6 372-372 372z"
        />
        <path
          d="M623.6 316.7C593.6 290.4 554 276 512 276s-81.6 14.5-111.6 40.7C369.2 346 352 380.7 352 420v7.6c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V420c0-44.1 43.1-80 96-80s96 35.9 96 80c0 31.1-22 59.6-56.1 72.7-21.2 8.1-39.2 22.3-52.1 40.9-13.1 19-19.9 41.8-19.9 64.9V620c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8v-22.7c0-19.7 12.4-37.7 30.9-44.8 59-22.7 97.1-74.7 97.1-132.5 0.1-39.3-17.1-74-48.3-103.3z"
        />
        <path d="M512 732m-40 0a40 40 0 1 0 80 0 40 40 0 1 0-80 0Z" />
      </svg>
    </button>

    <!-- 帮助弹窗（600px 四节说明，NModal） -->
    <NModal v-model:show="showHelpDialog" preset="card" title="菜单配置说明" style="width: 600px; max-width: 90vw">
      <div class="mc-help-content">
        <h4>基础配置</h4>
        <ul>
          <li>
            <b>选择菜单</b>
            ：选择要显示的菜单数据集
          </li>
          <li>
            <b>显示搜索</b>
            ：在菜单区域显示搜索框
          </li>
          <li>
            <b>启用用户头像</b>
            ：显示当前登录用户信息
          </li>
          <li>
            <b>显示Logo</b>
            ：在菜单顶部显示Logo图片和文字
          </li>
          <li>
            <b>菜单布局</b>
            ：顶部横向菜单或左侧纵向菜单
          </li>
        </ul>
        <h4>全局样式配置</h4>
        <p class="mc-help-tip">以下配置作为所有菜单级别的默认样式</p>
        <ul>
          <li>
            <b>默认菜单文字</b>
            ：菜单项未选中时的文字样式
          </li>
          <li>
            <b>选中菜单文字</b>
            ：菜单项选中时的文字样式
          </li>
          <li>
            <b>菜单项高度</b>
            ：每个菜单项的高度
          </li>
          <li>
            <b>默认背景</b>
            ：菜单项未选中时的背景
          </li>
          <li>
            <b>选中背景</b>
            ：菜单项选中时的背景
          </li>
          <li>
            <b>指示条颜色</b>
            ：选中菜单项左侧的指示条颜色
          </li>
        </ul>
        <h4>分级菜单样式</h4>
        <p class="mc-help-tip">可为一级、二级、三级菜单分别配置样式，覆盖全局配置</p>
        <ul>
          <li>每个级别可单独配置：默认背景、默认文字、选中背景、选中文字、指示条颜色</li>
          <li>
            选择
            <b>"默认"</b>
            时使用上级的全局配置
          </li>
          <li>
            选择
            <b>"自定义"</b>
            时使用当前级别的独立配置
          </li>
          <li>
            选择
            <b>"隐藏"</b>
            时该样式不显示
          </li>
        </ul>
        <h4>显示容器</h4>
        <p class="mc-help-tip">
          绑定后点击菜单项，会把该项对应的页面加载到选中的业务容器里显示；不绑定（新标签页打开）时维持原有的新浏览器标签页行为。
          仅「页面」内容类型的业务容器可选，且地址需为 http(s) 才能嵌进容器。
        </p>
      </div>
      <template #footer>
        <NButton size="small" type="primary" @click="showHelpDialog = false">知道了</NButton>
      </template>
    </NModal>

    <!-- 选择菜单 + 显示搜索 + 用户头像 -->
    <div class="config-row">
      <span class="config-label">选择菜单：</span>
      <NSelect
        :value="menuId"
        :options="menuTypeList.map(m => ({ label: m.name, value: m.id }))"
        placeholder="请选择菜单"
        class="small-select"
        @update:value="onMenuId"
      />
      <NCheckbox
        :checked="showSearch"
        size="small"
        @update:checked="
          v => {
            showSearch = v;
            commit({ showSearch });
          }
        "
      >
        显示搜索
      </NCheckbox>
      <NCheckbox
        :checked="showAvatar"
        size="small"
        @update:checked="
          v => {
            showAvatar = v;
            commit({ showAvatar });
          }
        "
      >
        启用用户头像
      </NCheckbox>
    </div>

    <!-- 显示 Logo -->
    <div class="config-row">
      <span class="config-label">显示Logo：</span>
      <NCheckbox
        :checked="showLogo"
        size="small"
        @update:checked="
          v => {
            showLogo = v;
            commit({ showLogo });
          }
        "
      >
        启用
      </NCheckbox>
      <template v-if="showLogo">
        <NButton size="small" type="primary" @click="logoInputRef?.click()">上传</NButton>
        <input ref="logoInputRef" type="file" accept="image/*" class="is-hidden" @change="onLogoUpload($event)" />
        <span class="inline-label">文字：</span>
        <NInput
          :value="logoText"
          size="small"
          placeholder="logo文字"
          class="flex-1"
          @update:value="
            v => {
              logoText = v;
              commit({ logoText });
            }
          "
        />
        <NColorPicker
          :value="logoTextColor"
          size="small"
          title="文字颜色"
          @update:value="
            v => {
              if (v) {
                logoTextColor = v;
                commit({ logoTextColor });
              }
            }
          "
        />
        <NSelect
          :value="logoTextSize"
          :options="fontOptions"
          size="small"
          class="mini-select"
          @update:value="
            v => {
              logoTextSize = v;
              commit({ logoTextSize });
            }
          "
        />
        <span class="inline-label">宽：</span>
        <NInputNumber
          :value="logoWidth"
          :min="16"
          :max="200"
          size="small"
          class="mc-num-input"
          @update:value="
            v => {
              logoWidth = v ?? 28;
              commit({ logoWidth });
            }
          "
        />
        <span class="inline-label">高：</span>
        <NInputNumber
          :value="logoHeight"
          :min="16"
          :max="200"
          size="small"
          class="mc-num-input"
          @update:value="
            v => {
              logoHeight = v ?? 28;
              commit({ logoHeight });
            }
          "
        />
      </template>
    </div>

    <!-- 选择菜单布局 -->
    <div class="config-row">
      <span class="config-label">选择菜单布局：</span>
      <NRadioGroup :value="mode" @update:value="v => commit({ mode: v })">
        <NRadio value="top">顶部</NRadio>
        <NRadio value="left">左侧</NRadio>
      </NRadioGroup>
      <template v-if="mode === 'top'">
        <span class="inline-label">对齐方式：</span>
        <NRadioGroup
          :value="menuAlign"
          @update:value="
            v => {
              menuAlign = v;
              commit({ menuAlign });
            }
          "
        >
          <NRadio value="left">居左</NRadio>
          <NRadio value="center">居中</NRadio>
        </NRadioGroup>
      </template>
      <!--
        20261216-chenweihua：左侧布局原本在这里有「默认收起 / 默认展开」单选，按要求暂时去掉。
        渲染层已改为恒按展开态初始化，收起形态由菜单底部的切换条在运行时进入，不再需要配置项。
      -->
    </div>

    <!-- 显示应用（仅顶部） -->
    <template v-if="mode === 'top'">
      <div class="config-row">
        <span class="config-label">显示应用：</span>
        <NCheckbox
          :checked="showApp"
          size="small"
          @update:checked="
            v => {
              showApp = v;
              leftMenuConfigPatch({ showApp: v });
            }
          "
        >
          启用
        </NCheckbox>
        <template v-if="showApp">
          <span class="inline-label">应用URL：</span>
          <NInput
            :value="appUrl"
            size="small"
            placeholder="请输入URL"
            class="flex-1"
            @update:value="
              v => {
                appUrl = v;
                leftMenuConfigPatch({ appUrl: v });
              }
            "
          />
          <span class="inline-label">窗口大小：</span>
          <NSelect
            :value="windowSizeMode"
            :options="[
              { label: '默认大小', value: 'default' },
              { label: '自定义大小', value: 'custom' }
            ]"
            size="small"
            class="small-select"
            @update:value="
              v => {
                windowSizeMode = v;
                leftMenuConfigPatch({});
              }
            "
          />
          <span class="inline-label">图标颜色：</span>
          <NColorPicker
            :value="appIconColor"
            size="small"
            @update:value="
              v => {
                if (v) {
                  appIconColor = v;
                  leftMenuConfigPatch({ appIconColor: v });
                }
              }
            "
          />
        </template>
      </div>
      <template v-if="showApp && windowSizeMode === 'custom'">
        <div class="config-row">
          <span class="config-label">宽：</span>
          <NInputNumber
            :value="windowWidth"
            :min="100"
            :max="2000"
            size="small"
            class="mc-num-input"
            @update:value="
              v => {
                windowWidth = v ?? 800;
                leftMenuConfigPatch({});
              }
            "
          />
          <NSelect
            :value="windowWidthUnit"
            :options="[
              { label: 'px', value: 'px' },
              { label: '%', value: '%' }
            ]"
            size="small"
            class="unit-select"
            @update:value="
              v => {
                windowWidthUnit = v;
                leftMenuConfigPatch({});
              }
            "
          />
          <span class="inline-label">高：</span>
          <NInputNumber
            :value="windowHeight"
            :min="100"
            :max="2000"
            size="small"
            class="mc-num-input"
            @update:value="
              v => {
                windowHeight = v ?? 600;
                leftMenuConfigPatch({});
              }
            "
          />
          <NSelect
            :value="windowHeightUnit"
            :options="[
              { label: 'px', value: 'px' },
              { label: '%', value: '%' }
            ]"
            size="small"
            class="unit-select"
            @update:value="
              v => {
                windowHeightUnit = v;
                leftMenuConfigPatch({});
              }
            "
          />
        </div>
      </template>
    </template>

    <!-- 默认菜单文字 -->
    <div class="config-row">
      <span class="config-label">默认菜单文字：</span>
      <NRadioGroup
        :value="defaultTextStyle.mode"
        @update:value="
          v => {
            defaultTextStyle = { ...defaultTextStyle, mode: v };
            commit({ defaultTextStyle });
          }
        "
      >
        <NRadio value="default">默认</NRadio>
        <NRadio value="hidden">隐藏</NRadio>
        <NRadio value="custom">自定义</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="defaultTextStyle.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">字号：</span>
        <NSelect
          :value="defaultTextStyle.fontSize || 14"
          :options="fontOptions"
          size="small"
          class="small-select"
          @update:value="
            v => {
              defaultTextStyle = { ...defaultTextStyle, fontSize: v };
              commit({ defaultTextStyle });
            }
          "
        />
      </div>
      <div class="config-row">
        <span class="config-label">颜色：</span>
        <NRadioGroup :value="defaultTextColorMode" @update:value="v => (defaultTextColorMode = v)">
          <NRadio value="default">默认</NRadio>
          <NRadio value="custom">自定义</NRadio>
        </NRadioGroup>
        <template v-if="defaultTextColorMode === 'custom'">
          <NColorPicker
            :value="defaultTextStyle.color || '#333333'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  defaultTextStyle = { ...defaultTextStyle, color: v };
                  commit({ defaultTextStyle });
                }
              }
            "
          />
        </template>
      </div>
    </template>

    <!-- 选中菜单文字 -->
    <div class="config-row">
      <span class="config-label">选中菜单文字：</span>
      <NRadioGroup
        :value="selectedTextStyle.mode"
        @update:value="
          v => {
            selectedTextStyle = { ...selectedTextStyle, mode: v };
            commit({ selectedTextStyle });
          }
        "
      >
        <NRadio value="default">默认</NRadio>
        <NRadio value="hidden">隐藏</NRadio>
        <NRadio value="custom">自定义</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="selectedTextStyle.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">字号：</span>
        <NSelect
          :value="selectedTextStyle.fontSize || 14"
          :options="fontOptions"
          size="small"
          class="small-select"
          @update:value="
            v => {
              selectedTextStyle = { ...selectedTextStyle, fontSize: v };
              commit({ selectedTextStyle });
            }
          "
        />
      </div>
      <div class="config-row">
        <span class="config-label">颜色：</span>
        <NRadioGroup :value="selectedTextColorMode" @update:value="v => (selectedTextColorMode = v)">
          <NRadio value="default">默认</NRadio>
          <NRadio value="custom">自定义</NRadio>
        </NRadioGroup>
        <template v-if="selectedTextColorMode === 'custom'">
          <NColorPicker
            :value="selectedTextStyle.color || '#007AFF'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  selectedTextStyle = { ...selectedTextStyle, color: v };
                  commit({ selectedTextStyle });
                }
              }
            "
          />
        </template>
      </div>
    </template>

    <!-- 默认背景 -->
    <div class="config-row">
      <span class="config-label">默认背景：</span>
      <NRadioGroup
        :value="defaultBackground.mode"
        @update:value="
          v => {
            defaultBackground = { ...defaultBackground, mode: v };
            commit({ defaultBackground });
          }
        "
      >
        <NRadio value="default">默认</NRadio>
        <NRadio value="hidden">隐藏</NRadio>
        <NRadio value="custom">自定义</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="defaultBackground.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">类型：</span>
        <NSelect
          :value="defaultBackground.type || 'solid'"
          :options="[
            { label: '纯色填充', value: 'solid' },
            { label: '渐变填充', value: 'gradient' }
          ]"
          size="small"
          class="small-select"
          @update:value="
            v => {
              defaultBackground = { ...defaultBackground, type: v };
              commit({ defaultBackground });
            }
          "
        />
      </div>
      <template v-if="defaultBackground.type === 'solid'">
        <div class="config-row">
          <span class="config-label">颜色：</span>
          <NColorPicker
            :value="defaultBackground.color || '#ffffff'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  defaultBackground = { ...defaultBackground, color: v };
                  commit({ defaultBackground });
                }
              }
            "
          />
        </div>
      </template>
      <template v-else>
        <div class="config-row">
          <span class="config-label">起始颜色：</span>
          <NColorPicker
            :value="defaultBackground.gradientStart || '#ffffff'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  defaultBackground = { ...defaultBackground, gradientStart: v };
                  commit({ defaultBackground });
                }
              }
            "
          />
        </div>
        <div class="config-row">
          <span class="config-label">结束颜色：</span>
          <NColorPicker
            :value="defaultBackground.gradientEnd || '#ffffff'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  defaultBackground = { ...defaultBackground, gradientEnd: v };
                  commit({ defaultBackground });
                }
              }
            "
          />
        </div>
        <div class="config-row">
          <span class="config-label">方向：</span>
          <NSelect
            :value="defaultBackground.gradientDirection || 'leftToRight'"
            :options="dirSelectOptions"
            size="small"
            class="small-select"
            @update:value="
              v => {
                defaultBackground = { ...defaultBackground, gradientDirection: v };
                commit({ defaultBackground });
              }
            "
          />
        </div>
      </template>
    </template>

    <!--
      菜单项高度（20261216-chenweihua：从「选中菜单文字」下方挪到「默认背景」组之后）
      「默认」档 = 渲染层 CSS 的 32px（一级/二级/三级/顶部下拉项统一），原先是 44/36/36；
      「自定义」档内联覆盖，预填值与默认档同为 32，切档不会让行高突然跳一下。
    -->
    <div class="config-row">
      <span class="config-label">菜单项高度：</span>
      <NRadioGroup
        :value="menuItemHeightMode"
        @update:value="
          v => {
            menuItemHeightMode = v;
            commit({ menuItemHeight: { mode: v, value: menuItemHeightValue } });
          }
        "
      >
        <NRadio value="default">默认</NRadio>
        <NRadio value="custom">自定义</NRadio>
      </NRadioGroup>
      <template v-if="menuItemHeightMode === 'custom'">
        <NInputNumber
          :value="menuItemHeightValue"
          :min="20"
          :max="100"
          size="small"
          class="mc-num-input"
          @update:value="
            v => {
              menuItemHeightValue = v ?? 32;
              commit({ menuItemHeight: { mode: menuItemHeightMode, value: menuItemHeightValue } });
            }
          "
        />
        <span class="unit">px</span>
      </template>
    </div>

    <!-- 选中背景 -->
    <div class="config-row">
      <span class="config-label">选中背景：</span>
      <NRadioGroup
        :value="selectedBackground.mode"
        @update:value="
          v => {
            selectedBackground = { ...selectedBackground, mode: v };
            commit({ selectedBackground });
          }
        "
      >
        <NRadio value="default">默认</NRadio>
        <NRadio value="hidden">隐藏</NRadio>
        <NRadio value="custom">自定义</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="selectedBackground.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">类型：</span>
        <NSelect
          :value="selectedBackground.type || 'solid'"
          :options="[
            { label: '纯色填充', value: 'solid' },
            { label: '渐变填充', value: 'gradient' }
          ]"
          size="small"
          class="small-select"
          @update:value="
            v => {
              selectedBackground = { ...selectedBackground, type: v };
              commit({ selectedBackground });
            }
          "
        />
      </div>
      <template v-if="selectedBackground.type === 'solid'">
        <div class="config-row">
          <span class="config-label">颜色：</span>
          <NColorPicker
            :value="selectedBackground.color || '#ffffff'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  selectedBackground = { ...selectedBackground, color: v };
                  commit({ selectedBackground });
                }
              }
            "
          />
        </div>
      </template>
      <template v-else>
        <div class="config-row">
          <span class="config-label">起始颜色：</span>
          <NColorPicker
            :value="selectedBackground.gradientStart || '#ffffff'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  selectedBackground = { ...selectedBackground, gradientStart: v };
                  commit({ selectedBackground });
                }
              }
            "
          />
        </div>
        <div class="config-row">
          <span class="config-label">结束颜色：</span>
          <NColorPicker
            :value="selectedBackground.gradientEnd || '#007AFF'"
            size="small"
            @update:value="
              v => {
                if (v) {
                  selectedBackground = { ...selectedBackground, gradientEnd: v };
                  commit({ selectedBackground });
                }
              }
            "
          />
        </div>
        <div class="config-row">
          <span class="config-label">方向：</span>
          <NSelect
            :value="selectedBackground.gradientDirection || 'leftToRight'"
            :options="dirSelectOptions"
            size="small"
            class="small-select"
            @update:value="
              v => {
                selectedBackground = { ...selectedBackground, gradientDirection: v };
                commit({ selectedBackground });
              }
            "
          />
        </div>
      </template>
    </template>

    <!-- 指示条颜色 -->
    <div class="config-row">
      <span class="config-label">指示条颜色：</span>
      <NColorPicker
        :value="selectedIndicatorColor"
        size="small"
        @update:value="
          v => {
            if (v) {
              selectedIndicatorColor = v;
              commit({ selectedIndicatorColor });
            }
          }
        "
      />
    </div>

    <!-- 分级菜单样式 -->
    <div class="mc-section-title">分级菜单样式</div>
    <details class="mc-level-details">
      <summary class="mc-level-summary">一级菜单样式</summary>
      <MenuLevelStyleEditorBlock
        :model-value="level1Style"
        @update:model-value="
          v => {
            level1Style = v;
            commit({ level1Style: v });
          }
        "
      />
    </details>
    <details class="mc-level-details">
      <summary class="mc-level-summary">二级菜单样式</summary>
      <MenuLevelStyleEditorBlock
        :model-value="level2Style"
        @update:model-value="
          v => {
            level2Style = v;
            commit({ level2Style: v });
          }
        "
      />
    </details>
    <details class="mc-level-details">
      <summary class="mc-level-summary">三级菜单样式</summary>
      <MenuLevelStyleEditorBlock
        :model-value="level3Style"
        @update:model-value="
          v => {
            level3Style = v;
            commit({ level3Style: v });
          }
        "
      />
    </details>

    <!-- 显示容器：绑定后点菜单在该业务容器内打开，不绑定则新浏览器标签页打开 -->
    <div v-if="containerOptions.length > 1" class="config-row">
      <span class="config-label">显示容器：</span>
      <NSelect
        :value="contentContainerId"
        :options="containerOptions"
        clearable
        :consistent-menu-width="false"
        class="mc-container-select"
        @update:value="
          v => {
            contentContainerId = v ?? '';
            commit({ contentContainerId });
          }
        "
      />
    </div>
  </div>
</template>

<style scoped>
.menu-config-block {
  position: relative;
}
/* label 宽 110px（旧版特殊，覆盖公共 64px）；左对齐与全局一致，不换行 */
/* 2026-10-10：原先此处 scoped 覆盖 `.config-label{110px}`，与全局同值但靠
 * [data-v-x] 属性选择器取胜，属于「同值不同源」的隐患（改一处漏一处）。
 * 现已删除 —— 全局 config-block.css 已统一提供 110px 等宽 label。
 * 见该文件「铁律④」的说明。 */
.inline-label {
  font-size: 13px;
  color: #666;
  flex-shrink: 0;
}
.mc-red {
  color: #ef4444;
}
.mc-num-input {
  width: 76px;
}
/* 20261217-chenweihua：「显示容器」下拉。
 * 这一项的 label 是「容器名(节点ID)」的长文本（例：业务容器(biz_cpxmpul05u)），
 * 面板里其它下拉用的公共 .small-select 被锁死 140px（那是按「图片填充」这类 4 字短词定的），
 * 长名称必然被截成「业务容器(biz_c…」。故本项单独放宽到 260px，能容纳「7 字容器名 + 雪花 ID」。
 * 之所以不用 flex:1 拉满剩余宽度：本块同时挂在 960px 设置弹窗和更窄的业务容器分栏右栏里，
 * 拉满会让弹窗里这一个控件明显比其它行长出一截，破坏行对齐的视觉节奏。
 * min-width:0 是给窄分栏留的退路 —— 挤不下时先收缩（框内自动省略号），
 * 完整名称由 :consistent-menu-width="false" 的下拉弹层（按最长选项自适应）兜底。
 *  !important 与 `.config-row >` 组合都是必需的：
 *  全局 config-block.css 有 `.config-row > .n-select { flex: 0 0 auto !important }`，
 *  naive-ui 又可能给 .n-select 加 min-width:max-content，普通声明压不住。 */
.config-row > .mc-container-select {
  width: 260px !important;
  min-width: 0 !important;
  flex: 0 1 260px !important;
}
/* 下拉弹层自适应：naive-ui 默认 width:'target'（弹层=触发框宽），
 * 关掉 consistent-menu-width 后弹层按最长选项撑开，长名称整条可见（同 hr/attendance/schedule.vue 口径）。
 * 副作用是弹层禁用虚拟滚动（naive-ui 内部：virtualScroll && consistentMenuWidth），
 * 这里选项只有页面上的业务容器，数量级远不到需要虚拟滚动的程度。 */
.mc-help-btn {
  position: absolute;
  top: -2px;
  right: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3, rgb(136, 136, 136));
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: all 0.2s;
  z-index: 1;
}
.mc-help-btn:hover {
  color: #409eff;
  background: #ecf5ff;
}
.mc-help-content {
  font-size: 13px;
  line-height: 1.8;
  color: #6b7280;
  max-height: 55vh;
  overflow-y: auto;
}
.mc-help-content h4 {
  margin: 14px 0 6px;
  padding-left: 8px;
  font-size: 14px;
  color: #1f2937;
  border-left: 3px solid #409eff;
}
.mc-help-content ul {
  margin: 0;
  padding-left: 20px;
}
.mc-help-content li {
  margin-bottom: 2px;
}
.mc-help-content b {
  color: #1f2937;
}
.mc-help-tip {
  margin: 2px 0 6px;
  font-size: 12px;
  color: #9ca3af;
}
.mc-section-title {
  margin: 14px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
}
.mc-level-details {
  margin-bottom: 8px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.mc-level-summary {
  padding: 8px 10px;
  font-size: 12px;
  font-weight: 500;
  color: #4b5563;
  background: #f9fafb;
  cursor: pointer;
  user-select: none;
}
.mc-level-details > :not(summary) {
  padding: 10px;
}
.is-hidden {
  display: none;
}
</style>
