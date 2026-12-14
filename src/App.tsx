import { useState } from 'react';
import CustomerApp from './apps/CustomerApp';
import InternalApp from './apps/InternalApp';
import LegalPage from './components/LegalPage';

const appMode = new URLSearchParams(location.search).get('mode') === 'customer' ? 'customer' : 'internal';

function App() {
  const [signedIn, setSignedIn] = useState(() => sessionStorage.getItem('demo:staff') === 'yes');
  function changeRole(active: boolean) {
    if (active) sessionStorage.setItem('demo:staff', 'yes');
    else sessionStorage.removeItem('demo:staff');
    setSignedIn(active);
  }
  if (window.location.pathname === '/privacy') return <LegalPage type="privacy" />;
  if (window.location.pathname === '/terms') return <LegalPage type="terms" />;
  const customer = appMode === 'customer';
  return <>
    <nav className="demo-nav" aria-label="데모 화면">
      <strong>체험용 · 실제 전송 없음</strong>
      <a href="/">제작실</a><a href="/?mode=customer">고객 화면</a>
      <a href="/?view=submissions">제출 현황</a>
      {signedIn && !customer && <button onClick={() => changeRole(false)}>로그아웃</button>}
      <span>가상 정보만 입력하세요 · 작업은 이 브라우저에 남습니다</span>
    </nav>
    {customer ? <CustomerApp /> : signedIn ? <InternalApp /> :
      <main className="demo-login">
        <img width="68" src="/check-icon.png" alt="" />
        <h1>진료일정 캘린더</h1>
        <p>데모별빛치과의 진료일을 편집하고<br />완성한 달력을 PNG나 PDF로 저장해 보세요.</p>
        <button onClick={() => changeRole(true)}>담당자 데모 로그인</button>
        <p><a href="/?mode=customer">고객으로 체험하기</a></p>
      </main>}
  </>;
}

export default App;
