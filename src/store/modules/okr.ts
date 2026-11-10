/**
 * OKR 目标管理系统 - Pinia 状态
 *
 * 20261106-chenweihua:数据层从 Mock 切到真实接口后，本 store 有三处必须跟着改，
 * 且每一处都是「不改就会假成功」的类型：
 * 1. 周期不再写死默认值。旧代码把 `cycleId` 初始化成 Mock 主周期 `'c1'`，
 *    接了真接口后一旦 `/okr/cycle/current` 返回空，界面会**静默停在一个不存在的周期上**，
 *    列表全空但看不出是「没数据」还是「周期没选对」。现在 cycleId 初值为空，
 *    由 `ensureCycleLoaded()` 向真实接口取，取不到就把错误文案放进 `cycleError` 交给页面提示，
 *    并用 `cycleReady` 让页面在就绪前不去发没有意义的请求。
 * 2. 「团队」维度在后端就是部门（`sys_dept`），字段名统一为 `deptId`。
 * 3. 删掉 `pendingMetricUpdateKrIds` / `markPendingMetricUpdate` / `ensureInitialized`：
 *    前者是纯前端标记、后端无对应列（任务完成≠KR 达成只该由统计页现算），
 *    后者是 Mock 时代的初始化开关，职责已由 `ensureCycleLoaded` 承担。grep 确认三者除本文件外无引用。
 *
 * 其余保持原设计：只存筛选态与提示文案，**不缓存业务数据**，避免切周期时拿到脏数据；
 * version 计数器实现「一写多刷」，与 collab-task 已验证的模式一致。
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { fetchCurrentCycle } from '@/service/api/okr';
import type { OkrQuery } from '@/types/api/okr';

export const useOkrStore = defineStore('okr', () => {
  /** 当前周期 ID；'' 表示尚未解析出来（不要当成「全部周期」） */
  const cycleId = ref<string>('');

  /** 当前部门 ID；'' 表示全公司 */
  const deptId = ref<string>('');

  /** 关键词（列表类页面共享） */
  const keyword = ref<string>('');

  /** 数据版本号：bump 后所有页面 watch 刷新 */
  const version = ref<number>(0);

  /** 周期是否已尝试过解析（成功或失败都算，避免每个页面各发一次请求） */
  const cycleResolved = ref<boolean>(false);

  /** 周期解析失败的原因；'' 表示没有错误 */
  const cycleError = ref<string>('');

  /**
   * 最近一次写操作的成功文案
   *
   * 20261010-chenweihua:放在 store 而非让页面各自弹 message，是为了让「bump 必达」
   * 这件事没有漏网可能 —— 页面只需 watch 这个字段弹提示，不存在「忘了弹」的写法。
   * store 只存文案不调 UI，渲染仍由页面负责（store 不引 naive-ui）。
   * 消费请用下面的 `consumeWriteMessage()`，不要直接读这个字段（多区块页面会重复弹）。
   */
  const lastWriteMessage = ref<string>('');

  /** 当前查询条件对象（直接透传给 service 层） */
  const query = computed<OkrQuery>(() => ({
    cycleId: cycleId.value || undefined,
    deptId: deptId.value || undefined,
    keyword: keyword.value || undefined
  }));

  /** 周期可用（已解析且拿到 ID）——页面取数前先判这个，避免拿空 cycleId 打到后端 */
  const cycleReady = computed(() => cycleResolved.value && cycleId.value !== '');

  /** 正在进行中的解析请求，用于并发去重（多个页面同时挂载只发一次） */
  let resolving: Promise<void> | null = null;

  /**
   * 解析当前周期。
   *
   * 🔴 幂等且并发安全：已解析直接返回，进行中复用同一个 Promise，
   * 失败不重试（由用户点「重置筛选」显式再试），避免后端抖动时页面反复打同一个接口。
   */
  function ensureCycleLoaded(): Promise<void> {
    if (cycleResolved.value) return Promise.resolve();
    if (resolving) return resolving;
    resolving = (async () => {
      try {
        const res = await fetchCurrentCycle();
        cycleId.value = res.data?.id ?? '';
      } catch (err) {
        cycleError.value = err instanceof Error ? err.message : String(err);
      } finally {
        cycleResolved.value = true;
        resolving = null;
      }
    })();
    return resolving;
  }

  function setCycleId(id: string): void {
    if (cycleId.value === id) return;
    cycleId.value = id;
    bump();
  }

  function setDeptId(id: string): void {
    if (deptId.value === id) return;
    deptId.value = id;
    bump();
  }

  function setKeyword(value: string): void {
    if (keyword.value === value) return;
    keyword.value = value;
    bump();
  }

  /** 清空部门与关键词并重新解析周期（周期是后端态，不在本地「重置为默认值」） */
  function resetQuery(): Promise<void> {
    deptId.value = '';
    keyword.value = '';
    cycleResolved.value = false;
    cycleError.value = '';
    bump();
    return ensureCycleLoaded();
  }

  /** 通知各页面数据已变更 */
  function bump(): void {
    version.value += 1;
  }

  /**
   * 写操作成功后的统一收尾：记录提示文案 + bump。
   *
   * 20261010-chenweihua:🔴 bump 是「一写多刷」的必需环节，不是可选的收尾 ——
   * 13 个页面都靠 watch(() => store.version, load) 重取数，
   * 漏掉 bump 的话新建的数据不会出现在列表里，而用户看到的是「提交成功了但列表没变」，
   * 这是最难自查的一类假成功。收敛成一个函数，是为了让每个调用点都不可能漏。
   */
  function notifyWritten(message: string): void {
    lastWriteMessage.value = message;
    bump();
  }

  /**
   * 取走并清空最近一次写成功文案（一次性消费）。
   *
   * 20261110-chenweihua:🔴 必须有这个「取走」动作，否则提示会弹错两次：
   * 一个页面常有多个 `useOkrPage` 区块（统计页 7 个），每个区块都注册了一份 watch，
   * 同一次写入 ⇒ 同一条文案被弹 7 次；
   * 反过来，连续两次同样的操作（两次「已保存」）因为值没变化，watch 不触发 ⇒ 第二次静默无提示，
   * 用户以为没提交。消费后置空同时解决这两个方向：第一个 watch 拿到文案并清空，其余看到空串跳过。
   */
  function consumeWriteMessage(): string {
    const message = lastWriteMessage.value;
    lastWriteMessage.value = '';
    return message;
  }

  return {
    cycleId,
    deptId,
    keyword,
    version,
    cycleResolved,
    cycleError,
    lastWriteMessage,
    query,
    cycleReady,
    ensureCycleLoaded,
    setCycleId,
    setDeptId,
    setKeyword,
    resetQuery,
    bump,
    notifyWritten,
    consumeWriteMessage
  };
});
