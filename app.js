document.addEventListener('DOMContentLoaded', () => {
      // =========================================================
      // 1. БЕЗОПАСНОЕ ХРАНИЛИЩЕ (localStorage + fallback в память)
      // =========================================================
      const STORAGE_KEY = 'cn_exam_guide_state_v2';
      const memoryStorage = {};

      function safeGetStorage(key) {
        try {
          return window.localStorage.getItem(key);
        } catch (e) {
          return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
        }
      }

      function safeSetStorage(key, value) {
        try {
          window.localStorage.setItem(key, value);
        } catch (e) {
          memoryStorage[key] = value;
        }
      }

      function safeRemoveStorage(key) {
        try {
          window.localStorage.removeItem(key);
        } catch (e) {
          delete memoryStorage[key];
        }
      }

      // =========================================================
      // 2. РАЗДЕЛЫ (явно объявлены до использования)
      // =========================================================
      const SECTIONS = [
        { id: 1, title: 'Раздел 1. Введение и модели КС (1–4)' },
        { id: 2, title: 'Раздел 2. Физический уровень (5–10)' },
        { id: 3, title: 'Раздел 3. Канальный уровень (11–19)' },
        { id: 4, title: 'Раздел 4. Сетевой уровень (20–25)' },
        { id: 5, title: 'Раздел 5. Маршрутизация (26–35)' },
        { id: 6, title: 'Раздел 6. Транспортный уровень (36–41)' },
        { id: 7, title: 'Раздел 7. Прикладной уровень (42–51)' }
      ];

      // =========================================================
      // 3. ВСЕ 51 ВОПРОС ПО ЛЕКЦИЯМ
      // =========================================================
            // Вопросы загружаются из отдельного файла answers.js


      const QUESTIONS = window.QUESTIONS;

      // =========================================================
      // 4. СОСТОЯНИЕ И ЗАГРУЗКА ИЗ LOCALSTORAGE
      // =========================================================
      function getDefaultState() {
        return {
          learned: [],
          favorites: [],
          notes: {},
          expanded: [1],
          theme: 'light',
          filter: 'all',
          section: 'all',
          search: ''
        };
      }

      function loadState() {
        const def = getDefaultState();
        const raw = safeGetStorage(STORAGE_KEY);
        if (!raw) return def;
        try {
          const parsed = JSON.parse(raw);
          return {
            learned: Array.isArray(parsed.learned) ? parsed.learned : [],
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
            expanded: Array.isArray(parsed.expanded) ? parsed.expanded : [1],
            theme: parsed.theme === 'dark' ? 'dark' : 'light',
            filter: typeof parsed.filter === 'string' ? parsed.filter : 'all',
            section: typeof parsed.section === 'string' ? parsed.section : 'all',
            search: typeof parsed.search === 'string' ? parsed.search : ''
          };
        } catch (e) {
          return def;
        }
      }

      let state = loadState();
      let saveIndicatorTimer = null;
      let toastTimer = null;

      // Элементы DOM
      const sidebarEl = document.getElementById('sidebar');
      const sidebarBackdropEl = document.getElementById('sidebar-backdrop');
      const sidebarNavEl = document.getElementById('sidebar-nav');
      const burgerBtn = document.getElementById('burger-btn');
      const sidebarCloseBtn = document.getElementById('sidebar-close-btn');
      const progressLabelEl = document.getElementById('progress-label');
      const progressFillEl = document.getElementById('progress-fill');
      const saveIndicatorEl = document.getElementById('save-indicator');
      const expandAllBtn = document.getElementById('expand-all-btn');
      const collapseAllBtn = document.getElementById('collapse-all-btn');
      const themeToggleBtn = document.getElementById('theme-toggle-btn');
      const resetAllBtn = document.getElementById('reset-all-btn');
      const searchInput = document.getElementById('search-input');
      const searchClearBtn = document.getElementById('search-clear-btn');
      const sectionSelect = document.getElementById('section-select');
      const filterPillsEl = document.getElementById('filter-pills');
      const visibleCountTextEl = document.getElementById('visible-count-text');
      const questionsContainerEl = document.getElementById('questions-container');
      const emptyStateEl = document.getElementById('empty-state');
      const clearFiltersBtn = document.getElementById('clear-filters-btn');
      const resetModalEl = document.getElementById('reset-modal');
      const cancelResetBtn = document.getElementById('cancel-reset-btn');
      const confirmResetBtn = document.getElementById('confirm-reset-btn');
      const toastEl = document.getElementById('toast');

      function persistState(showIndicator = true) {
        safeSetStorage(STORAGE_KEY, JSON.stringify(state));
        if (showIndicator && saveIndicatorEl) {
          saveIndicatorEl.classList.add('visible');
          clearTimeout(saveIndicatorTimer);
          saveIndicatorTimer = setTimeout(() => {
            saveIndicatorEl.classList.remove('visible');
          }, 1500);
        }
      }

      function showToast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          toastEl.classList.remove('show');
        }, 2600);
      }

      function applyTheme() {
        const isDark = state.theme === 'dark';
        document.documentElement.classList.toggle('dark', isDark);
        if (themeToggleBtn) {
          themeToggleBtn.textContent = isDark ? '☀️ Светлая' : '🌙 Тёмная';
        }
      }

      function escapeHtml(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      }

      // =========================================================
      // 5. ЗАПОЛНЕНИЕ СЕЛЕКТОРА РАЗДЕЛОВ И РЕНДЕР
      // =========================================================
      if (sectionSelect) {
        SECTIONS.forEach(sec => {
          const opt = document.createElement('option');
          opt.value = String(sec.id);
          opt.textContent = sec.title;
          sectionSelect.appendChild(opt);
        });
        sectionSelect.value = state.section;
      }

      if (searchInput) {
        searchInput.value = state.search;
      }
      if (searchClearBtn) {
        searchClearBtn.classList.toggle('visible', state.search.length > 0);
      }

      function updateProgress() {
        const total = QUESTIONS.length;
        const done = state.learned.length;
        const pct = Math.round((done / total) * 100);
        if (progressLabelEl) progressLabelEl.textContent = `Выучено: ${done} из ${total} (${pct}%)`;
        if (progressFillEl) progressFillEl.style.width = `${pct}%`;
      }

      function updateFilterPills() {
        if (!filterPillsEl) return;
        filterPillsEl.querySelectorAll('.pill').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.filter === state.filter);
        });
      }

      function renderSidebar() {
        if (!sidebarNavEl) return;
        const learnedSet = new Set(state.learned);
        const favSet = new Set(state.favorites);

        sidebarNavEl.innerHTML = SECTIONS.map(sec => {
          const items = QUESTIONS.filter(q => q.section === sec.id);
          return `
            <div class="nav-section">
              <div class="nav-section-title">${sec.title}</div>
              ${items.map(q => {
                const isDone = learnedSet.has(q.id);
                const isFav = favSet.has(q.id);
                return `
                  <button class="nav-item ${isDone ? 'learned' : ''}" data-jump="${q.id}" type="button">
                    <span class="nav-item-num">${String(q.id).padStart(2, '0')}</span>
                    <span class="nav-item-text">${q.title}</span>
                    ${isFav ? '<span class="nav-badge-star">★</span>' : ''}
                    ${isDone ? '<span class="nav-badge-done">✓</span>' : ''}
                  </button>
                `;
              }).join('')}
            </div>
          `;
        }).join('');
      }

      function getFilteredQuestions() {
        const learnedSet = new Set(state.learned);
        const favSet = new Set(state.favorites);
        const qText = state.search.trim().toLowerCase();

        return QUESTIONS.filter(item => {
          if (state.section !== 'all' && String(item.section) !== state.section) return false;
          if (state.filter === 'learned' && !learnedSet.has(item.id)) return false;
          if (state.filter === 'unlearned' && learnedSet.has(item.id)) return false;
          if (state.filter === 'favorites' && !favSet.has(item.id)) return false;
          if (state.filter === 'notes' && !(state.notes[item.id] && state.notes[item.id].trim())) return false;

          if (!qText) return true;
          const note = state.notes[item.id] || '';
          const haystack = (item.id + ' ' + item.title + ' ' + note + ' ' + item.html.replace(/<[^>]+>/g, ' ')).toLowerCase();
          return haystack.includes(qText);
        });
      }

      function renderQuestions() {
        if (!questionsContainerEl) return;
        const filtered = getFilteredQuestions();
        const learnedSet = new Set(state.learned);
        const favSet = new Set(state.favorites);
        const expandedSet = new Set(state.expanded);

        if (visibleCountTextEl) {
          visibleCountTextEl.textContent = `Показано вопросов: ${filtered.length} из ${QUESTIONS.length}`;
        }

        if (filtered.length === 0) {
          questionsContainerEl.innerHTML = '';
          if (emptyStateEl) emptyStateEl.classList.add('visible');
          return;
        }
        if (emptyStateEl) emptyStateEl.classList.remove('visible');

        questionsContainerEl.innerHTML = filtered.map(item => {
          const isLearned = learnedSet.has(item.id);
          const isFav = favSet.has(item.id);
          const isOpen = expandedSet.has(item.id);
          const noteVal = state.notes[item.id] || '';

          return `
            <article id="q-card-${item.id}" class="q-card ${isLearned ? 'is-learned' : ''} ${isOpen ? 'is-open' : ''}">
              <div class="q-header" data-toggle="${item.id}">
                <div class="q-header-left">
                  <div class="q-num">${item.id}</div>
                  <div class="q-title-wrap">
                    <div class="q-badges">
                      <span class="badge">${item.lecture}</span>
                      ${isLearned ? '<span class="badge badge-success">Выучено</span>' : ''}
                      ${noteVal.trim() ? '<span class="badge badge-note">📝 Заметка</span>' : ''}
                    </div>
                    <h3 class="q-title">${item.title}</h3>
                  </div>
                </div>
                <div class="q-actions">
                  <button class="icon-btn ${isFav ? 'fav-active' : ''}" data-fav="${item.id}" type="button" title="В избранное">${isFav ? '★' : '☆'}</button>
                  <button class="learn-btn ${isLearned ? 'active' : ''}" data-learn="${item.id}" type="button">${isLearned ? '✓ Выучено' : 'Выучено'}</button>
                  <span class="chevron">▼</span>
                </div>
              </div>
              <div class="q-body">
                ${item.html}
                <div class="note-area">
                  <div class="note-label">
                    <span>📝 Личная заметка к вопросу #${item.id}</span>
                  </div>
                  <textarea class="note-textarea" data-note="${item.id}" placeholder="Напишите свою шпаргалку или ассоциацию...">${escapeHtml(noteVal)}</textarea>
                </div>
              </div>
            </article>
          `;
        }).join('');
      }

      // =========================================================
      // 6. ОБРАБОТЧИКИ СОБЫТИЙ
      // =========================================================
      function openSidebar() {
        if (sidebarEl) sidebarEl.classList.add('open');
        if (sidebarBackdropEl) sidebarBackdropEl.classList.add('open');
      }
      function closeSidebar() {
        if (sidebarEl) sidebarEl.classList.remove('open');
        if (sidebarBackdropEl) sidebarBackdropEl.classList.remove('open');
      }

      if (burgerBtn) burgerBtn.addEventListener('click', openSidebar);
      if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebar);
      if (sidebarBackdropEl) sidebarBackdropEl.addEventListener('click', closeSidebar);

      if (sidebarNavEl) {
        sidebarNavEl.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-jump]');
          if (!btn) return;
          const id = Number(btn.dataset.jump);
          if (state.filter !== 'all' || state.section !== 'all' || state.search) {
            state.filter = 'all';
            state.section = 'all';
            state.search = '';
            if (sectionSelect) sectionSelect.value = 'all';
            if (searchInput) searchInput.value = '';
            if (searchClearBtn) searchClearBtn.classList.remove('visible');
            updateFilterPills();
          }
          if (!state.expanded.includes(id)) state.expanded.push(id);
          persistState(false);
          renderQuestions();
          closeSidebar();
          const card = document.getElementById(`q-card-${id}`);
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }

      if (questionsContainerEl) {
        questionsContainerEl.addEventListener('click', (e) => {
          const favBtn = e.target.closest('[data-fav]');
          if (favBtn) {
            e.stopPropagation();
            const id = Number(favBtn.dataset.fav);
            const idx = state.favorites.indexOf(id);
            if (idx >= 0) state.favorites.splice(idx, 1);
            else state.favorites.push(id);
            persistState(true);
            renderSidebar();
            renderQuestions();
            return;
          }

          const learnBtn = e.target.closest('[data-learn]');
          if (learnBtn) {
            e.stopPropagation();
            const id = Number(learnBtn.dataset.learn);
            const idx = state.learned.indexOf(id);
            if (idx >= 0) state.learned.splice(idx, 1);
            else state.learned.push(id);
            persistState(true);
            updateProgress();
            renderSidebar();
            renderQuestions();
            return;
          }

          const header = e.target.closest('[data-toggle]');
          if (header) {
            const id = Number(header.dataset.toggle);
            const idx = state.expanded.indexOf(id);
            if (idx >= 0) state.expanded.splice(idx, 1);
            else state.expanded.push(id);
            persistState(false);
            const card = document.getElementById(`q-card-${id}`);
            if (card) card.classList.toggle('is-open');
          }
        });

        let noteDebounce = null;
        questionsContainerEl.addEventListener('input', (e) => {
          const ta = e.target.closest('[data-note]');
          if (!ta) return;
          const id = Number(ta.dataset.note);
          const val = ta.value;
          clearTimeout(noteDebounce);
          noteDebounce = setTimeout(() => {
            if (val.trim().length > 0) state.notes[id] = val;
            else delete state.notes[id];
            persistState(true);
          }, 300);
        });
      }

      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          state.search = e.target.value;
          if (searchClearBtn) searchClearBtn.classList.toggle('visible', state.search.length > 0);
          persistState(false);
          renderQuestions();
        });
      }

      if (searchClearBtn) {
        searchClearBtn.addEventListener('click', () => {
          state.search = '';
          if (searchInput) searchInput.value = '';
          searchClearBtn.classList.remove('visible');
          persistState(false);
          renderQuestions();
        });
      }

      if (sectionSelect) {
        sectionSelect.addEventListener('change', (e) => {
          state.section = e.target.value;
          persistState(true);
          renderQuestions();
        });
      }

      if (filterPillsEl) {
        filterPillsEl.addEventListener('click', (e) => {
          const pill = e.target.closest('.pill');
          if (!pill) return;
          state.filter = pill.dataset.filter;
          updateFilterPills();
          persistState(true);
          renderQuestions();
        });
      }

      if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', () => {
          state.filter = 'all';
          state.section = 'all';
          state.search = '';
          if (sectionSelect) sectionSelect.value = 'all';
          if (searchInput) searchInput.value = '';
          if (searchClearBtn) searchClearBtn.classList.remove('visible');
          updateFilterPills();
          persistState(true);
          renderQuestions();
        });
      }

      if (expandAllBtn) {
        expandAllBtn.addEventListener('click', () => {
          state.expanded = QUESTIONS.map(q => q.id);
          persistState(false);
          renderQuestions();
        });
      }

      if (collapseAllBtn) {
        collapseAllBtn.addEventListener('click', () => {
          state.expanded = [];
          persistState(false);
          renderQuestions();
        });
      }

      if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
          state.theme = state.theme === 'dark' ? 'light' : 'dark';
          applyTheme();
          persistState(true);
        });
      }

      // Модальное окно сброса
      function openResetModal() {
        if (resetModalEl) resetModalEl.classList.add('open');
      }
      function closeResetModal() {
        if (resetModalEl) resetModalEl.classList.remove('open');
      }

      if (resetAllBtn) resetAllBtn.addEventListener('click', openResetModal);
      if (cancelResetBtn) cancelResetBtn.addEventListener('click', closeResetModal);
      if (resetModalEl) {
        resetModalEl.addEventListener('click', (e) => {
          if (e.target === resetModalEl) closeResetModal();
        });
      }

      if (confirmResetBtn) {
        confirmResetBtn.addEventListener('click', () => {
          safeRemoveStorage(STORAGE_KEY);
          state = getDefaultState();
          if (searchInput) searchInput.value = '';
          if (searchClearBtn) searchClearBtn.classList.remove('visible');
          if (sectionSelect) sectionSelect.value = 'all';
          applyTheme();
          updateFilterPills();
          updateProgress();
          renderSidebar();
          renderQuestions();
          closeResetModal();
          showToast('Все данные сброшены');
        });
      }

      // Первый рендер
      applyTheme();
      updateFilterPills();
      updateProgress();
      renderSidebar();
      renderQuestions();
    });