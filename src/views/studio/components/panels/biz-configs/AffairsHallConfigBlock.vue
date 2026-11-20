<!--
  20261101-chenweihua
  AffairsHallConfigBlock — 办事平台设置块（画布节点悬浮工具条「设置」弹窗内）。

  意图：把 /wecom/edit 里**能直接改观感**的那几项搬进画布，拖进来即可调：
    系统名称 / 副标题 / 欢迎语 / 主题色 / Logo / 数据统计看板 / 导航菜单绑定 /
    Banner 轮播、应用入口、公告栏目。
  顶部通栏链接（headerLinks）与内容区 5 个区块（contentRows）牵涉应用/栏目选择器，
  属于 /wecom/edit 的职责，这里刻意不做 —— 画布内按大厅默认内容渲染。

  依赖：types/business/affairsHall（字段与默认值）
         core/specific/imageUpload（统一附件口径，Logo 上传）
  被依赖：components/panels/BizSpecificPanel.vue（bizType === 'affairsHall' 分支）

  约束：
    1. 根节点必须是 .bcfg-block：BizConfigDialog 的三列网格只认这个类，
       块内必须自己再起一层 .ahc-grid，否则字段会一条直线排下来（开发指南 §6.2）。
    2. 只提交差异字段（emit('commit', patch)），整包合并交给 BizSpecificPanel。
    3. 控件用原生 input + .bcfg-* 类，风格与登录页面设置块一致，不混入 naive-ui。
    4. 文本字段走「本地 ref + input 事件提交」，赋值写在模板里：
       ref 在模板里自动解包，把 ref 当参数传给辅助函数拿到的是字符串，回写会静默失效
       （开发指南 §6.5 坑 1）。
    5. 回显必须整体重取（watch(cfg)），只 watch 单个字段会漏掉「换选了另一个同类型节点」。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { uploadStudioImage } from '../../../core/specific/imageUpload';
import { type AffairsHallConfig, DEFAULT_AFFAIRS_HALL_CONFIG } from '../../../types/business/affairsHall';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

/** 回显源：配置缺项一律落默认值（只声明了 type + dynamicData，其余交给大厅兜底） */
function cfg(): AffairsHallConfig {
  return { ...DEFAULT_AFFAIRS_HALL_CONFIG, ...(props.config as AffairsHallConfig) };
}

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

// ---------- 文本类字段：本地态 + 外部变化整体同步 ----------
const systemName = ref('');
const systemSubtitle = ref('');
const welcomeText = ref('');
const themeColor = ref('');
const logoUrl = ref('');
const menuBinding = ref('');
const bannerCarousel = ref('');
const bannerApp = ref('');
const bannerNoticeColumn = ref('');
// 开关也走本地态：模板里现算 cfg() 每次渲染都会新建对象，响应式追踪不到
const dynamicData = ref(true);

/** 取默认值的分支收进 read，赋值逐条显式写出（避免 ESLint complexity 顶到上限） */
type TextKey =
  | 'systemName'
  | 'systemSubtitle'
  | 'welcomeText'
  | 'themeColor'
  | 'logoUrl'
  | 'menuBinding'
  | 'bannerCarousel'
  | 'bannerApp'
  | 'bannerNoticeColumn';

function syncState(val: AffairsHallConfig) {
  const read = (key: TextKey): string => String(val[key] ?? DEFAULT_AFFAIRS_HALL_CONFIG[key] ?? '');
  systemName.value = read('systemName');
  systemSubtitle.value = read('systemSubtitle');
  welcomeText.value = read('welcomeText');
  themeColor.value = read('themeColor');
  logoUrl.value = read('logoUrl');
  menuBinding.value = read('menuBinding');
  bannerCarousel.value = read('bannerCarousel');
  bannerApp.value = read('bannerApp');
  bannerNoticeColumn.value = read('bannerNoticeColumn');
  dynamicData.value = val.dynamicData ?? true;
}

// 立即同步一次初值，之后跟着配置变化走
syncState(cfg());
watch(cfg, syncState);

/** 主题色色块回显：空值（跟随全局主题）时给大厅默认主色占位 */
const themeColorSwatch = computed(() => themeColor.value || '#165DFF');

// ---------- Logo 上传（统一附件服务，落相对 fileHref） ----------
const logoInputRef = ref<HTMLInputElement | null>(null);
const uploading = ref(false);

async function onLogoChoose(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  // 清空选择：同一个文件第二次选也要能触发 change
  input.value = '';
  if (!file) return;
  uploading.value = true;
  try {
    const src = await uploadStudioImage(file);
    logoUrl.value = src;
    commit({ logoUrl: src });
  } catch (e) {
    window.$message?.error?.('Logo 上传失败，请换一张图片重试');
    // eslint-disable-next-line no-console -- 设置面板上传失败需输出调试信息
    console.error('[AffairsHall] Logo 上传失败', e);
  } finally {
    uploading.value = false;
  }
}

/** 清除 Logo：大厅会回退到 🏛️ 兜底图标 */
function clearLogo() {
  logoUrl.value = '';
  commit({ logoUrl: '' });
}

function onDynamicDataToggle(checked: boolean) {
  dynamicData.value = checked;
  commit({ dynamicData: checked });
}
</script>

<template>
  <div class="bcfg-block">
    <h4 class="bcfg-block__title">办事平台</h4>

    <div class="ahc-grid">
      <!-- Logo：上传 / 预览 / 清除 -->
      <div class="bcfg-field bcfg-field--full">
        <label class="bcfg-label">Logo</label>
        <div class="ahc-logo-row">
          <img v-if="logoUrl" class="ahc-logo" :src="logoUrl" alt="" />
          <input ref="logoInputRef" class="studio-sr-only" type="file" accept="image/*" @change="onLogoChoose" />
          <button type="button" class="ahc-upload" :disabled="uploading" @click="logoInputRef?.click()">
            {{ uploading ? '上传中…' : logoUrl ? '更换图片' : '上传图片' }}
          </button>
          <button v-if="logoUrl" type="button" class="ahc-clear" @click="clearLogo">清除</button>
          <span class="bcfg-hint">留空则用 🏛️ 兜底图标</span>
        </div>
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">系统名称</label>
        <input
          type="text"
          class="bcfg-input"
          :value="systemName"
          placeholder="例如：某某市政务办事大厅"
          @input="
            systemName = ($event.target as HTMLInputElement).value;
            commit({ systemName });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">系统副标题</label>
        <input
          type="text"
          class="bcfg-input"
          :value="systemSubtitle"
          placeholder="例如：一网通办 · 在线申报 · 进度查询"
          @input="
            systemSubtitle = ($event.target as HTMLInputElement).value;
            commit({ systemSubtitle });
          "
        />
      </div>

      <div class="bcfg-field bcfg-field--full">
        <label class="bcfg-label">顶部通栏欢迎语</label>
        <input
          type="text"
          class="bcfg-input"
          :value="welcomeText"
          placeholder="留空则用系统默认欢迎语"
          @input="
            welcomeText = ($event.target as HTMLInputElement).value;
            commit({ welcomeText });
          "
        />
      </div>

      <!-- 主题色：色块 + 文本双绑定；文本清空即恢复「跟随全局主题」 -->
      <div class="bcfg-field">
        <label class="bcfg-label">主题色</label>
        <div class="ahc-color-row">
          <input
            type="color"
            class="ahc-color"
            :value="themeColorSwatch"
            @input="
              themeColor = ($event.target as HTMLInputElement).value;
              commit({ themeColor });
            "
          />
          <input
            type="text"
            class="bcfg-input"
            :value="themeColor"
            placeholder="留空跟随全局主题"
            @input="
              themeColor = ($event.target as HTMLInputElement).value;
              commit({ themeColor });
            "
          />
        </div>
      </div>

      <div class="bcfg-field">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="dynamicData"
            @change="onDynamicDataToggle(($event.target as HTMLInputElement).checked)"
          />
          <span>显示数据统计看板</span>
        </label>
      </div>

      <!-- 绑定项：留空一律由大厅回退到默认内容 -->
      <div class="bcfg-field">
        <label class="bcfg-label">导航菜单绑定</label>
        <input
          type="text"
          class="bcfg-input"
          :value="menuBinding"
          placeholder="菜单管理 ID，留空用默认导航"
          @input="
            menuBinding = ($event.target as HTMLInputElement).value;
            commit({ menuBinding });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">Banner 轮播绑定</label>
        <input
          type="text"
          class="bcfg-input"
          :value="bannerCarousel"
          placeholder="轮播图 ID，留空用默认三张"
          @input="
            bannerCarousel = ($event.target as HTMLInputElement).value;
            commit({ bannerCarousel });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">Banner 应用入口</label>
        <input
          type="text"
          class="bcfg-input"
          :value="bannerApp"
          placeholder="应用名称，留空隐藏该入口"
          @input="
            bannerApp = ($event.target as HTMLInputElement).value;
            commit({ bannerApp });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">Banner 公告栏目</label>
        <input
          type="text"
          class="bcfg-input"
          :value="bannerNoticeColumn"
          placeholder="栏目名称，留空隐藏公告卡片"
          @input="
            bannerNoticeColumn = ($event.target as HTMLInputElement).value;
            commit({ bannerNoticeColumn });
          "
        />
      </div>

      <div class="bcfg-field bcfg-field--full">
        <span class="bcfg-hint">
          顶部通栏链接与内容区区块（应用/栏目/更多地址）在「办事大厅编辑」页配置，画布内按默认内容渲染。
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 块内栅格：外层 .biz-dialog--grid 只把整个 .bcfg-block 当 grid 容器，块内不会自动分列 */
.ahc-grid {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  align-content: start;
}

.ahc-grid .bcfg-field {
  margin-bottom: 0;
  min-width: 0;
}

/* Logo 行：预览图 + 上传/清除按钮 + 说明，允许换行避免挤爆窄列 */
.ahc-logo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.ahc-logo {
  width: 36px;
  height: 36px;
  object-fit: contain;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}

.ahc-upload,
.ahc-clear {
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
  color: #2563eb;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 4px;
  cursor: pointer;
}

.ahc-upload:disabled {
  cursor: default;
  opacity: 0.6;
}

.ahc-clear {
  color: #ef4444;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #fecaca;
}

/* 主题色：色块固定窄宽，文本吃满剩余宽度 */
.ahc-color-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ahc-color {
  flex: 0 0 36px;
  width: 36px;
  height: 32px;
  padding: 0;
  margin-top: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  cursor: pointer;
}
</style>
