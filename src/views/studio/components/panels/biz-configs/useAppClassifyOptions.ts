/**
 * 20261214-chenweihua
 * 应用分类树的下拉选项（供设计器设置面板复用）
 *
 * 数据源与 /app-admin 右上角的「应用分类」完全一致：POST /sys/appAdminClassify/getTree
 * （独立表 sys_app_admin_classify，后端已按 parentId 组装好 children）。
 *
 * 这里不按分类表单的「应用页面显示」(showInApps) 过滤：管理页与设计器都要能看到全部分类，
 * 用户既然明确挑了某个分类，即使它没开该开关也应当在画布里显示出来
 * （渲染侧的收口见 composables/use-admin-apps 里 buildAdminCategories 的 picked 分支）。
 *
 * 素材「综合应用」与「系统应用」共用一份，避免两处各写一遍名称口径与字符串 key 规则。
 */
import { ref } from 'vue';
import { type AppClassify, fetchGetAppClassifyTree } from '@/service/api/system/app-admin';

/**
 * NTreeSelect 的选项模型。
 * 必须是 type 别名而不是 interface：naive-ui 的 TreeOption = TreeOptionBase & Record<string, unknown>，
 * interface 没有隐式索引签名，赋值会报 TS2322（同 app-classify.ts 里 ClassifyTreeOption 的坑）。
 */
export type ClassifyOption = {
  key: string;
  label: string;
  children?: ClassifyOption[];
};

/** getTree 已按 parentId 组好树，这里只把展示名与字符串 key 归一成 NTreeSelect 需要的形状 */
function toOptions(nodes?: AppClassify[]): ClassifyOption[] {
  return (nodes || [])
    .filter(n => n && n.id !== undefined && n.id !== null)
    .map(n => ({
      // 分类 id 是后端雪花 ID，一律按字符串存，Number() 会丢精度导致归组匹配不上
      key: String(n.id),
      // 名称口径同 /app-admin：独立表以 groupName 为准，另两个字段是历史别名兜底
      label: n.groupName || n.classifyName || n.classifyCode || String(n.id),
      children: n.children?.length ? toOptions(n.children) : undefined
    }));
}

/**
 * @param tag 日志前缀（区分是哪个素材的设置块），如 'AppsHubConfig'
 */
export function useAppClassifyOptions(tag: string) {
  const options = ref<ClassifyOption[]>([]);
  const loading = ref(false);

  /** 加载应用分类树（接口失败只让下拉空掉，不动文档里已选的 id） */
  async function load() {
    loading.value = true;
    try {
      const { data, error } = await fetchGetAppClassifyTree();
      options.value = error ? [] : toOptions(data as AppClassify[]);
    } catch (e) {
      // eslint-disable-next-line no-console -- 取数失败要留现场
      console.error(`[${tag}] 加载应用分类失败`, e);
      options.value = [];
    } finally {
      loading.value = false;
    }
  }

  return { options, loading, load };
}
