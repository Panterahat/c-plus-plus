/**
 * Pure Supabase Reports Controller with 3 Working Tabs & Dynamic Tip Calculations
 */
let currentTab = 'expense';
let donutChartInstance = null;

document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;

  const now = new Date();
  const monthSelect = document.getElementById('reportMonthSelect');
  const yearSelect = document.getElementById('reportYearSelect');

  if (monthSelect) monthSelect.value = String(now.getMonth() + 1);
  if (yearSelect) yearSelect.value = String(now.getFullYear());

  // Tab Switching
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      tabBtns.forEach(b => b.classList.remove('active'));
      const target = e.currentTarget;
      target.classList.add('active');
      currentTab = target.dataset.tab;

      if (currentTab === 'table') {
        document.getElementById('donutTabContent').classList.remove('active');
        document.getElementById('tableTabContent').classList.add('active');
      } else {
        document.getElementById('tableTabContent').classList.remove('active');
        document.getElementById('donutTabContent').classList.add('active');
      }

      refreshReports();
    });
  });

  if (monthSelect) monthSelect.addEventListener('change', refreshReports);
  if (yearSelect) yearSelect.addEventListener('change', refreshReports);

  await refreshReports();
});

async function refreshReports() {
  const month = parseInt(document.getElementById('reportMonthSelect').value, 10);
  const year = parseInt(document.getElementById('reportYearSelect').value, 10);
  const currency = window.userCurrency || '৳';

  const transactions = await fetchUserTransactionsForMonth(month, year);

  if (currentTab === 'table') {
    renderCategoryTable(transactions, currency);
  } else {
    renderDonutReport(transactions, currentTab, currency);
  }
}

async function fetchUserTransactionsForMonth(month, year) {
  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session) return [];

    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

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
      .lte('transaction_date', endDate);

    if (error) {
      showToast("Failed to load report data: " + error.message, "error");
      return [];
    }

    return data || [];
  } catch (err) {
    console.error("Report fetch error:", err);
    return [];
  }
}

function renderDonutReport(transactions, type, currency) {
  const filtered = transactions.filter(t => t.categories?.type === type);
  const categoryTotals = {};
  let overallTotal = 0;

  filtered.forEach(t => {
    const catName = t.categories?.name || 'Uncategorized';
    const amt = parseFloat(t.amount);
    categoryTotals[catName] = (categoryTotals[catName] || 0) + amt;
    overallTotal += amt;
  });

  const labels = Object.keys(categoryTotals);
  const amounts = Object.values(categoryTotals);

  // 1. Update Donut Center Total & Label using IDs
  const totalEl = document.getElementById('reportDonutTotal');
  const labelEl = document.getElementById('reportDonutTotalLabel');
  if (totalEl) totalEl.textContent = formatMoney(overallTotal, currency);
  if (labelEl) labelEl.textContent = type === 'income' ? 'Total Income' : 'Total Expenses';

  // 2. Render Donut Chart
  const ctx = document.getElementById('reportDonutChart');
  if (ctx) {
    if (donutChartInstance) {
      donutChartInstance.destroy();
      donutChartInstance = null;
    }

    const colors = ['#f97316', '#3b82f6', '#a855f7', '#eab308', '#10b981', '#ec4899', '#06b6d4', '#6366f1'];

    donutChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels.length > 0 ? labels : ['No Data'],
        datasets: [{
          data: amounts.length > 0 ? amounts : [1],
          backgroundColor: labels.length > 0 ? colors : ['#e2e8f0'],
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: { display: false }
        }
      }
    });
  }

  // 3. Render Donut Legend using ID
  const legendEl = document.getElementById('reportDonutLegend');
  if (legendEl) {
    legendEl.innerHTML = '';

    if (labels.length === 0) {
      legendEl.innerHTML = `<div style="color: #94a3b8; font-size: 14px;">No ${type} records for this month.</div>`;
    } else {
      const colors = ['#f97316', '#3b82f6', '#a855f7', '#eab308', '#10b981', '#ec4899', '#06b6d4', '#6366f1'];
      labels.forEach((cat, idx) => {
        const amt = amounts[idx];
        const pct = overallTotal > 0 ? Math.round((amt / overallTotal) * 100) : 0;
        const color = colors[idx % colors.length];

        const itemHtml = `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 16px;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="width: 12px; height: 12px; background: ${color}; border-radius: 50%;"></span>
              <span style="font-weight: 600; font-size: 14px;">${escapeHtml(cat)}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 12px;">
              <span style="font-weight: 600; font-size: 13px; color: #64748b;">${formatMoney(amt, currency)}</span>
              <span style="font-weight: 700; font-size: 14px; min-width: 38px; text-align: right;">${pct}%</span>
            </div>
          </div>
        `;
        legendEl.insertAdjacentHTML('beforeend', itemHtml);
      });
    }
  }

  // 4. Update Dynamic Tip
  const tipEl = document.getElementById('dynamicTipText');
  if (tipEl) {
    if (labels.length === 0) {
      tipEl.textContent = `No ${type} transactions recorded for this selected month.`;
    } else {
      let highestCat = labels[0];
      let highestAmt = amounts[0];
      for (let i = 1; i < labels.length; i++) {
        if (amounts[i] > highestAmt) {
          highestAmt = amounts[i];
          highestCat = labels[i];
        }
      }
      const topPct = overallTotal > 0 ? Math.round((highestAmt / overallTotal) * 100) : 0;
      if (type === 'expense') {
        tipEl.innerHTML = `Your highest spending category is <strong>${escapeHtml(highestCat)}</strong> at <strong>${topPct}%</strong> (${formatMoney(highestAmt, currency)}). Consider reviewing this area to save!`;
      } else {
        tipEl.innerHTML = `Your primary source of income is <strong>${escapeHtml(highestCat)}</strong> contributing <strong>${topPct}%</strong> (${formatMoney(highestAmt, currency)}).`;
      }
    }
  }
}

function renderCategoryTable(transactions, currency) {
  const tbody = document.getElementById('categoryTableBody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (transactions.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 20px;">No transactions found for this month.</td></tr>';
    return;
  }

  const categoryStats = {};
  let totalOverall = 0;

  transactions.forEach(t => {
    const catName = t.categories?.name || 'Uncategorized';
    const type = t.categories?.type || 'expense';
    const amt = parseFloat(t.amount);

    if (!categoryStats[catName]) {
      categoryStats[catName] = { name: catName, type: type, total: 0, count: 0 };
    }

    categoryStats[catName].total += amt;
    categoryStats[catName].count += 1;
    totalOverall += amt;
  });

  const list = Object.values(categoryStats).sort((a, b) => b.total - a.total);

  list.forEach(item => {
    const pct = totalOverall > 0 ? ((item.total / totalOverall) * 100).toFixed(1) : 0;
    const rowHtml = `
      <tr>
        <td style="font-weight: 600;">${escapeHtml(item.name)}</td>
        <td>
          <span style="padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; background: ${item.type === 'income' ? '#d1fae5; color: #059669;' : '#fee2e2; color: #dc2626;'}">
            ${item.type.toUpperCase()}
          </span>
        </td>
        <td>${item.count}</td>
        <td style="font-weight: 700;">${formatMoney(item.total, currency)}</td>
        <td style="font-weight: 600;">${pct}%</td>
      </tr>
    `;
    tbody.insertAdjacentHTML('beforeend', rowHtml);
  });
}
