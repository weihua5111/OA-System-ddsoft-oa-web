/**
 * 日期工具
 * 从旧项目 trunk/src/api/dateUtil.js 迁移
 */

const dateUtil = {
  diffDay,
  getCurDate,
  getTimeUUID,
  getNowTime
};

export default dateUtil;

/**
 * 两个时间相差天数
 * @param sDate1 开始时间，格式：yyyy-MM-dd
 * @param sDate2 结束时间，格式：yyyy-MM-dd
 */
export function diffDay(sDate1: string, sDate2: string): number {
  let dateSpan, iDays;
  sDate1 = String(Date.parse(sDate1));
  sDate2 = String(Date.parse(sDate2));
  dateSpan = Number(sDate2) - Number(sDate1);
  dateSpan = Math.abs(dateSpan);
  iDays = Math.floor(dateSpan / (24 * 3600 * 1000));
  return iDays;
}

/**
 * 获取当前日期
 */
export function getCurDate(): string {
  const myDate = new Date();
  let year = myDate.getFullYear();
  let month: any = myDate.getMonth() + 1;
  let day: any = myDate.getDate();

  if (month < 10) {
    month = '0' + month;
  }
  if (day < 10) {
    day = '0' + day;
  }
  return year + '-' + month + '-' + day;
}

/**
 * 获取当前时间
 */
export function getNowTime(): string {
  const date = new Date();
  const year = date.getFullYear();
  let month: any = date.getMonth() + 1;
  month = month < 10 ? '0' + month : month;
  let day: any = date.getDate();
  day = day < 10 ? '0' + day : day;
  let hour: any = date.getHours();
  if (hour < 10) {
    hour = '0' + hour;
  }
  let minute: any = date.getMinutes();
  if (minute < 10) {
    minute = '0' + minute;
  }
  let second: any = date.getSeconds();
  if (second < 10) {
    second = '0' + second;
  }
  const milliSeconds = date.getMilliseconds();
  return year + '-' + month + '-' + day + ' ' + hour + ':' + minute + ':' + second + '.' + milliSeconds;
}

/**
 * 获取时间UUID
 */
export function getTimeUUID(): string {
  const date = new Date();
  const year = date.getFullYear();
  let month: any = date.getMonth() + 1;
  month = month < 10 ? '0' + month : month;
  let day: any = date.getDate();
  day = day < 10 ? '0' + day : day;
  let hour: any = date.getHours();
  if (hour < 10) {
    hour = '0' + hour;
  }
  let minute: any = date.getMinutes();
  if (minute < 10) {
    minute = '0' + minute;
  }
  let second: any = date.getSeconds();
  if (second < 10) {
    second = '0' + second;
  }
  const milliSeconds = date.getMilliseconds();
  return year + '' + month + '' + day + '' + hour + '' + minute + '' + second + '' + milliSeconds;
}
