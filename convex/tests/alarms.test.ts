import assert from 'node:assert/strict'
import { test } from 'node:test'
import { callOff, setAlarm } from '../lib/alarms.ts'

type Row = Record<string, any>

function fake() {
  const rows: Array<Row> = []
  const cancelled: Array<string> = []
  const query = () => ({ withIndex: () => ({ collect: async () => rows }) })
  const ctx = {
    db: {
      query,
      insert: async (_: string, row: Row) => {
        rows.push({ _id: `${rows.length}`, ...row })
      },
      patch: async (_: string, id: string, change: Row) => {
        Object.assign(
          rows.find(({ _id }) => _id === id)!,
          change,
        )
      },
    },
    scheduler: { cancel: async (job: string) => void cancelled.push(job) },
  } as unknown as Parameters<typeof callOff>[0]
  return { ctx, rows, cancelled }
}

const planned = (job: string, endsAt: number) =>
  ({ job, endsAt }) as Parameters<typeof setAlarm>[3]
const home = 'home' as Parameters<typeof setAlarm>[1]
const later = Date.now() + 60_000

test('a new alarm takes the place of the one before', async () => {
  const { ctx, rows, cancelled } = fake()
  await setAlarm(ctx, home, 'food', planned('one', later))
  await setAlarm(ctx, home, 'fun', planned('other', later))
  await setAlarm(ctx, home, 'food', planned('two', later))
  assert.deepEqual(cancelled, ['one'])
  assert.deepEqual(
    rows.map(({ name, job }) => [name, job]),
    [
      ['food', 'two'],
      ['fun', 'other'],
    ],
  )
})

test('an alarm that has gone off is left alone', async () => {
  const { ctx, cancelled } = fake()
  await callOff(ctx, planned('gone', Date.now()))
  await callOff(ctx, { endsAt: later })
  await callOff(ctx, null)
  assert.deepEqual(cancelled, [])
})
