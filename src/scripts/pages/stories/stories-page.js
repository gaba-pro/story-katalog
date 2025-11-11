import { BasePage, BasePresenter } from '../../utils/base-classes.js';
import ApiService from '../../services/api-service.js';
import MapService from '../../services/map-service.js';
import IndexedDBService from '../../services/indexeddb-service.js';

class StoriesPresenter extends BasePresenter {
  constructor(view) {
    super(view);
    this.stories = [];
    this.mapService = null;
    this.currentFilter = 'all';
  }

  async init() {
    await this.loadStories();
    await this.initMap();
    this.setupEventListeners();
  }

  async loadStories() {
    try {
      this.showLoading();
      const response = await ApiService.getStoriesWithLocation();
      
      if (response.error === false) {
        this.stories = response.listStory || [];
        this.view.displayStories(this.stories);
        this.hideLoading();
      } else {
        this.showError('Gagal memuat cerita: ' + response.message);
        this.hideLoading();
      }
    } catch (error) {
      this.hideLoading();
      this.showError('Terjadi kesalahan: ' + error.message);
    }
  }

  async initMap() {
    const mapContainer = document.getElementById('stories-map');
    if (mapContainer && this.stories.length > 0) {
      this.mapService = new MapService('stories-map');
      await this.mapService.initMap();
      
      // Add markers for all stories
      this.stories.forEach(story => {
        if (story.lat && story.lon) {
          this.mapService.addStoryMarker(story);
        }
      });

      // Set up map event listeners
      this.mapService.onMarkerClick((story) => {
        this.highlightStoryCard(story.id);
        this.view.scrollToStory(story.id);
      });
    }
  }

  setupEventListeners() {
    // Filter functionality
    const filterButtons = document.querySelectorAll('.filter-btn');
    filterButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const filter = e.target.dataset.filter;
        this.applyFilter(filter);
        
        // Update active filter button
        filterButtons.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
      });
    });

    // Story card hover events
    const storyCards = document.querySelectorAll('.story-card');
    storyCards.forEach(card => {
      card.addEventListener('mouseenter', () => {
        const storyId = card.dataset.storyId;
        if (this.mapService) {
          this.mapService.highlightMarker(storyId);
        }
      });

      card.addEventListener('mouseleave', () => {
        if (this.mapService) {
          this.mapService.clearHighlight();
        }
      });
    });

    // Favorite button events
    const favoriteButtons = document.querySelectorAll('.favorite-btn');
    favoriteButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const storyId = btn.dataset.storyId;
        this.handleFavorite(storyId);
      });
    });
  }

  async handleFavorite(storyId) {
    try {
      // Initialize IndexedDB if needed
      await IndexedDBService.initialize();

      // Check if already in favorites
      const isFavorite = await IndexedDBService.isFavorite(storyId);
      
      if (isFavorite) {
        await IndexedDBService.removeFavorite(storyId);
        this.showSuccess('Dihapus dari favorit');
        
        // Update button state
        const btn = document.querySelector(`.favorite-btn[data-story-id="${storyId}"]`);
        if (btn) {
          btn.innerHTML = '🤍 Favorit';
          btn.classList.remove('favorited');
        }
      } else {
        // Find story data
        const story = this.stories.find(s => s.id === storyId);
        if (story) {
          await IndexedDBService.addFavorite(story);
          this.showSuccess('Ditambahkan ke favorit');
          
          // Update button state
          const btn = document.querySelector(`.favorite-btn[data-story-id="${storyId}"]`);
          if (btn) {
            btn.innerHTML = '❤️ Favorit';
            btn.classList.add('favorited');
          }
        }
      }
    } catch (error) {
      this.showError('Gagal mengubah status favorit: ' + error.message);
      console.error('Favorite operation failed:', error);
    }
  }

  applyFilter(filter) {
    this.currentFilter = filter;
    let filteredStories = this.stories;

    if (filter === 'with-location') {
      filteredStories = this.stories.filter(story => story.lat && story.lon);
    } else if (filter === 'recent') {
      filteredStories = this.stories
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 10);
    }

    this.view.displayStories(filteredStories);
    
    if (this.mapService) {
      this.mapService.clearMarkers();
      filteredStories.forEach(story => {
        if (story.lat && story.lon) {
          this.mapService.addStoryMarker(story);
        }
      });
    }
  }

  highlightStoryCard(storyId) {
    // Remove previous highlights
    document.querySelectorAll('.story-card.highlighted').forEach(card => {
      card.classList.remove('highlighted');
    });

    // Highlight selected card
    const card = document.querySelector(`[data-story-id="${storyId}"]`);
    if (card) {
      card.classList.add('highlighted');
    }
  }
}

class StoriesPage extends BasePage {
  constructor() {
    super();
    this.title = 'Cerita - Story Catalog';
    this.presenter = new StoriesPresenter(this);
  }

  async render() {
    return `
      <div class="container">
        <div class="page-header">
          <h1 class="page-title">📚 Katalog Cerita</h1>
          <p class="page-description">Jelajahi cerita menarik dari berbagai lokasi</p>
        </div>

        <!-- Filter Controls -->
        <div class="filter-controls" role="tablist" aria-label="Filter cerita">
          <button class="filter-btn btn btn-outline active" data-filter="all" role="tab" aria-selected="true">
            Semua Cerita
          </button>
          <button class="filter-btn btn btn-outline" data-filter="with-location" role="tab" aria-selected="false">
            Ada Lokasi
          </button>
          <button class="filter-btn btn btn-outline" data-filter="recent" role="tab" aria-selected="false">
            Terbaru
          </button>
        </div>

        <!-- Map Section -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">🗺️ Peta Cerita</h2>
            <p>Klik marker untuk melihat detail cerita</p>
          </div>
          <div id="stories-map" class="map-container" role="application" aria-label="Peta lokasi cerita"></div>
        </div>

        <!-- Stories Grid -->
        <div class="stories-section">
          <h2 class="section-title">Daftar Cerita</h2>
          <div id="stories-grid" class="story-grid" role="region" aria-label="Daftar cerita">
            <!-- Stories will be populated here -->
          </div>
        </div>

        <!-- Empty state -->
        <div id="empty-state" class="empty-state" style="display: none;">
          <div class="empty-state-content">
            <div class="empty-icon">📚</div>
            <h3>Belum ada cerita</h3>
            <p>Belum ada cerita yang tersedia saat ini.</p>
            <a href="#/add-story" class="btn btn-primary">Tambah Cerita Pertama</a>
          </div>
        </div>
      </div>
    `;
  }

  async afterRender() {
    await super.afterRender();
  }

  displayStories(stories) {
    const storiesGrid = document.getElementById('stories-grid');
    const emptyState = document.getElementById('empty-state');
    
    if (stories.length === 0) {
      storiesGrid.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    storiesGrid.style.display = 'grid';
    emptyState.style.display = 'none';

    storiesGrid.innerHTML = stories.map(story => `
      <article class="story-card" data-story-id="${story.id}" tabindex="0" role="article">
        <img 
          src="${story.photoUrl}" 
          alt="${story.description || 'Foto cerita'}"
          class="story-image"
          loading="lazy"
        >
        <div class="story-content">
          <h3 class="story-title">${story.name || 'Cerita Tanpa Judul'}</h3>
          <p class="story-description">${story.description || 'Tidak ada deskripsi'}</p>
          <div class="story-meta">
            <span class="story-author">📝 ${story.name}</span>
            <span class="story-date">📅 ${new Date(story.createdAt).toLocaleDateString('id-ID')}</span>
          </div>
          ${story.lat && story.lon ? `
            <div class="story-location">
              📍 Lat: ${story.lat.toFixed(4)}, Lon: ${story.lon.toFixed(4)}
            </div>
          ` : ''}
          <div class="story-actions">
            <button class="favorite-btn" data-story-id="${story.id}" 
                    aria-label="Tambahkan ke favorit" title="Tambahkan ke favorit">
              ❤️ Favorit
            </button>
          </div>
        </div>
      </article>
    `).join('');

    // Re-setup event listeners for new cards
    this.presenter.setupEventListeners();
  }

  scrollToStory(storyId) {
    const card = document.querySelector(`[data-story-id="${storyId}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.focus();
    }
  }
}

export default StoriesPage;