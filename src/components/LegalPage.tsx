export default function LegalPage({type}: {type:'privacy'|'terms'}) {
  return <main><h1>{type==='privacy'?'개인정보 안내':'데모 이용 안내'}</h1>
    <p>포트폴리오 시연용입니다. 실제 개인정보를 입력하지 마세요. 작업 내용은 브라우저에 저장될 수 있으며 제출과 알림은 모의 처리됩니다. 로그아웃해도 초안은 남습니다.</p><a href="/">돌아가기</a></main>
}