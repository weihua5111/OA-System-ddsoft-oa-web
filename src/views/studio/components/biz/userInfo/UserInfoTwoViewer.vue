<!--
  20261006-chenweihua
  UserInfoTwoViewer — 用户信息(二)
  20261216-chenweihua：按设计稿重做，改为「个人信息卡」
  头像 + 姓名 + 「部门 职位」+ 单位全称(两行截断, 尾部 ▾) + 底部四项统计(待办/待阅/消息/已办)
  原「快捷工作台」形态（标题栏 + 时钟 + 问候语 + 日期 + 天气 + 6宫格捷径）整体下线
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 20261216-chenweihua 用户信息(二)：个人信息卡
 * 头像 / 姓名 / 部门 / 职位取当前登录用户真实数据（useCurrentUser），
 * 单位全称取当前用户「真实所在的公司」：按部门 ID 沿部门树向上找 deptCategory=company 的祖先
 * （utils/biz/userCompany），不再用 /system/config/getCompanyConfig 的第一条 —— 那是系统里配置的
 * 第一家公司，跨公司账号会显示成别家；解析不出来就整行不渲染，不再显示设计稿假公司名。
 * 姓名/部门/职位仍按 真实数据 > config 静态值（含数据绑定快照）> 组件 mock 的顺序取，
 * 保证 config 里显式写的 0 / '' / 空数组不会被 mock 顶掉。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import Avatar from '../shared/Avatar.vue';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';
import { useCurrentUser } from '../../../composables/biz/useCurrentUser';
import { fetchUserCompany } from '../../../utils/biz/userCompany';

/** 统计项：value 允许字符串（后端常把数字下发成 string），渲染时原样透出 */
interface StatItem {
  label: string;
  value: number | string;
  /** 自定义落地页；不填则按名称命中默认页面 */
  link?: string;
}

interface UserInfoTwoConfig {
  /** 姓名（兼容 UserInfoConfig 的 userName） */
  name?: string;
  userName?: string;
  avatar?: string;
  /** 部门（兼容 UserInfoConfig 的 department） */
  dept?: string;
  department?: string;
  /** 职位（兼容 UserInfoOne 的 role） */
  position?: string;
  role?: string;
  /** 单位全称 */
  company?: string;
  /** 统计项，缺省为设计稿四项 */
  stats?: StatItem[];
}

interface Props {
  config: UserInfoTwoConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), { width: 300, height: 180 });
const emit = defineEmits<{ click: [key: string] }>();
const { currentUser } = useCurrentUser();
const router = useRouter();

/** 设计稿静态兜底值：未配任何数据时组件仍然是一张完整的卡片 */
const MOCK = {
  name: '张小步',
  dept: '销售管理中心',
  position: '项目经理',
  stats: [
    { label: '待办', value: 9 },
    { label: '待阅', value: 0 },
    { label: '消息', value: 6 },
    { label: '已办', value: 2 }
  ] as StatItem[]
};

/**
 * 单字段取数：当前登录用户真实值 → config（含数据绑定快照，alias 是历史字段名）→ 设计稿 mock。
 * config 里显式写的空串仍然生效（?? 只判 null/undefined），即「配了但清空」= 该段不显示。
 */
function pickText(real: string, key: string, alias: string | null, mock: string) {
  if (real) return real;
  const fromCfg =
    resolveBizValue<string>(props.config, key) ?? (alias ? resolveBizValue<string>(props.config, alias) : null);
  return fromCfg ?? mock;
}

const displayName = computed(() => pickText(currentUser.value.name, 'name', 'userName', MOCK.name));
/** 头像不给 mock：缺图时 Avatar 自己退化成首字母色块 */
const avatarUrl = computed(() => currentUser.value.avatar || resolveBizValue<string>(props.config, 'avatar') || '');
const department = computed(() => pickText(currentUser.value.dept, 'dept', 'department', MOCK.dept));
const position = computed(() => pickText(currentUser.value.post, 'position', 'role', MOCK.position));

/**
 * 单位全称：当前登录用户真实所在的公司（沿部门树向上找公司级祖先）。
 * 20261216-chenweihua 换掉原来的 /system/config/getCompanyConfig 取法 —— 那个接口返回的是
 * 「公司配置」列表（多公司租户每家一条），旧实现固定取第一条，跟当前用户归属无关。
 * 取数口径：真实公司 > config 显式值（兼容数据绑定 / 旧文档）> 空；为空时整行不渲染，
 * 设计稿的假公司名不再当兜底（宁可少一行，也不要显示成别家公司）。
 */
const realCompany = ref('');
/** 部门 ID 可能晚于挂载才水合（store 异步拉取），故监听而非只在 onMounted 取一次 */
let companySeq = 0;
watch(
  () => currentUser.value.deptId,
  async id => {
    const seq = ++companySeq;
    // fetchUserCompany 内部不清缓存以便重试，这里必须吃掉异常，否则异步 watch 回调会产生未捕获的 rejection
    let name = '';
    if (id) {
      try {
        name = await fetchUserCompany(id);
      } catch {
        name = '';
      }
    }
    // 只有最后一次请求的结果能落地，避免用户切换账号时旧部门的名字覆盖新部门
    if (seq === companySeq) realCompany.value = name;
  },
  { immediate: true }
);
const company = computed(() => realCompany.value || resolveBizValue<string>(props.config, 'company') || '');

/** 部门与职位同时为空时整行不渲染，避免留一条空行 */
const showMeta = computed(() => Boolean(department.value || position.value));

/**
 * 统计项默认落地页（20261216-chenweihua）：审批中心用 ?tab= 定位一级 tab
 * （todo=待我办理 / cc=抄送我的 / done=我已办理，白名单见 approval/index.vue 的 APPROVAL_TAB_NAMES），
 * _full=1 让目标页脱离门户框架单独渲染，口径同 ArticleListConfigBlock。
 * 走 router.resolve 而不是手拼字符串：hash / history 两种路由模式下 href 都是对的。
 */
const STAT_LINKS: Array<{ test: RegExp; path: string; query: Record<string, string> }> = [
  { test: /待办|待我/, path: '/workflow/workflow/approval', query: { tab: 'todo', _full: '1' } },
  { test: /待阅|抄送/, path: '/workflow/workflow/approval', query: { tab: 'cc', _full: '1' } },
  { test: /消息|通知/, path: '/notification/notification', query: { _full: '1' } },
  { test: /已办|办理/, path: '/workflow/workflow/approval', query: { tab: 'done', _full: '1' } }
];

/** 点统计项：新标签页打开，优先配置自带 link，其次按名称命中；都没命中就不响应 */
function openStat(s: StatItem) {
  const hit = STAT_LINKS.find(l => l.test.test(s.label));
  const url = s.link || (hit ? router.resolve({ path: hit.path, query: hit.query }).href : '');
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
}

/** 四项统计：未配走设计稿兜底；显式配空数组按「明确要空」处理，整行不渲染 */
const stats = computed<StatItem[]>(() =>
  resolveBizList<StatItem>(props.config, 'stats', { mock: MOCK.stats }).map(s => ({
    label: s?.label ?? '',
    value: s?.value ?? 0,
    link: s?.link
  }))
);

function onClick(key: string) {
  emit('click', key);
}
</script>

<template>
  <div class="u2" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 人员信息：头像 + 三行文字 -->
    <div class="u2__main">
      <Avatar :name="displayName" :src="avatarUrl" size="2xl" />
      <div class="u2__info">
        <div class="u2__name">{{ displayName }}</div>
        <div v-if="showMeta" class="u2__meta">
          <span v-if="department" class="u2__dept">{{ department }}</span>
          <span v-if="position" class="u2__position">{{ position }}</span>
        </div>
        <!-- 单位行：整行可点只透出 click；截断交给内层 span，避免 -webkit-box 直接压在 button 上 -->
        <button v-if="company" type="button" class="u2__org" @click="onClick('company')">
          <span class="u2__org-clamp">{{ company }}</span>
        </button>
      </div>
    </div>

    <!-- 统计：等宽四列，数字在上、名称在下；显式配空数组时整行不占位 -->
    <div v-if="stats.length" class="u2__stats">
      <button v-for="(s, i) in stats" :key="`${s.label}-${i}`" type="button" class="u2__stat" @click="openStat(s)">
        <span class="u2__stat-value">{{ s.value }}</span>
        <span class="u2__stat-label">{{ s.label }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.u2 {
  display: flex;
  flex-direction: column;
  /* 这里不能写 center：卡片被拉到比内容更矮时 overflow:auto + center 会让顶部溢出部分
     滚不到（浏览器已知行为）。固定 flex-start，高度富余量交给 defaultSize 控制 */
  justify-content: flex-start;
  gap: 16px;
  padding: 16px 18px;
  /* 20261216-chenweihua：圆角和底色不在组件内写死，交给编辑器「容器样式」配置统一控制，
     否则配了圆角/背景也看不出来（被这里的固定值盖住） */
  overflow: auto;
  box-sizing: border-box;
}

/* 人员信息区 */
.u2__main {
  display: flex;
  align-items: center;
  gap: 12px;
}
/* 20261216-chenweihua：设计稿头像带一圈细描边 + 轻投影。
   写在这里而不是公共 Avatar 上：Avatar 被 60+ 素材共用，描边属于本卡片的设计语言 */
.u2 :deep(.avatar--2xl) {
  box-sizing: border-box;
  border: 2px solid #eef2f7;
  box-shadow: 0 2px 6px rgb(15 23 42 / 10%);
}
.u2__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.u2__name {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  color: #1f2937;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.u2__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  line-height: 1.4;
  color: #6b7280;
  min-width: 0;
}
.u2__dept,
.u2__position {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.u2__dept {
  flex-shrink: 1;
}
.u2__position {
  flex-shrink: 0;
}

/* 单位行：button 只做整行热区，截断交给内层 span，▾ 紧跟末字 */
.u2__org {
  display: block;
  max-width: 100%;
  padding: 0;
  border: none;
  background: none;
  font-size: 12px;
  line-height: 1.5;
  text-align: left;
  color: #6b7280;
  cursor: pointer;
}
.u2__org-clamp {
  /* 20261216-chenweihua：箭头删掉后这一行只剩纯文本，恢复标准两行截断（超出有省略号）。
     之前不能这么写是因为 svg 子元素会被 -webkit-box-orient: vertical 当成竖排项顶到下一行 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}
.u2__org:hover {
  color: #2563eb;
}

/* 统计区 */
.u2__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 8px;
}
/* 20261216-chenweihua：统计项可点（跳对应列表页），用 button 承接点击，原生样式先清干净 */
.u2__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  border-radius: 6px;
  cursor: pointer;
}
.u2__stat:hover .u2__stat-value {
  color: #2563eb;
}
.u2__stat-value {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.2;
  color: #1f2937;
  font-variant-numeric: tabular-nums;
}
.u2__stat-label {
  font-size: 12px;
  line-height: 1.2;
  color: #6b7280;
  white-space: nowrap;
}
</style>
