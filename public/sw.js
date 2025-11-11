// Service Worker for PWA features
const CACHE_NAME = 'story-catalog-v1';
const API_CACHE_NAME = 'story-api-v1';

// Files to cache for offline access
const STATIC_CACHE_FILES = [
  '/',
  '/index.html',
  '/src/styles/styles.css',
  '/src/scripts/index.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/axios@1.6.2/dist/axios.min.js'
];

// API endpoints to cache
const API_ENDPOINTS = [
  'https://story-api.dicoding.dev/v1/stories'
];

// Install event - cache static resources
self.addEventListener('install', (event) => {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Caching static files');
        return cache.addAll(STATIC_CACHE_FILES);
      })
      .catch((error) => {
        console.error('Cache installation failed:', error);
      })
  );
  self.skipWaiting(); // Activate SW immediately
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== API_CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - serve cached content when offline
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Handle API requests with cache-first strategy for offline support
  if (url.hostname === 'story-api.dicoding.dev') {
    event.respondWith(
      caches.open(API_CACHE_NAME).then((cache) => {
        return cache.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            // Return cached version and update in background
            fetch(request).then((response) => {
              if (response.status === 200) {
                cache.put(request, response.clone());
              }
            }).catch(() => {
              // Network failed, cached version already returned
            });
            return cachedResponse;
          } else {
            // Not in cache, try network
            return fetch(request).then((response) => {
              if (response.status === 200) {
                cache.put(request, response.clone());
              }
              return response;
            }).catch(() => {
              // Both cache and network failed
              return new Response(
                JSON.stringify({ 
                  error: true, 
                  message: 'No internet connection and no cached data available' 
                }),
                { 
                  status: 503, 
                  headers: { 'Content-Type': 'application/json' }
                }
              );
            });
          }
        });
      })
    );
    return;
  }

  // Handle static files with cache-first strategy
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      
      return fetch(request).then((response) => {
        // Don't cache non-successful responses
        if (!response.ok) {
          return response;
        }

        // Clone the response before caching
        const responseClone = response.clone();
        
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(request, responseClone);
        });
        
        return response;
      }).catch(() => {
        // Return offline fallback page for navigation requests
        if (request.mode === 'navigate') {
          return caches.match('/index.html');
        }
        
        // Return empty response for other requests
        return new Response('', { status: 404 });
      });
    })
  );
});

// Push notification event handler
self.addEventListener('push', (event) => {
  console.log('Push notification received:', event);
  
  let notificationData = {
    title: 'Story Catalog',
    body: 'You have a new notification',
    icon: '/images/icon-192x192.png',
    badge: '/images/badge-72x72.png',
    tag: 'story-notification',
    actions: [
      {
        action: 'view',
        title: 'View Stories',
        icon: '/images/view-icon.png'
      },
      {
        action: 'dismiss',
        title: 'Dismiss',
        icon: '/images/dismiss-icon.png'
      }
    ],
    data: {
      url: '/stories'
    }
  };

  // Parse push data if available
  if (event.data) {
    try {
      const pushData = event.data.json();
      notificationData = {
        ...notificationData,
        title: pushData.title || notificationData.title,
        body: pushData.body || notificationData.body,
        icon: pushData.icon || notificationData.icon,
        data: pushData.data || notificationData.data
      };
    } catch (error) {
      console.error('Error parsing push data:', error);
    }
  }

  event.waitUntil(
    self.registration.showNotification(notificationData.title, {
      body: notificationData.body,
      icon: notificationData.icon,
      badge: notificationData.badge,
      tag: notificationData.tag,
      actions: notificationData.actions,
      data: notificationData.data,
      requireInteraction: true,
      vibrate: [200, 100, 200]
    })
  );
});

// Notification click event handler
self.addEventListener('notificationclick', (event) => {
  console.log('Notification clicked:', event);
  
  event.notification.close();

  if (event.action === 'view') {
    // Open stories page
    event.waitUntil(
      clients.openWindow('/stories')
    );
  } else if (event.action === 'dismiss') {
    // Just close the notification
    return;
  } else {
    // Default action - open the app
    const urlToOpen = event.notification.data?.url || '/';
    
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        // Check if app is already open
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.focus();
            client.navigate(urlToOpen);
            return;
          }
        }
        
        // Open new window if app not open
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
    );
  }
});

// Background sync for offline data synchronization
self.addEventListener('sync', (event) => {
  console.log('Background sync triggered:', event);
  
  if (event.tag === 'story-sync') {
    event.waitUntil(
      syncOfflineData()
    );
  }
});

// Function to sync offline data
async function syncOfflineData() {
  try {
    // Get offline stories from IndexedDB (will implement this later)
    console.log('Syncing offline data...');
    
    // This will be implemented when we add IndexedDB feature
    // const offlineStories = await getOfflineStories();
    // for (const story of offlineStories) {
    //   await uploadStoryToAPI(story);
    // }
    
    return Promise.resolve();
  } catch (error) {
    console.error('Sync failed:', error);
    throw error;
  }
}