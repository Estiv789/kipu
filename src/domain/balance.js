export function calculateBalance(space) {
  let income = 0, spent = 0, receivable = 0, payable = 0
  for (const m of space.movements) {
    if (m.status === 'pending') {
      if (m.type === 'income') receivable += m.amountCents
      else payable += m.amountCents
    } else if (m.type === 'income') income += m.amountCents
    else spent += m.amountCents
  }
  const funds = space.initialCents + income
  const budget = space.initialCents || income
  const ratio = budget ? spent / budget : spent ? Infinity : 0
  return { income, spent, receivable, payable, funds, budget, available: funds - spent, ratio, alert: ratio >= 1 ? 'danger' : ratio >= 0.8 ? 'warning' : 'none' }
}
