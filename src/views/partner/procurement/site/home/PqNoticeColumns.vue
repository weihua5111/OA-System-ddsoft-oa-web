<script setup lang="ts">
// 20261115-mavis：首页中部公告区（左：中标公告/澄清变更两列速览；右：会员服务）。
// 20261115-chenweihua：通知公告列与 Hero 区 tab 重复，按需求移除；会员服务条目对齐 PvStatCard 的图标块样式。
// 20261116-chenweihua：登录注册面板按需求移除，位置改放自 Hero 区迁回的会员服务面板
// （侧栏三入口 + 招标/投标/专家三入口，统一链接卡片样式）；访客点投标/专家仍先落登录。
// 20261116-chenweihua：平台统计面板（side-stats）按需求移除，侧栏只保留会员服务面板。
// 20261116-chenweihua：公告两列与侧栏服务面板按需求等高（mid 改拉伸对齐，服务面板撑满侧栏）。
// 20261117-chenweihua：中标/澄清两列改由「招采首页栏目配置」驱动（procurementHomeStore），侧栏会员服务面板保持固定。
// 依赖：procurementHomeStore（配置 + 文章）、demo/identity（身份与工作台落点）。
// 被依赖：site/home.vue。
// 约束：只暴露公开字段与计数；配色走 --pv-*；商城/培训等既有能力一律跳转复用，不重复建设。
import { computed, onMounted } from 'vue';
// 20261117-chenweihua：绑定应用条目是外链，用动态组件 <a> 渲染，需显式引入 RouterLink 供 <component :is> 使用
import { RouterLink } from 'vue-router';
import { currentIdentity } from '../../../demo/identity';
import { articlesFor, loadProcurementHomeData, procurementConfig } from './procurementHomeStore';

defineOptions({ name: 'PqNoticeColumns' });

interface ColumnItem {
  id: string;
  title: string;
  date: string;
}

interface NoticeColumn {
  key: string;
  title: string;
  more: string;
  items: ColumnItem[];
}

/** 文章 → 列表行（标题 + 发布日期），链接统一落到信息文章详情 */
function toItems(articles: { id: string; articleTitle?: string; createTime?: string }[], limit: number): ColumnItem[] {
  return articles.slice(0, limit).map(a => ({
    id: a.id,
    title: a.articleTitle || '',
    date: (a.createTime || '').slice(0, 10)
  }));
}

const columns = computed<NoticeColumn[]>(() => [
  {
    key: 'award',
    title: '中标公告',
    more: '/procurement/results',
    items: toItems(articlesFor(procurementConfig.value.awardColumns), 8)
  },
  {
    key: 'change',
    title: '澄清变更公告',
    more: '/procurement/notices?type=change',
    items: toItems(articlesFor(procurementConfig.value.changeColumns), 8)
  }
]);

onMounted(loadProcurementHomeData);

const isGuest = computed(() => currentIdentity.value === 'guest');

/** 服务面板条目（20261117-chenweihua）：兼容站内入口与绑定应用外链 */
interface ServiceEntry {
  label: string;
  desc: string;
  link: string;
  /** 离线图标名（无 iconUrl 时使用） */
  icon: string;
  /** 图标块取色（--pv-* 派生） */
  tone: string;
  /** 应用 PC 图标地址（绑定应用专属，有则优先于离线图标） */
  iconUrl?: string;
  /** 外链标记：true 用 <a> 新窗口打开，否则 RouterLink 站内跳转 */
  external?: boolean;
}

/** 会员服务入口：20261116-chenweihua 自 Hero 区迁回，数据口径不变 */
const sideServices: ServiceEntry[] = [
  {
    label: '申请会员',
    desc: '统一注册，一次覆盖四类身份',
    link: '/procurement/register',
    icon: 'mdi:account-plus-outline',
    tone: 'primary'
  },
  {
    label: '投标流程',
    desc: '报名、保证金、投标与公示指引',
    link: '/procurement/rules',
    icon: 'mdi:clipboard-list-outline',
    tone: 'info'
  },
  {
    label: '在线学习',
    desc: '伙伴门户培训与课程中心',
    link: '/partner/partner-portal',
    icon: 'mdi:school-outline',
    tone: 'success'
  }
];

/** 并入服务面板的快捷入口：访客先登录，已登录直达对应工作台 */
// 20261116-chenweihua：icon/tone 供图标块取色（--sc 派生），图标名均已在离线图标包内
const quickEntries = computed<ServiceEntry[]>(() => [
  {
    label: '招标',
    desc: '查看招标公告',
    link: '/procurement/notices?type=tender',
    icon: 'mdi:bullhorn-outline',
    tone: 'primary'
  },
  {
    label: '投标',
    desc: isGuest.value ? '登录后进入投标中心' : '进入投标中心',
    link: isGuest.value ? '/procurement/login' : '/procurement/workbench/bid',
    icon: 'mdi:file-upload-outline',
    tone: 'success'
  },
  {
    label: '专家',
    desc: isGuest.value ? '登录后进入专家工作台' : '进入专家工作台',
    link: isGuest.value ? '/procurement/login' : '/procurement/workbench/expert',
    icon: 'mdi:account-tie-outline',
    tone: 'info'
  }
]);

// 20261117-chenweihua：绑定应用入口（配置页「绑定应用」所选 /app-admin 应用），
// 展示字段保存时已解析入配置 JSON，这里零接口直接渲染；新窗口打开，图标缺省用 mdi:apps
const boundAppEntries = computed<ServiceEntry[]>(() =>
  procurementConfig.value.boundApps.map((a, i) => ({
    label: a.appName,
    desc: a.desc || '应用服务',
    link: a.link,
    icon: 'mdi:apps',
    iconUrl: a.icon || undefined,
    tone: ['primary', 'info', 'success'][i % 3],
    external: true
  }))
);

// 20261116-chenweihua：服务面板 = 侧栏三入口 + 招标/投标/专家三入口，竖排单列链接卡片
// 20261117-chenweihua：末尾追加配置页绑定的应用入口（沿用 side-service 样式）
const serviceEntries = computed(() => [...sideServices, ...quickEntries.value, ...boundAppEntries.value]);
</script>

<template>
  <section class="mid">
    <div class="cols">
      <div v-for="col in columns" :key="col.key" class="col panel">
        <div class="col-head">
          <h2>{{ col.title }}</h2>
          <RouterLink :to="col.more" class="more">更多</RouterLink>
        </div>
        <div v-if="col.items.length" class="col-list">
          <RouterLink v-for="n in col.items" :key="n.id" :to="`/info/news/detail/${n.id}`" class="col-row">
            <span class="col-title">{{ n.title }}</span>
            <span class="col-date">{{ n.date }}</span>
          </RouterLink>
        </div>
        <NEmpty v-else description="暂无公告" class="col-empty" />
      </div>
    </div>

    <aside class="side">
      <!-- 20261116-chenweihua：原 side-auth 位置改放会员服务面板（自 Hero 区迁回，含招标/投标/专家入口） -->
      <div class="panel side-services">
        <!-- 20261117-chenweihua：站内入口仍走 RouterLink；绑定应用是外链，改 <a> 新窗口打开（noopener 防反向控制） -->
        <component
          :is="s.external ? 'a' : RouterLink"
          v-for="s in serviceEntries"
          :key="s.external ? s.link : s.label"
          :to="s.external ? undefined : s.link"
          :href="s.external ? s.link : undefined"
          :target="s.external ? '_blank' : undefined"
          :rel="s.external ? 'noopener noreferrer' : undefined"
          class="side-service"
          :style="{ '--sc': `var(--pv-${s.tone})` }"
        >
          <span class="side-service-icon">
            <!-- 绑定应用带 PC 图标则显示图片，否则回退离线图标 -->
            <img v-if="s.iconUrl" :src="s.iconUrl" class="side-service-img" alt="" loading="lazy" />
            <SvgIcon v-else :icon="s.icon" />
          </span>
          <span class="side-service-text">
            <span class="side-service-label">{{ s.label }}</span>
            <span class="side-service-desc">{{ s.desc }}</span>
          </span>
        </component>
      </div>
    </aside>
  </section>
</template>

<style scoped>
.mid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  /* 20261116-chenweihua：按需求各面板等高，改拉伸对齐（原 start 各自随内容高度）；
     .cols 内两列 grid 默认拉伸即等高，.side 由服务面板 flex:1 撑满 */
  align-items: stretch;
}
.cols {
  display: grid;
  /* 20261115-chenweihua：通知公告列移除后剩两列，均分宽度避免留空栏 */
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.panel {
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.col-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.col-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.more {
  font-size: 12px;
  color: var(--pv-primary);
  text-decoration: none;
}
.col-list {
  display: flex;
  flex-direction: column;
}
/* 20261117-chenweihua：日期与标题同一行，标题占满左侧、日期靠右 */
.col-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  text-decoration: none;
  transition: background-color 0.15s;
}
.col-row:last-child {
  border-bottom: 0;
}
.col-row:hover {
  background: var(--pv-fill);
}
.col-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.col-row:hover .col-title {
  color: var(--pv-primary);
}
.col-date {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.col-empty {
  padding: 24px 0;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261116-chenweihua：会员服务面板占原 side-auth 位置，竖排单列；条目样式与原链接卡片一致。
   flex:1 撑满与公告列等高的侧栏；多余高度由 space-between 均分条目间距，避免底部留白 */
.side-services {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}
.side-service {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-decoration: none;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.side-service:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.side-service-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  font-size: 20px;
  color: var(--sc);
  background: color-mix(in srgb, var(--sc) 12%, transparent);
}
/* 20261117-chenweihua：绑定应用的 PC 图标图片，撑满 40x40 图标块并跟随圆角 */
.side-service-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 10px;
}
.side-service-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.side-service-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.side-service:hover .side-service-label {
  color: var(--pv-primary);
}
.side-service-desc {
  font-size: 12px;
  color: var(--pv-faint);
}
@media (max-width: 1100px) {
  .mid {
    grid-template-columns: 1fr;
  }
  .side {
    flex-direction: row;
    flex-wrap: wrap;
  }
  .side .panel {
    flex: 1 1 240px;
  }
}
@media (max-width: 900px) {
  .cols {
    grid-template-columns: 1fr;
  }
}
</style>
