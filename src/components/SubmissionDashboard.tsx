import { demoRequest } from '../demo'
import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './SubmissionDashboard.module.css';

type Row = { clientId: string; name: string; owner: string; state: 'missing' | 'submitted' | 'excluded' | 'review'; contractStatus: string; temporary: boolean; submittedAt: string | null; submissionUrl: string | null; reason: string; isWebMaintenance: boolean; reminderEligible: boolean; manualCompletion?: boolean };
type DiscontinuedRow = { clientId: string; name: string; previousOwner: string; reason: string };
type Status = { owners?: string[]; discontinuedRows?: DiscontinuedRow[]; rows: Row[]; unlinked: { name: string; url: string }[]; campaign: { active: boolean; startedAt: string | null }; checkedAt: string; remindersReady: boolean };
const labels = { missing: '미제출', submitted: '제출 완료', excluded: '알림 제외', review: '연결 확인' };

function initialPeriod() {
  const date = new Date();
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric' }).formatToParts(date);
  const currentYear = Number(parts.find((p) => p.type === 'year')!.value), currentMonth = Number(parts.find((p) => p.type === 'month')!.value);
  const params = new URLSearchParams(window.location.search);
  const y = Number(params.get('year')), m = Number(params.get('month'));
  return { year: y >= 2026 && y <= 2100 ? y : currentYear + (currentMonth === 12 ? 1 : 0), month: m >= 1 && m <= 12 ? m : currentMonth % 12 + 1 };
}
const localTime = (value: string) => new Date(value).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function SubmissionDashboard() {
  const [period, setPeriod] = useState(initialPeriod);
  const [owner, setOwner] = useState(() => new URLSearchParams(window.location.search).get('owner') || '');
  const [filter, setFilter] = useState(() => new URLSearchParams(window.location.search).get('state') || 'all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const savingRef = useRef(false);
  const [notice, setNotice] = useState('');
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (savingRef.current) return;
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setLoading(true);
    try {
      const response = await demoRequest(`/api/submission-tracker?year=${period.year}&month=${period.month}`, { signal: controller.signal, cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || '제출 현황을 불러오지 못했습니다.');
      if (!controller.signal.aborted) { setData(payload); setError(''); }
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : '연결 오류가 발생했습니다.'); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, [period]);
  const markReceived = async (row: Row, completed: boolean) => {
    if (savingRef.current) return;
    savingRef.current = true; setSaving(row.clientId); setError(''); setNotice('');
    request.current?.abort();
    let saveError = '';
    try {
      const response = await demoRequest('/api/submission-tracker', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'manual-completion', ...period, clientId: row.clientId, completed }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || '저장하지 못했습니다.');
      setNotice(`${row.name} · ${period.month}월 ${completed ? '제출완료로 처리했습니다.' : '직접 완료 처리를 취소했습니다.'}`);
    } catch (e) { saveError = e instanceof Error ? e.message : '저장 결과를 확인하지 못했습니다. 새로고침해 주세요.'; }
    finally { savingRef.current = false; setSaving(null); }
    await refresh();
    if (saveError) setError(saveError);
  };
  useEffect(() => {
    setData(null); void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 60000);
    const onFocus = () => { void refresh(); }; window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', onFocus); request.current?.abort(); };
  }, [refresh]);
  const isDiscontinued = owner === 'discontinued';
  const discontinuedRows = (data?.discontinuedRows ?? []).filter(row => row.name.replace(/\s/g, '').includes(search.replace(/\s/g, '')));
  const assigned = data?.rows.filter((row) => !owner || isDiscontinued || (owner === 'web' ? row.isWebMaintenance : !row.isWebMaintenance && row.owner === owner)) ?? [];
  const owners = [...new Set([...(data?.owners ?? []), ...(data?.rows.filter(row => !row.isWebMaintenance).map(row => row.owner).filter(Boolean) ?? [])])];
  const matches = (row: Row, state: string) => state === 'all' || (state === 'excluded' ? !row.reminderEligible : row.state === state);
  const rows = assigned
    .filter((row) => matches(row, filter) && row.name.replace(/\s/g, '').includes(search.replace(/\s/g, '')))
    .sort((a, b) => (Date.parse(b.submittedAt ?? '') || 0) - (Date.parse(a.submittedAt ?? '') || 0));
  const counts = (state: Row['state']) => assigned.filter((row) => matches(row, state)).length;
  return <main className={styles.page}>
    <header className={styles.header}><h1>제출 현황</h1><a href="/">달력 제작으로 돌아가기</a></header>
    <section className={styles.campaign} aria-label="월별 취합 현황">
      <div className={styles.period}><label>대상 연도<select aria-label="대상 연도" disabled={saving !== null} value={period.year} onChange={(e) => setPeriod({ ...period, year: Number(e.target.value) })}>{Array.from(new Set([2026, new Date().getFullYear(), new Date().getFullYear() + 1, period.year])).sort().map((y) => <option key={y} value={y}>{y}년</option>)}</select></label><label>대상 월<select aria-label="대상 월" disabled={saving !== null} value={period.month} onChange={(e) => setPeriod({ ...period, month: Number(e.target.value) })}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}월</option>)}</select></label></div>
      <div><strong>{data ? data.campaign.active ? '취합 진행 중' : '취합 대기 / 종료' : '취합 상태 확인 중'}</strong><p>제출 현황 예시 · 고객 화면의 입력과 별도로 동작합니다.</p>{data?.campaign.startedAt && <small>최근 시작: {localTime(data.campaign.startedAt)}</small>}</div>
    </section>
    {data && !data.remindersReady && <p className={styles.error}>알림은 발송되지 않습니다. 직접 변경한 상태는 페이지를 다시 열면 초기화됩니다.</p>}
    {error && <p role="alert" className={styles.error}>{error} {data && '아래 목록은 마지막으로 성공한 조회 결과입니다.'}</p>}
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    {!!data?.unlinked.length && <div className={styles.error}>거래처 연결이 불확실한 제출 {data.unlinked.length}건이 있어 이 월의 자동 알림을 보류합니다. {data.unlinked.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.name || '이름 없음'} ↗ </a>)}</div>}
    <section className={styles.summary} aria-label="제출 요약">{(['missing', 'submitted', 'excluded', 'review'] as const).map((state) => <button key={state} className={filter === state ? styles.selected : ''} onClick={() => { if (isDiscontinued) setOwner(''); setFilter(filter === state ? 'all' : state); }}><span>{labels[state]}</span><strong>{data ? counts(state) : '—'}</strong></button>)}</section>
    <section className={styles.list}>
      <div className={styles.toolbar}><div className={styles.tabs}><button className={!owner ? styles.selected : ''} onClick={() => setOwner('')}>전체</button>{owners.map((name) => <button key={name} className={owner === name ? styles.selected : ''} onClick={() => setOwner(name)}>{name}</button>)}<button className={owner === 'web' ? styles.selected : ''} onClick={() => setOwner('web')}>웹 유지보수</button><button className={isDiscontinued ? styles.selected : ''} onClick={() => { setOwner('discontinued'); setFilter('all'); }}>미진행</button></div><input aria-label="병원 검색" placeholder="병원명 검색" value={search} onChange={(e) => setSearch(e.target.value)} /><button onClick={() => void refresh()} disabled={loading}>{loading ? '조회 중…' : '새로고침'}</button></div>
      <div className={styles.meta}><span>{isDiscontinued ? discontinuedRows.length : rows.length}곳 표시</span><span>{data ? `${localTime(data.checkedAt)} 조회 · 1분마다 자동 갱신` : '예시 데이터 조회 중'}</span></div>
      {isDiscontinued && <p className={styles.notice}>진료일정을 진행하지 않는 병원입니다. 제출 현황 집계와 취합 알림 대상에서 제외됩니다.</p>}
      <div className={styles.tableWrap}>{isDiscontinued ? <table><thead><tr><th>병원명</th><th>이전 취합 담당</th><th>진행 상태</th><th>제외 사유</th></tr></thead><tbody>{discontinuedRows.map(row => <tr key={row.clientId}><td><strong>{row.name}</strong></td><td>{row.previousOwner || '—'}</td><td><span className={styles.excluded}>미진행</span></td><td>{row.reason}</td></tr>)}</tbody></table> : <table><thead><tr><th>병원명</th><th>취합 알림 담당</th><th>계약 상태</th><th>제출 상태</th><th>제출 일시</th><th>제출 내용</th></tr></thead><tbody>{rows.map((row) => <tr key={row.clientId}><td><strong>{row.name}</strong>{row.temporary && <small>임시 담당</small>}</td><td>{row.owner || '—'}</td><td>{row.contractStatus || '확인 필요'}</td><td><span className={styles[row.state]}>{row.state === 'excluded' ? '취합 제외' : labels[row.state]}</span>{row.reason && <small>{row.reason}</small>}</td><td>{row.submittedAt ? localTime(row.submittedAt) : '—'}</td><td>{row.submissionUrl ? <a href={row.submissionUrl} target="_blank" rel="noreferrer">제출 내용 ↗</a> : row.state === 'missing' || (row.state === 'submitted' && row.manualCompletion) ? <div className={styles.receipt}>{row.manualCompletion && <small>직접 완료</small>}<button disabled={saving !== null || loading} aria-label={`${row.name} ${row.manualCompletion ? '직접 완료 취소' : '직접 제출완료'}`} onClick={() => void markReceived(row, !row.manualCompletion)}>{saving === row.clientId ? '저장 중…' : row.manualCompletion ? '직접 완료 취소' : '직접 제출완료'}</button></div> : '—'}</td></tr>)}</tbody></table>}
      {!(isDiscontinued ? discontinuedRows.length : rows.length) && <p className={styles.empty}>{loading ? '제출 현황을 불러오고 있습니다…' : error && !data ? '데이터를 불러오지 못했습니다. 새로고침을 눌러 다시 시도해 주세요.' : '조건에 맞는 병원이 없습니다.'}</p>}</div>
    </section>
    <p className={styles.footer}>웹 유지보수 거래처도 제출·미제출 수에 포함하며 알림은 보내지 않습니다. 알림 제외 수는 제출·미제출 수와 중복될 수 있습니다. 미진행 병원은 모든 집계와 알림에서 제외됩니다.</p>
  </main>;
}
