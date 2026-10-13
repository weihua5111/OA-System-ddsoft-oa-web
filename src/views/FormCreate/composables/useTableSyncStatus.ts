/**
 * 20261013-chenweihua: 物理表同步状态轮询
 *
 * 为什么需要轮询：建表是异步的（设计器有 900ms 防抖自动保存，同步 DDL 会阻塞核心路径），
 * 所以「保存成功」到「表建好」有一瞬间不一致窗口。这个 composable 把该窗口
 * 变成用户可见的进度提示。
 *
 * 使用示例：
 * ```ts
 * const { status, detail, loading, poll, stop } = useTableSyncStatus();
 * await handleSave();                    // 保存成功
 * poll(String(formId), savedVersion);    // 开始轮询（内部用 by-form-id 接口）
 * ```
 */
import { onUnmounted, ref } from 'vue';
import { fetchTableSyncStatusByFormId } from '@/service/api/formdata';
import type { TableSyncStatus, TableSyncStatusInfo } from '@/types/api/formdata';

/**
 * 轮询间隔（ms）
 *
 * 推导依据：PG 建表/加列 DDL 实测 < 500ms 完成，1s 间隔足够；
 * 再密只是徒增后端压力（每次轮询都是一次 HTTP + 一次 DB 查询）。
 */
const POLL_INTERVAL = 1000;

/**
 * 最大轮询次数
 *
 * 60 次 × 1s = 60s 兜底。DDL 超过 60s 基本可以判定是卡住了
 * （锁等待 / 连接池耗尽），继续轮询只是浪费，必须停下来告诉用户。
 */
const MAX_POLL_TIMES = 60;

/** 终态：到达即停止轮询 */
const TERMINAL_STATUSES: ReadonlySet<TableSyncStatus> = new Set<TableSyncStatus>(['SUCCESS', 'FAILED', 'NOT_REQUIRED']);

export function useTableSyncStatus() {
  const status = ref<TableSyncStatus | null>(null);
  const detail = ref<TableSyncStatusInfo | null>(null);
  const loading = ref(false);
  /** 是否已到达终态 —— UI 据此决定要不要继续显示进度条 */
  const finished = ref(false);

  let timer: ReturnType<typeof setTimeout> | null = null;
  let pollCount = 0;
  /** 🔴 轮询代次标记：防止旧一轮的 in-flight 请求回来后污染新一轮的状态 */
  let generation = 0;

  function stop() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function reset() {
    status.value = null;
    detail.value = null;
    loading.value = false;
    finished.value = false;
    pollCount = 0;
  }

  /**
   * 开始轮询某个表单版本的建表状态
   *
   * @param formId  表单 ID（内部转成 fd_<formId>，由后端推导，前端不拼字符串）
   * @param version 表单版本
   */
  async function poll(formId: number | string, version: number) {
    stop();
    reset();
    loading.value = true;

    // 代次 +1：本轮的所有回调都必须匹配当前代次，否则视为过期
    const myGen = generation + 1;
    generation = myGen;

    /**
     * 递归 tick 而不是 setInterval
     *
     * 理由：setInterval 在请求耗时时会堆积回调（上一轮没回来下一轮又发），
     * 且组件卸载时清理时机不可控。用「请求完成后再 setTimeout 下一次」
     * 天然保证同一时刻只有一个 in-flight 请求。
     */
    const tick = async () => {
      // 已被新一轮取代 ⇒ 直接退出
      if (myGen !== generation) return;

      try {
        const res = await fetchTableSyncStatusByFormId(formId, version);

        // 请求期间可能已经开始了新一轮轮询
        if (myGen !== generation) return;

        // 🔴 后端无记录时返回 null。这是正常状态（「尚未开始」），不是错误。
        //    不能抛错，否则会走进 catch 分支显示「查询失败」—— 那是误导。
        if (!res) {
          // 首次查询就无记录：可能状态还没落库（PENDING 写在提交异步任务之前，
          // 理论上不该发生），或该版本从未触发建表。
          // 继续轮询几次，若始终为 null 则按「无需建表」结束。
          pollCount += 1;
          if (pollCount >= 3) {
            loading.value = false;
            finished.value = true;
            status.value = 'NOT_REQUIRED';
            return;
          }
          timer = setTimeout(tick, POLL_INTERVAL);
          return;
        }

        detail.value = res;
        status.value = res.status;

        // 终态：停
        if (TERMINAL_STATUSES.has(res.status)) {
          loading.value = false;
          finished.value = true;
          return;
        }

        // 超次数兜底：停，并明确告知用户「还在处理中」而不是无限转圈
        pollCount += 1;
        if (pollCount >= MAX_POLL_TIMES) {
          loading.value = false;
          finished.value = true;
          return;
        }

        timer = setTimeout(tick, POLL_INTERVAL);
      } catch {
        if (myGen !== generation) return;
        // 查询失败 ≠ 建表失败。这里不能改成 FAILED，
        // 否则用户会看到「物理表同步失败」而实际只是查询接口抖了一下。
        // 保守做法：停止轮询，保留最后一次已知状态。
        stop();
        loading.value = false;
        finished.value = true;
      }
    };

    await tick();
  }

  onUnmounted(() => {
    generation += 1; // 递增代次，让所有 in-flight 回调失效
    stop();
  });

  return {
    status,
    detail,
    loading,
    finished,
    poll,
    stop,
    reset
  };
}
