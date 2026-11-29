/**
 * Pure Supabase Budgets Controller with Spent vs Limit Tracking & Progress Indicators
 */
let currentBudgets = [];

document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;

  const now = new Date();
  const monthSelect = document.getElementById('budgetMonthSelect');
  const yearSelect = document.getElementById('budgetYearSelect');

  if (monthSelect) monthSelect.value = String(now.getMonth() + 1);
  if (yearSelect) yearSelect.value = String(now.getFullYear());

  const currencySymbol = document.getElementById('currencySymbol');
  if (currencySymbol) currencySymbol.textContent = window.userCurrency || '৳';

  await loadExpenseCategories();
  await refreshBudgets();

  if (monthSelect) monthSelect.addEventListener('change', refreshBudgets);
  if (yearSelect) yearSelect.addEventListener('change', refreshBudgets);

  const addForm = document.getElementById('addBudgetForm');
  if (addForm) {
    addForm.addEventListener('submit', handleAddBudget);
  }

  const editForm = document.getElementById('editBudgetForm');
  if (editForm) {
    editForm.addEventListener('submit', handleEditBudget);
  }
});

async function loadExpenseCategories() {
  const select = document.getElementById('categorySelect');
  if (!select) return;

  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    const { data: categories, error } = await window.supabaseClient
      .from('categories')
      .select('category_id, name, icon')
      .eq('type', 'expense')
      .or(`user_id.is.null,user_id.eq.${session.user.id}`)
      .order('name');

    select.innerHTML = '<option value="">Select Category</option>';

    if (error || !categories) return;

    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.category_id;
      opt.textContent = c.name;
      select.appendChild(opt);
    });
  } catch (err) {
    console.error("Expense categories load error:", err);
  }
}

async function handleAddBudget(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('addBudgetSubmitBtn');

  const categoryId = parseInt(document.getElementById('categorySelect').value, 10);
  const limitAmount = parseFloat(document.getElementById('limitAmountInput').value);
  const month = parseInt(document.getElementById('budgetMonthSelect').value, 10);
  const year = parseInt(document.getElementById('budgetYearSelect').value, 10);

  if (!categoryId) {
    showToast("Please select a category.", "error");
    return;
  }

  if (isNaN(limitAmount) || limitAmount <= 0) {
    showToast("Please enter a valid limit amount greater than 0.", "error");
    return;
  }

  setLoadingBtn(submitBtn, true, "Saving...");

  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();

    const { error } = await window.supabaseClient
      .from('budgets')
      .upsert({
        user_id: session.user.id,
        category_id: categoryId,
        limit_amount: limitAmount,
        month: month,
        year: year
      }, { onConflict: 'user_id,category_id,month,year' });

    setLoadingBtn(submitBtn, false, "Set Budget Limit");

    if (error) {
      showToast("Budget save failed: " + error.message, "error");
    } else {
      showToast("Budget set successfully!", "success");
      document.getElementById('limitAmountInput').value = '';
      await refreshBudgets();
    }
  } catch (err) {
    setLoadingBtn(submitBtn, false, "Set Budget Limit");
    showToast("Budget save failed: " + err.message, "error");
  }
}

async function refreshBudgets() {
  const month = parseInt(document.getElementById('budgetMonthSelect').value, 10);
  const year = parseInt(document.getElementById('budgetYearSelect').value, 10);
  const currency = window.userCurrency || '৳';
  const container = document.getElementById('budgetListContainer');
  if (!container) return;

  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session) return;

    // 1. Fetch budgets for month/year
    const { data: budgets, error: bErr } = await window.supabaseClient
      .from('budgets')
      .select(`
        budget_id,
        limit_amount,
        month,
        year,
        category_id,
        categories (
          name,
          icon
        )
      `)
      .eq('user_id', session.user.id)
      .eq('month', month)
      .eq('year', year);

    if (bErr) {
      showToast("Failed to load budgets: " + bErr.message, "error");
      return;
    }

    currentBudgets = budgets || [];

    if (currentBudgets.length === 0) {
      container.innerHTML = '<div style="color: #94a3b8; text-align: center; padding: 24px;">No budget limits set for this period. Use the form above to add your first budget!</div>';
      return;
    }

    // 2. Fetch total spent per category for month/year
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

    const { data: txs } = await window.supabaseClient
      .from('transactions')
      .select('amount, category_id')
      .eq('user_id', session.user.id)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate);

    const spentMap = {};
    (txs || []).forEach(t => {
      spentMap[t.category_id] = (spentMap[t.category_id] || 0) + parseFloat(t.amount);
    });

    // 3. Render Budgets
    container.innerHTML = '';

    currentBudgets.forEach(b => {
      const spent = spentMap[b.category_id] || 0;
      const limit = parseFloat(b.limit_amount);
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const catName = b.categories?.name || 'Category';
      const iconClass = b.categories?.icon || 'pie-chart';

      let progressClass = 'progress-green';
      if (pct >= 100) progressClass = 'progress-red';
      else if (pct >= 80) progressClass = 'progress-orange';

      const itemHtml = `
        <div style="border-bottom: 1px solid #f1f5f9; padding: 18px 0;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div class="tx-icon expense">
                <i class="fas fa-${escapeHtml(iconClass)}"></i>
              </div>
              <div>
                <div style="font-weight: 700; font-size: 16px;">${escapeHtml(catName)}</div>
                <div style="font-size: 13px; color: #64748b;">
                  Spent: <strong>${formatMoney(spent, currency)}</strong> / Limit: <strong>${formatMoney(limit, currency)}</strong>
                </div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 12px;">
              <span style="font-weight: 800; font-size: 15px; color: ${pct >= 100 ? '#dc2626' : (pct >= 80 ? '#d97706' : '#059669')};">
                ${pct}%
              </span>
              <button class="btn-icon" onclick="openEditBudgetModal(${b.budget_id})" title="Edit Budget" aria-label="Edit Budget">
                <i class="fas fa-edit"></i>
              </button>
              <button class="btn-icon danger" onclick="confirmDeleteBudget(${b.budget_id})" title="Delete Budget" aria-label="Delete Budget">
                <i class="fas fa-trash-alt"></i>
              </button>
            </div>
          </div>

          <div class="progress-bar-bg">
            <div class="progress-bar-fill ${progressClass}" style="width: ${Math.min(pct, 100)}%;"></div>
          </div>
        </div>
      `;
      container.insertAdjacentHTML('beforeend', itemHtml);
    });
  } catch (err) {
    console.error("Budgets refresh error:", err);
  }
}

async function confirmDeleteBudget(budgetId) {
  if (!confirm("Are you sure you want to delete this budget limit?")) return;

  try {
    const { error } = await window.supabaseClient
      .from('budgets')
      .delete()
      .eq('budget_id', budgetId);

    if (error) {
      showToast("Delete failed: " + error.message, "error");
    } else {
      showToast("Budget deleted.", "success");
      await refreshBudgets();
    }
  } catch (err) {
    showToast("Delete failed: " + err.message, "error");
  }
}

function openEditBudgetModal(budgetId) {
  const b = currentBudgets.find(item => item.budget_id === budgetId);
  if (!b) return;

  document.getElementById('editBudgetId').value = b.budget_id;
  document.getElementById('editLimitAmountInput').value = b.limit_amount;
  document.getElementById('editBudgetModal').classList.add('open');
}

function closeEditBudgetModal() {
  document.getElementById('editBudgetModal').classList.remove('open');
}

async function handleEditBudget(e) {
  e.preventDefault();
  const budgetId = document.getElementById('editBudgetId').value;
  const limit = parseFloat(document.getElementById('editLimitAmountInput').value);
  const submitBtn = document.getElementById('editBudgetSubmitBtn');

  if (isNaN(limit) || limit <= 0) {
    showToast("Please enter a valid limit amount greater than 0.", "error");
    return;
  }

  setLoadingBtn(submitBtn, true, "Updating...");

  try {
    const { error } = await window.supabaseClient
      .from('budgets')
      .update({ limit_amount: limit })
      .eq('budget_id', budgetId);

    setLoadingBtn(submitBtn, false, "Update Limit");

    if (error) {
      showToast("Update failed: " + error.message, "error");
    } else {
      showToast("Budget updated successfully!", "success");
      closeEditBudgetModal();
      await refreshBudgets();
    }
  } catch (err) {
    setLoadingBtn(submitBtn, false, "Update Limit");
    showToast("Update failed: " + err.message, "error");
  }
}

function setLoadingBtn(button, isLoading, text) {
  if (!button) return;
  if (isLoading) {
    button.disabled = true;
    button.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${text}`;
  } else {
    button.disabled = false;
    button.innerHTML = text;
  }
}
