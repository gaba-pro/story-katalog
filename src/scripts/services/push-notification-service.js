// Push Notification Service for Story Catalog
// Handles subscription, management, and communication with service worker

class PushNotificationService {
  constructor() {
    this.isSupported = 'serviceWorker' in navigator && 'PushManager' in window;
    this.registration = null;
    this.subscription = null;
    
    // VAPID keys - in a real app these would be from environment variables
    this.applicationServerKey = this.urlBase64ToUint8Array(
      'BPqKFJa_DUHl-X9mq7KUhwAHH2iKGU7FqGwMbLh-1TZcFvjhPvPv8JgHwZFLRhGEGv3v9NJh6a7PqVz3w8nMCMo'
    );
  }

  // Convert VAPID key to proper format
  urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  // Initialize push notifications
  async initialize() {
    if (!this.isSupported) {
      console.warn('Push notifications not supported');
      return { success: false, message: 'Push notifications not supported in this browser' };
    }

    try {
      // Register service worker
      this.registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });

      console.log('Service Worker registered:', this.registration);

      // Wait for service worker to be ready
      await navigator.serviceWorker.ready;

      // Check for existing subscription
      this.subscription = await this.registration.pushManager.getSubscription();
      
      return { 
        success: true, 
        hasSubscription: !!this.subscription,
        message: 'Push notification service initialized'
      };
    } catch (error) {
      console.error('Failed to initialize push notifications:', error);
      return { 
        success: false, 
        message: 'Failed to initialize push notifications: ' + error.message 
      };
    }
  }

  // Subscribe to push notifications
  async subscribe() {
    if (!this.registration) {
      throw new Error('Service worker not registered');
    }

    try {
      // Request permission
      const permission = await Notification.requestPermission();
      
      if (permission !== 'granted') {
        throw new Error('Notification permission denied');
      }

      // Create subscription
      this.subscription = await this.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.applicationServerKey
      });

      console.log('Push subscription created:', this.subscription);

      // Send subscription to server (in real app)
      const subscriptionData = {
        endpoint: this.subscription.endpoint,
        keys: {
          p256dh: btoa(String.fromCharCode(...new Uint8Array(this.subscription.getKey('p256dh')))),
          auth: btoa(String.fromCharCode(...new Uint8Array(this.subscription.getKey('auth'))))
        }
      };

      // Store subscription locally for demo purposes
      localStorage.setItem('push-subscription', JSON.stringify(subscriptionData));

      // Announce subscription to screen readers
      this.announceToScreenReader('Push notifications enabled successfully');

      return { 
        success: true, 
        subscription: subscriptionData,
        message: 'Successfully subscribed to push notifications'
      };
    } catch (error) {
      console.error('Push subscription failed:', error);
      throw new Error('Failed to subscribe: ' + error.message);
    }
  }

  // Unsubscribe from push notifications
  async unsubscribe() {
    try {
      if (this.subscription) {
        await this.subscription.unsubscribe();
        this.subscription = null;
        localStorage.removeItem('push-subscription');
        
        this.announceToScreenReader('Push notifications disabled');
        
        return { 
          success: true, 
          message: 'Successfully unsubscribed from push notifications'
        };
      }
      return { success: true, message: 'No active subscription found' };
    } catch (error) {
      console.error('Unsubscribe failed:', error);
      throw new Error('Failed to unsubscribe: ' + error.message);
    }
  }

  // Check if user is subscribed
  isSubscribed() {
    return !!this.subscription;
  }

  // Get subscription status
  getSubscriptionStatus() {
    const stored = localStorage.getItem('push-subscription');
    return {
      isSupported: this.isSupported,
      hasPermission: Notification.permission === 'granted',
      isSubscribed: this.isSubscribed(),
      subscription: stored ? JSON.parse(stored) : null
    };
  }

  // Send test notification (for demo purposes)
  async sendTestNotification() {
    if (!this.isSubscribed()) {
      throw new Error('Not subscribed to push notifications');
    }

    try {
      // In a real app, this would be sent from the server
      // For demo, we'll use the service worker to show a local notification
      if (this.registration) {
        await this.registration.showNotification('Story Catalog Test', {
          body: 'This is a test notification from Story Catalog',
          icon: '/images/icon-192x192.png',
          badge: '/images/badge-72x72.png',
          tag: 'test-notification',
          actions: [
            {
              action: 'view',
              title: 'View Stories'
            },
            {
              action: 'dismiss', 
              title: 'Dismiss'
            }
          ],
          data: {
            url: '/stories'
          },
          vibrate: [200, 100, 200],
          requireInteraction: false
        });

        return { success: true, message: 'Test notification sent' };
      }
    } catch (error) {
      console.error('Failed to send test notification:', error);
      throw error;
    }
  }

  // Listen for new stories and trigger notifications
  async monitorNewStories() {
    if (!this.isSubscribed()) {
      return;
    }

    // This would typically be handled by the backend
    // For demo, we'll simulate monitoring
    const interval = setInterval(async () => {
      try {
        // Check if there are new stories (simplified simulation)
        const lastCheck = localStorage.getItem('last-story-check');
        const now = Date.now();
        
        if (!lastCheck || now - parseInt(lastCheck) > 300000) { // 5 minutes
          localStorage.setItem('last-story-check', now.toString());
          
          // Simulate new story notification
          if (this.registration && Math.random() > 0.7) { // 30% chance
            await this.registration.showNotification('New Story Available!', {
              body: 'Someone just shared a new story near your location',
              icon: '/images/icon-192x192.png',
              badge: '/images/badge-72x72.png',
              tag: 'new-story',
              actions: [
                {
                  action: 'view',
                  title: 'View Story'
                }
              ],
              data: {
                url: '/stories',
                storyId: 'demo-' + Date.now()
              },
              vibrate: [200, 100, 200, 100, 200]
            });
          }
        }
      } catch (error) {
        console.error('Story monitoring failed:', error);
        clearInterval(interval);
      }
    }, 60000); // Check every minute

    return interval;
  }

  // Announce to screen readers
  announceToScreenReader(message) {
    const announcement = document.createElement('div');
    announcement.setAttribute('aria-live', 'polite');
    announcement.setAttribute('aria-atomic', 'true');
    announcement.style.position = 'absolute';
    announcement.style.left = '-10000px';
    announcement.style.width = '1px';
    announcement.style.height = '1px';
    announcement.style.overflow = 'hidden';
    announcement.textContent = message;
    
    document.body.appendChild(announcement);
    
    setTimeout(() => {
      document.body.removeChild(announcement);
    }, 1000);
  }

  // Handle story creation trigger for push notification
  async triggerStoryNotification(storyData) {
    if (!this.registration) return;

    try {
      await this.registration.showNotification('Story Published!', {
        body: `Your story "${storyData.description || 'New Story'}" has been published successfully`,
        icon: '/images/icon-192x192.png',
        badge: '/images/badge-72x72.png',
        tag: 'story-published',
        actions: [
          {
            action: 'view',
            title: 'View Story'
          },
          {
            action: 'share',
            title: 'Share Story'
          }
        ],
        data: {
          url: '/stories',
          storyId: storyData.id
        },
        vibrate: [200, 100, 200],
        image: storyData.photoUrl,
        requireInteraction: true
      });
    } catch (error) {
      console.error('Failed to trigger story notification:', error);
    }
  }
}

export default new PushNotificationService();