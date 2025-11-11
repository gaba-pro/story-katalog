import { BasePage, BasePresenter } from '../../utils/base-classes.js';
import IndexedDBService from '../../services/indexeddb-service.js';

class FavoritesPresenter extends BasePresenter {
  constructor(view) {
    super(view);
    this.favorites = [];
    this.filteredFavorites = [];
    this.currentSearch = '';
    this.currentSort = 'favoritedAt';
    this.currentSortOrder = 'desc';
    this.selectedTags = [];
    this.allTags = [];
  }

  async loadFavorites() {
    try {
      this.showLoading();
      
      // Initialize IndexedDB if needed
      await IndexedDBService.initialize();
      
      // Load favorites with current filters
      this.favorites = await IndexedDBService.getFavorites({
        search: this.currentSearch,
        sortBy: this.currentSort,
        sortOrder: this.currentSortOrder,
        tags: this.selectedTags
      });

      // Load all available tags
      this.allTags = await IndexedDBService.getAllTags();
      
      this.hideLoading();
      this.view.renderFavoritesList(this.favorites, this.allTags);
      
      // Update count display
      const count = await IndexedDBService.getFavoritesCount();
      this.view.updateFavoritesCount(count);

      console.log(`Loaded ${this.favorites.length} favorites`);
    } catch (error) {
      this.hideLoading();
      this.showError('Gagal memuat data favorit: ' + error.message);
      console.error('Load favorites failed:', error);
    }
  }

  async removeFavorite(storyId, storyName) {
    try {
      if (confirm(`Hapus "${storyName}" dari favorit?`)) {
        await IndexedDBService.removeFavorite(storyId);
        this.showSuccess('Berhasil dihapus dari favorit');
        
        // Reload favorites
        await this.loadFavorites();
      }
    } catch (error) {
      this.showError('Gagal menghapus dari favorit: ' + error.message);
      console.error('Remove favorite failed:', error);
    }
  }

  async handleSearch(searchTerm) {
    this.currentSearch = searchTerm.trim();
    await this.loadFavorites();
  }

  async handleSort(sortBy, sortOrder = 'desc') {
    this.currentSort = sortBy;
    this.currentSortOrder = sortOrder;
    await this.loadFavorites();
  }

  async handleTagFilter(tags) {
    this.selectedTags = tags;
    await this.loadFavorites();
  }

  async clearAllFavorites() {
    try {
      if (confirm('Hapus semua favorit? Tindakan ini tidak dapat dibatalkan.')) {
        this.showLoading();
        await IndexedDBService.clearAll();
        this.hideLoading();
        this.showSuccess('Semua favorit berhasil dihapus');
        await this.loadFavorites();
      }
    } catch (error) {
      this.hideLoading();
      this.showError('Gagal menghapus semua favorit: ' + error.message);
    }
  }

  async exportFavorites() {
    try {
      const exportData = await IndexedDBService.exportData();
      
      // Create download link
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { 
        type: 'application/json' 
      });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `story-favorites-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      
      URL.revokeObjectURL(url);
      this.showSuccess('Data favorit berhasil diekspor');
    } catch (error) {
      this.showError('Gagal mengekspor data: ' + error.message);
    }
  }

  async importFavorites(file) {
    try {
      this.showLoading();
      
      const text = await file.text();
      const importData = JSON.parse(text);
      
      const result = await IndexedDBService.importData(importData);
      
      this.hideLoading();
      this.showSuccess(`Berhasil mengimpor ${result.count} favorit`);
      
      await this.loadFavorites();
    } catch (error) {
      this.hideLoading();
      this.showError('Gagal mengimpor data: ' + error.message);
    }
  }

  async syncOfflineData() {
    try {
      this.showLoading('Menyinkronkan data...');
      
      const result = await IndexedDBService.syncWithServer();
      
      this.hideLoading();
      
      if (result.success) {
        this.showSuccess(result.message);
      } else {
        this.showError(result.message);
      }
    } catch (error) {
      this.hideLoading();
      this.showError('Sinkronisasi gagal: ' + error.message);
    }
  }

  getStatsData() {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const thisWeek = this.favorites.filter(fav => 
      new Date(fav.favoritedAt) >= oneWeekAgo
    ).length;

    const thisMonth = this.favorites.filter(fav => 
      new Date(fav.favoritedAt) >= oneMonthAgo
    ).length;

    return {
      total: this.favorites.length,
      thisWeek,
      thisMonth,
      topTags: this.allTags.slice(0, 5)
    };
  }
}

class FavoritesPage extends BasePage {
  constructor() {
    super();
    this.title = 'Favorit - Story Catalog';
    this.presenter = new FavoritesPresenter(this);
  }

  async render() {
    return `
      <div class="container">
        <div class="page-header">
          <h1 class="page-title">❤️ Cerita Favorit</h1>
          <p class="page-description">Kelola dan jelajahi koleksi cerita favorit Anda</p>
        </div>

        <!-- Stats Cards -->
        <div class="favorites-stats" id="favorites-stats">
          <div class="stat-card">
            <div class="stat-number" id="total-favorites">0</div>
            <div class="stat-label">Total Favorit</div>
          </div>
          <div class="stat-card">
            <div class="stat-number" id="week-favorites">0</div>
            <div class="stat-label">Minggu Ini</div>
          </div>
          <div class="stat-card">
            <div class="stat-number" id="month-favorites">0</div>
            <div class="stat-label">Bulan Ini</div>
          </div>
        </div>

        <!-- Controls -->
        <div class="favorites-controls">
          <div class="search-section">
            <div class="input-group">
              <label for="search-favorites" class="sr-only">Cari favorit</label>
              <input 
                type="search" 
                id="search-favorites"
                placeholder="🔍 Cari judul atau deskripsi..."
                aria-label="Cari dalam favorit"
              />
              <button type="button" id="clear-search" aria-label="Hapus pencarian">✕</button>
            </div>
          </div>

          <div class="filter-section">
            <div class="sort-controls">
              <label for="sort-select">Urutkan:</label>
              <select id="sort-select" aria-label="Pilih urutan">
                <option value="favoritedAt-desc">Terbaru ditambahkan</option>
                <option value="favoritedAt-asc">Terlama ditambahkan</option>
                <option value="name-asc">Nama A-Z</option>
                <option value="name-desc">Nama Z-A</option>
                <option value="createdAt-desc">Cerita terbaru</option>
                <option value="createdAt-asc">Cerita terlama</option>
              </select>
            </div>

            <div class="tag-filter" id="tag-filter">
              <label for="tag-select">Filter tag:</label>
              <div class="tag-chips" id="tag-chips"></div>
            </div>
          </div>

          <div class="action-section">
            <button type="button" class="btn btn-secondary" id="export-btn">
              📤 Ekspor Data
            </button>
            <button type="button" class="btn btn-secondary" id="import-btn">
              📥 Impor Data
            </button>
            <input type="file" id="import-file" accept=".json" style="display: none;" />
            <button type="button" class="btn btn-secondary" id="sync-btn">
              🔄 Sinkronisasi
            </button>
            <button type="button" class="btn btn-danger" id="clear-all-btn">
              🗑️ Hapus Semua
            </button>
          </div>
        </div>

        <!-- Favorites List -->
        <div class="favorites-grid" id="favorites-grid">
          <div class="loading-placeholder">
            <div class="loading-spinner"></div>
            <p>Memuat favorit...</p>
          </div>
        </div>

        <!-- Empty State -->
        <div class="empty-state" id="empty-state" style="display: none;">
          <div class="empty-icon">❤️</div>
          <h2>Belum Ada Favorit</h2>
          <p>Mulai menambahkan cerita ke favorit Anda dari halaman cerita.</p>
          <a href="#/stories" class="btn btn-primary">📚 Jelajahi Cerita</a>
        </div>
      </div>
    `;
  }

  async afterRender() {
    await this.setupEventListeners();
    await this.presenter.loadFavorites();
  }

  async setupEventListeners() {
    // Search functionality
    const searchInput = document.getElementById('search-favorites');
    const clearSearchBtn = document.getElementById('clear-search');
    
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        this.presenter.handleSearch(e.target.value);
      }, 300);
    });

    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      this.presenter.handleSearch('');
    });

    // Sort functionality
    const sortSelect = document.getElementById('sort-select');
    sortSelect.addEventListener('change', (e) => {
      const [sortBy, sortOrder] = e.target.value.split('-');
      this.presenter.handleSort(sortBy, sortOrder);
    });

    // Action buttons
    document.getElementById('export-btn').addEventListener('click', () => {
      this.presenter.exportFavorites();
    });

    document.getElementById('import-btn').addEventListener('click', () => {
      document.getElementById('import-file').click();
    });

    document.getElementById('import-file').addEventListener('change', (e) => {
      if (e.target.files[0]) {
        this.presenter.importFavorites(e.target.files[0]);
      }
    });

    document.getElementById('sync-btn').addEventListener('click', () => {
      this.presenter.syncOfflineData();
    });

    document.getElementById('clear-all-btn').addEventListener('click', () => {
      this.presenter.clearAllFavorites();
    });
  }

  renderFavoritesList(favorites, allTags) {
    const gridContainer = document.getElementById('favorites-grid');
    const emptyState = document.getElementById('empty-state');

    if (favorites.length === 0) {
      gridContainer.style.display = 'none';
      emptyState.style.display = 'flex';
      return;
    }

    gridContainer.style.display = 'grid';
    emptyState.style.display = 'none';

    gridContainer.innerHTML = favorites.map(story => this.renderFavoriteCard(story)).join('');

    // Render tag filter
    this.renderTagFilter(allTags);

    // Add event listeners for favorite cards
    this.setupFavoriteCardListeners();

    // Update stats
    this.updateStats();
  }

  renderFavoriteCard(story) {
    const favoritedDate = new Date(story.favoritedAt).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    const tags = story.tags ? story.tags.slice(0, 3).map(tag => 
      `<span class="tag-chip">${tag}</span>`
    ).join('') : '';

    return `
      <div class="favorite-card" data-story-id="${story.id}">
        <div class="favorite-image">
          <img src="${story.photoUrl}" alt="${story.name || 'Story image'}" 
               loading="lazy" onerror="this.src='/images/placeholder.jpg'" />
          <button class="favorite-remove-btn" data-story-id="${story.id}" 
                  data-story-name="${story.name || 'Cerita'}"
                  aria-label="Hapus dari favorit">
            ❌
          </button>
        </div>
        <div class="favorite-content">
          <h3 class="favorite-title">${story.name || 'Tanpa Judul'}</h3>
          <p class="favorite-description">${story.description || 'Tidak ada deskripsi'}</p>
          <div class="favorite-meta">
            <span class="favorite-date">📅 ${favoritedDate}</span>
            <span class="favorite-location">📍 ${story.lat?.toFixed(4)}, ${story.lon?.toFixed(4)}</span>
          </div>
          <div class="favorite-tags">${tags}</div>
          <div class="favorite-actions">
            <button class="btn btn-sm btn-primary view-story-btn" 
                    data-story-id="${story.id}"
                    onclick="window.location.hash = '#/stories'">
              👁️ Lihat di Peta
            </button>
            <button class="btn btn-sm btn-secondary share-story-btn"
                    data-story-id="${story.id}">
              🔗 Bagikan
            </button>
          </div>
        </div>
      </div>
    `;
  }

  renderTagFilter(allTags) {
    const tagChips = document.getElementById('tag-chips');
    
    if (allTags.length === 0) {
      tagChips.innerHTML = '<span class="no-tags">Tidak ada tag tersedia</span>';
      return;
    }

    tagChips.innerHTML = allTags.map(tag => `
      <button class="tag-filter-chip" data-tag="${tag}">
        ${tag}
      </button>
    `).join('');

    // Add tag filter listeners
    tagChips.addEventListener('click', (e) => {
      if (e.target.classList.contains('tag-filter-chip')) {
        e.target.classList.toggle('active');
        
        const selectedTags = [...tagChips.querySelectorAll('.tag-filter-chip.active')]
          .map(chip => chip.dataset.tag);
        
        this.presenter.handleTagFilter(selectedTags);
      }
    });
  }

  setupFavoriteCardListeners() {
    // Remove favorite listeners
    const removeButtons = document.querySelectorAll('.favorite-remove-btn');
    removeButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const storyId = btn.dataset.storyId;
        const storyName = btn.dataset.storyName;
        this.presenter.removeFavorite(storyId, storyName);
      });
    });

    // Share story listeners
    const shareButtons = document.querySelectorAll('.share-story-btn');
    shareButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.shareStory(btn.dataset.storyId);
      });
    });
  }

  updateFavoritesCount(count) {
    const totalElement = document.getElementById('total-favorites');
    if (totalElement) {
      totalElement.textContent = count.toString();
    }
  }

  updateStats() {
    const stats = this.presenter.getStatsData();
    
    document.getElementById('total-favorites').textContent = stats.total;
    document.getElementById('week-favorites').textContent = stats.thisWeek;
    document.getElementById('month-favorites').textContent = stats.thisMonth;
  }

  async shareStory(storyId) {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Story Catalog',
          text: 'Lihat cerita menarik ini!',
          url: `${window.location.origin}#/stories?highlight=${storyId}`
        });
      } else {
        // Fallback: copy to clipboard
        const url = `${window.location.origin}#/stories?highlight=${storyId}`;
        await navigator.clipboard.writeText(url);
        this.presenter.showSuccess('Link berhasil disalin ke clipboard');
      }
    } catch (error) {
      console.error('Share failed:', error);
      this.presenter.showError('Gagal membagikan cerita');
    }
  }
}

export default FavoritesPage;