import { defineStore } from 'pinia';
import { Object as FabricObject } from 'fabric';
import { customAlphabet } from 'nanoid';
import { ImageCategoryInfo } from '@/views/design/configs/key';
import { getSupportFonts } from '@/views/design/utils/fonts';
import { CanvasElement } from '@/views/design/types/canvas';
import { ImageCategoryData, PointElement, RightStates } from '@/views/design/types/elements';
import { ExportTypes, PoolType, SystemFont } from '@/views/design/types/common';
import { getFontInfo } from '@/views/design/api/static/font';
import { FontInfo } from '@/views/design/api/static/types';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

export interface UserState {
  id: number;
  uuid: string;
  username: string;
  nickname: string;
  phone: string;
  avatar: string;
  deptId: number;
  email: string;
  isMultiLogin: boolean;
  isStaff: boolean;
  isSuperuser: boolean;
  joinTime: string;
  lastLoginTime: string;
  loginStatus: boolean;
  token: string;
}

export const useUserStore = defineStore('user', {
  state: (): UserState => ({
    id: 0,
    uuid: '',
    username: '',
    nickname: '',
    phone: '',
    avatar: '',
    deptId: 0,
    email: '',
    isMultiLogin: false,
    isStaff: false,
    isSuperuser: false,
    joinTime: '',
    lastLoginTime: '',
    loginStatus: false,
    token: ''
  }),

  getters: {
    activeElementList() {
      //   const slidesStore = useSlidesStore()
      //   const currentSlide = slidesStore.currentSlide
      //   if (!currentSlide || !currentSlide.elements) return []
    }
  },

  actions: {
    setLoginStatus(status: boolean) {
      this.loginStatus = status;
    }
  }
});
