interface HospitalIdentity {
  clientId?: string;
  clientName?: string;
  name?: string;
  hospitalName?: string;
  directorName?: string;
  id?: string;
  submissionId?: string;
}

const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s/g, '');

/** Include the confirmed branch in list labels without changing entered names. */
export function hospitalDisplayName(hospital: HospitalIdentity): string {
  if (hospital.clientName && normalize(hospital.clientName) === '데모구름치과') {
    return '데모구름치과 체험점';
  }
  return hospital.clientName || hospital.hospitalName || hospital.name || '';
}

/** Registered branches share a group only when their client IDs match. */
export function hospitalIdentityKey(hospital: HospitalIdentity): string {
  if (hospital.clientId) return `client:${hospital.clientId.replace(/-/g, '').toLowerCase()}`;
  const name = normalize(hospital.clientName || hospital.hospitalName || hospital.name || '');
  const director = normalize(hospital.directorName || '');
  if (name && director) return JSON.stringify([name, director]);
  // Legacy summaries without identity must not hide another hospital's work.
  return `unknown:${hospital.submissionId || hospital.id}`;
}
