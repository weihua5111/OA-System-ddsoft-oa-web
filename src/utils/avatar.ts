// male=蓝色(男)，female=粉色(女)
import imAvatarMale from '@/assets/imgs/im-avatar-male.svg';
import imAvatarFemale from '@/assets/imgs/im-avatar-female.svg';
import soybeanAvatar from '@/assets/imgs/soybean.jpg';

/**
 * 获取用户性别对应的默认头像
 * 后端 sex: 1=女(粉色), 0=男(蓝色)
 */
export function getAvatarBySex(backendSex: string | number | undefined): string {
  const sexValue = Number(backendSex);
  if (sexValue === 1) return imAvatarFemale; // 粉色=女
  if (sexValue === 0) return imAvatarMale; // 蓝色=男
  if (sexValue === 2) return imAvatarFemale;
  return soybeanAvatar;
}

/**
 * 统一性别值转换规则：后端 sex: 1=女, 0=男
 */
export function normalizeSexValue(source: any): string {
  const numericCandidates = [
    source?.sex,
    source?.gender,
    source?.userSex,
    source?.toUserSex,
    source?.fromSex,
    source?.fromUserSex,
  ];

  for (const candidate of numericCandidates) {
    const sexValue = Number(candidate);
    if (!isNaN(sexValue) && (sexValue === 0 || sexValue === 1)) {
      return sexValue.toString();
    }
    if (sexValue === 2) return '1';
  }

  const textCandidates = [
    source?.sexName,
    source?.genderName,
    source?.sexText,
    source?.genderText,
  ];

  const textToValue: Record<string, string> = {
    男: '0',
    女: '1',
    male: '0',
    female: '1',
    man: '0',
    woman: '1',
    m: '0',
    f: '1',
    先生: '0',
    女士: '1',
    unknown: '',
    未知: '',
  };

  for (const candidate of textCandidates) {
    if (candidate) {
      const normalized = String(candidate).trim().toLowerCase();
      const mapped = textToValue[normalized] || textToValue[candidate];
      if (mapped) return mapped;
    }
  }

  return '';
}

export function getDefaultAvatarBySex(source: any): string {
  const sex = normalizeSexValue(source);
  if (sex === '1') return imAvatarFemale; // 粉色=女
  if (sex === '0') return imAvatarMale; // 蓝色=男
  if (sex === '2') return imAvatarFemale;
  return soybeanAvatar;
}
