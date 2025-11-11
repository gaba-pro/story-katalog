import ApiService from './api-service.js';
import PushNotificationService from './push-notification-service.js';

class NavigationService {
  constructor() {
    this.navigationElement = null;
    this.authStatusCallbacks = [];
  }

  init() {
    this.navigationElement = document.getElementById('nav-list');
    this.updateNavigation();
    
    // Listen for auth changes
    window.addEventListener('authStatusChanged', () => {
      this.updateNavigation();
    });
    
    // Listen for storage changes (for logout from other tabs)
    window.addEventListener('storage', (event) => {
      if (event.key === 'token') {
        this.updateNavigation();
      }
    });
  }

  updateNavigation() {
    if (!this.navigationElement) return;

    const isAuthenticated = ApiService.isAuthenticated();
    
    if (isAuthenticated) {
      this.renderAuthenticatedNav();
    } else {
      this.renderGuestNav();
    }

    // Trigger auth status callbacks
    this.authStatusCallbacks.forEach(callback => callback(isAuthenticated));
  }

  renderGuestNav() {
    this.navigationElement.innerHTML = `
      <li role="none"><a href="#/" role="menuitem" tabindex="0">🏠 Beranda</a></li>
      <li role="none"><a href="#/stories" role="menuitem" tabindex="0">📚 Cerita</a></li>
      <li role="none"><a href="#/login" role="menuitem" tabindex="0">🔐 Masuk</a></li>
      <li role="none"><a href="#/register" role="menuitem" tabindex="0">📝 Daftar</a></li>
      <li role="none"><a href="#/about" role="menuitem" tabindex="0">ℹ️ Tentang</a></li>
    `;
  }

  renderAuthenticatedNav() {
    // Check push notification status
    const pushStatus = PushNotificationService.getSubscriptionStatus();
    const notificationButton = pushStatus.isSupported ? 
      `<li role="none">
        <button id="push-toggle-btn" class="nav-push-toggle" role="menuitem" tabindex="0" 
          aria-label="${pushStatus.isSubscribed ? 'Matikan notifikasi' : 'Aktifkan notifikasi'}">
          ${pushStatus.isSubscribed ? '🔕 Matikan Notifikasi' : '🔔 Aktifkan Notifikasi'}
        </button>
      </li>` : '';

    this.navigationElement.innerHTML = `
      <li role="none"><a href="#/" role="menuitem" tabindex="0">🏠 Beranda</a></li>
      <li role="none"><a href="#/stories" role="menuitem" tabindex="0">📚 Cerita</a></li>
      <li role="none"><a href="#/add-story" role="menuitem" tabindex="0">➕ Tambah Cerita</a></li>
      <li role="none"><a href="#/favorites" role="menuitem" tabindex="0">❤️ Favorit</a></li>
      ${notificationButton}
      <li role="none">
        <button id="logout-btn" class="nav-logout-btn" role="menuitem" tabindex="0" aria-label="Logout dari aplikasi">
          🚪 Logout
        </button>
      </li>
      <li role="none"><a href="#/about" role="menuitem" tabindex="0">ℹ️ Tentang</a></li>
    `;

    // Add logout event listener
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', this.handleLogout.bind(this));
      logoutBtn.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.handleLogout();
        }
      });
    }

    // Add push notification toggle listener
    const pushToggleBtn = document.getElementById('push-toggle-btn');
    if (pushToggleBtn) {
      pushToggleBtn.addEventListener('click', this.handlePushToggle.bind(this));
      pushToggleBtn.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.handlePushToggle();
        }
      });
    }
  }

  async handlePushToggle() {
    try {
      const pushStatus = PushNotificationService.getSubscriptionStatus();
      
      if (pushStatus.isSubscribed) {
        await PushNotificationService.unsubscribe();
        this.showMessage('Notifikasi berhasil dimatikan', 'success');
      } else {
        await PushNotificationService.subscribe();
        this.showMessage('Notifikasi berhasil diaktifkan', 'success');
      }
      
      // Update navigation to reflect new state
      this.updateNavigation();
    } catch (error) {
      console.error('Push toggle error:', error);
      this.showMessage('Gagal mengubah pengaturan notifikasi: ' + error.message, 'error');
    }
  }

  showMessage(message, type = 'info') {
    // Create or update message element
    let messageEl = document.getElementById('nav-message');
    if (!messageEl) {
      messageEl = document.createElement('div');
      messageEl.id = 'nav-message';
      messageEl.className = 'nav-message';
      messageEl.setAttribute('role', 'alert');
      messageEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(messageEl);
    }
    
    messageEl.textContent = message;
    messageEl.className = `nav-message nav-message--${type}`;
    
    // Auto remove after 3 seconds
    setTimeout(() => {
      if (messageEl.parentNode) {
        messageEl.parentNode.removeChild(messageEl);
      }
    }, 3000);
  }

  handleLogout() {
    if (confirm('Apakah Anda yakin ingin logout?')) {
      ApiService.logout();
      this.updateNavigation();
    }
  }

  onAuthStatusChange(callback) {
    this.authStatusCallbacks.push(callback);
  }

  // Trigger auth status change event
  static triggerAuthChange() {
    window.dispatchEvent(new CustomEvent('authStatusChanged'));
  }
}

export default new NavigationService();