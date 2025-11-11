// IndexedDB Service for Favorites Management
// Handles offline storage, sync, and CRUD operations for favorite stories

class IndexedDBService {
  constructor() {
    this.dbName = 'StoryFavoritesDB';
    this.version = 1;
    this.db = null;
    this.storeName = 'favorites';
    this.syncStoreName = 'pendingSync';
  }

  // Initialize IndexedDB
  async initialize() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => {
        console.error('IndexedDB failed to open');
        reject(new Error('Failed to open IndexedDB'));
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        console.log('IndexedDB initialized successfully');
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Create favorites store
        if (!db.objectStoreNames.contains(this.storeName)) {
          const favoritesStore = db.createObjectStore(this.storeName, { 
            keyPath: 'id' 
          });
          
          // Create indexes for efficient querying
          favoritesStore.createIndex('createdAt', 'createdAt', { unique: false });
          favoritesStore.createIndex('name', 'name', { unique: false });
          favoritesStore.createIndex('tags', 'tags', { unique: false, multiEntry: true });
        }

        // Create pending sync store for offline actions
        if (!db.objectStoreNames.contains(this.syncStoreName)) {
          const syncStore = db.createObjectStore(this.syncStoreName, { 
            keyPath: 'id',
            autoIncrement: true 
          });
          
          syncStore.createIndex('action', 'action', { unique: false });
          syncStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        console.log('IndexedDB schema updated');
      };
    });
  }

  // Add story to favorites
  async addFavorite(story) {
    if (!this.db) {
      await this.initialize();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      
      const favoriteItem = {
        id: story.id,
        name: story.name,
        description: story.description,
        photoUrl: story.photoUrl,
        createdAt: story.createdAt,
        lat: story.lat,
        lon: story.lon,
        favoritedAt: new Date().toISOString(),
        tags: this.extractTags(story.description)
      };

      const request = store.add(favoriteItem);

      request.onsuccess = () => {
        console.log('Story added to favorites:', story.id);
        
        // Announce to screen readers
        this.announceToScreenReader(`${story.name || 'Cerita'} ditambahkan ke favorit`);
        
        resolve(favoriteItem);
      };

      request.onerror = () => {
        if (request.error.name === 'ConstraintError') {
          reject(new Error('Story sudah ada dalam favorit'));
        } else {
          reject(new Error('Gagal menambahkan ke favorit'));
        }
      };
    });
  }

  // Remove story from favorites
  async removeFavorite(storyId) {
    if (!this.db) {
      await this.initialize();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.delete(storyId);

      request.onsuccess = () => {
        console.log('Story removed from favorites:', storyId);
        
        // Announce to screen readers
        this.announceToScreenReader('Cerita dihapus dari favorit');
        
        resolve(true);
      };

      request.onerror = () => {
        reject(new Error('Gagal menghapus dari favorit'));
      };
    });
  }

  // Get all favorites with optional filtering and sorting
  async getFavorites(options = {}) {
    if (!this.db) {
      await this.initialize();
    }

    const { search, sortBy = 'favoritedAt', sortOrder = 'desc', tags } = options;

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.getAll();

      request.onsuccess = () => {
        let favorites = request.result;

        // Apply search filter
        if (search) {
          const searchLower = search.toLowerCase();
          favorites = favorites.filter(story => 
            story.name?.toLowerCase().includes(searchLower) ||
            story.description?.toLowerCase().includes(searchLower)
          );
        }

        // Apply tags filter
        if (tags && tags.length > 0) {
          favorites = favorites.filter(story => 
            tags.some(tag => story.tags?.includes(tag.toLowerCase()))
          );
        }

        // Apply sorting
        favorites.sort((a, b) => {
          let aVal = a[sortBy];
          let bVal = b[sortBy];

          if (sortBy === 'name') {
            aVal = (aVal || '').toLowerCase();
            bVal = (bVal || '').toLowerCase();
          } else if (sortBy === 'favoritedAt' || sortBy === 'createdAt') {
            aVal = new Date(aVal).getTime();
            bVal = new Date(bVal).getTime();
          }

          if (sortOrder === 'desc') {
            return bVal > aVal ? 1 : bVal < aVal ? -1 : 0;
          } else {
            return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
          }
        });

        resolve(favorites);
      };

      request.onerror = () => {
        reject(new Error('Gagal mengambil data favorit'));
      };
    });
  }

  // Check if story is in favorites
  async isFavorite(storyId) {
    if (!this.db) {
      await this.initialize();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.get(storyId);

      request.onsuccess = () => {
        resolve(!!request.result);
      };

      request.onerror = () => {
        reject(new Error('Gagal memeriksa status favorit'));
      };
    });
  }

  // Get favorites count
  async getFavoritesCount() {
    if (!this.db) {
      await this.initialize();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.count();

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(new Error('Gagal menghitung jumlah favorit'));
      };
    });
  }

  // Extract tags from description for filtering
  extractTags(description) {
    if (!description) return [];
    
    // Simple tag extraction - words that might be tags
    const words = description.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 3);
    
    // Remove duplicates and common words
    const commonWords = ['yang', 'dengan', 'untuk', 'dari', 'ini', 'itu', 'adalah', 'akan', 'tidak'];
    return [...new Set(words.filter(word => !commonWords.includes(word)))];
  }

  // Get all unique tags for filtering UI
  async getAllTags() {
    const favorites = await this.getFavorites();
    const allTags = [];
    
    favorites.forEach(story => {
      if (story.tags) {
        allTags.push(...story.tags);
      }
    });

    return [...new Set(allTags)].sort();
  }

  // Sync with server when online (for advanced requirement)
  async syncWithServer() {
    if (!this.db || !navigator.onLine) {
      console.log('Sync skipped: offline or DB not ready');
      return { success: false, message: 'Offline atau database tidak siap' };
    }

    try {
      const transaction = this.db.transaction([this.syncStoreName], 'readonly');
      const store = transaction.objectStore(this.syncStoreName);
      
      return new Promise((resolve, reject) => {
        const request = store.getAll();

        request.onsuccess = async () => {
          const pendingActions = request.result;
          
          if (pendingActions.length === 0) {
            resolve({ success: true, message: 'Tidak ada data untuk disinkronkan' });
            return;
          }

          console.log('Syncing', pendingActions.length, 'pending actions');
          
          // Process each pending action
          let syncedCount = 0;
          for (const action of pendingActions) {
            try {
              await this.processPendingAction(action);
              await this.removePendingAction(action.id);
              syncedCount++;
            } catch (error) {
              console.error('Failed to sync action:', action, error);
            }
          }

          resolve({ 
            success: true, 
            message: `${syncedCount} dari ${pendingActions.length} aksi berhasil disinkronkan` 
          });
        };

        request.onerror = () => {
          reject(new Error('Gagal mengambil data pending sync'));
        };
      });
    } catch (error) {
      console.error('Sync failed:', error);
      return { success: false, message: 'Sinkronisasi gagal: ' + error.message };
    }
  }

  // Add pending action for offline sync
  async addPendingAction(action, data) {
    if (!this.db) {
      await this.initialize();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.syncStoreName], 'readwrite');
      const store = transaction.objectStore(this.syncStoreName);
      
      const pendingItem = {
        action,
        data,
        timestamp: new Date().toISOString()
      };

      const request = store.add(pendingItem);

      request.onsuccess = () => {
        console.log('Pending action added:', action);
        resolve(pendingItem);
      };

      request.onerror = () => {
        reject(new Error('Gagal menambah pending action'));
      };
    });
  }

  // Process pending action (placeholder for server communication)
  async processPendingAction(action) {
    // In a real app, this would communicate with the server
    console.log('Processing pending action:', action);
    
    // Simulate API call
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true });
      }, 100);
    });
  }

  // Remove pending action after successful sync
  async removePendingAction(actionId) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.syncStoreName], 'readwrite');
      const store = transaction.objectStore(this.syncStoreName);
      
      const request = store.delete(actionId);

      request.onsuccess = () => {
        resolve(true);
      };

      request.onerror = () => {
        reject(new Error('Gagal menghapus pending action'));
      };
    });
  }

  // Clear all data (for testing/reset)
  async clearAll() {
    if (!this.db) {
      await this.initialize();
    }

    const transaction = this.db.transaction([this.storeName, this.syncStoreName], 'readwrite');
    
    await Promise.all([
      new Promise(resolve => {
        transaction.objectStore(this.storeName).clear().onsuccess = resolve;
      }),
      new Promise(resolve => {
        transaction.objectStore(this.syncStoreName).clear().onsuccess = resolve;
      })
    ]);

    console.log('IndexedDB cleared');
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

  // Get export data for backup
  async exportData() {
    const favorites = await this.getFavorites();
    const exportData = {
      version: this.version,
      exportDate: new Date().toISOString(),
      favorites: favorites
    };

    return exportData;
  }

  // Import data from backup
  async importData(importData) {
    if (!importData.favorites || !Array.isArray(importData.favorites)) {
      throw new Error('Format data import tidak valid');
    }

    let importedCount = 0;
    for (const favorite of importData.favorites) {
      try {
        await this.addFavorite(favorite);
        importedCount++;
      } catch (error) {
        console.warn('Skipped duplicate favorite:', favorite.id);
      }
    }

    return { success: true, count: importedCount };
  }
}

export default new IndexedDBService();