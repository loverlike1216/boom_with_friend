import type { DatabaseSync } from 'node:sqlite'

function limit(raw?: string) {
  if (!raw) return Number.MAX_SAFE_INTEGER
  if (!/^\d{1,8}$/.test(raw)) throw Error('邮件限额须为非负整数，0 关闭新验证码发送')
  return Number(raw)
}

// Reserve before SMTP. Even a failed attempt may have been accepted by the provider.
// Calendar keys use Beijing time. No addresses, codes or credentials enter this table.
export function mailBudget(db: DatabaseSync, daily?: string, monthly?: string) {
  const dayLimit = limit(daily)
  const monthLimit = limit(monthly)
  if (!daily && !monthly) return () => true
  db.exec('CREATE TABLE IF NOT EXISTS mail_usage (day TEXT PRIMARY KEY, attempts INTEGER NOT NULL)')
  const reserve = db.prepare(`
    INSERT INTO mail_usage(day, attempts)
    SELECT $day, 1 WHERE $daily > 0 AND
      (SELECT COALESCE(SUM(attempts),0) FROM mail_usage WHERE day BETWEEN $month AND $last) < $monthly
    ON CONFLICT(day) DO UPDATE SET attempts = attempts + 1 WHERE attempts < $daily
  `)
  return (now: number) => {
    const day = new Date(now + 8 * 3600000).toISOString().slice(0, 10)
    const month = day.slice(0, 7)
    return (
      reserve.run({ day, month: month + '-01', last: month + '-31', daily: dayLimit, monthly: monthLimit })
        .changes === 1
    )
  }
}
