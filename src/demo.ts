export const clinics = ['데모별빛치과', '데모구름치과', '데모새벽치과']
const sampleTime = new Date().toISOString()
const completed = new Set<string>()
const submissions = new Map<string, {submissionId:string, hospitalName:string, state:unknown}>()

export async function demoRequest(path: string, options: RequestInit = {}) {
  options.signal?.throwIfAborted()
  const url = new URL(path, 'https://example.invalid')
  const body = typeof options.body === 'string' ? JSON.parse(options.body) : {}
  const now = new Date().toISOString()
  if (url.pathname === '/api/submission-tracker') {
    const period = [body.year ?? url.searchParams.get('year'), body.month ?? url.searchParams.get('month')].join('-')
    const key = period + ':' + body.clientId
    if (body.action === 'manual-completion') {
      if (body.completed) completed.add(key)
      else completed.delete(key)
    }
    const rows = clinics.map((name, i) => {
      const clientId = 'demo-' + i
      const manualCompletion = completed.has(period + ':' + clientId)
      const submitted = i === 1 || manualCompletion
      return {name, clientId, owner: i === 2 ? '담당 B' : '담당 A', manualCompletion,
        state: submitted ? 'submitted' : 'missing', submittedAt: manualCompletion ? now : submitted ? sampleTime : null,
        contractStatus: '진행', temporary: false, submissionUrl: null, reason: '',
        isWebMaintenance: i === 2, reminderEligible: true}
    })
    return Response.json({rows, unlinked: [], campaign:{active:false, startedAt:null}, checkedAt:now, remindersReady:false})
  }
  if (url.pathname.endsWith('clinic-hours')) {
    const index = clinics.indexOf(url.searchParams.get('hospitalName') ?? '')
    return Response.json(index < 0 ? {found:false} : {
      found:true, clientId:'demo-' + index, clientName:clinics[index],
      clinicHours:'월~금 09:00~18:00\n토 09:00~13:00\n일 휴진', lunchHours:'13:00~14:00'
    })
  }
  if (body.action === 'save-state') {
    submissions.set(body.submissionId, body)
    return Response.json({ok:true})
  }
  if (body.action === 'load-state') return Response.json(submissions.get(body.submissionId) ?? {})
  if (body.action === 'list-states') return Response.json({submissions:[...submissions.values()]})
  if (url.pathname === '/api/notion-custom-request') return Response.json({id:body.id, ok:true})
  return Response.json({message:'지원하지 않는 데모 요청'}, {status:404})
}
