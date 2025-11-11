import routes from '../routes/routes';
import { getActiveRoute } from '../routes/url-parser';
import { ViewTransitions, ROUTE_TRANSITIONS } from '../utils/view-transitions.js';

class App {
  #content = null;
  #drawerButton = null;
  #navigationDrawer = null;
  #currentRoute = null;

  constructor({ navigationDrawer, drawerButton, content }) {
    this.#content = content;
    this.#drawerButton = drawerButton;
    this.#navigationDrawer = navigationDrawer;

    this.#setupDrawer();
    this.#setupAccessibility();
  }

  #setupDrawer() {
    const toggleDrawer = () => {
      const isOpen = this.#navigationDrawer.classList.contains('open');
      this.#navigationDrawer.classList.toggle('open');
      this.#drawerButton.setAttribute('aria-expanded', (!isOpen).toString());
    };

    this.#drawerButton.addEventListener('click', toggleDrawer);
    
    // Keyboard support for drawer button
    this.#drawerButton.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleDrawer();
      }
    });

    document.body.addEventListener('click', (event) => {
      if (
        !this.#navigationDrawer.contains(event.target) &&
        !this.#drawerButton.contains(event.target)
      ) {
        this.#navigationDrawer.classList.remove('open');
        this.#drawerButton.setAttribute('aria-expanded', 'false');
      }

      this.#navigationDrawer.querySelectorAll('a').forEach((link) => {
        if (link.contains(event.target)) {
          this.#navigationDrawer.classList.remove('open');
          this.#drawerButton.setAttribute('aria-expanded', 'false');
        }
      });
    });

    // Close drawer on Escape key
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.#navigationDrawer.classList.contains('open')) {
        this.#navigationDrawer.classList.remove('open');
        this.#drawerButton.setAttribute('aria-expanded', 'false');
        this.#drawerButton.focus();
      }
    });
  }

  #setupAccessibility() {
    // Setup keyboard navigation for menu items
    const menuItems = this.#navigationDrawer.querySelectorAll('a[role="menuitem"]');
    
    menuItems.forEach((item, index) => {
      item.addEventListener('keydown', (event) => {
        switch (event.key) {
          case 'ArrowDown':
            event.preventDefault();
            const nextIndex = (index + 1) % menuItems.length;
            menuItems[nextIndex].focus();
            break;
          case 'ArrowUp':
            event.preventDefault();
            const prevIndex = (index - 1 + menuItems.length) % menuItems.length;
            menuItems[prevIndex].focus();
            break;
          case 'Home':
            event.preventDefault();
            menuItems[0].focus();
            break;
          case 'End':
            event.preventDefault();
            menuItems[menuItems.length - 1].focus();
            break;
        }
      });
    });
  }

  async renderPage() {
    const url = getActiveRoute();
    const page = routes[url];
    
    if (!page) {
      console.error('Page not found for route:', url);
      return;
    }

    const transitionConfig = ROUTE_TRANSITIONS[url] || { type: 'fade' };
    
    const updateContent = async () => {
      // Update page title
      document.title = page.title || 'Story Catalog';
      
      // Focus management for accessibility
      this.#content.innerHTML = await page.render();
      
      // Focus main content for screen readers
      this.#content.focus();
      
      await page.afterRender();
      
      this.#currentRoute = url;
    };

    try {
      if (transitionConfig.type === 'slide') {
        await ViewTransitions.slideTransition(updateContent, transitionConfig.direction);
      } else {
        await ViewTransitions.fadeTransition(updateContent);
      }
    } catch (error) {
      console.warn('View transition failed, falling back to regular update:', error);
      await updateContent();
    }
  }

  getCurrentRoute() {
    return this.#currentRoute;
  }
}

export default App;
