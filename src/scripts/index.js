// CSS imports
import '../styles/styles.css';

import App from './pages/app.js';
import { AccessibilityUtils } from './utils/accessibility.js';
import NavigationService from './services/navigation-service.js';
import PushNotificationService from './services/push-notification-service.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize accessibility features
  AccessibilityUtils.init();
  AccessibilityUtils.setupSkipLinks();
  
  // Initialize PWA features
  await initializePWA();
  
  // Initialize navigation service for dynamic menu
  NavigationService.init();
  
  const app = new App({
    content: document.querySelector('#main-content'),
    drawerButton: document.querySelector('#drawer-button'),
    navigationDrawer: document.querySelector('#navigation-drawer'),
  });
  
  await app.renderPage();

  window.addEventListener('hashchange', async () => {
    await app.renderPage();
    
    // Announce page changes for screen readers
    const pageTitle = document.title.split(' - ')[0];
    AccessibilityUtils.announcePageChange(pageTitle);
    
    // Update navigation after page change
    NavigationService.updateNavigation();
  });
  
  // Handle authentication state changes
  document.addEventListener('authStateChange', () => {
    NavigationService.updateNavigation();
  });
  
  // Handle custom events for accessibility
  document.addEventListener('highlightMarker', (event) => {
    // This would be handled by the map service
    console.log('Highlight marker requested for story:', event.detail);
  });
});

// Initialize PWA features
async function initializePWA() {
  try {
    console.log('Initializing PWA features...');
    
    // Initialize push notifications
    const pushResult = await PushNotificationService.initialize();
    if (pushResult.success) {
      console.log('Push notifications initialized:', pushResult.message);
      
      // Start monitoring for new stories if subscribed
      if (pushResult.hasSubscription) {
        PushNotificationService.monitorNewStories();
      }
    } else {
      console.warn('Push notifications unavailable:', pushResult.message);
    }
    
    // Handle install prompt for PWA
    handleInstallPrompt();
    
  } catch (error) {
    console.error('PWA initialization failed:', error);
  }
}

// Handle PWA install prompt
function handleInstallPrompt() {
  let deferredPrompt;
  
  window.addEventListener('beforeinstallprompt', (e) => {
    console.log('PWA install prompt available');
    e.preventDefault();
    deferredPrompt = e;
    
    // Show install button or banner
    showInstallButton(deferredPrompt);
  });
  
  window.addEventListener('appinstalled', (evt) => {
    console.log('PWA was installed');
    hideInstallButton();
    
    // Announce to screen readers
    AccessibilityUtils.announceToScreenReader('Aplikasi berhasil diinstal');
  });
}

// Show install button for PWA
function showInstallButton(deferredPrompt) {
  // Create install button if it doesn't exist
  let installBtn = document.getElementById('pwa-install-btn');
  if (!installBtn) {
    installBtn = document.createElement('button');
    installBtn.id = 'pwa-install-btn';
    installBtn.className = 'pwa-install-btn';
    installBtn.innerHTML = '📱 Install App';
    installBtn.setAttribute('aria-label', 'Install aplikasi ke perangkat');
    document.body.appendChild(installBtn);
  }
  
  installBtn.style.display = 'block';
  
  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        console.log('User accepted the install prompt');
      } else {
        console.log('User dismissed the install prompt');
      }
      
      deferredPrompt = null;
      hideInstallButton();
    }
  });
}

// Hide install button
function hideInstallButton() {
  const installBtn = document.getElementById('pwa-install-btn');
  if (installBtn) {
    installBtn.style.display = 'none';
  }
}
