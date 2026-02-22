(() => {
  const config = document.getElementById('rdv-config');
  if (!config) return;

  const endpoint = config.dataset.calendarEndpoint;
  if (!endpoint) return;

  const doctorId = parseInt(config.dataset.medecinId || '1', 10) || 1;

  const fromInput = document.getElementById('calendar-from');
  const toInput = document.getElementById('calendar-to');
  const viewInput = document.getElementById('calendar-view');
  const refreshBtn = document.getElementById('calendar-refresh');
  const grid = document.getElementById('doctor-calendar-grid');
  const summary = document.getElementById('doctor-calendar-day-summary');
  const slotsContainer = document.getElementById('doctor-calendar-slots');

  if (!fromInput || !toInput || !viewInput || !refreshBtn || !grid || !summary || !slotsContainer) return;

  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const toIsoDate = (d) => d.toISOString().slice(0, 10);
  fromInput.value = toIsoDate(firstDay);
  toInput.value = toIsoDate(lastDay);

  let selectedDate = null;
  let days = [];

  const dayStateLabel = (day) => {
    if (!day || !day.summary) return 'UNAVAILABLE';
    if ((day.summary.busy || 0) > 0) return 'BUSY';
    if ((day.summary.available || 0) > 0) return 'AVAILABLE';
    return 'UNAVAILABLE';
  };

  const escapeHtml = (value) =>
    String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');

  function renderDayDetails(date) {
    const day = days.find((item) => item.date === date);
    if (!day) {
      summary.textContent = 'Selectionnez un jour.';
      slotsContainer.innerHTML = '';
      return;
    }

    const s = day.summary || {};
    summary.textContent =
      `${date} | Disponible: ${s.available || 0} | Occupe: ${s.busy || 0} | Non disponible: ${s.unavailable || 0} | Pending: ${s.pending || 0}`;

    if (!day.slots || day.slots.length === 0) {
      slotsContainer.innerHTML = '<div class="text-muted">Aucun creneau sur cette journee.</div>';
      return;
    }

    slotsContainer.innerHTML = day.slots
      .map((slot) => {
        const pendingText = slot.pendingCount > 0 ? ` | pending: ${slot.pendingCount}` : '';
        return `
          <div class="calendar-slot-item">
            <strong>${escapeHtml(slot.start)} - ${escapeHtml(slot.end)}</strong>
            <span class="calendar-state-badge ${escapeHtml(slot.state)}">${escapeHtml(slot.state)}</span>
            <span class="text-muted">${escapeHtml(slot.reason || '')}${pendingText}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderGrid() {
    if (!days.length) {
      grid.innerHTML = '<div class="text-muted">Aucune donnee calendrier.</div>';
      return;
    }

    grid.innerHTML = days
      .map((day) => {
        const state = dayStateLabel(day);
        const activeClass = day.date === selectedDate ? 'is-selected' : '';
        return `
          <button type="button" class="calendar-cell ${activeClass}" data-date="${escapeHtml(day.date)}">
            <div class="calendar-day-number">${escapeHtml(day.date.slice(-2))}</div>
            <span class="calendar-state-badge ${escapeHtml(state)}">${escapeHtml(state)}</span>
            <div class="small text-muted">
              A:${day.summary?.available || 0} | B:${day.summary?.busy || 0}
            </div>
          </button>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-date]').forEach((button) => {
      button.addEventListener('click', () => {
        selectedDate = button.dataset.date;
        renderGrid();
        renderDayDetails(selectedDate);
      });
    });
  }

  async function fetchCalendar() {
    const params = new URLSearchParams({
      doctorId: String(doctorId),
      from: fromInput.value,
      to: toInput.value,
      view: viewInput.value,
    });

    try {
      const response = await fetch(`${endpoint}?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const payload = await response.json();
      if (!response.ok || payload?.success === false) {
        throw new Error(payload?.message || `HTTP ${response.status}`);
      }

      days = payload?.data?.days || [];
      selectedDate = days[0]?.date || null;
      renderGrid();
      renderDayDetails(selectedDate);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur de chargement du calendrier.';
      grid.innerHTML = `<div class="text-danger">${escapeHtml(message)}</div>`;
      summary.textContent = 'Le calendrier est indisponible.';
      slotsContainer.innerHTML = '';
    }
  }

  refreshBtn.addEventListener('click', fetchCalendar);
  viewInput.addEventListener('change', fetchCalendar);
  fromInput.addEventListener('change', fetchCalendar);
  toInput.addEventListener('change', fetchCalendar);

  fetchCalendar();
})();
