import { demoRequest } from '../demo'
import { SubmissionError } from './submissionUtils';

export interface SharedSubmissionState<THospital = unknown, TFormData = unknown> {
  version: 1;
  submissionId: string;
  savedAt: string;
  hospital: THospital;
  formData: TFormData;
}

export interface SharedSubmissionSummary {
  submissionId: string;
  hospitalName: string;
  clientId?: string;
  clientName?: string;
  directorName?: string;
  year?: number;
  month?: number;
  savedAt?: string;
}

async function postDriveRequest(body: Record<string, unknown>, signal?: AbortSignal) {
  const response = await demoRequest('/api/demo-state', { body: JSON.stringify(body), signal });
  if (!response.ok) throw new SubmissionError('모의 저장 실패', response.status);
  return response.json();
}

export async function saveSubmissionStateToDrive(payload: {
  hospitalName: string;
  year: number;
  month: number;
  submissionId: string;
  state: SharedSubmissionState;
  signal?: AbortSignal;
}): Promise<void> {
  await postDriveRequest({
    action: 'save-state',
    hospitalName: payload.hospitalName,
    year: payload.year,
    month: payload.month,
    submissionId: payload.submissionId,
    state: payload.state,
  }, payload.signal);
}

export async function loadSubmissionStateFromDrive<THospital, TFormData>(submissionId: string): Promise<SharedSubmissionState<THospital, TFormData>> {
  const result = await postDriveRequest({ action: 'load-state', submissionId }) as {
    state?: SharedSubmissionState<THospital, TFormData>;
  } | null;
  if (!result?.state) throw new Error('제출 작업 데이터를 불러오지 못했습니다.');
  return result.state;
}

export async function listSubmissionStatesFromDrive(): Promise<SharedSubmissionSummary[]> {
  const result = await postDriveRequest({ action: 'list-states' }) as {
    submissions?: SharedSubmissionSummary[];
  } | null;
  return Array.isArray(result?.submissions) ? result.submissions : [];
}
