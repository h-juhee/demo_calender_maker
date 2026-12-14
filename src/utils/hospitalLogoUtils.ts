import type { HospitalInfo } from '../types/schedule';

import { clinics } from '../demo'
export function findHospitalLogoUrl(name: string) {
  const index = clinics.indexOf(name.replace(/\s/g, ''))
  return index < 0 ? undefined : '/logos/demo-' + index + '.svg'
}

export function withAutoMatchedLogo(hospital: HospitalInfo): HospitalInfo {
  // 최근 병원을 다시 열 때 디자이너가 교체하거나 삭제한 결과를 자동 매칭 로고로 덮지 않습니다.
  if (hospital.logoUrl || hospital.logoAssetId || hospital.logoUpdatedAt) return hospital;
  const logoUrl = findHospitalLogoUrl(hospital.clientName || hospital.name);
  if (!logoUrl) return hospital;

  return {
    ...hospital,
    logoUrl,
    logoFileName: decodeURIComponent(logoUrl.split('/').at(-1) ?? ''),
    displayMode: 'logo',
  };
}

export function withMatchedClientAssets(hospital: HospitalInfo, clientId: string, clientName: string): HospitalInfo {
  const name = hospital.enteredName && hospital.name === hospital.clientName
    ? hospital.enteredName : hospital.name;
  const matched = { ...hospital, name, clientId, clientName };
  // Preserve uploaded, explicitly changed or deleted logos. Replace only automatic assets.
  if (hospital.logoAssetId || hospital.logoUpdatedAt
    || (hospital.logoUrl && !hospital.logoUrl.startsWith('/logos/'))) return matched;
  const logoUrl = findHospitalLogoUrl(clientName);
  // Refreshing the same client must not close the manual logo uploader.
  // Only a different client should reset the display mode to its automatic asset.
  const newlyMatchedLogo = Boolean(logoUrl && !hospital.logoUrl);
  const displayMode = hospital.clientId === clientId && hospital.displayMode && !newlyMatchedLogo
    ? hospital.displayMode : logoUrl ? 'logo' : 'name';
  return { ...matched, logoUrl,
    logoFileName: logoUrl ? decodeURIComponent(logoUrl.split('/').at(-1) ?? '') : undefined,
    displayMode };
}
