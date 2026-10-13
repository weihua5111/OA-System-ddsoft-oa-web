<script setup lang="ts">
/**
 * 20261013-chenweihua: 备份入口改指真实实现（FE4.6）
 *
 * <p>🔴 这个文件原本是一个 362 行的「备份/转存/恢复」弹框，但它调的
 * {@code /database/backup/*} 与 {@code /database/dump} <b>后端完全不存在</b>
 * （`flowengine-database` 只有 conn / export / log / sql 四个 Controller）。
 * 也就是说它是一个纯死链：界面能打开、能点，确认之后一律 404。</p>
 *
 * <p>真正的备份能力在别处，且<b>已经实现</b>：</p>
 * <ul>
 *   <li>接口：{@code flowengine-admin} 的
 *       {@code SysDatabaseBackupController}，路径 {@code /fe/business/database-backup}，
 *       权限串 {@code system:backup:query/create/edit/delete/download}</li>
 *   <li>调度：{@code SysDatabaseBackupScheduler}（定时调 psql 进程做全量备份）</li>
 * </ul>
 *
 * <p>所以本文件不再自己实现备份，而是明确告诉用户「功能在这里」并给出跳转入口 ——
 * 这正是清单要求的处置方式：<b>宁可没有，也不要有假按钮</b>。</p>
 */
import { useRouter } from 'vue-router';
import { NAlert, NButton, NModal, NSpace, NTag, useMessage } from 'naive-ui';

interface Props {
  visible: boolean;
  connectionId: string | null;
  databaseName?: string;
}

const props = withDefaults(defineProps<Props>(), { databaseName: '' });
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const message = useMessage();
const router = useRouter();

/**
 * 系统备份页路径
 *
 * <p>🔴 `/backup` 这条路由在 {@code routes.ts} 里已注册，但
 * {@code src/views/backup/} 目录并不存在（我无权创建它 —— 属主是路由协调者）。
 * 在那个视图补齐之前，这里只提示去向，不做自动跳转：
 * 自动跳过去会得到一个白屏，比不跳更让人困惑。</p>
 */
const BACKUP_ROUTE = '/backup';

function close() {
  emit('update:visible', false);
}

function goToBackup() {
  close();
  router.push(BACKUP_ROUTE);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="数据库备份"
    style="width: 560px; max-width: 95vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NSpace vertical size="medium">
      <NAlert type="info" :show-icon="true">
        备份功能已由系统备份模块提供（接口
        <code>/fe/business/database-backup</code>
        ， 定时调度由
        <code>SysDatabaseBackupScheduler</code>
        执行）。
        <template v-if="props.databaseName">
          当前库：
          <NTag size="tiny">{{ props.databaseName }}</NTag>
        </template>
      </NAlert>

      <NAlert type="warning" :show-icon="true">
        本页原先的「在线备份 / 转存 / 恢复」按钮调用的
        <code>/database/backup/*</code>
        接口后端从未实现，点下去只会 404， 因此已移除，改为指向系统备份模块。
      </NAlert>

      <NSpace justify="end">
        <NButton @click="close">关闭</NButton>
        <NButton type="primary" @click="goToBackup">前往系统备份</NButton>
      </NSpace>
    </NSpace>
  </NModal>
</template>
