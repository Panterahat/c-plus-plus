/**
 * Pure Supabase Authentication & Auth Mode Toggle (Login / Register)
 */
let isRegisterMode = false;

document.addEventListener('DOMContentLoaded', async () => {
  // Check auth guard on load
  await requireAuth();

  const authForm = document.getElementById('authForm');
  const toggleBtn = document.getElementById('toggleAuthModeBtn');
  const googleBtn = document.getElementById('googleBtn');

  if (toggleBtn) {
    toggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      switchAuthMode(!isRegisterMode);
    });
  }

  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthMessages();

      const email = document.getElementById('emailInput').value.trim();
      const password = document.getElementById('passwordInput').value.trim();
      const submitBtn = document.getElementById('authSubmitBtn');

      if (!validateEmail(email)) {
        showInlineError("Please enter a valid email address.");
        return;
      }

      if (password.length < 6) {
        showInlineError("Password must be at least 6 characters long.");
        return;
      }

      setLoading(submitBtn, true, isRegisterMode ? "Creating Account..." : "Signing In...");

      if (isRegisterMode) {
        const fullName = document.getElementById('fullNameInput').value.trim();
        const confirmPassword = document.getElementById('confirmPasswordInput').value.trim();

        if (!fullName) {
          showInlineError("Please enter your full name.");
          setLoading(submitBtn, false, "Create Account");
          return;
        }

        if (password !== confirmPassword) {
          showInlineError("Passwords do not match.");
          setLoading(submitBtn, false, "Create Account");
          return;
        }

        // Hash raw password with SHA-1
        const hashedPassword = await sha1(password);

        // Supabase Registration
        const { data, error } = await window.supabaseClient.auth.signUp({
          email: email,
          password: hashedPassword,
          options: {
            data: { full_name: fullName }
          }
        });

        setLoading(submitBtn, false, "Create Account");

        if (error) {
          showInlineError(error.message);
        } else {
          showInlineSuccess("Registration successful! Logging you in...");
          if (data.session) {
            setTimeout(() => { window.location.href = 'dashboard.html'; }, 1000);
          } else {
            switchAuthMode(false);
            showInlineSuccess("Account created! Please log in.");
          }
        }
      } else {
        // Hash raw password with SHA-1
        const hashedPassword = await sha1(password);

        // Supabase Login
        const { data, error } = await window.supabaseClient.auth.signInWithPassword({
          email: email,
          password: hashedPassword
        });

        setLoading(submitBtn, false, "Login");

        if (error) {
          showInlineError(error.message);
        } else if (data.session) {
          window.location.href = 'dashboard.html';
        }
      }
    });
  }
});

function switchAuthMode(register) {
  isRegisterMode = register;
  clearAuthMessages();

  const title = document.getElementById('authTitle');
  const subtitle = document.getElementById('authSubtitle');
  const submitBtn = document.getElementById('authSubmitBtn');
  const fullNameGroup = document.getElementById('fullNameGroup');
  const confirmPasswordGroup = document.getElementById('confirmPasswordGroup');
  const toggleText = document.getElementById('toggleText');
  const toggleBtn = document.getElementById('toggleAuthModeBtn');

  if (register) {
    title.textContent = "Create Account";
    subtitle.textContent = "Sign up to track and manage your finances";
    submitBtn.textContent = "Create Account";
    fullNameGroup.style.display = "block";
    confirmPasswordGroup.style.display = "block";
    toggleText.textContent = "Already have an account?";
    toggleBtn.textContent = "Login";
    document.getElementById('fullNameInput').required = true;
    document.getElementById('confirmPasswordInput').required = true;
  } else {
    title.textContent = "Welcome Back!";
    subtitle.textContent = "Login to manage your finances";
    submitBtn.textContent = "Login";
    fullNameGroup.style.display = "none";
    confirmPasswordGroup.style.display = "none";
    toggleText.textContent = "Don't have an account?";
    toggleBtn.textContent = "Register";
    document.getElementById('fullNameInput').required = false;
    document.getElementById('confirmPasswordInput').required = false;
  }
}

function showInlineError(msg) {
  const el = document.getElementById('authErrorMessage');
  if (el) {
    el.textContent = msg;
    el.style.display = 'block';
  }
}

function showInlineSuccess(msg) {
  const el = document.getElementById('authSuccessMessage');
  if (el) {
    el.textContent = msg;
    el.style.display = 'block';
  }
}

function clearAuthMessages() {
  const err = document.getElementById('authErrorMessage');
  const succ = document.getElementById('authSuccessMessage');
  if (err) { err.style.display = 'none'; err.textContent = ''; }
  if (succ) { succ.style.display = 'none'; succ.textContent = ''; }
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function setLoading(button, isLoading, text) {
  if (!button) return;
  if (isLoading) {
    button.disabled = true;
    button.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${text}`;
  } else {
    button.disabled = false;
    button.innerHTML = text;
  }
}

function togglePasswordVisibility() {
  const input = document.getElementById('passwordInput');
  const icon = document.getElementById('toggleEye');
  if (input.type === 'password') {
    input.type = 'text';
    icon.classList.replace('fa-eye', 'fa-eye-slash');
  } else {
    input.type = 'password';
    icon.classList.replace('fa-eye-slash', 'fa-eye');
  }
}
