import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHIFTS } from './catalog.ts'
import type { Paper } from './offices.ts'
import {
  TICKET_EXPIRES_AFTER_CALL_MS,
  FORM,
  JOBS,
  NEW_OFFERS_MS,
  PAPERS,
  WAIT_MS,
  drawTicket,
  handInFolder,
  numberOnBoard,
  jobsOnBoardAt,
  payFor,
  ticketState,
  wrongField,
} from './offices.ts'

const NOW = 1_800_000_000_000

test('a number is called after the wait, and is lost after a while', () => {
  const ticket = drawTicket(NOW, false)
  assert.equal(ticketState(ticket, NOW), 'waiting')
  assert.equal(ticketState(ticket, NOW + WAIT_MS), 'called')
  assert.equal(
    ticketState(ticket, NOW + WAIT_MS + TICKET_EXPIRES_AFTER_CALL_MS),
    'missed',
  )
  assert.ok(drawTicket(NOW, true).calledAt < ticket.calledAt)
})

test('the board counts up to your number, stops there and goes on', () => {
  const ticket = drawTicket(NOW, false)
  let before = numberOnBoard(ticket, NOW)
  assert.equal(before, numberOnBoard(null, NOW))
  for (
    let at = NOW;
    at < NOW + WAIT_MS + TICKET_EXPIRES_AFTER_CALL_MS * 2;
    at += 1_000
  ) {
    const shown = numberOnBoard(ticket, at)
    assert.ok(shown >= before && shown <= before + 1)
    assert.equal(shown === ticket.number, ticketState(ticket, at) === 'called')
    before = shown
  }
})

test('the counter asks for one more thing until there is nothing left', () => {
  const papers: Array<Paper> = []
  let asked: number | undefined
  assert.deepEqual(handInFolder(papers, asked), {
    result: 'missing',
    paper: 'form',
  })
  papers.push('form', 'photo')
  let visits = 0
  for (;;) {
    const said = handInFolder(papers, asked)
    visits++
    if (said.result === 'complete') break
    assert.equal(said.result, 'more')
    if (said.result !== 'more') return
    asked = said.asked
    assert.deepEqual(handInFolder(papers, asked), {
      result: 'missing',
      paper: said.paper,
    })
    papers.push(said.paper)
  }
  assert.equal(visits, 3)
  assert.equal(papers.length, PAPERS.length)
})

test('the form is right only when every field is', () => {
  const right = FORM.map((field) => field.right as number)
  assert.equal(wrongField(right), null)
  assert.equal(wrongField([]), 0)
  assert.equal(wrongField([...right.slice(0, 3), 0]), 3)
})

test('the board shows different jobs, and changes', () => {
  const now = jobsOnBoardAt(NOW, false)
  assert.equal(new Set(now).size, now.length)
  assert.notDeepEqual(now, jobsOnBoardAt(NOW + NEW_OFFERS_MS, false))
  assert.ok(now.every(({ needsPermit }) => !needsPermit))
  assert.ok(jobsOnBoardAt(NOW, true).some(({ needsPermit }) => needsPermit))
})

test('a good answer pays more, and names are unique', () => {
  for (const job of JOBS)
    assert.ok(payFor(job, job.right) > payFor(job, (job.right + 1) % 3))
  // The map finds a job by its name, those in town as well.
  const names = [...JOBS, ...SHIFTS].map(({ name }) => name)
  assert.equal(new Set(names).size, names.length)
})
