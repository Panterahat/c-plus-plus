/**
 * Shared Helper Utilities & Global Auth Guards for PFMS
 */

// 1. Toast Notification Utility
function showToast(message, type = 'info') {
  let toastContainer = document.getElementById('pfmsToastContainer');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'pfmsToastContainer';
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const iconMap = {
    success: 'fa-check-circle',
    error: 'fa-exclamation-circle',
    warning: 'fa-exclamation-triangle',
    info: 'fa-info-circle'
  };

  toast.innerHTML = `
    <i class="fas ${iconMap[type] || 'fa-info-circle'}"></i>
    <span>${escapeHtml(message)}</span>
  `;

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      if (toast.parentElement) toast.parentElement.removeChild(toast);
    }, 300);
  }, 4000);
}

// 2. HTML Escape Helper to Prevent XSS
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// 3. Money Formatter
function formatMoney(amount, currencySymbol = '৳') {
  const num = parseFloat(amount);
  if (isNaN(num)) return `${currencySymbol}0`;
  return `${currencySymbol}${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

// 4. Timezone-Safe Date Formatter (YYYY-MM-DD -> Local Display)
function formatDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return dateStr;
}

// 5. Get Local Today's Date String (YYYY-MM-DD)
function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 6. SHA-1 Hash Helper (Hex representation using SubtleCrypto)
async function sha1(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-1', data);
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// 6. Global Auth Guard & User Profile Init
async function requireAuth() {
  if (!window.supabaseClient) {
    console.error("Supabase client is not initialized.");
    return null;
  }

  const { data: { session }, error } = await window.supabaseClient.auth.getSession();
  const isLoginPage = window.location.pathname.endsWith('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/');

  if (!session && !isLoginPage) {
    window.location.href = 'index.html';
    return null;
  }

  if (session && isLoginPage) {
    window.location.href = 'dashboard.html';
    return session;
  }

  if (session) {
    await initGlobalUserProfile(session.user);
  }

  return session;
}

// 7. Load & Update Global Topbar Profile UI
async function initGlobalUserProfile(user) {
  if (!user) return;

  let fullName = user.user_metadata?.full_name || user.email.split('@')[0];
  let avatarUrl = null;
  let currency = '৳';

  try {
    const { data: profile } = await window.supabaseClient
      .from('profiles')
      .select('full_name, photo_url, currency')
      .eq('user_id', user.id)
      .single();

    if (profile) {
      if (profile.full_name) fullName = profile.full_name;
      if (profile.photo_url) avatarUrl = profile.photo_url;
      if (profile.currency) currency = profile.currency;
    }
  } catch (err) {
    console.warn("Could not fetch user profile details:", err);
  }

  window.userCurrency = currency;
  window.currentUser = { ...user, fullName, avatarUrl, currency };

  // Update Topbar User Pill
  const userNameEls = document.querySelectorAll('.user-name');
  userNameEls.forEach(el => el.textContent = fullName);

  const userAvatarPill = document.querySelector('.user-profile-pill');
  if (userAvatarPill) {
    const existingImg = userAvatarPill.querySelector('.avatar-sm');
    const existingInitials = userAvatarPill.querySelector('.avatar-initials');

    if (avatarUrl) {
      if (existingInitials) existingInitials.remove();
      if (existingImg) {
        existingImg.src = avatarUrl;
      } else {
        const img = document.createElement('img');
        img.src = avatarUrl;
        img.alt = fullName;
        img.className = 'avatar-sm';
        userAvatarPill.insertBefore(img, userAvatarPill.firstChild);
      }
    } else {
      if (existingImg) existingImg.remove();
      const initials = fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'U';
      if (!existingInitials) {
        const initialsDiv = document.createElement('div');
        initialsDiv.className = 'avatar-initials';
        initialsDiv.textContent = initials;
        userAvatarPill.insertBefore(initialsDiv, userAvatarPill.firstChild);
      } else {
        existingInitials.textContent = initials;
      }
    }
  }
}

// 8. Mobile Sidebar Toggle, Outside Click Listener & Logout Button Handler
document.addEventListener('DOMContentLoaded', () => {
  // Mobile Sidebar Handler
  const sidebar = document.getElementById('sidebar');
  const menuToggle = document.querySelector('.menu-toggle');

  if (sidebar && menuToggle) {
    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      sidebar.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (sidebar.classList.contains('open') &&
          !sidebar.contains(e.target) &&
          !menuToggle.contains(e.target)) {
        sidebar.classList.remove('open');
      }
    });
  }

  // Global Logout Button Handler (works on all protected pages)
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      if (window.supabaseClient) {
        try {
          await window.supabaseClient.auth.signOut();
        } catch (err) {
          console.warn("SignOut error:", err);
        }
      }
      window.location.href = 'index.html';
    });
  }

  // Auth State Listener
  if (window.supabaseClient) {
    window.supabaseClient.auth.onAuthStateChange((event) => {
      const isLoginPage = window.location.pathname.endsWith('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/');
      if (event === 'SIGNED_OUT' && !isLoginPage) {
        window.location.href = 'index.html';
      }
    });
  }
});
