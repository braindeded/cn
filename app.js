document.addEventListener('DOMContentLoaded', () => {
      // ============================================================
      // 0. КОНФИГУРАЦИЯ PDF-ЛЕКЦИЙ (папка lectures/)
      // ============================================================
      const LECTURES_DIR = 'lectures';

      const LECTURE_FILES = {
        l1: 'Лекция 1. Введение в КС. Классификация и модели КС.pdf',
        l2: 'Лекция 2. Физический уровень и стандарты в КС.pdf',
        l3: 'Лекция 3-5. Канальный уровень.pdf',
        l6: 'Лекция 6-7. Сетевой уровень.pdf',
        l8: 'Лекция 8-11. Маршрутизация. Протоколы динамической маршрутизации.pdf',
        l12: 'Лекция 12. Транспортный уровень.pdf',
        l13: 'Лекция 13-14. Прикладной уровень.pdf'
      };

      const LECTURE_LABELS = {
        l1: 'Лекция 1',
        l2: 'Лекция 2',
        l3: 'Лекция 3–5',
        l6: 'Лекция 6–7',
        l8: 'Лекция 8–11',
        l12: 'Лекция 12',
        l13: 'Лекция 13–14'
      };

      // ============================================================
      // 1. РАЗДЕЛЫ (SECTIONS) И ВСЕ 51 ВОПРОС (QUESTIONS)
      // ============================================================
      const SECTIONS = [
        { id: '1', title: '1. Введение, модели OSI и TCP/IP', lecture: 'Лекция 1', range: '1–4' },
        { id: '2', title: '2. Физический уровень и стандарты', lecture: 'Лекция 2', range: '5–10' },
        { id: '3', title: '3. Канальный уровень', lecture: 'Лекции 3–5', range: '11–19' },
        { id: '4', title: '4. Сетевой уровень и IP', lecture: 'Лекции 6–7', range: '20–25' },
        { id: '5', title: '5. Маршрутизация, RIP, OSPF, BGP', lecture: 'Лекции 8–11', range: '26–35' },
        { id: '6', title: '6. Транспортный уровень', lecture: 'Лекция 12', range: '36–41' },
        { id: '7', title: '7. Прикладной уровень', lecture: 'Лекции 13–14', range: '42–51' }
      ];

      const QUESTIONS = window.QUESTIONS;

      // ============================================================
      // 2. СОСТОЯНИЕ И LOCALSTORAGE (ключ cn_exam_guide_state_v2)
      // ============================================================
      const STORAGE_KEY = 'cn_exam_guide_state_v2';

      function getDefaultState() {
        return {
          learned: [],
          favorites: [],
          notes: {},
          openIds: [1],
          theme: 'light',
          section: 'all',
          filter: 'all',
          search: ''
        };
      }

      function loadState() {
        const def = getDefaultState();
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) return def;
          const parsed = JSON.parse(raw);
          return {
            learned: Array.isArray(parsed.learned) ? parsed.learned : [],
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
            openIds: Array.isArray(parsed.openIds) ? parsed.openIds : [1],
            theme: parsed.theme === 'dark' ? 'dark' : 'light',
            section: typeof parsed.section === 'string' ? parsed.section : 'all',
            filter: typeof parsed.filter === 'string' ? parsed.filter : 'all',
            search: typeof parsed.search === 'string' ? parsed.search : ''
          };
        } catch (e) {
          return def;
        }
      }

      let state = loadState();

      function saveState() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
          // Игнорируем ограничения localStorage
        }
      }

      // ============================================================
      // 3. DOM-ЭЛЕМЕНТЫ
      // ============================================================
      const el = {
        themeBtn: document.getElementById('theme-toggle-btn'),
        menuOpenBtn: document.getElementById('menu-open-btn'),
        menuCloseBtn: document.getElementById('menu-close-btn'),
        sidebar: document.getElementById('sidebar'),
        sidebarOverlay: document.getElementById('sidebar-overlay'),
        progressLabel: document.getElementById('progress-label'),
        progressFill: document.getElementById('progress-fill'),
        sectionNav: document.getElementById('section-nav'),
        searchInput: document.getElementById('search-input'),
        searchClearBtn: document.getElementById('search-clear-btn'),
        sectionSelect: document.getElementById('section-select'),
        filterPills: document.getElementById('filter-pills'),
        expandAllBtn: document.getElementById('expand-all-btn'),
        collapseAllBtn: document.getElementById('collapse-all-btn'),
        visibleCount: document.getElementById('visible-count'),
        learnedInline: document.getElementById('learned-inline'),
        favInline: document.getElementById('fav-inline'),
        notesInline: document.getElementById('notes-inline'),
        cardsList: document.getElementById('cards-list'),
        emptyState: document.getElementById('empty-state'),
        clearFiltersBtn: document.getElementById('clear-filters-btn'),
        resetOpenBtn: document.getElementById('reset-open-btn'),
        resetModal: document.getElementById('reset-modal'),
        resetCancelBtn: document.getElementById('reset-cancel-btn'),
        resetConfirmBtn: document.getElementById('reset-confirm-btn'),
        toast: document.getElementById('toast')
      };

      // Компактные действия находятся в верхней панели, как на основной
      // рабочей разметке конспекта.
      const bulkActions = el.expandAllBtn?.closest('.bulk-actions');
      const topbarRight = document.querySelector('.topbar-right');
      if (bulkActions && topbarRight) topbarRight.prepend(bulkActions);

      // ============================================================
      // 4. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
      // ============================================================
      let toastTimer = null;
      function showToast(msg) {
        if (!el.toast) return;
        el.toast.textContent = msg;
        el.toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2600);
      }

      function escapeHtml(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      }

      function buildPdfLinksHtml(refs) {
        if (!Array.isArray(refs) || refs.length === 0) return '';
        const links = refs.map(ref => {
          const fileName = LECTURE_FILES[ref.lec];
          if (!fileName) return '';
          const url = `${LECTURES_DIR}/${encodeURIComponent(fileName)}#page=${ref.page}`;
          const lecLabel = LECTURE_LABELS[ref.lec] || ref.lec;
          const text = `📄 ${lecLabel}, ${ref.note || ('стр. ' + ref.page)}`;
          const tooltip = `Открыть «${fileName}» (стр. ${ref.page})`;
          return `<a class="pdf-link" href="${url}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(tooltip)}" onclick="event.stopPropagation()">${escapeHtml(text)}</a>`;
        }).join('');
        return links ? `<div class="pdf-refs">${links}</div>` : '';
      }

      function applyTheme() {
        const isDark = state.theme === 'dark';
        document.documentElement.classList.toggle('dark', isDark);
        if (el.themeBtn) el.themeBtn.textContent = isDark ? '☀️' : '🌙';
      }

      function closeSidebar() {
        el.sidebar?.classList.remove('open');
        el.sidebarOverlay?.classList.remove('open');
      }

      function initSectionSelect() {
        if (!el.sectionSelect) return;
        el.sectionSelect.innerHTML = '<option value="all">Все разделы (1–51)</option>' +
          SECTIONS.map(s => `<option value="${s.id}">${s.title} (${s.range})</option>`).join('');
        el.sectionSelect.value = state.section;
      }

      // ============================================================
      // 5. РЕНДЕРИНГ
      // ============================================================
      function updateStats() {
        const total = QUESTIONS.length;
        const learnedCount = state.learned.length;
        const pct = Math.round((learnedCount / total) * 100);
        const notesCount = Object.values(state.notes).filter(v => v && v.trim()).length;

        if (el.progressLabel) el.progressLabel.textContent = `${learnedCount} / ${total} (${pct}%)`;
        if (el.progressFill) el.progressFill.style.width = `${pct}%`;
        if (el.learnedInline) el.learnedInline.textContent = learnedCount;
        if (el.favInline) el.favInline.textContent = state.favorites.length;
        if (el.notesInline) el.notesInline.textContent = notesCount;
      }

      function renderSidebar() {
        if (!el.sectionNav) return;
        let html = `
          <button class="nav-all ${state.section === 'all' ? 'active' : ''}" data-section="all">
            <span>Все вопросы</span>
            <span>${QUESTIONS.length}</span>
          </button>
        `;
        html += SECTIONS.map(sec => {
          const secQs = QUESTIONS.filter(q => q.section === sec.id);
          const secLearned = secQs.filter(q => state.learned.includes(q.id)).length;
          const questionsHtml = secQs.map(q => `
            <button class="question-nav-item ${state.section === sec.id ? 'section-visible' : ''}" data-question="${q.id}" title="${escapeHtml(q.title)}">
              <span class="question-nav-num">${String(q.id).padStart(2, '0')}</span>
              <span class="question-nav-title">${escapeHtml(q.title)}</span>
            </button>
          `).join('');
          return `
            <div class="nav-section">
              <button class="nav-section-title ${state.section === sec.id ? 'active' : ''}" data-section="${sec.id}">
                <span>${escapeHtml(sec.title)} (${sec.range})</span>
                <span class="sec-count">${secLearned}/${secQs.length}</span>
              </button>
              <div class="question-nav-list">${questionsHtml}</div>
            </div>
          `;
        }).join('');
        el.sectionNav.innerHTML = html;
      }

      function updateFilterUI() {
        if (el.sectionSelect) el.sectionSelect.value = state.section;
        if (el.searchInput && el.searchInput.value !== state.search) {
          el.searchInput.value = state.search;
        }
        el.searchClearBtn?.classList.toggle('visible', state.search.length > 0);
        el.filterPills?.querySelectorAll('.pill').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.filter === state.filter);
        });
      }

      function getFilteredQuestions() {
        const q = state.search.trim().toLowerCase();
        return QUESTIONS.filter(item => {
          if (state.section !== 'all' && item.section !== state.section) return false;
          const isLearned = state.learned.includes(item.id);
          const isFav = state.favorites.includes(item.id);
          const noteText = (state.notes[item.id] || '').trim();

          if (state.filter === 'learned' && !isLearned) return false;
          if (state.filter === 'unlearned' && isLearned) return false;
          if (state.filter === 'favorites' && !isFav) return false;
          if (state.filter === 'notes' && !noteText) return false;

          if (!q) return true;
          const haystack = `${item.id} ${item.title} ${item.lecture} ${noteText} ${item.html.replace(/<[^>]+>/g, ' ')}`.toLowerCase();
          return haystack.includes(q);
        });
      }

      function renderCards() {
        if (!el.cardsList) return;
        const list = getFilteredQuestions();
        if (el.visibleCount) el.visibleCount.textContent = list.length;

        if (list.length === 0) {
          el.cardsList.innerHTML = '';
          el.emptyState?.classList.add('visible');
          return;
        }
        el.emptyState?.classList.remove('visible');

        el.cardsList.innerHTML = list.map(item => {
          const isLearned = state.learned.includes(item.id);
          const isFav = state.favorites.includes(item.id);
          const isOpen = state.openIds.includes(item.id);
          const noteText = state.notes[item.id] || '';
          const hasNote = noteText.trim().length > 0;

          return `
            <article class="q-card ${isLearned ? 'learned' : ''} ${isOpen ? 'open' : ''}" data-id="${item.id}">
              <div class="q-header" data-action="toggle" data-id="${item.id}">
                <div class="q-head-left">
                  <div class="q-num">${item.id}</div>
                  <div>
                    <div class="q-badges">
                      <span class="badge">${item.lecture}</span>
                      ${isLearned ? '<span class="badge badge-ok">✓ Выучено</span>' : ''}
                      ${hasNote ? '<span class="badge badge-note">📝 Заметка</span>' : ''}
                    </div>
                    <h3 class="q-title">${item.title}</h3>
                    ${buildPdfLinksHtml(item.refs)}
                  </div>
                </div>
                <div class="q-actions">
                  <button class="fav-btn ${isFav ? 'active' : ''}" data-action="fav" data-id="${item.id}" title="${isFav ? 'Убрать из избранного' : 'В избранное'}">${isFav ? '★' : '☆'}</button>
                  <button class="learn-btn ${isLearned ? 'active' : ''}" data-action="learn" data-id="${item.id}">${isLearned ? '✓ Выучено' : 'Выучить'}</button>
                  <span class="chevron">▼</span>
                </div>
              </div>
              <div class="q-body">
                ${item.html}
                <div class="note-area">
                  <div class="note-header">
                    <span>📝 Личная заметка к вопросу #${item.id}</span>
                    <span class="note-saved" id="note-saved-${item.id}">✓ Сохранено</span>
                  </div>
                  <textarea class="note-input" data-note-id="${item.id}" placeholder="Запишите свою шпаргалку или ассоциацию...">${escapeHtml(noteText)}</textarea>
                </div>
              </div>
            </article>
          `;
        }).join('');
      }

      function renderAll() {
        applyTheme();
        updateStats();
        renderSidebar();
        updateFilterUI();
        renderCards();
      }

      // ============================================================
      // 6. ОБРАБОТЧИКИ СОБЫТИЙ
      // ============================================================
      el.themeBtn?.addEventListener('click', () => {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        saveState();
        applyTheme();
      });

      el.menuOpenBtn?.addEventListener('click', () => {
        el.sidebar?.classList.add('open');
        el.sidebarOverlay?.classList.add('open');
      });
      el.menuCloseBtn?.addEventListener('click', closeSidebar);
      el.sidebarOverlay?.addEventListener('click', closeSidebar);

      el.sectionNav?.addEventListener('click', (e) => {
        const questionBtn = e.target.closest('[data-question]');
        if (questionBtn) {
          const id = Number(questionBtn.dataset.question);
          state.search = '';
          state.section = 'all';
          state.filter = 'all';
          if (!state.openIds.includes(id)) state.openIds.push(id);
          saveState();
          updateFilterUI();
          renderSidebar();
          renderCards();
          closeSidebar();
          requestAnimationFrame(() => {
            document.getElementById(`q-card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
          return;
        }

        const sectionBtn = e.target.closest('[data-section]');
        if (!sectionBtn) return;
        state.section = sectionBtn.dataset.section || 'all';
        saveState();
        renderSidebar();
        updateFilterUI();
        renderCards();
        closeSidebar();
      });

      el.sectionSelect?.addEventListener('change', (e) => {
        state.section = e.target.value;
        saveState();
        renderSidebar();
        renderCards();
      });

      el.searchInput?.addEventListener('input', (e) => {
        state.search = e.target.value;
        saveState();
        updateFilterUI();
        renderCards();
      });

      el.searchClearBtn?.addEventListener('click', () => {
        state.search = '';
        saveState();
        updateFilterUI();
        renderCards();
        el.searchInput?.focus();
      });

      el.filterPills?.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        state.filter = pill.dataset.filter || 'all';
        saveState();
        updateFilterUI();
        renderCards();
      });

      el.expandAllBtn?.addEventListener('click', () => {
        const visibleIds = getFilteredQuestions().map(q => q.id);
        state.openIds = Array.from(new Set([...state.openIds, ...visibleIds]));
        saveState();
        renderCards();
      });

      el.collapseAllBtn?.addEventListener('click', () => {
        state.openIds = [];
        saveState();
        renderCards();
      });

      el.clearFiltersBtn?.addEventListener('click', () => {
        state.search = '';
        state.section = 'all';
        state.filter = 'all';
        saveState();
        renderAll();
      });

      // Делегирование кликов по карточкам
      el.cardsList?.addEventListener('click', (e) => {
        if (e.target.closest('.pdf-link')) return;
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        const action = actionEl.dataset.action;
        const id = Number(actionEl.dataset.id);
        if (!id) return;

        if (action === 'fav') {
          e.stopPropagation();
          if (state.favorites.includes(id)) {
            state.favorites = state.favorites.filter(x => x !== id);
          } else {
            state.favorites.push(id);
          }
          saveState();
          updateStats();
          renderCards();
        } else if (action === 'learn') {
          e.stopPropagation();
          if (state.learned.includes(id)) {
            state.learned = state.learned.filter(x => x !== id);
          } else {
            state.learned.push(id);
          }
          saveState();
          updateStats();
          renderSidebar();
          renderCards();
        } else if (action === 'toggle') {
          if (state.openIds.includes(id)) {
            state.openIds = state.openIds.filter(x => x !== id);
          } else {
            state.openIds.push(id);
          }
          saveState();
          renderCards();
        }
      });

      // Сохранение личных заметок при вводе
      const noteTimers = {};
      el.cardsList?.addEventListener('input', (e) => {
        const ta = e.target.closest('.note-input');
        if (!ta) return;
        const id = Number(ta.dataset.noteId);
        if (!id) return;
        const val = ta.value;
        if (val.trim()) {
          state.notes[id] = val;
        } else {
          delete state.notes[id];
        }
        saveState();
        updateStats();

        const badge = document.getElementById(`note-saved-${id}`);
        if (badge) {
          badge.classList.add('show');
          clearTimeout(noteTimers[id]);
          noteTimers[id] = setTimeout(() => badge.classList.remove('show'), 1400);
        }
      });

      // Модальное окно сброса
      function openResetModal() { el.resetModal?.classList.add('open'); }
      function closeResetModal() { el.resetModal?.classList.remove('open'); }

      el.resetOpenBtn?.addEventListener('click', openResetModal);
      el.resetCancelBtn?.addEventListener('click', closeResetModal);
      el.resetModal?.addEventListener('click', (e) => {
        if (e.target === el.resetModal) closeResetModal();
      });

      el.resetConfirmBtn?.addEventListener('click', () => {
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        state = getDefaultState();
        closeResetModal();
        renderAll();
        showToast('🗑️ Все данные и прогресс сброшены');
      });

      // Старт
      initSectionSelect();
      renderAll();
    });
