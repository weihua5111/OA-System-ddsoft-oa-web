<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 门户与品牌页 /reservation/admin/portal：卡片式门户清单 + 预览弹层 + 抽屉编辑。
 * 保存仍走 portalAdminApi.save（按 id / portalKey 覆盖），敏感信息无接口字段不臆造。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NColorPicker, NDrawer, NDrawerContent, NForm, NFormItem, NInput, NModal, NSelect } from 'naive-ui';
import { portalAdminApi } from '@/service/api/reservation';
import { DEFAULT_PORTAL_KEY, usePortalText } from '@/hooks/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';
import RsvStat from '../../components/RsvStat.vue';

const { t } = usePortalText();
const MODAL_STYLE = { width: '760px' };
const rows = ref<Api.Reservation.PortalAdmin[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const BIZ_OPTIONS = [
  { label: '会议空间预约', value: 'booking' },
  { label: '活动报名', value: 'signup' },
  { label: '工单处理', value: 'workorder' },
  { label: '设施报修', value: 'repair' },
  { label: '上门服务', value: 'onsite' }
];
const RADIUS_OPTIONS = [
  { label: '直角', value: 'flat' },
  { label: '圆角', value: 'rounded' }
];
const TEXT_FIELDS = [
  {
    key: 'portalKey',
    label: '门户标识（英文 key，如 booking）',
    placeholder: 'booking / signup / workorder / repair / onsite',
    textarea: false
  },
  { key: 'siteName', label: '站点名称', placeholder: '显示在门户顶栏的站点名', textarea: false },
  { key: 'siteSubtitle', label: '站点副标题', placeholder: '一句话说明本站点提供什么服务', textarea: false },
  { key: 'heroTitle', label: '首页主标题', placeholder: '服务广场顶部主视觉标题', textarea: false },
  { key: 'heroSubtitle', label: '首页副标题', placeholder: '主视觉下方的补充说明', textarea: false },
  { key: 'noticeText', label: '公告文案', placeholder: '显示在主视觉下方的公告条，留空则不展示', textarea: true }
] as const;
type TextFieldKey = (typeof TEXT_FIELDS)[number]['key'];

function bizLabel(v: string | undefined): string {
  return BIZ_OPTIONS.find(o => o.value === v)?.label ?? v ?? '';
}
const showEdit = ref(false);
const editing = ref<Partial<Api.Reservation.PortalAdmin>>({});
const saving = ref(false);
const previewTarget = ref<Api.Reservation.PortalAdmin | null>(null);

const stats = computed(() => {
  const list = rows.value;
  return {
    total: list.length,
    bizCount: new Set(list.map(r => r.bizForm).filter(Boolean)).size,
    entries: list.reduce((s, r) => s + (r.quickEntries ?? []).length, 0)
  };
});
const entryList = computed(() => editing.value.quickEntries ?? []);

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await portalAdminApi.page({ pageNum: 1, pageSize: 20 });
    if (res?.error) {
      rows.value = [];
      loadFailed.value = true;
      return;
    }
    rows.value = res.data?.rows ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[admin/portal] load failed:', e);
    rows.value = [];
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function edit(row: Api.Reservation.PortalAdmin) {
  editing.value = { ...row, quickEntries: (row.quickEntries ?? []).map(e => ({ ...e })) };
  showEdit.value = true;
}

function create() {
  editing.value = {
    portalKey: '',
    bizForm: 'booking',
    siteName: '',
    heroTitle: '',
    heroSubtitle: '',
    noticeText: '',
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

function setField(key: TextFieldKey, value: string) {
  editing.value[key] = value;
}

function setBizForm(v: string) {
  editing.value.bizForm = v as Api.Reservation.BizForm;
}

function setRadius(v: string) {
  editing.value.radiusStyle = v as 'flat' | 'rounded';
}

function openPreview(row: Api.Reservation.PortalAdmin) {
  previewTarget.value = row;
}

async function save() {
  if (saving.value) return;
  if (!String(editing.value.portalKey ?? '').trim()) {
    window.$message?.warning('请填写门户标识（英文 key，例如 booking）');
    return;
  }
  saving.value = true;
  try {
    const res = await portalAdminApi.save(editing.value as Record<string, unknown>);
    if (!res.error) {
      showEdit.value = false;
      window.$message?.success('门户配置已保存');
      load();
    } else {
      window.$message?.error((res.error as Error).message || '保存失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[admin/portal] save failed:', e);
    window.$message?.error((e as Error)?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

/** 布局区块 JSON 手工编辑时先校验再回写，非法 JSON 只提示不清空已有配置 */
function onBlocksChange(e: Event) {
  const raw = (e.target as HTMLTextAreaElement).value.trim() || '[]';
  try {
    const parsed = JSON.parse(raw);
    editing.value.layoutBlocks = Array.isArray(parsed) ? parsed : [];
  } catch {
    window.$message?.warning('布局区块不是合法的 JSON，请检查括号与引号');
  }
}

function addEntry() {
  editing.value.quickEntries = [
    ...(editing.value.quickEntries ?? []),
    { bizForm: editing.value.bizForm ?? 'booking', icon: 'grid', title: '', route: '' }
  ];
}

function removeEntry(index: number) {
  editing.value.quickEntries = (editing.value.quickEntries ?? []).filter((_, i) => i !== index);
}

function updateEntry(index: number, field: 'title' | 'route' | 'icon', value: string) {
  editing.value.quickEntries = (editing.value.quickEntries ?? []).map((item, i) =>
    i === index ? { ...item, [field]: value } : item
  );
}

onMounted(load);
</script>

<template>
  <div class="rsv-page pa">
    <RsvPageHead
      title="门户配置"
      icon="palette"
      subtitle="维护五形态门户的站点名称、首页主视觉、品牌配色与快捷入口；保存后前台门户即时生效"
    >
      <template #actions>
        <NButton secondary size="small" :loading="loading" @click="load">
          <template #icon>
            <RsvIcon name="refresh" :size="15" />
          </template>
          刷新
        </NButton>
        <NButton type="primary" size="small" @click="create">
          <template #icon>
            <RsvIcon name="plus" :size="15" />
          </template>
          新增门户
        </NButton>
      </template>
    </RsvPageHead>

    <div class="rsv-grid--stats">
      <RsvStat label="门户总数" :value="stats.total" hint="当前已配置的门户数量" icon="palette" />
      <RsvStat label="覆盖业务形态" :value="stats.bizCount" hint="不同业务形态数量" icon="layers" tone="info" />
      <RsvStat label="快捷入口总数" :value="stats.entries" hint="全部门户快捷入口数量" icon="grid" tone="success" />
    </div>

    <div v-if="loadFailed && !rows.length" class="rsv-panel">
      <RsvEmpty icon="warn" title="门户列表加载失败" description="请检查网络或稍后重试，已保存的配置不会受影响。">
        <NButton type="primary" size="small" :loading="loading" @click="load">重新加载</NButton>
      </RsvEmpty>
    </div>
    <div v-else-if="!rows.length && !loading" class="rsv-panel">
      <RsvEmpty
        icon="palette"
        title="暂无门户配置"
        description="点击「新增门户」创建第一个门户，配置站点名称与品牌色。"
      >
        <NButton type="primary" size="small" @click="create">新增第一个门户</NButton>
      </RsvEmpty>
    </div>
    <div v-else class="pa__list">
      <article v-for="r in rows" :key="r.id" class="rsv-panel pa__row">
        <span class="pa__swatch" :style="{ background: r.brandColor || 'var(--pv-fill)' }" />
        <div class="pa__main">
          <div class="pa__title-row rsv-toolbar">
            <strong class="pa__site">{{ r.siteName || r.portalKey || '未命名门户' }}</strong>
            <span class="rsv-chip rsv-chip--primary">{{ bizLabel(r.bizForm) }}</span>
            <span v-if="r.portalKey === DEFAULT_PORTAL_KEY" class="rsv-chip rsv-chip--success">默认门户</span>
          </div>
          <p class="pa__meta rsv-toolbar">
            <span>标识 {{ r.portalKey || '--' }}</span>
            <span>主色 {{ r.brandColor || '--' }}</span>
            <span>快捷入口 {{ (r.quickEntries ?? []).length }} 个</span>
            <span>首页标题 {{ r.heroTitle || '未设置' }}</span>
          </p>
        </div>
        <div class="pa__ops">
          <NButton quaternary type="primary" size="tiny" @click="openPreview(r)">预览</NButton>
          <NButton quaternary type="primary" size="tiny" @click="edit(r)">{{ t('action', 'edit') }}</NButton>
        </div>
      </article>
    </div>

    <NDrawer :show="showEdit" :width="560" @update:show="(v: boolean) => (showEdit = v)">
      <NDrawerContent :title="editing.id ? '编辑门户' : '新增门户'" closable>
        <div class="pa__editor">
          <NForm class="pa__form" label-placement="top" size="small">
            <NFormItem v-for="f in TEXT_FIELDS" :key="f.key" :label="f.label">
              <NInput
                :class="`pa__f-${f.key}`"
                :value="editing[f.key] ?? ''"
                :type="f.textarea ? 'textarea' : 'text'"
                :placeholder="f.placeholder"
                @update:value="(v: string) => setField(f.key, v)"
              />
            </NFormItem>
            <NFormItem label="业务形态">
              <NSelect
                class="pa__f-bizForm"
                :value="editing.bizForm ?? 'booking'"
                :options="BIZ_OPTIONS"
                @update:value="setBizForm"
              />
            </NFormItem>
            <div class="pa__colors">
              <NFormItem label="主题色">
                <NColorPicker
                  class="pa__f-brand"
                  :value="editing.brandColor ?? '#000000'"
                  :show-alpha="false"
                  size="small"
                  @update:value="(v: string) => (editing.brandColor = v)"
                />
              </NFormItem>
              <NFormItem label="强调色">
                <NColorPicker
                  class="pa__f-accent"
                  :value="editing.accentColor ?? '#000000'"
                  :show-alpha="false"
                  size="small"
                  @update:value="(v: string) => (editing.accentColor = v)"
                />
              </NFormItem>
            </div>
            <NFormItem label="圆角风格">
              <NSelect
                class="pa__f-radius"
                :value="editing.radiusStyle ?? 'rounded'"
                :options="RADIUS_OPTIONS"
                @update:value="setRadius"
              />
            </NFormItem>
            <div class="pa__entries-head rsv-toolbar">
              <span class="pa__section-title">快捷入口（共 {{ entryList.length }} 个）</span>
              <NButton size="tiny" secondary type="primary" @click="addEntry">
                <template #icon>
                  <RsvIcon name="plus" :size="13" />
                </template>
                添加入口
              </NButton>
            </div>
            <div v-if="entryList.length" class="pa__entries">
              <div v-for="(entry, idx) in entryList" :key="idx" class="pa__entry rsv-toolbar">
                <NInput
                  class="pa__entry-title"
                  size="small"
                  :value="entry.title"
                  placeholder="入口标题"
                  @update:value="(v: string) => updateEntry(idx, 'title', v)"
                />
                <NInput
                  class="pa__entry-route"
                  size="small"
                  :value="entry.route"
                  placeholder="跳转路径 /reservation/my"
                  @update:value="(v: string) => updateEntry(idx, 'route', v)"
                />
                <NInput
                  class="pa__entry-icon"
                  size="small"
                  :value="entry.icon"
                  placeholder="图标名"
                  @update:value="(v: string) => updateEntry(idx, 'icon', v)"
                />
                <NButton size="tiny" quaternary type="error" @click="removeEntry(idx)">移除</NButton>
              </div>
            </div>
            <p v-else class="rsv-faint">暂无快捷入口，点击「+ 添加入口」配置首页按钮。</p>
            <NFormItem label="首页区块（高级 JSON，按顺序渲染）">
              <textarea
                class="pa__blocks"
                :value="JSON.stringify(editing.layoutBlocks ?? [])"
                rows="3"
                @change="onBlocksChange"
              />
            </NFormItem>
          </NForm>
          <div class="pa__save rsv-toolbar">
            <NButton size="small" @click="showEdit = false">取消</NButton>
            <NButton type="primary" size="small" :loading="saving" @click="save">{{ t('action', 'save') }}</NButton>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal
      :show="!!previewTarget"
      preset="card"
      title="门户预览"
      :style="MODAL_STYLE"
      @update:show="(v: boolean) => !v && (previewTarget = null)"
    >
      <div v-if="previewTarget" class="pa__preview">
        <div class="pa__mock">
          <div
            class="pa__mock-nav"
            :style="{
              background: previewTarget.brandColor || 'var(--pv-primary)',
              borderRadius: previewTarget.radiusStyle === 'flat' ? '0' : '8px'
            }"
          >
            {{ previewTarget.siteName }}
          </div>
          <div class="pa__mock-hero" :style="{ color: previewTarget.brandColor || 'var(--pv-primary)' }">
            {{ previewTarget.heroTitle || '首页主标题预览' }}
          </div>
        </div>
        <iframe
          v-if="previewTarget.portalKey"
          :key="previewTarget.portalKey"
          :src="`/portal/rsvp/${previewTarget.portalKey}`"
          class="pa__iframe"
        />
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.pa__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
  gap: 14px;
}
.pa__row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
}
.pa__swatch {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 4px);
  border: 1px solid var(--pv-border-soft);
}
.pa__main {
  flex: 1;
  min-width: 0;
}
.pa__main,
.pa__editor,
.pa__preview,
.pa__entries {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pa__ops {
  display: inline-flex;
  flex: none;
  gap: 2px;
}
.pa__site {
  font-size: 14px;
  color: var(--pv-text);
}
.pa__meta {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.pa__colors {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.pa__entries-head {
  justify-content: space-between;
}
.pa__section-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.pa__entry-title,
.pa__entry-icon {
  width: 88px;
  flex: none;
}
.pa__entry-route {
  flex: 1;
  min-width: 0;
}
.pa__blocks {
  width: 100%;
  min-height: 64px;
  padding: 6px 8px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  color: var(--pv-text);
}
.pa__save {
  justify-content: flex-end;
}
.pa__mock {
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 2px);
  padding: 14px;
  background: var(--pv-fill);
}
.pa__mock-nav {
  color: var(--pv-surface);
  padding: 10px 16px;
  font-size: 14px;
  font-weight: 600;
}
.pa__mock-hero {
  margin: 16px 4px 6px;
  font-size: 21px;
  font-weight: 700;
}
.pa__iframe {
  width: 100%;
  height: 380px;
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 2px);
  background: var(--pv-surface);
}
@media (max-width: 640px) {
  .pa__list,
  .pa__colors {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
