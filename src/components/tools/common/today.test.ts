import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isoTodayInJapan, todayInJapan } from './today.ts'

// 2026-11-29 23:30 in UTC is already 2026-11-30 08:30 in Japan.
const lateUtc = new Date('2026-11-29T23:30:00Z')

test('todayInJapan uses the date in Japan, in Japanese', () => {
  assert.equal(todayInJapan(lateUtc), '2026年11月30日')
  assert.equal(todayInJapan(new Date('2027-01-05T03:00:00Z')), '2027年1月5日')
})

test('isoTodayInJapan uses the date in Japan, as yyyy-mm-dd', () => {
  assert.equal(isoTodayInJapan(lateUtc), '2026-11-30')
  assert.equal(isoTodayInJapan(new Date('2027-01-05T03:00:00Z')), '2027-01-05')
})
