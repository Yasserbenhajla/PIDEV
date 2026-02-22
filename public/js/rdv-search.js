(() => {
  const config = document.getElementById('rdv-config');
  if (!config) return;

  const endpoint = config.dataset.endpoint;
  const showTpl = config.dataset.showUrlTemplate;
  const editTpl = config.dataset.editUrlTemplate;
  const acceptTpl = config.dataset.acceptUrlTemplate;
  const refuseTpl = config.dataset.refuseUrlTemplate;
  const deleteTpl = config.dataset.deleteUrlTemplate;
  const medecinId = config.dataset.medecinId || '';

  const searchInput = document.getElementById('rdv-search');
  const statutSelect = document.getElementById('rdv-statut');
  const sortSelect = document.getElementById('rdv-sort');
  const directionSelect = document.getElementById('rdv-direction');
  const typeSelect = document.getElementById('rdv-type');
  const tbody = document.getElementById('rdv-tbody');
  const pagination = document.getElementById('rdv-pagination');
  const sortButtons = document.querySelectorAll('.rdv-sort');

  const query = new URLSearchParams(window.location.search);

  const state = {
    q: query.get('q') ?? (searchInput ? searchInput.value : ''),
    statut: query.get('statut') ?? (statutSelect ? statutSelect.value : ''),
    sort: query.get('sort') || config.dataset.sort || 'dateRdv',
    direction: query.get('direction') || config.dataset.direction || 'desc',
    type: query.get('type') ?? (typeSelect ? typeSelect.value : ''),
    page: Math.max(1, parseInt(query.get('page') || config.dataset.page || '1', 10)),
    limit: Math.min(50, Math.max(5, parseInt(query.get('limit') || config.dataset.limit || '10', 10))),
  };

  function debounce(fn, delay) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function formatDateFr(isoDate) {
    if (!isoDate) return '-';
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function statusBadge(statut) {
    if (statut === 'EN_COURS') return '<span class="badge bg-warning text-dark">EN_COURS</span>';
    if (statut === 'ACCEPTE') return '<span class="badge bg-success">ACCEPTE</span>';
    if (statut === 'REFUSE') return '<span class="badge bg-danger">REFUSE</span>';
    return `<span class="badge bg-secondary">${escapeHtml(statut || '-')}</span>`;
  }

  function setInputsFromState() {
    if (searchInput) searchInput.value = state.q;
    if (statutSelect) statutSelect.value = state.statut;
    if (sortSelect) sortSelect.value = state.sort;
    if (directionSelect) directionSelect.value = state.direction;
    if (typeSelect) typeSelect.value = state.type;
  }

  function buildParams() {
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.statut) params.set('statut', state.statut);
    if (state.type) params.set('type', state.type);
    params.set('sort', state.sort);
    params.set('direction', state.direction);
    params.set('page', String(state.page));
    params.set('limit', String(state.limit));
    if (medecinId) params.set('medecin_id', medecinId);
    return params;
  }

  function updateSortIndicators() {
    const indicators = document.querySelectorAll('.rdv-sort-indicator');
    indicators.forEach((el) => {
      const key = el.dataset.for;
      if (key === state.sort) {
        el.textContent = state.direction === 'asc' ? '↑' : '↓';
      } else {
        el.textContent = '↕';
      }
    });
  }

  function renderRows(items) {
    if (!tbody) return;

    if (!items || items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">Aucun rendez-vous</td></tr>';
      return;
    }

    tbody.innerHTML = items.map((item) => {
      const showUrl = showTpl.replace('__id__', String(item.id));
      const editUrl = editTpl.replace('__id__', String(item.id));
      const acceptUrl = acceptTpl.replace('__id__', String(item.id));
      const refuseUrl = refuseTpl.replace('__id__', String(item.id));
      const deleteUrl = deleteTpl.replace('__id__', String(item.id));

      const actions = [
        `<a class="btn btn-sm btn-outline-primary" href="${showUrl}">Voir</a>`,
        `<a class="btn btn-sm btn-outline-secondary" href="${editUrl}">Edit</a>`,
      ];

      if (item.canAcceptOrReject) {
        actions.push(`
          <form class="d-inline" method="post" action="${acceptUrl}">
            <input type="hidden" name="_token" value="${escapeHtml(item.csrfActionToken || '')}">
            <button class="btn btn-sm btn-success" type="submit">Accepter</button>
          </form>
        `);
        actions.push(`
          <form class="d-inline" method="post" action="${refuseUrl}">
            <input type="hidden" name="_token" value="${escapeHtml(item.csrfActionToken || '')}">
            <button class="btn btn-sm btn-danger" type="submit">Refuser</button>
          </form>
        `);
      }

      actions.push(`
        <form class="d-inline" method="post" action="${deleteUrl}" onsubmit="return confirm('Confirmer la suppression de ce rendez-vous ?');">
          <input type="hidden" name="_token" value="${escapeHtml(item.csrfDeleteToken || '')}">
          <button class="btn btn-sm btn-dark" type="submit">Supprimer</button>
        </form>
      `);

      return `
        <tr>
          <td>${escapeHtml(item.id)}</td>
          <td>${escapeHtml(formatDateFr(item.date))}</td>
          <td>${escapeHtml(item.heure || '-')}</td>
          <td>${escapeHtml(item.patient || 'Inconnu')}</td>
          <td>${statusBadge(item.statut)}</td>
          <td>${actions.join(' ')}</td>
        </tr>
      `;
    }).join('');
  }

  function renderPagination(page, pages, total) {
    if (!pagination) return;
    if (!pages || pages <= 1) {
      pagination.innerHTML = `<div class="text-muted">Total: ${total}</div>`;
      return;
    }

    const controls = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(pages, page + 2);

    if (page > 1) {
      controls.push(`<button type="button" class="btn btn-sm btn-outline-secondary me-1" data-page="${page - 1}">Prec</button>`);
    }

    for (let i = start; i <= end; i += 1) {
      const active = i === page ? 'btn-primary' : 'btn-outline-primary';
      controls.push(`<button type="button" class="btn btn-sm ${active} me-1" data-page="${i}">${i}</button>`);
    }

    if (page < pages) {
      controls.push(`<button type="button" class="btn btn-sm btn-outline-secondary" data-page="${page + 1}">Suiv</button>`);
    }

    pagination.innerHTML = `
      <div class="d-flex align-items-center flex-wrap gap-1">
        ${controls.join('')}
        <span class="ms-2 text-muted">Total: ${total}</span>
      </div>
    `;

    pagination.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.page = parseInt(btn.dataset.page, 10);
        fetchData();
      });
    });
  }

  async function fetchData() {
    const params = buildParams();
    try {
      const response = await fetch(`${endpoint}?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const payload = await response.json();
      renderRows(payload.items || []);
      renderPagination(payload.page || 1, payload.pages || 1, payload.total || 0);
      updateSortIndicators();
      history.replaceState(null, '', `?${params.toString()}`);
    } catch (e) {
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="6">Erreur de chargement</td></tr>';
      }
    }
  }

  const debouncedInput = debounce(() => {
    state.page = 1;
    fetchData();
  }, 300);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.q = e.target.value.trim();
      debouncedInput();
    });
  }

  if (statutSelect) {
    statutSelect.addEventListener('change', (e) => {
      state.statut = e.target.value;
      state.page = 1;
      fetchData();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sort = e.target.value;
      state.page = 1;
      fetchData();
    });
  }

  if (directionSelect) {
    directionSelect.addEventListener('change', (e) => {
      state.direction = e.target.value;
      state.page = 1;
      fetchData();
    });
  }

  if (typeSelect) {
    typeSelect.addEventListener('change', (e) => {
      state.type = e.target.value;
      state.page = 1;
      fetchData();
    });
  }

  sortButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSort = btn.dataset.sort;
      if (!nextSort) return;

      if (state.sort === nextSort) {
        state.direction = state.direction === 'asc' ? 'desc' : 'asc';
      } else {
        state.sort = nextSort;
        state.direction = 'asc';
      }

      if (sortSelect) sortSelect.value = state.sort;
      if (directionSelect) directionSelect.value = state.direction;
      state.page = 1;
      fetchData();
    });
  });

  setInputsFromState();
  updateSortIndicators();
})();
