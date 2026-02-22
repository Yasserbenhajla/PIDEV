(function () {
    const configEl = document.getElementById('stats-dashboard-config');
    if (!configEl) {
        return;
    }

    const mainEndpoint = configEl.dataset.mainEndpoint;
    const monthlyEndpoint = configEl.dataset.monthlyEndpoint;
    const pdfEndpoint = configEl.dataset.pdfEndpoint;

    const form = document.getElementById('stats-filter-form');
    const medecinIdInput = document.getElementById('stats-medecin-id');
    const fromInput = document.getElementById('stats-from');
    const toInput = document.getElementById('stats-to');
    const yearInput = document.getElementById('stats-year');
    const exportPdfBtn = document.getElementById('stats-export-pdf-btn');
    const errorBox = document.getElementById('stats-error');

    const kpiTotal = document.getElementById('kpi-total');
    const kpiCancelRate = document.getElementById('kpi-cancel-rate');
    const kpiConfirmRate = document.getElementById('kpi-confirm-rate');
    const kpiAveragePerDay = document.getElementById('kpi-average-per-day');
    const statsMeta = document.getElementById('stats-meta');
    const busiestDay = document.getElementById('stats-busiest-day');
    const leastDay = document.getElementById('stats-least-day');
    const topTypesList = document.getElementById('top-types-list');

    const charts = {};
    const palette = {
        blue: '#2563eb',
        cyan: '#0891b2',
        amber: '#f59e0b',
        emerald: '#10b981',
        rose: '#f43f5e',
        slate: '#64748b'
    };

    function formatNumber(value) {
        return new Intl.NumberFormat('fr-FR').format(value ?? 0);
    }

    function showError(message) {
        errorBox.textContent = message;
        errorBox.classList.remove('d-none');
    }

    function hideError() {
        errorBox.classList.add('d-none');
        errorBox.textContent = '';
    }

    function resetDashboard() {
        kpiTotal.textContent = '0';
        kpiCancelRate.textContent = '0%';
        kpiConfirmRate.textContent = '0%';
        kpiAveragePerDay.textContent = '0';
        statsMeta.textContent = 'Aucune periode chargee.';
        busiestDay.textContent = '-';
        leastDay.textContent = '-';
        topTypesList.innerHTML = '<li><span>Aucune donnee</span><span>-</span></li>';
    }

    function upsertChart(canvasId, type, data, options) {
        const canvas = document.getElementById(canvasId);
        if (!canvas || !window.Chart) {
            return;
        }

        if (charts[canvasId]) {
            charts[canvasId].destroy();
        }

        charts[canvasId] = new window.Chart(canvas, {
            type: type,
            data: data,
            options: options || {},
        });
    }

    function decorateSingleDataset(chartData, color, fill) {
        if (!chartData || !Array.isArray(chartData.datasets) || chartData.datasets.length === 0) {
            return chartData;
        }

        const dataset = chartData.datasets[0];
        dataset.borderColor = color;
        dataset.backgroundColor = fill ? color + '33' : color;
        dataset.pointBackgroundColor = color;
        dataset.pointRadius = 4;
        dataset.pointHoverRadius = 5;
        dataset.borderWidth = 2;
        dataset.tension = 0.3;
        dataset.fill = !!fill;

        return chartData;
    }

    function commonCartesianOptions() {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, position: 'top' }
            },
            scales: {
                y: { beginAtZero: true, ticks: { precision: 0 } },
                x: { ticks: { autoSkip: true, maxTicksLimit: 8, maxRotation: 0 } }
            }
        };
    }

    function buildMainQuery() {
        const query = new URLSearchParams();
        query.set('medecinId', String(medecinIdInput.value || ''));
        query.set('from', String(fromInput.value || ''));
        query.set('to', String(toInput.value || ''));

        return query.toString();
    }

    function buildMonthlyQuery() {
        const query = new URLSearchParams();
        query.set('medecinId', String(medecinIdInput.value || ''));
        query.set('year', String(yearInput.value || ''));

        return query.toString();
    }

    function buildPdfQuery() {
        const query = new URLSearchParams();
        query.set('medecinId', String(medecinIdInput.value || ''));
        query.set('from', String(fromInput.value || ''));
        query.set('to', String(toInput.value || ''));

        return query.toString();
    }

    function refreshPdfLink() {
        if (!exportPdfBtn) {
            return;
        }

        exportPdfBtn.setAttribute('href', pdfEndpoint + '?' + buildPdfQuery());
    }

    function ensureApiSuccess(payload) {
        if (!payload || payload.success !== true || !payload.data) {
            throw new Error(payload && payload.message ? payload.message : 'Reponse API invalide.');
        }
    }

    function renderTopTypes(topTypes) {
        if (!Array.isArray(topTypes) || topTypes.length === 0) {
            topTypesList.innerHTML = '<li><span>Aucune donnee</span><span>-</span></li>';
            return;
        }

        topTypesList.innerHTML = topTypes
            .map((item, index) => {
                const rank = index + 1;
                const typeId = item.typeRendezVousId ?? '?';
                const count = formatNumber(item.count ?? 0);
                return '<li><span>#' + rank + ' Type ' + typeId + '</span><span>' + count + '</span></li>';
            })
            .join('');
    }

    function renderMainStats(mainData) {
        const kpi = mainData.kpi || {};
        const meta = mainData.meta || {};
        const extremes = mainData.extremes || {};

        kpiTotal.textContent = formatNumber(kpi.totalRendezVous ?? 0);
        kpiCancelRate.textContent = String(kpi.tauxAnnulation ?? 0) + '%';
        kpiConfirmRate.textContent = String(kpi.tauxConfirmation ?? 0) + '%';
        kpiAveragePerDay.textContent = String(kpi.moyenneParJour ?? 0);

        const from = meta.from || '-';
        const to = meta.to || '-';
        const days = meta.days || 0;
        const medecinId = meta.medecinId || '-';
        statsMeta.textContent = 'Medecin ' + medecinId + ' | Periode: ' + from + ' -> ' + to + ' (' + days + ' jours)';

        busiestDay.textContent = extremes.jourPlusCharge
            ? (extremes.jourPlusCharge.date + ' (' + extremes.jourPlusCharge.count + ')')
            : '-';
        leastDay.textContent = extremes.jourMoinsCharge
            ? (extremes.jourMoinsCharge.date + ' (' + extremes.jourMoinsCharge.count + ')')
            : '-';

        renderTopTypes(mainData.topTypes || []);

        const byDay = decorateSingleDataset(mainData.byDay || { labels: [], datasets: [] }, palette.blue, true);
        upsertChart('chart-by-day', 'line', byDay, commonCartesianOptions());

        const byStatus = mainData.byStatus || { labels: [], datasets: [] };
        if (Array.isArray(byStatus.datasets) && byStatus.datasets[0]) {
            byStatus.datasets[0].backgroundColor = [palette.blue, palette.rose, palette.amber, palette.emerald, palette.slate];
            byStatus.datasets[0].borderWidth = 0;
        }
        upsertChart('chart-by-status', 'doughnut', byStatus, {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } }
        });

        const byType = decorateSingleDataset(mainData.byType || { labels: [], datasets: [] }, palette.cyan, false);
        if (Array.isArray(byType.datasets) && byType.datasets[0]) {
            byType.datasets[0].borderRadius = 8;
        }
        upsertChart('chart-by-type', 'bar', byType, commonCartesianOptions());

        const topHours = decorateSingleDataset(mainData.topHours || { labels: [], datasets: [] }, palette.amber, false);
        if (Array.isArray(topHours.datasets) && topHours.datasets[0]) {
            topHours.datasets[0].borderRadius = 8;
        }
        upsertChart('chart-top-hours', 'bar', topHours, commonCartesianOptions());
    }

    function renderMonthlyStats(monthlyData) {
        const byMonth = decorateSingleDataset(monthlyData.byMonth || { labels: [], datasets: [] }, palette.emerald, true);
        upsertChart('chart-by-month', 'line', byMonth, commonCartesianOptions());
    }

    async function fetchJson(url) {
        const response = await fetch(url, {
            headers: {
                Accept: 'application/json',
            },
        });

        let payload = null;
        try {
            payload = await response.json();
        } catch (e) {
            throw new Error('Reponse non JSON depuis ' + url);
        }

        if (!response.ok) {
            const message = payload && payload.message ? payload.message : 'Erreur HTTP ' + response.status;
            throw new Error(message);
        }

        return payload;
    }

    async function loadDashboard() {
        hideError();
        resetDashboard();

        const mainUrl = mainEndpoint + '?' + buildMainQuery();
        const monthlyUrl = monthlyEndpoint + '?' + buildMonthlyQuery();

        try {
            const results = await Promise.all([fetchJson(mainUrl), fetchJson(monthlyUrl)]);
            const mainPayload = results[0];
            const monthlyPayload = results[1];
            ensureApiSuccess(mainPayload);
            ensureApiSuccess(monthlyPayload);
            renderMainStats(mainPayload.data);
            renderMonthlyStats(monthlyPayload.data);
        } catch (error) {
            showError(error instanceof Error ? error.message : 'Erreur inconnue.');
        }
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        refreshPdfLink();
        loadDashboard();
    });

    medecinIdInput.addEventListener('input', refreshPdfLink);
    fromInput.addEventListener('change', refreshPdfLink);
    toInput.addEventListener('change', refreshPdfLink);

    medecinIdInput.value = configEl.dataset.defaultMedecinId || medecinIdInput.value;
    fromInput.value = configEl.dataset.defaultFrom || fromInput.value;
    toInput.value = configEl.dataset.defaultTo || toInput.value;
    yearInput.value = configEl.dataset.defaultYear || yearInput.value;
    refreshPdfLink();

    loadDashboard();
})();
