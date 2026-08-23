export interface HeadSetting {
  id: string | number;
  title: string;
  icon?: string;
}

export interface FlowableInfo {
  nowMoth: number;
  nowMothJB: number;
  nowMothYD: number;
  nowMothTH: number;
}

export interface AttachmentItem {
  id: string | number;
  name: string;
  url: string;
}

export interface TabContentItem {
  title: string;
  content: string;
  fileList?: AttachmentItem[];
}

export interface TabSetting {
  tabName: string;
  tabList: TabContentItem[];
}

export interface ActionButton {
  btnName: string;
  type: number;
}

export interface RightSettingItem {
  title: string;
  content: string;
  btnList: ActionButton[];
}

export interface ProcessAppData {
  title: string;
  content: string;
  backgroundPicture?: string;
  headSetting: HeadSetting[];
  tabCss: number;
  tabSetting: TabSetting[];
  rightSetting: RightSettingItem[];
}
