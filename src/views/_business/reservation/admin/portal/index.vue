<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 门户与品牌页 /reservation/admin/portal：5 形态门户的列表与编辑抽屉 + 实时预览。
 * 编辑颜色/LOGO 立即在右侧预览生效（P4-25）：预览用内联卡片 + iframe 双层，
 * iframe 指向 /portal/{portalKey}，保存后刷新即见真实效果。
 *
 * 依赖：portalAdminApi。
 * 约束：色值输入用原生 color input + hex 文本双通道；布局区块顺序用 JSON 编辑。
 */
import { onMounted, ref } from 'vue';
import { NButton, NColorPicker, NEmpty, NInput, NSelect } from 'naive-ui';
import { portalAdminApi } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const rows = ref<Api.Reservation.PortalAdmin[]>([]);
const showEdit = ref(false);
const editing = ref<Partial<Api.Reservation.PortalAdmin>>({});
const saving = ref(false);

async function load() {
  try {
    const res = await portalAdminApi.page({ pageNum: 1, pageSize: 20 });
    rows.value = res.data?.rows ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[admin/portal] load failed:', e);
    rows.value = [];
  }
}

function edit(row: Api.Reservation.PortalAdmin) {
  editing.value = { ...row };
  showEdit.value = true;
}

function create() {
  editing.value = {
    portalKey: '',
    bizForm: 'booking',
    siteName: '',
    brandColor: '#0ea5e9',
    accentColor: '#22d3ee',
    radiusStyle: 'rounded',
    density: 'compact',
    themeMode: 'light',
    bannerUrls: [],
    quickEntries: [],
    layoutBlocks: [],
    navLabels: {},
    actionLabels: {},
    statusLabels: {}
  };
  showEdit.value = true;
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    const res = await portalAdminApi.save(editing.value as Record<string, unknown>);
    if (!res.error) {
      showEdit.value = false;
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[admin/portal] save failed:', e);
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="pa">
    <div class="pa__list">
      <div class="pa__toolbar">
        <NButton type="primary" size="small" @click="create">+ add portal</NButton>
      </div>
      <div v-for="r in rows" :key="r.id" class="pa__row">
        <span class="pa__swatch" :style="{ background: r.brandColor }" />
        <div class="pa__main">
          <strong>{{ r.siteName }}</strong>
          <span>{{ r.portalKey }} · {{ r.bizForm }}</span>
        </div>
        <NButton quaternary type="primary" size="tiny" @click="edit(r)">{{ t('action', 'edit') }}</NButton>
      </div>
      <NEmpty v-if="!rows.length" description="no portals" class="pa__empty" />
    </div>

    <!-- 编辑 + 实时预览 -->
    <div v-if="showEdit" class="pa__editor">
      <div class="pa__form">
        <label>
          portalKey
          <NInput :value="editing.portalKey ?? ''" @update:value="(v: string) => (editing.portalKey = v)" />
        </label>
        <label>
          siteName
          <NInput :value="editing.siteName ?? ''" @update:value="(v: string) => (editing.siteName = v)" />
        </label>
        <label>
          siteSubtitle
          <NInput :value="editing.siteSubtitle ?? ''" @update:value="(v: string) => (editing.siteSubtitle = v)" />
        </label>
        <label>
          bizForm
          <NSelect
            :value="editing.bizForm ?? 'booking'"
            :options="['booking', 'signup', 'workorder', 'repair', 'onsite'].map(v => ({ label: v, value: v }))"
            @update:value="(v: string) => (editing.bizForm = v as Api.Reservation.BizForm)"
          />
        </label>
        <label>
          heroTitle
          <NInput :value="editing.heroTitle ?? ''" @update:value="(v: string) => (editing.heroTitle = v)" />
        </label>
        <label>
          noticeText
          <NInput
            :value="editing.noticeText ?? ''"
            type="textarea"
            :rows="2"
            @update:value="(v: string) => (editing.noticeText = v)"
          />
        </label>
        <div class="pa__colors">
          <label>
            brand
            <NColorPicker
              :value="editing.brandColor ?? '#000000'"
              :show-alpha="false"
              size="small"
              @update:value="(v: string) => (editing.brandColor = v)"
            />
          </label>
          <label>
            accent
            <NColorPicker
              :value="editing.accentColor ?? '#000000'"
              :show-alpha="false"
              size="small"
              @update:value="(v: string) => (editing.accentColor = v)"
            />
          </label>
        </div>
        <label>
          radius
          <NSelect
            :value="editing.radiusStyle ?? 'rounded'"
            :options="[
              { label: 'flat', value: 'flat' },
              { label: 'rounded', value: 'rounded' }
            ]"
            @update:value="(v: string) => (editing.radiusStyle = v as 'flat' | 'rounded')"
          />
        </label>
        <label>
          layoutBlocks (json)
          <textarea
            :value="JSON.stringify(editing.layoutBlocks ?? [])"
            rows="4"
            @change="editing.layoutBlocks = JSON.parse(($event.target as HTMLTextAreaElement).value || '[]')"
          />
        </label>
        <div class="pa__save">
          <NButton type="primary" :loading="saving" @click="save">{{ t('action', 'save') }}</NButton>
        </div>
      </div>

      <!-- 实时预览：色值改了立刻映射到预览卡片；iframe 看真实门户 -->
      <div class="pa__preview">
        <div class="pa__mock" :style="{ background: '#f6f8fb' }">
          <div
            class="pa__mock-nav"
            :style="{ background: editing.brandColor, borderRadius: editing.radiusStyle === 'flat' ? '0' : '8px' }"
          >
            {{ editing.siteName }}
          </div>
          <div class="pa__mock-hero" :style="{ color: editing.brandColor }">{{ editing.heroTitle || 'hero' }}</div>
          <div class="pa__mock-cards">
            <span v-for="i in 3" :key="i" class="pa__mock-card" :style="{ borderTopColor: editing.accentColor }" />
          </div>
        </div>
        <!--
          20261007-chenweihua：预览地址必须带 rsvp/ 一段。
          路由注册在 elegant-router 里是 /portal/rsvp/:portalKey（portal 的子路由），
          早前这里写成 /portal/${portalKey}，与注册路径差一段 → 预览恒 404。
        -->
        <iframe
          v-if="editing.portalKey"
          :key="editing.portalKey"
          :src="`/portal/rsvp/${editing.portalKey}`"
          class="pa__iframe"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.pa {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pa__toolbar {
  display: flex;
  justify-content: flex-end;
}
.pa__add {
  border: none;
  background: var(--rsv-primary, #0ea5e9);
  color: #fff;
  border-radius: 6px;
  padding: 7px 18px;
  cursor: pointer;
}
.pa__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  margin-bottom: 6px;
}
.pa__swatch {
  width: 14px;
  height: 14px;
  border-radius: 4px;
}
.pa__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
}
.pa__main span {
  color: var(--text-3);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.pa__row button {
  border: none;
  background: transparent;
  color: var(--rsv-primary, #0ea5e9);
  cursor: pointer;
}
.pa__empty {
  text-align: center;
  color: var(--text-3);
  padding: 32px 0;
}
.pa__editor {
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 16px;
}
.pa__form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  padding: 16px;
}
.pa__form label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}
.pa__form input,
.pa__form select,
.pa__form textarea {
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 13px;
}
.pa__colors {
  display: flex;
  gap: 12px;
}
.pa__colors label {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
}
.pa__colors input[type='color'] {
  width: 34px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
}
.pa__save {
  display: flex;
  justify-content: flex-end;
}
.pa__save button {
  border: none;
  background: var(--rsv-primary, #0ea5e9);
  color: #fff;
  border-radius: 6px;
  padding: 8px 24px;
  cursor: pointer;
}
.pa__preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pa__mock {
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 10px;
  padding: 14px;
}
.pa__mock-nav {
  color: #fff;
  padding: 10px 16px;
  font-size: 14px;
  font-weight: 600;
}
.pa__mock-hero {
  margin: 18px 4px 10px;
  font-size: 22px;
  font-weight: 700;
}
.pa__mock-cards {
  display: flex;
  gap: 10px;
}
.pa__mock-card {
  flex: 1;
  height: 64px;
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-top: 3px solid;
  border-radius: 8px;
}
.pa__iframe {
  width: 100%;
  height: 420px;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 10px;
  background: var(--surface-bg-color);
}
</style>
