/**
 * Pure Supabase Transactions Controller with Edit, Delete, Exact Creation Time Ordering & Multi-Filter Capabilities
 */
let selectedType = 'income';
let allTransactions = [];
let allCategoriesMap = {};

let currentSelectedMonth = new Date().getMonth() + 1;
let currentSelectedYear = new Date().getFullYear();

document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;

  // Set today's date in local time
  const dateInput = document.getElementById('dateInput');
  if (dateInput) dateInput.value = getTodayLocalDate();

  const currencySymbol = document.getElementById('currencySymbol');
  if (currencySymbol) currencySymbol.textContent = window.userCurrency || '৳';

  // Type Toggle Buttons
  const typeBtns = document.querySelectorAll('.type-toggle-btn');
  typeBtns.forEach(btn => {
    btn.addEventListener('click', async (e) => {
      typeBtns.forEach(b => b.classList.remove('active', 'income', 'expense'));
      const target = e.currentTarget;
      selectedType = target.dataset.type;
      target.classList.add('active', selectedType);
      await loadCategoriesForForm(selectedType);
    });
  });

  // Header Date Bar Controls
  const monthSelect = document.getElementById('txMonthSelect');
  const yearSelect = document.getElementById('txYearSelect');
  const prevBtn = document.getElementById('prevMonthBtn');
  const nextBtn = document.getElementById('nextMonthBtn');
  const thisMonthBtn = document.getElementById('thisMonthBtn');

  updateDateControls();

  if (monthSelect) {
    monthSelect.addEventListener('change', () => {
      currentSelectedMonth = monthSelect.value === 'all' ? 'all' : parseInt(monthSelect.value, 10);
      applyFiltersAndRender();
    });
  }

  if (yearSelect) {
    yearSelect.addEventListener('change', () => {
      currentSelectedYear = yearSelect.value === 'all' ? 'all' : parseInt(yearSelect.value, 10);
      applyFiltersAndRender();
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (currentSelectedMonth === 'all') {
        currentSelectedMonth = 12;
      } else {
        currentSelectedMonth--;
        if (currentSelectedMonth < 1) {
          currentSelectedMonth = 12;
          if (currentSelectedYear !== 'all') currentSelectedYear--;
        }
      }
      if (currentSelectedYear === 'all') currentSelectedYear = new Date().getFullYear();
      updateDateControls();
      applyFiltersAndRender();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (currentSelectedMonth === 'all') {
        currentSelectedMonth = 1;
      } else {
        currentSelectedMonth++;
        if (currentSelectedMonth > 12) {
          currentSelectedMonth = 1;
          if (currentSelectedYear !== 'all') currentSelectedYear++;
        }
      }
      if (currentSelectedYear === 'all') currentSelectedYear = new Date().getFullYear();
      updateDateControls();
      applyFiltersAndRender();
    });
  }

  if (thisMonthBtn) {
    thisMonthBtn.addEventListener('click', () => {
      const now = new Date();
      currentSelectedMonth = now.getMonth() + 1;
      currentSelectedYear = now.getFullYear();
      updateDateControls();
      applyFiltersAndRender();
    });
  }

  await loadCategoriesForForm('income');
  await populateCategoryFilterDropdown();
  await refreshTransactionHistory();

  // Add Form Submit
  const addForm = document.getElementById('addTransactionForm');
  if (addForm) {
    addForm.addEventListener('submit', handleAddTransaction);
  }

  // Edit Form Submit
  const editForm = document.getElementById('editTxForm');
  if (editForm) {
    editForm.addEventListener('submit', handleEditTransaction);
  }

  // Filter Event Listeners
  ['filterType', 'filterCategory', 'searchInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', applyFiltersAndRender);
      el.addEventListener('change', applyFiltersAndRender);
    }
  });
});

function updateDateControls() {
  const monthSelect = document.getElementById('txMonthSelect');
  const yearSelect = document.getElementById('txYearSelect');
  if (monthSelect) monthSelect.value = String(currentSelectedMonth);
  if (yearSelect) yearSelect.value = String(currentSelectedYear);
}

async function loadCategoriesForForm(type) {
  const select = document.getElementById('categorySelect');
  if (!select) return;

  select.innerHTML = '<option value="">Loading categories...</option>';

  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    const { data: categories, error } = await window.supabaseClient
      .from('categories')
      .select('category_id, name, type, icon')
      .eq('type', type)
      .or(`user_id.is.null,user_id.eq.${session.user.id}`)
      .order('name');

    select.innerHTML = '<option value="">Select Category</option>';

    if (error) {
      showToast("Error loading categories: " + error.message, "error");
      return;
    }

    if (!categories || categories.length === 0) {
      select.innerHTML = '<option value="">No categories available</option>';
      return;
    }

    categories.forEach(c => {
      allCategoriesMap[c.category_id] = c;
      const opt = document.createElement('option');
      opt.value = c.category_id;
      opt.textContent = c.name;
      select.appendChild(opt);
    });
  } catch (err) {
    console.error("Categories fetch failed:", err);
    select.innerHTML = '<option value="">Failed to load categories</option>';
  }
}

async function populateCategoryFilterDropdown() {
  const select = document.getElementById('filterCategory');
  if (!select) return;

  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    const { data: categories } = await window.supabaseClient
      .from('categories')
      .select('category_id, name')
      .or(`user_id.is.null,user_id.eq.${session.user.id}`)
      .order('name');

    select.innerHTML = '<option value="all">All Categories</option>';
    (categories || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.category_id;
      opt.textContent = c.name;
      select.appendChild(opt);
    });
  } catch (err) {}
}

async function handleAddTransaction(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('addTxSubmitBtn');

  const amount = parseFloat(document.getElementById('amountInput').value);
  const categoryId = document.getElementById('categorySelect').value;
  const date = document.getElementById('dateInput').value;
  const note = document.getElementById('noteInput').value.trim();

  if (isNaN(amount) || amount <= 0) {
    showToast("Please enter a valid amount greater than 0.", "error");
    return;
  }

  if (!categoryId) {
    showToast("Please select a category.", "error");
    return;
  }

  setLoadingBtn(submitBtn, true, "Adding...");

  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    const { error } = await window.supabaseClient.from('transactions').insert({
      user_id: session.user.id,
      category_id: parseInt(categoryId, 10),
      amount: amount,
      transaction_date: date || getTodayLocalDate(),
      note: note || null
    });

    setLoadingBtn(submitBtn, false, "Add Transaction");

    if (error) {
      showToast("Transaction failed: " + error.message, "error");
    } else {
      showToast("Transaction added successfully!", "success");
      document.getElementById('amountInput').value = '';
      document.getElementById('noteInput').value = '';
      document.getElementById('dateInput').value = getTodayLocalDate();
      await refreshTransactionHistory();
    }
  } catch (err) {
    setLoadingBtn(submitBtn, false, "Add Transaction");
    showToast("Transaction failed: " + err.message, "error");
  }
}

async function refreshTransactionHistory() {
  try {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    const { data, error } = await window.supabaseClient
      .from('transactions')
      .select(`
        transaction_id,
        amount,
        transaction_date,
        created_at,
        note,
        category_id,
        categories (
          category_id,
          name,
          type,
          icon
        )
      `)
      .eq('user_id', session.user.id)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('transaction_id', { ascending: false });

    if (error) {
      showToast("Failed to load transactions: " + error.message, "error");
      return;
    }

    allTransactions = data || [];
    applyFiltersAndRender();
  } catch (err) {
    console.error("Refresh transactions failed:", err);
  }
}

function applyFiltersAndRender() {
  const container = document.getElementById('fullTransactionList');
  if (!container) return;

  const typeFilter = document.getElementById('filterType')?.value || 'all';
  const categoryFilter = document.getElementById('filterCategory')?.value || 'all';
  const searchText = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();

  const filtered = allTransactions.filter(tx => {
    // Type Filter
    if (typeFilter !== 'all' && tx.categories?.type !== typeFilter) return false;

    // Category Filter
    if (categoryFilter !== 'all' && String(tx.category_id) !== String(categoryFilter)) return false;

    // Month & Year Filter
    if (tx.transaction_date) {
      const parts = tx.transaction_date.split('-');
      const yearNum = parseInt(parts[0], 10);
      const monthNum = parseInt(parts[1], 10);

      if (currentSelectedMonth !== 'all' && monthNum !== parseInt(currentSelectedMonth, 10)) {
        return false;
      }
      if (currentSelectedYear !== 'all' && yearNum !== parseInt(currentSelectedYear, 10)) {
        return false;
      }
    }

    // Search Filter
    if (searchText) {
      const note = (tx.note || '').toLowerCase();
      const catName = (tx.categories?.name || '').toLowerCase();
      if (!note.includes(searchText) && !catName.includes(searchText)) return false;
    }

    return true;
  });

  container.innerHTML = '';

  if (filtered.length === 0) {
    container.innerHTML = '<div style="color: #94a3b8; text-align: center; padding: 24px;">No matching transactions found.</div>';
    return;
  }

  const currency = window.userCurrency || '৳';

  filtered.forEach(tx => {
    const isIncome = tx.categories?.type === 'income';
    const iconClass = tx.categories?.icon || (isIncome ? 'fa-arrow-down' : 'fa-shopping-bag');
    const categoryName = tx.categories?.name || 'General';
    const noteText = tx.note ? escapeHtml(tx.note) : escapeHtml(categoryName);

    const itemHtml = `
      <div class="transaction-item" style="border-bottom: 1px solid #f1f5f9; padding: 14px 0;">
        <div class="tx-left">
          <div class="tx-icon ${isIncome ? 'income' : 'expense'}">
            <i class="fas fa-${escapeHtml(iconClass)}"></i>
          </div>
          <div>
            <div class="tx-title">${noteText}</div>
            <div class="tx-date">${formatDate(tx.transaction_date)} • ${escapeHtml(categoryName)}</div>
          </div>
        </div>
        <div style="display: flex; align-items: center;">
          <div class="tx-amount ${isIncome ? 'income' : 'expense'}">
            ${isIncome ? '+' : '-'}${formatMoney(tx.amount, currency)}
          </div>
          <div class="tx-actions">
            <button class="btn-icon" onclick="openEditModal(${tx.transaction_id})" title="Edit Transaction" aria-label="Edit Transaction">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn-icon danger" onclick="confirmDeleteTransaction(${tx.transaction_id})" title="Delete Transaction" aria-label="Delete Transaction">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </div>
      </div>
    `;
    container.insertAdjacentHTML('beforeend', itemHtml);
  });
}

// DELETE TRANSACTION
async function confirmDeleteTransaction(txId) {
  if (!confirm("Are you sure you want to delete this transaction? This action cannot be undone.")) {
    return;
  }

  try {
    const { error } = await window.supabaseClient
      .from('transactions')
      .delete()
      .eq('transaction_id', txId);

    if (error) {
      showToast("Delete failed: " + error.message, "error");
    } else {
      showToast("Transaction deleted successfully.", "success");
      await refreshTransactionHistory();
    }
  } catch (err) {
    showToast("Delete failed: " + err.message, "error");
  }
}

// EDIT TRANSACTION MODAL
async function openEditModal(txId) {
  const tx = allTransactions.find(t => t.transaction_id === txId);
  if (!tx) return;

  document.getElementById('editTxId').value = tx.transaction_id;
  document.getElementById('editAmountInput').value = tx.amount;
  document.getElementById('editDateInput').value = tx.transaction_date;
  document.getElementById('editNoteInput').value = tx.note || '';

  const editSelect = document.getElementById('editCategorySelect');
  editSelect.innerHTML = '';

  const type = tx.categories?.type || 'expense';
  const { data: { session } } = await window.supabaseClient.auth.getSession();
  const { data: categories } = await window.supabaseClient
    .from('categories')
    .select('category_id, name')
    .eq('type', type)
    .or(`user_id.is.null,user_id.eq.${session.user.id}`)
    .order('name');

  (categories || []).forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.category_id;
    opt.textContent = c.name;
    if (c.category_id === tx.category_id) opt.selected = true;
    editSelect.appendChild(opt);
  });

  document.getElementById('editModal').classList.add('open');
}

function closeEditModal() {
  document.getElementById('editModal').classList.remove('open');
}

async function handleEditTransaction(e) {
  e.preventDefault();
  const txId = document.getElementById('editTxId').value;
  const amount = parseFloat(document.getElementById('editAmountInput').value);
  const categoryId = parseInt(document.getElementById('editCategorySelect').value, 10);
  const date = document.getElementById('editDateInput').value;
  const note = document.getElementById('noteInput').value ? document.getElementById('editNoteInput').value.trim() : document.getElementById('editNoteInput').value.trim();
  const submitBtn = document.getElementById('editTxSubmitBtn');

  if (isNaN(amount) || amount <= 0) {
    showToast("Please enter a valid amount greater than 0.", "error");
    return;
  }

  setLoadingBtn(submitBtn, true, "Saving...");

  try {
    const { error } = await window.supabaseClient
      .from('transactions')
      .update({
        amount: amount,
        category_id: categoryId,
        transaction_date: date,
        note: note || null
      })
      .eq('transaction_id', txId);

    setLoadingBtn(submitBtn, false, "Save Changes");

    if (error) {
      showToast("Update failed: " + error.message, "error");
    } else {
      showToast("Transaction updated successfully!", "success");
      closeEditModal();
      await refreshTransactionHistory();
    }
  } catch (err) {
    setLoadingBtn(submitBtn, false, "Save Changes");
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
