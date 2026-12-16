/**
 * 20261216-chenweihua
 * userCompany —— 解析「当前登录用户真实所在的公司」
 *
 * 为什么不能直接用现成的两个来源：
 * 1. 登录用户对象（Api.System.User）上只有 deptId / deptName，没有企业名字段；
 * 2. /system/config/getCompanyConfig 返回的是「公司配置」列表（多公司租户里每家都有一条），
 *    旧实现取 data[0].companyName，等于把「系统里配置的第一家公司」当成当前用户的公司，
 *    与用户真实归属无关（跨公司的账号会显示成别家）。
 *
 * 口径（与用户确认）：沿部门树向上找「公司级祖先」—— 从自己的部门开始，先近后远，
 * 第一个 deptCategory='company'（部门管理里「部门类别=公司」，见 dept-operate-drawer 的
 * deptCategoryOptions）的部门即所在公司。
 * 兜底：整条链上没有任何部门标注了类别时（存量数据普遍没填 deptCategory），
 * 退到链上最顶层的真实部门 —— 也就是这棵树的根公司名；再取不到就返回空串，由调用方决定不渲染。
 *
 * 性能：一次 /system/dept/listAll 拿全量部门后在内存里向上走，不发 N 次单部门请求；
 * 结果按 deptId 缓存在模块级 Map —— 画布上多张个人信息卡、反复重挂载都只命中一次请求，
 * 失败的 Promise 不写缓存（下次挂载还能重试），缓存的是已完成的 Promise 本身以避免并发重复发请求。
 */
import { fetchGetDeptListAll } from '@/service/api/system/dept';

/** 只取需要的四个字段，不依赖 Api.System.Dept 的全量声明（后端多下发/少下发都不影响） */
type DeptRow = { deptId?: unknown; parentId?: unknown; deptName?: unknown; deptCategory?: unknown };

/** 部门类别字典里「公司」的值，口径与 system 部门管理表单一致 */
const COMPANY_CATEGORY = 'company';

function text(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * 部门 ID 转成可比较的字符串键。
 * 雪花 ID 直接当 number 比较会踩精度/类型不一致（后端可能下发 number 也可能下发 string），
 * 两边都走同一次 JSON.parse，转字符串后必然一致。
 */
function idKey(v: unknown): string {
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  return text(v);
}

/** 已完成的解析结果缓存；key = 用户部门 ID */
const cache = new Map<string, Promise<string>>();

/**
 * 沿部门链向上找公司名。
 * @param deptId 当前登录用户的部门 ID（空串直接返回空，不浪费请求）
 */
export function fetchUserCompany(deptId: string): Promise<string> {
  const id = text(deptId);
  if (!id) return Promise.resolve('');
  const hit = cache.get(id);
  if (hit) return hit;

  const task = (async () => {
    const { data, error } = await fetchGetDeptListAll();
    if (error || !Array.isArray(data)) return '';
    const map = new Map<string, DeptRow>();
    for (const row of data as DeptRow[]) {
      const key = idKey(row?.deptId);
      if (key) map.set(key, row);
    }

    // seen：脏数据里 parentId 成环时保证循环一定终止
    const seen = new Set<string>();
    let cur = id;
    // 链上最后一个有名字的节点 = 最顶层真实部门（0 是虚拟根，不会进 map，循环自然在此停止）
    let topmost = '';
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const row = map.get(cur);
      if (!row) break;
      const name = text(row.deptName);
      if (name) topmost = name;
      if (text(row.deptCategory) === COMPANY_CATEGORY) return name;
      cur = idKey(row.parentId);
    }
    return topmost;
  })();

  // 失败或异常不能让后续挂载永远拿不到，故只缓存成功结果；并发挂载共享同一个 task
  task.catch(() => {
    if (cache.get(id) === task) cache.delete(id);
  });
  cache.set(id, task);
  return task;
}
