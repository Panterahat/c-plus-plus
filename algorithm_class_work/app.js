// Run this immediately when the page loads
(function () {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
    } else {
        const isSystemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', isSystemDark ? 'dark' : 'light');
    }
})();

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    if (!localStorage.getItem('theme')) {
        document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    }
});

// ==========================================
// 1. AUTHENTICATION LOGIC
// ==========================================

function switchAuthTab(tab) {
    document.getElementById('loginError').innerText = "";
    document.getElementById('regError').innerText = "";

    if (tab === 'login') {
        document.getElementById('loginForm').style.display = 'block';
        document.getElementById('registerForm').style.display = 'none';
        document.getElementById('tabLogin').classList.add('active');
        document.getElementById('tabRegister').classList.remove('active');
    } else {
        document.getElementById('loginForm').style.display = 'none';
        document.getElementById('registerForm').style.display = 'block';
        document.getElementById('tabLogin').classList.remove('active');
        document.getElementById('tabRegister').classList.add('active');
    }
}

async function handleAuth(event, endpoint) {
    event.preventDefault();

    const isLogin = endpoint === 'login.php';
    const usernameId = isLogin ? 'loginUsername' : 'regUsername';
    const passwordId = isLogin ? 'loginPassword' : 'regPassword';
    const errorId = isLogin ? 'loginError' : 'regError';

    const username = document.getElementById(usernameId).value;
    const password = document.getElementById(passwordId).value;

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (data.success) {
            document.getElementById('authModal').style.display = 'none';
            document.getElementById('loginPassword').value = '';
            document.getElementById('regPassword').value = '';
            load();
        } else {
            document.getElementById(errorId).innerText = data.message || "Authentication failed.";
        }
    } catch (error) {
        document.getElementById(errorId).innerText = "Server error. Try again.";
    }
}

// ==========================================
// LOGOUT LOGIC
// ==========================================
async function logoutUser() {
    try {
        const response = await fetch('logout.php');
        const data = await response.json();

        if (data.success) {
            document.getElementById('authModal').style.display = 'flex';
            switchAuthTab('login');
        }
    } catch (error) {
        console.error("Error logging out:", error);
    }
}

function toggleTheme(theme) {
    const root = document.documentElement;
    if (theme === 'auto') {
        localStorage.removeItem('theme');
        const isSystemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.setAttribute('data-theme', isSystemDark ? 'dark' : 'light');
    } else {
        localStorage.setItem('theme', theme);
        root.setAttribute('data-theme', theme);
    }
    root.style.display = 'none';
    root.offsetHeight;
    root.style.display = '';
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    const themeSelect = document.getElementById('themeSelect');
    if (themeSelect) {
        themeSelect.value = savedTheme;
    }
}

// ==========================================
// VAULT
// ==========================================

function deleteVaultFile(id) {
    if (!confirm('Are you sure you want to delete this file?')) return;

    fetch('delete_vault_file.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id })
    })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                toast('File deleted successfully! 🗑️');
                renderVault();
            } else {
                toast('Failed to delete file.');
            }
        });
}

function renderVault() {
    fetch('get_vault_files.php')
        .then(r => r.json())
        .then(data => {
            const vaultList = document.getElementById('vaultFiles');
            if (data.success && data.files.length > 0) {
                vaultList.innerHTML = data.files.map(file => `
    <div class="card-sm" style="display:flex; justify-content:space-between; align-items:center;">
        <div>
            <div style="font-size: 14px;">${file.filename}</div>
            <div style="font-size: 10px; color: var(--text3);">Uploaded: ${file.upload_date}</div>
        </div>
        <div style="display:flex; gap:10px;">
            <a href="${file.filepath}" download class="btn-secondary" style="padding:4px 8px;">Download</a>
            <button onclick="deleteVaultFile(${file.id})" style="background:none; border:none; color:var(--red); cursor:pointer;">🗑</button>
        </div>
    </div>
`).join('');
            } else {
                vaultList.innerHTML = '<p style="text-align:center; padding:20px;">Vault is empty</p>';
            }
        });
}

// Drag and drop — safely attach after DOM is ready
document.addEventListener('DOMContentLoaded', function () {
    const dropZone = document.getElementById('dropZone');
    if (!dropZone) return;

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.style.borderColor = 'var(--green)';
    });
    dropZone.addEventListener('dragleave', () => dropZone.style.borderColor = 'var(--accent)');
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadFile(e.dataTransfer.files);
    });

    const fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                dropZone.style.borderColor = 'var(--green)';
                uploadFile(fileInput.files);
            }
        });
    }
});

function uploadFile(files) {
    if (!files || files.length === 0) return;

    const formData = new FormData();
    formData.append('file', files[0]);

    const dropZone = document.getElementById('dropZone');
    if (dropZone) dropZone.style.borderColor = 'var(--accent2)';

    fetch('vault_upload.php', {
        method: 'POST',
        body: formData
    })
        .then(r => r.json())
        .then(data => {
            if (dropZone) dropZone.style.borderColor = 'var(--accent)';
            if (data.success) {
                toast('File saved to Vault! 🔒');
                renderVault();
            } else {
                alert('Upload failed: ' + (data.message || 'Unknown error'));
            }
        })
        .catch(err => {
            alert('Network or Server Error: ' + err);
        });
}

// ==========================================
// DATE NAVIGATION
// ==========================================

function goToDate() {
    const input = document.getElementById('goToDateInput').value;
    if (!input) return toast('Please select a date');

    const newDate = new Date(input + 'T00:00:00');
    calCurrentDate = newDate;
    STATE.selectedDate = input;

    renderCalendar();
    renderPlanner();
    toast(`Jumped to ${fmtDisplay(input)}`);
}

function goToToday() {
    const today = new Date();
    const todayStr = fmtDate(today);
    calCurrentDate = today;
    STATE.selectedDate = todayStr;
    document.getElementById('goToDateInput').value = '';
    renderCalendar();
    renderPlanner();
    toast('Jumped to today 📅');
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('open');
    }
}

// =====================================================================
// EXPENSE TRACKER — ALL BUGS FIXED
// =====================================================================

function renderExpenses() {
    // BUG FIX: Show the main view and hide detail view on initial render
    const mainView = document.getElementById('expensesMainView');
    const detailView = document.getElementById('transactionDetailView');

    // Only reset views if no active account (i.e. we're on the main list)
    if (!STATE.activeAccountId) {
        if (mainView) mainView.style.display = 'block';
        if (detailView) detailView.style.display = 'none';
    }

    const el = document.getElementById('accountDisplay');
    if (!el) return;

    if (!STATE.accounts || STATE.accounts.length === 0) {
        el.innerHTML = `<div class="empty-state" style="grid-column:span 2">
            <div class="empty-icon">💳</div>
            <p>No accounts yet.<br>Tap <strong>+ Account</strong> to create one.</p>
        </div>`;
        return;
    }

    el.innerHTML = STATE.accounts.map(acc => {
        const txCount = STATE.expenses.filter(e => e.accountId == acc.id).length;
        const bal = parseFloat(acc.balance);
        return `<div onclick="openAccountDetail(${acc.id})" style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:18px;cursor:pointer;transition:all 0.2s; min-width:0;">
            <div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">Account</div>
            <div style="font-family:'Syne',sans-serif;font-size:18px;font-weight:700;margin-bottom:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${acc.name}</div>
            <div style="font-family:'Syne',sans-serif;font-size:26px;font-weight:800;color:${bal >= 0 ? 'var(--accent2)' : 'var(--red)'};">$${bal.toFixed(2)}</div>
            <div style="font-size:10px;color:var(--text3);margin-top:8px;">${txCount} transaction${txCount !== 1 ? 's' : ''}</div>
        </div>`;
    }).join('');
}

function openAccountModal() {
    const modal = document.getElementById('accountModal');
    if (!modal) return;
    document.getElementById('accountName').value = '';
    document.getElementById('accountInitial').value = '0';
    modal.classList.add('open');
}

function saveAccount() {
    const name = document.getElementById('accountName').value.trim();
    const balance = parseFloat(document.getElementById('accountInitial').value) || 0;
    if (!name) return toast('Please enter an account name');

    fetch('add_account.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, balance })
    })
        .then(r => r.json())
        .then(d => {
            if (d.success) {
                STATE.accounts.push({ id: d.id, name, balance });
                renderExpenses();
                closeModal('accountModal');
                toast('Account created! 💳');
            } else {
                toast('Failed: ' + (d.message || ''));
            }
        })
        .catch(() => toast('Network error.'));
}

function openAccountDetail(id) {
    STATE.activeAccountId = id;
    const acc = STATE.accounts.find(a => a.id == id);
    if (!acc) return;

    // BUG FIX: Properly swap the two views
    document.getElementById('expensesMainView').style.display = 'none';
    document.getElementById('transactionDetailView').style.display = 'block';

    document.getElementById('accountNameTitle').innerHTML =
        `${acc.name} <span onclick="deleteAccount(${acc.id})" style="font-size:16px; cursor:pointer; color:var(--red); margin-left:12px; padding:4px;" title="Delete Account">🗑️</span>`;

    renderTransactions(id);
}

// BUG FIX: "Back to Accounts" button — properly clears activeAccountId and shows main view
function hideTransactionDetail() {
    STATE.activeAccountId = null;
    document.getElementById('transactionDetailView').style.display = 'none';
    document.getElementById('expensesMainView').style.display = 'block';
    renderExpenses();
}

function openTransactionModal() {
    const modal = document.getElementById('transactionModal');
    if (!modal) { toast('Modal not found!'); return; }
    document.getElementById('transAmount').value = '';
    document.getElementById('transNote').value = '';
    document.getElementById('transCategory').value = 'Food';
    modal.style.display = '';
    modal.classList.add('open');
}

function openAddFundModal() {
    const modal = document.getElementById('addFundModal');
    if (!modal) { toast('Fund modal not found!'); return; }
    document.getElementById('fundAmount').value = '';
    document.getElementById('fundNote').value = '';
    modal.style.display = '';
    modal.classList.add('open');
}

// BUG FIX 1: saveAddFund now saves to add_expense.php with a NEGATIVE amount
// so deposits are stored in the SAME table as expenses and always reload correctly.
// BUG FIX 2: id is coerced to Number so data-attribute string comparison never mismatches.
// OFFLINE-FIRST: ADD FUNDS
function saveAddFund() {
    const amount = parseFloat(document.getElementById('fundAmount').value);
    const note = document.getElementById('fundNote').value.trim();
    const accountId = STATE.activeAccountId;

    if (!amount || amount <= 0) return toast('Enter a valid amount');
    if (!accountId) return toast('No account selected');

    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().slice(0, 5);
    const storedAmount = -Math.abs(amount); // Negative for deposits

    const expenseData = { accountId, amount: storedAmount, category: 'Deposit', note: note || 'Added Funds', date: dateStr, time: timeStr };
    const tempId = Date.now();

    // 1. Optimistic Update
    const acc = STATE.accounts.find(a => a.id == accountId);
    if (acc) acc.balance = parseFloat(acc.balance) + amount;
    STATE.expenses.push({ id: tempId, ...expenseData });

    closeModal('addFundModal'); renderTransactions(accountId); renderExpenses(); save();

    // 2. Server Sync
    fetch('add_expense.php', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expenseData)
    })
        .then(r => r.json())
        .then(d => {
            if (d.success) {
                const exp = STATE.expenses.find(e => e.id === tempId);
                if (exp) exp.id = Number(d.id);
                save(); toast('Funds added! 💰');
            }
        })
        .catch(() => {
            STATE.syncQueue.push({ endpoint: 'add_expense.php', payload: expenseData });
            save(); toast('Saved offline! 📶');
        });
}

function saveTransaction() {
    const amount = parseFloat(document.getElementById('transAmount').value);
    const category = document.getElementById('transCategory').value;
    const note = document.getElementById('transNote').value.trim();
    const accountId = STATE.activeAccountId;

    if (!amount || amount <= 0) return toast('Enter a valid amount');
    if (!accountId) return toast('No account selected');

    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().slice(0, 5);

    // 1. Prepare the data payload
    const expenseData = { accountId, amount, category, note, date: dateStr, time: timeStr };

    // 2. Generate a temporary ID so the UI can render it immediately
    const tempId = Date.now();

    // 3. Update the UI and Local Storage instantly (Works offline!)
    STATE.expenses.push({ id: tempId, ...expenseData });
    const acc = STATE.accounts.find(a => a.id == accountId);
    if (acc) acc.balance = parseFloat(acc.balance) - amount;

    closeModal('transactionModal');
    renderTransactions(accountId);
    renderExpenses();
    save(); // Saves to device storage

    // 4. Try to push it to the server
    fetch('add_expense.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expenseData)
    })
        .then(r => r.json())
        .then(d => {
            if (d.success) {
                // Success! Swap our fake ID for the real Database ID
                const exp = STATE.expenses.find(e => e.id === tempId);
                if (exp) exp.id = Number(d.id);
                save();
                toast('Saved to cloud! ☁️');
            } else {
                throw new Error("Server rejected");
            }
        })
        .catch(() => {
            // 5. WE ARE OFFLINE! Push to the sync queue.
            STATE.syncQueue.push({
                endpoint: 'add_expense.php',
                payload: expenseData
            });
            save();
            toast('Saved offline! Will sync later 📶');
        });
}

function renderTransactions(accountId) {
    const list = document.getElementById('transactionList');
    if (!list) return;
    const acc = STATE.accounts.find(a => a.id == accountId);

    const trans = STATE.expenses
        .filter(e => e.accountId == accountId)
        .sort((a, b) => {
            const da = new Date((a.date || '1970-01-01') + 'T' + (a.time || '00:00'));
            const db = new Date((b.date || '1970-01-01') + 'T' + (b.time || '00:00'));
            return db - da;
        });

    const expensesOnly = trans.filter(t => parseFloat(t.amount) > 0);
    const totalSpent = expensesOnly.reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    const bal = parseFloat(acc ? acc.balance : 0);

    const categoryIcons = {
        'Food': '🍔', 'Transport': '🚗', 'Rent': '🏠', 'Shopping': '🛍️',
        'Health': '💊', 'Entertainment': '🎮', 'Education': '📚',
        'Utilities': '💡', 'Other': '📌', 'Deposit': '💰'
    };
    const catColors = ['#7c6ef5', '#5de8c1', '#f5a623', '#f5647c', '#64c8f5', '#c87cf5', '#f57c64'];

    const catTotals = {};
    expensesOnly.forEach(t => {
        catTotals[t.category] = (catTotals[t.category] || 0) + parseFloat(t.amount || 0);
    });
    const catEntries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    let html = `
    <div style="background:linear-gradient(135deg,rgba(124,110,245,0.12),rgba(93,232,193,0.06));border:1px solid rgba(124,110,245,0.25);border-radius:var(--radius);padding:20px;margin-bottom:16px;">
        <div style="font-size:10px;color:var(--text2);text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;">Current Balance</div>
        <div style="font-family:'Syne',sans-serif;font-size:38px;font-weight:800;color:${bal >= 0 ? 'var(--accent2)' : 'var(--red)'};line-height:1;">$${bal.toFixed(2)}</div>
        <div style="display:flex;gap:24px;margin-top:12px;padding-top:12px;border-top:1px solid var(--border);">
            <div>
                <div style="font-size:10px;color:var(--text3);text-transform:uppercase;">Total Spent</div>
                <div style="font-size:18px;font-weight:700;color:var(--red);margin-top:2px;">-$${totalSpent.toFixed(2)}</div>
            </div>
            <div>
                <div style="font-size:10px;color:var(--text3);text-transform:uppercase;">Transactions</div>
                <div style="font-size:18px;font-weight:700;color:var(--text);margin-top:2px;">${trans.length}</div>
            </div>
        </div>
    </div>`;

    if (catEntries.length > 0) {
        html += `<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:16px;margin-bottom:16px;">
        <div style="font-family:'Syne',sans-serif;font-size:14px;font-weight:700;margin-bottom:14px;">Spending by Category</div>`;
        catEntries.forEach(([cat, amt], i) => {
            const pct = totalSpent > 0 ? (amt / totalSpent * 100) : 0;
            const color = catColors[i % catColors.length];
            const icon = categoryIcons[cat] || '📌';
            html += `<div style="margin-bottom:10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                    <div style="display:flex;align-items:center;gap:6px;font-size:13px;">
                        <span>${icon}</span><span style="font-weight:500;">${cat}</span>
                    </div>
                    <div>
                        <span style="font-size:13px;font-weight:700;color:var(--red);">-$${parseFloat(amt).toFixed(2)}</span>
                        <span style="font-size:10px;color:var(--text3);margin-left:6px;">${pct.toFixed(0)}%</span>
                    </div>
                </div>
                <div style="height:6px;background:var(--surface3);border-radius:3px;overflow:hidden;">
                    <div style="height:100%;width:${pct}%;background:${color};border-radius:3px;transition:width 0.5s;"></div>
                </div>
            </div>`;
        });
        html += `</div>`;
    }

    if (trans.length === 0) {
        html += `<div class="empty-state"><div class="empty-icon">💸</div><p>No expenses yet.<br>Tap + Expense to add one.</p></div>`;
    } else {
        const groups = {};
        trans.forEach(t => {
            const d = t.date || 'Unknown';
            if (!groups[d]) groups[d] = [];
            groups[d].push(t);
        });
        const todayStr = new Date().toISOString().split('T')[0];

        Object.keys(groups).sort((a, b) => new Date(b) - new Date(a)).forEach(date => {
            const dayTotal = groups[date].filter(t => t.amount > 0)
                .reduce((s, t) => s + parseFloat(t.amount || 0), 0);
            let displayDate;
            try {
                displayDate = date === todayStr
                    ? 'Today'
                    : new Date(date + 'T00:00:00').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
            } catch (e) { displayDate = date; }

            html += `<div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:1px;margin:16px 0 8px;padding:0 4px;">
                <span>${displayDate}</span><span style="color:var(--red);">-$${dayTotal.toFixed(2)}</span>
            </div>`;

            groups[date].forEach(t => {
                const isIncome = parseFloat(t.amount) < 0;
                const displayAmt = Math.abs(parseFloat(t.amount)).toFixed(2);
                const amtSign = isIncome ? '+' : '-';
                const amtColor = isIncome ? 'var(--green)' : 'var(--red)';
                const icon = isIncome ? '💰' : (categoryIcons[t.category] || '📌');

                let timeDisplay = '';
                if (t.time) {
                    const [h, m] = t.time.split(':').map(Number);
                    const ampm = h >= 12 ? 'PM' : 'AM';
                    const dh = h > 12 ? h - 12 : h === 0 ? 12 : h;
                    timeDisplay = `${dh}:${String(m).padStart(2, '0')} ${ampm}`;
                }

                // BUG FIX: data attributes hold the real IDs so deleteExpense always works
                html += `
                <div style="display:flex;align-items:center;gap:12px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;margin-bottom:8px;">
                    <div style="width:44px;height:44px;border-radius:12px;background:${isIncome ? 'rgba(93,232,193,0.1)' : 'rgba(245,100,124,0.1)'};flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:22px;">${icon}</div>
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:14px;font-weight:600;">${t.category}</div>
                        <div style="font-size:11px;color:var(--text2);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${t.note || 'No note'}</div>
                        ${timeDisplay ? `<div style="font-size:10px;color:var(--text3);margin-top:3px;">🕐 ${timeDisplay}</div>` : ''}
                    </div>
                    <div style="text-align:right;flex-shrink:0;">
                        <div style="font-family:'Syne',sans-serif;font-size:16px;font-weight:700;color:${amtColor};">${amtSign}$${displayAmt}</div>
                        <button data-expense-id="${t.id}"
                                data-account-id="${accountId}"
                                onclick="deleteExpense(this)"
                                style="background:none;border:none;font-size:18px;color:var(--text3);cursor:pointer;margin-top:6px;padding:2px;">🗑</button>
                    </div>
                </div>`;
            });
        });
    }

    list.innerHTML = html;
}

// OFFLINE-FIRST: DELETE EXPENSE / DEPOSIT
function deleteExpense(btn) {
    const expenseId = btn.getAttribute('data-expense-id');
    const accountId = btn.getAttribute('data-account-id');

    if (!expenseId || expenseId === 'undefined') return toast('Cannot delete: missing ID.');
    if (!confirm('Delete this transaction?')) return;

    // 1. Optimistic Update
    const exp = STATE.expenses.find(ex => ex.id == expenseId);
    if (exp) {
        const acc = STATE.accounts.find(a => a.id == accountId);
        // Reversed math fixes both regular expenses and deposits
        if (acc) acc.balance = parseFloat(acc.balance) + parseFloat(exp.amount);
    }
    STATE.expenses = STATE.expenses.filter(ex => ex.id != expenseId);
    renderTransactions(accountId); renderExpenses(); save();

    // 2. Server Sync
    fetch('delete_expense.php', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: expenseId })
    })
        .then(r => r.json())
        .then(d => { if (d.success) toast('Transaction deleted 🗑️'); })
        .catch(() => {
            STATE.syncQueue.push({ endpoint: 'delete_expense.php', payload: { id: expenseId } });
            save(); toast('Deleted offline 📶');
        });
}

function deleteAccount(id) {
    if (!confirm('Delete this account and all its transactions? This cannot be undone.')) return;

    fetch('delete_account.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id })
    })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                STATE.accounts = STATE.accounts.filter(a => a.id != id);
                STATE.expenses = STATE.expenses.filter(e => e.accountId != id);
                hideTransactionDetail();
                toast('Account deleted 🗑️');
            } else {
                toast('Failed to delete account: ' + (data.message || 'Unknown error'));
            }
        })
        .catch(err => {
            console.error(err);
            toast('Network error while deleting account.');
        });
}

async function processSyncQueue() {
    // If the queue is empty or we are offline, do nothing.
    if (!STATE.syncQueue || STATE.syncQueue.length === 0) return;
    if (!navigator.onLine) return;

    toast("Syncing offline data... 🔄");

    // Clone the queue and clear the original so we don't double-sync
    const queueToProcess = [...STATE.syncQueue];
    STATE.syncQueue = [];
    save();

    let successCount = 0;

    for (let item of queueToProcess) {
        try {
            const response = await fetch(item.endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item.payload)
            });
            const data = await response.json();

            if (data.success) {
                successCount++;
            } else {
                // Server rejected it, push it back to try again later
                STATE.syncQueue.push(item);
            }
        } catch (err) {
            // Network failed, push it back to the queue
            STATE.syncQueue.push(item);
        }
    }

    save(); // Save the updated queue
    if (successCount > 0) toast(`Synced ${successCount} items to cloud! ✅`);
}