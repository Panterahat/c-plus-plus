/**
 * Dashboard Controller with Pure Supabase Integration & Date Selector Controls
 */
let barChartInstance = null;
let currentSelectedMonth = new Date().getMonth() + 1;
let currentSelectedYear = new Date().getFullYear();

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;

  const monthSelect = document.getElementById('dashboardMonthSelect');
  const yearSelect = document.getElementById('dashboardYearSelect');
  const prevBtn = document.getElementById('prevMonthBtn');
  const nextBtn = document.getElementById('nextMonthBtn');
  const thisMonthBtn = document.getElementById('thisMonthBtn');

  // Sync controls to initial date state
  updateDateControls();

  if (monthSelect) {
    monthSelect.addEventListener('change', () => {
      currentSelectedMonth = parseInt(monthSelect.value, 10);
      refreshDashboardData(session.user.id);
    });
  }

  if (yearSelect) {
    yearSelect.addEventListener('change', () => {
      currentSelectedYear = parseInt(yearSelect.value, 10);
      refreshDashboardData(session.user.id);
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      currentSelectedMonth--;
      if (currentSelectedMonth < 1) {
        currentSelectedMonth = 12;
        currentSelectedYear--;
      }
      updateDateControls();
      refreshDashboardData(session.user.id);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      currentSelectedMonth++;
      if (currentSelectedMonth > 12) {
        currentSelectedMonth = 1;
        currentSelectedYear++;
      }
      updateDateControls();
      refreshDashboardData(session.user.id);
    });
  }

  if (thisMonthBtn) {
    thisMonthBtn.addEventListener('click', () => {
      const now = new Date();
      currentSelectedMonth = now.getMonth() + 1;
      currentSelectedYear = now.getFullYear();
      updateDateControls();
      refreshDashboardData(session.user.id);
    });
  }

  await refreshDashboardData(session.user.id);
});

function updateDateControls() {
  const monthSelect = document.getElementById('dashboardMonthSelect');
  const yearSelect = document.getElementById('dashboardYearSelect');
  if (monthSelect) monthSelect.value = String(currentSelectedMonth);
  if (yearSelect) yearSelect.value = String(currentSelectedYear);
}

async function refreshDashboardData(userId) {
  await loadDashboard(currentSelectedMonth, currentSelectedYear);
  await checkBudgetWarnings(userId, currentSelectedMonth, currentSelectedYear);
}

async function loadDashboard(month, year) {
  const { startDate, endDate } = getMonthStartAndEndDates(month, year);
  const currency = window.userCurrency || '৳';

  // Update Monthly Overview Chart Card Title
  const chartTitleEl = document.getElementById('monthlyOverviewTitle');
  if (chartTitleEl) {
    chartTitleEl.textContent = `Monthly Overview – ${MONTH_NAMES[month - 1]} ${year}`;
  }

  // 1. Fetch transactions for selected period
  const transactions = await fetchUserTransactionsForPeriod(startDate, endDate);

  // 2. Fetch previous period for comparison badges
  const { startDate: prevStart, endDate: prevEnd } = getPreviousMonthStartAndEndDates(month, year);
  const prevTransactions = await fetchUserTransactionsForPeriod(prevStart, prevEnd);

  // 3. Compute Totals
  let currentIncome = 0, currentExpense = 0;
  transactions.forEach(t => {
    if (t.categories?.type === 'income') currentIncome += parseFloat(t.amount);
    else if (t.categories?.type === 'expense') currentExpense += parseFloat(t.amount);
  });
  const currentBalance = currentIncome - currentExpense;

  let prevIncome = 0, prevExpense = 0;
  prevTransactions.forEach(t => {
    if (t.categories?.type === 'income') prevIncome += parseFloat(t.amount);
    else if (t.categories?.type === 'expense') prevExpense += parseFloat(t.amount);
  });
  const prevBalance = prevIncome - prevExpense;

  // 4. Update Stat Elements
  document.getElementById('totalBalanceEl').textContent = formatMoney(currentBalance, currency);
  document.getElementById('totalIncomeEl').textContent = formatMoney(currentIncome, currency);
  document.getElementById('totalExpensesEl').textContent = formatMoney(currentExpense, currency);

  updateBadge('balanceBadge', currentBalance, prevBalance);
  updateBadge('incomeBadge', currentIncome, prevIncome);
  updateBadge('expenseBadge', currentExpense, prevExpense, true);

  // 5. Render Recent Transactions (Top 5)
  renderRecentTransactions(transactions.slice(0, 5), currency);

  // 6. Render Monthly Bar Chart
  renderBarChart(transactions, currency);
}

async function fetchUserTransactionsForPeriod(startDate, endDate) {
  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session) return [];

    const { data, error } = await window.supabaseClient
      .from('transactions')
      .select(`
        transaction_id,
        amount,
        transaction_date,
        note,
        category_id,
        categories (
          name,
          type,
          icon
        )
      `)
      .eq('user_id', session.user.id)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('transaction_id', { ascending: false });

    if (error) {
      showToast("Error fetching dashboard data: " + error.message, "error");
      return [];
    }

    return data || [];
  } catch (err) {
    console.error("Dashboard fetch exception:", err);
    return [];
  }
}

function renderRecentTransactions(txList, currency) {
  const container = document.getElementById('recentTransactionsList');
  if (!container) return;

  container.innerHTML = '';

  if (txList.length === 0) {
    container.innerHTML = '<div style="color: #94a3b8; text-align: center; padding: 24px;">No transactions recorded for this period.</div>';
    return;
  }

  txList.forEach(tx => {
    const isIncome = tx.categories?.type === 'income';
    const iconClass = tx.categories?.icon || (isIncome ? 'fa-arrow-down' : 'fa-shopping-bag');
    const categoryName = tx.categories?.name || 'General';
    const noteText = tx.note ? escapeHtml(tx.note) : categoryName;

    const html = `
      <div class="transaction-item">
        <div class="tx-left">
          <div class="tx-icon ${isIncome ? 'income' : 'expense'}">
            <i class="fas fa-${escapeHtml(iconClass)}"></i>
          </div>
          <div>
            <div class="tx-title">${noteText}</div>
            <div class="tx-date">${formatDate(tx.transaction_date)} • ${escapeHtml(categoryName)}</div>
          </div>
        </div>
        <div class="tx-amount ${isIncome ? 'income' : 'expense'}">
          ${isIncome ? '+' : '-'}${formatMoney(tx.amount, currency)}
        </div>
      </div>
    `;
    container.insertAdjacentHTML('beforeend', html);
  });
}

function renderBarChart(txList, currency) {
  const ctx = document.getElementById('monthlyOverviewChart');
  if (!ctx) return;

  if (barChartInstance) {
    barChartInstance.destroy();
    barChartInstance = null;
  }

  // Bucket days into 4 weeks: W1 (1-7), W2 (8-14), W3 (15-21), W4 (22-end)
  const weeklyIncome = [0, 0, 0, 0];
  const weeklyExpenses = [0, 0, 0, 0];

  txList.forEach(tx => {
    const day = parseInt(tx.transaction_date.split('-')[2], 10);
    let weekIdx = 0;
    if (day > 21) weekIdx = 3;
    else if (day > 14) weekIdx = 2;
    else if (day > 7) weekIdx = 1;

    const amt = parseFloat(tx.amount);
    if (tx.categories?.type === 'income') {
      weeklyIncome[weekIdx] += amt;
    } else if (tx.categories?.type === 'expense') {
      weeklyExpenses[weekIdx] += amt;
    }
  });

  barChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Week 1 (1-7)', 'Week 2 (8-14)', 'Week 3 (15-21)', 'Week 4 (22+)'],
      datasets: [
        {
          label: 'Income',
          data: weeklyIncome,
          backgroundColor: '#10b981',
          borderRadius: 6
        },
        {
          label: 'Expenses',
          data: weeklyExpenses,
          backgroundColor: '#3b82f6',
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: { boxWidth: 12, usePointStyle: true }
        }
      },
      scales: {
        y: {
          ticks: {
            callback: function(val) { return formatMoney(val, currency); }
          },
          grid: { color: '#f1f5f9' }
        },
        x: {
          grid: { display: false }
        }
      }
    }
  });
}

async function checkBudgetWarnings(userId, month, year) {
  const warningBanner = document.getElementById('budgetWarningBanner');
  const warningText = document.getElementById('budgetWarningText');
  if (!warningBanner || !warningText) return;

  try {
    // 1. Fetch budgets for specified month and year
    const { data: budgets } = await window.supabaseClient
      .from('budgets')
      .select('limit_amount, category_id, categories(name)')
      .eq('user_id', userId)
      .eq('month', month)
      .eq('year', year);

    if (!budgets || budgets.length === 0) {
      warningBanner.style.display = 'none';
      return;
    }

    // 2. Fetch total expenses for specified month and year
    const { startDate, endDate } = getMonthStartAndEndDates(month, year);

    const { data: txs } = await window.supabaseClient
      .from('transactions')
      .select('amount, category_id')
      .eq('user_id', userId)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate);

    const spentMap = {};
    (txs || []).forEach(t => {
      spentMap[t.category_id] = (spentMap[t.category_id] || 0) + parseFloat(t.amount);
    });

    const exceededCategories = [];
    budgets.forEach(b => {
      const spent = spentMap[b.category_id] || 0;
      if (spent > parseFloat(b.limit_amount)) {
        exceededCategories.push(b.categories?.name || 'Category');
      }
    });

    if (exceededCategories.length > 0) {
      const monthName = MONTH_NAMES[month - 1];
      warningText.innerHTML = `Warning: You have exceeded your budget limit for <strong>${escapeHtml(exceededCategories.join(', '))}</strong> in ${monthName} ${year}!`;
      warningBanner.style.display = 'flex';
    } else {
      warningBanner.style.display = 'none';
    }
  } catch (err) {
    console.warn("Budget warning check failed:", err);
  }
}

function updateBadge(badgeId, current, prev, isExpense = false) {
  const el = document.getElementById(badgeId);
  if (!el) return;

  if (prev === 0) {
    el.className = 'stat-badge neutral';
    el.textContent = '--';
    return;
  }

  const pctChange = Math.round(((current - prev) / prev) * 100);
  const isUp = pctChange >= 0;

  if (isExpense) {
    el.className = isUp ? 'stat-badge down' : 'stat-badge up';
  } else {
    el.className = isUp ? 'stat-badge up' : 'stat-badge down';
  }

  el.innerHTML = `<i class="fas fa-arrow-${isUp ? 'up' : 'down'}"></i> ${isUp ? '+' : ''}${pctChange}% vs last period`;
}

function getMonthStartAndEndDates(month, year) {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;
  return { startDate, endDate };
}

function getPreviousMonthStartAndEndDates(month, year) {
  let prevMonth = month - 1;
  let prevYear = year;
  if (prevMonth < 1) {
    prevMonth = 12;
    prevYear = year - 1;
  }
  return getMonthStartAndEndDates(prevMonth, prevYear);
}
