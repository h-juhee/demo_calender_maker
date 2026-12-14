import assert from 'node:assert/strict'
import test from 'node:test'
import { demoRequest, clinics } from '../src/demo'
import { getPreviousMonth, getDaysInMonth, resolveDateSchedule } from '../src/utils/scheduleUtils'

test('연도 경계와 윤년', () => {
  assert.deepEqual(getPreviousMonth(2027, 1), { year: 2026, month: 12 })
  assert.equal(getDaysInMonth(2028, 2), 29)
})

test('직접 지정한 정상 진료가 정기 휴진보다 우선한다', () => {
  const date = '2026-12-14'
  const form = { recurringClosedDays: [1], recurringNightDays: [], saturdayDates: [], recurringSaturday: false,
    vacationStart: '', vacationEnd: '', dateSchedules: [] }
  assert.equal(resolveDateSchedule(date, 1, form).type, 'closed')
  assert.equal(resolveDateSchedule(date, 1, {...form, dateSchedules: [{date, type:'open'}]}).type, 'open')
})

test('가상 병원 조회와 미지원 요청', async () => {
  const hours = await demoRequest('/api/notion-clinic-hours?hospitalName=' + encodeURIComponent(clinics[0]))
  assert.equal((await hours.json()).clientId, 'demo-0')
  assert.equal((await demoRequest('/unknown')).status, 404)
})

test('수동 완료 및 취소는 해당 월에만 적용된다', async () => {
  const path = '/api/submission-tracker'
  const toggle = (completed: boolean) => demoRequest(path, { body: JSON.stringify({
    action: 'manual-completion', year: 2026, month: 12, clientId: 'demo-0', completed
  }) })
  const state = async (month: number) => (await (await demoRequest(path + '?year=2026&month=' + month)).json()).rows[0].state
  await toggle(true)
  assert.equal(await state(12), 'submitted')
  assert.equal(await state(11), 'missing')
  await toggle(false)
  assert.equal(await state(12), 'missing')
})

test('모의 제출은 클라이언트가 확인할 수 있는 접수 ID를 반환한다', async () => {
  const { postSubmissionReliably } = await import('../src/utils/submissionUtils')
  const result = await postSubmissionReliably({ id: 'sample-1' }, 1)
  assert.equal(result.id, 'sample-1')
})
