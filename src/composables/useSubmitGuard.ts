/**
 * useSubmitGuard - 按钮级防重复提交
 *
 * 20261104-chenweihua-为什么要有这个：
 * 原先全站靠 src/service/request 里的拦截器判重（同一 url + 同一请求体 5 秒内第二次直接
 * 抛错），问题是它只看 url 和请求体：
 *   - 参数放在 query 上的写接口（folder/create?folderName=x、file/rename?oldName=…）请求体
 *     是空的，于是「5 秒内先建 A 再建 B」这种完全正常的连续操作会被自己拦下，用户看到的
 *     是一条莫名其妙的「重复提交拦截 / 数据正在处理，请勿重复提交」；
 *   - 反过来，真正要防的双击只在「请求还在路上」这一小段里有意义，5 秒固定窗口既拦多了
 *     也拦不住（间隔超过 5 秒照样漏）。
 * 所以拦截器已整体删除，防重下沉到用户点击的这一层：请求在途时同类操作直接忽略，
 * 同时把 submitting 绑到按钮的 loading 上，用户看得见「正在提交」。
 *
 * 用法（一个提交入口一份，同一时刻只允许该入口的一个写操作在途）：
 *
 *   const { submitting, guard } = useSubmitGuard();
 *   const confirmSave = guard(async () => { ... });        // 无参：直接绑到 @click
 *   const removeRow = guard((id: number) => api.del(id));  // 有参：照常在模板里传参
 *
 *   <NButton :loading="submitting" @click="confirmSave">确定</NButton>
 *
 * 一个页面里有多个互不相干的表单（新建弹窗 / 重命名弹窗 / 列表行删除）时，
 * 每个入口各取一份，并**解构**出 ref 再绑定 —— 模板只对 setup 顶层绑定做 ref 自动解包，
 * 写成 obj.submitting 会把 Ref 对象本身当布尔值用，按钮会永久转圈：
 *
 *   const { submitting: folderSubmitting, guard: guardFolder } = useSubmitGuard();
 *   const { submitting: renameSubmitting, guard: guardRename } = useSubmitGuard();
 */
import { readonly, ref } from 'vue';

export function useSubmitGuard() {
  /** 是否有写操作在途；绑到提交按钮的 loading / disabled 上 */
  const submitting = ref(false);

  /**
   * 包一层在途互斥。
   *
   * 复位必须放在 finally：接口报错、被 catch 掉、甚至弹窗提前关闭，都不能让按钮
   * 永久停在 loading（那等于把一个偶发失败变成整页不可用）。
   *
   * @param action 真正执行提交的逻辑，可以是 async 函数
   * @returns 同签名的受保护函数；在途时重复调用直接忽略
   */
  function guard<A extends unknown[], R>(action: (...args: A) => Promise<R> | R) {
    return async (...args: A) => {
      if (submitting.value) return undefined as unknown as R;
      submitting.value = true;
      try {
        return await action(...args);
      } finally {
        submitting.value = false;
      }
    };
  }

  return { submitting: readonly(submitting), guard };
}
