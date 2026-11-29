/**
 * Pure Supabase Settings Controller (Profile, Photo Upload to Storage, Preferences & Password Security)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;

  const user = session.user;

  // 1. Tab Switching
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      tabBtns.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      const target = e.currentTarget;
      target.classList.add('active');
      const tabName = target.dataset.tab;
      const contentEl = document.getElementById(`${tabName}TabContent`);
      if (contentEl) contentEl.classList.add('active');
    });
  });

  // 2. Load User Profile & Preferences
  await loadUserSettings(user);

  // 3. Avatar Photo Upload
  const changePhotoBtn = document.getElementById('changePhotoBtn');
  const fileInput = document.getElementById('photoFileInput');

  if (changePhotoBtn && fileInput) {
    changePhotoBtn.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      if (file.size > 2 * 1024 * 1024) {
        showToast("Image file size exceeds 2MB limit.", "error");
        return;
      }

      setLoadingBtn(changePhotoBtn, true, "Uploading...");

      try {
        const fileExt = file.name.split('.').pop();
        const fileName = `${user.id}/avatar_${Date.now()}.${fileExt}`;

        // Upload to Supabase Storage bucket 'avatars'
        const { data: uploadData, error: uploadErr } = await window.supabaseClient.storage
          .from('avatars')
          .upload(fileName, file, { upsert: true });

        if (uploadErr) {
          showToast("Upload failed: " + uploadErr.message, "error");
          setLoadingBtn(changePhotoBtn, false, '<i class="fas fa-camera"></i> Change Photo');
          return;
        }

        // Get Public URL
        const { data: { publicUrl } } = window.supabaseClient.storage
          .from('avatars')
          .getPublicUrl(fileName);

        // Update profiles table
        const { error: updateErr } = await window.supabaseClient
          .from('profiles')
          .update({ photo_url: publicUrl })
          .eq('user_id', user.id);

        setLoadingBtn(changePhotoBtn, false, '<i class="fas fa-camera"></i> Change Photo');

        if (updateErr) {
          showToast("Photo URL save failed: " + updateErr.message, "error");
        } else {
          showToast("Profile photo updated successfully!", "success");
          await initGlobalUserProfile(user);
          updateAvatarPreview(publicUrl, user.user_metadata?.full_name || 'U');
        }
      } catch (err) {
        setLoadingBtn(changePhotoBtn, false, '<i class="fas fa-camera"></i> Change Photo');
        showToast("Photo upload failed: " + err.message, "error");
      }
    });
  }

  // 4. Save Profile Form
  const profileForm = document.getElementById('profileForm');
  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newName = document.getElementById('fullNameInput').value.trim();
      const submitBtn = document.getElementById('saveProfileBtn');

      if (!newName) {
        showToast("Full name cannot be empty.", "error");
        return;
      }

      setLoadingBtn(submitBtn, true, "Saving...");

      try {
        const { error } = await window.supabaseClient
          .from('profiles')
          .upsert({ user_id: user.id, full_name: newName }, { onConflict: 'user_id' });

        setLoadingBtn(submitBtn, false, "Save Profile Changes");

        if (error) {
          showToast("Save failed: " + error.message, "error");
        } else {
          showToast("Profile updated successfully!", "success");
          await initGlobalUserProfile(user);
        }
      } catch (err) {
        setLoadingBtn(submitBtn, false, "Save Profile Changes");
        showToast("Save failed: " + err.message, "error");
      }
    });
  }

  // 5. Save Preferences Form
  const prefForm = document.getElementById('preferencesForm');
  if (prefForm) {
    prefForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currency = document.getElementById('currencySelect').value;
      const defaultView = document.getElementById('defaultViewSelect').value;
      const submitBtn = document.getElementById('savePrefBtn');

      setLoadingBtn(submitBtn, true, "Saving...");

      try {
        const { error } = await window.supabaseClient
          .from('profiles')
          .update({ currency: currency, default_view: defaultView })
          .eq('user_id', user.id);

        setLoadingBtn(submitBtn, false, "Save Preferences");

        if (error) {
          showToast("Preferences save failed: " + error.message, "error");
        } else {
          window.userCurrency = currency;
          showToast("Preferences saved successfully!", "success");
        }
      } catch (err) {
        setLoadingBtn(submitBtn, false, "Save Preferences");
        showToast("Preferences save failed: " + err.message, "error");
      }
    });
  }

  // 6. Security Change Password Form
  const securityForm = document.getElementById('securityForm');
  if (securityForm) {
    securityForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPass = document.getElementById('newPasswordInput').value.trim();
      const confirmPass = document.getElementById('confirmNewPasswordInput').value.trim();
      const submitBtn = document.getElementById('changePasswordBtn');

      if (newPass.length < 6) {
        showToast("Password must be at least 6 characters.", "error");
        return;
      }

      if (newPass !== confirmPass) {
        showToast("Passwords do not match.", "error");
        return;
      }

      setLoadingBtn(submitBtn, true, "Updating...");

      try {
        const hashedNewPass = await sha1(newPass);

        const { error } = await window.supabaseClient.auth.updateUser({
          password: hashedNewPass
        });

        setLoadingBtn(submitBtn, false, "Update Password");

        if (error) {
          showToast("Password update failed: " + error.message, "error");
        } else {
          showToast("Password updated successfully!", "success");
          document.getElementById('newPasswordInput').value = '';
          document.getElementById('confirmNewPasswordInput').value = '';
        }
      } catch (err) {
        setLoadingBtn(submitBtn, false, "Update Password");
        showToast("Password update failed: " + err.message, "error");
      }
    });
  }
});

async function loadUserSettings(user) {
  const emailInput = document.getElementById('emailReadOnlyInput');
  if (emailInput) emailInput.value = user.email || '';

  try {
    const { data: profile } = await window.supabaseClient
      .from('profiles')
      .select('full_name, photo_url, currency, default_view')
      .eq('user_id', user.id)
      .single();

    if (profile) {
      const nameInput = document.getElementById('fullNameInput');
      if (nameInput) nameInput.value = profile.full_name || user.user_metadata?.full_name || '';

      const currencySelect = document.getElementById('currencySelect');
      if (currencySelect && profile.currency) currencySelect.value = profile.currency;

      const viewSelect = document.getElementById('defaultViewSelect');
      if (viewSelect && profile.default_view) viewSelect.value = profile.default_view;

      updateAvatarPreview(profile.photo_url, profile.full_name || user.email);
    }
  } catch (err) {
    console.warn("Load user settings exception:", err);
  }
}

function updateAvatarPreview(photoUrl, name) {
  const container = document.getElementById('avatarPreviewContainer');
  if (!container) return;

  if (photoUrl) {
    container.innerHTML = `<img src="${photoUrl}" alt="Avatar" style="width: 90px; height: 90px; border-radius: 50%; object-fit: cover; border: 3px solid #0d8a6a;">`;
  } else {
    const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'U';
    container.innerHTML = `<div class="avatar-initials" style="width: 90px; height: 90px; font-size: 32px;">${initials}</div>`;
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
