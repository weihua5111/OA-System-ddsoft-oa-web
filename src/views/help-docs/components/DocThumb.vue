<script setup lang="ts">
import type { ThumbKind } from '../mock/docs';

defineProps<{ kind: ThumbKind; coverTitle?: string; coverUrl?: string }>();
</script>

<template>
  <div class="thumb relative h-full w-full overflow-hidden bg-white">
    <!-- 20261114-chenweihua：有真实首屏封面就整块铺满，不再画骨架线 -->
    <img v-if="coverUrl" :src="coverUrl" alt="" loading="lazy" class="absolute inset-0 h-full w-full object-cover" />

    <template v-else>
      <div v-if="coverTitle" class="px-3 pt-3 text-center">
        <div class="break-all text-[11px] text-gray-800 font-bold leading-tight">
          {{ coverTitle }}
        </div>
        <div class="mx-auto mt-1 h-px w-3/4 bg-gray-200"></div>
      </div>

      <template v-if="kind === 'text'">
        <div class="px-3 pt-2 space-y-[5px]">
          <div class="h-[5px] w-11/12 rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-full rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-10/12 rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-full rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-9/12 rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-full rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-11/12 rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-8/12 rounded-sm bg-gray-200"></div>
        </div>
      </template>

      <template v-else-if="kind === 'table'">
        <div class="px-3 pt-2">
          <div class="overflow-hidden border border-gray-300 rounded-sm">
            <div v-for="r in 5" :key="r" class="flex border-b border-gray-200 last:border-b-0">
              <div class="h-[10px] flex-1 border-r border-gray-200 bg-gray-50"></div>
              <div class="h-[10px] flex-1 border-r border-gray-200 bg-white"></div>
              <div class="h-[10px] flex-1 bg-gray-50"></div>
            </div>
          </div>
          <div class="mt-2 space-y-[4px]">
            <div class="h-[4px] w-full rounded-sm bg-gray-200"></div>
            <div class="h-[4px] w-10/12 rounded-sm bg-gray-200"></div>
          </div>
        </div>
      </template>

      <template v-else-if="kind === 'img'">
        <div class="px-3 pt-2 space-y-[5px]">
          <div class="h-[5px] w-full rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-10/12 rounded-sm bg-gray-200"></div>
        </div>
        <div class="grid grid-cols-2 mx-3 mt-2 gap-1">
          <div class="h-8 rounded-sm from-sky-200 to-sky-300 bg-gradient-to-br"></div>
          <div class="h-8 rounded-sm from-amber-200 to-orange-300 bg-gradient-to-br"></div>
          <div class="h-8 rounded-sm from-emerald-200 to-teal-300 bg-gradient-to-br"></div>
          <div class="h-8 rounded-sm from-rose-200 to-pink-300 bg-gradient-to-br"></div>
        </div>
        <div class="px-3 pt-2 space-y-[5px]">
          <div class="h-[5px] w-full rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-9/12 rounded-sm bg-gray-200"></div>
        </div>
      </template>

      <template v-else-if="kind === 'cover'">
        <div class="px-3 pt-2 space-y-[5px]">
          <div class="mx-auto h-[5px] w-10/12 rounded-sm bg-gray-200"></div>
        </div>
        <div
          class="relative mx-3 mt-3 h-16 overflow-hidden rounded-sm from-blue-400 via-sky-300 to-indigo-400 bg-gradient-to-br"
        >
          <div
            class="absolute inset-0 flex items-center justify-center text-[10px] text-white/90 font-bold tracking-wider"
          >
            {{ coverTitle || 'DOCUMENT' }}
          </div>
        </div>
        <div class="px-3 pt-2 space-y-[5px]">
          <div class="h-[5px] w-full rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-11/12 rounded-sm bg-gray-200"></div>
          <div class="h-[5px] w-9/12 rounded-sm bg-gray-200"></div>
        </div>
      </template>
    </template>
  </div>
</template>
