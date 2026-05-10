// Global state
const APP = {
    motorData: null,
    absorberData: null,
    testProfileData: null,
    currentSimulation: null,
    charts: {}
};

// ── Utilities ──────────────────────────────────────────────────────────────

function getCsrfToken() {
    const match = document.cookie.match(/csrftoken=([^;]+)/);
    return match ? match[1] : '';
}

async function apiCall(method, endpoint, data = null) {
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCsrfToken() }
    };
    if (data) opts.body = JSON.stringify(data);
    const resp = await fetch(`/api${endpoint}`, opts);
    if (!resp.ok) {
        const err = await resp.json();
        throw new Error(JSON.stringify(err));
    }
    return resp.json();
}

function keToSI(value, unit) {
    if (unit === 'krpm') return value * 60 / (2000 * Math.PI);
    return value;
}

// Thin out an array to at most n points for chart rendering
function downsample(arr, n = 600) {
    if (arr.length <= n) return arr;
    const step = Math.floor(arr.length / n);
    return arr.filter((_, i) => i % step === 0);
}

// ── Library helpers ────────────────────────────────────────────────────────

async function fetchLibrary(endpoint, selectId) {
    try {
        const data = await apiCall('GET', endpoint);
        const items = data.results ?? data;
        const select = document.getElementById(selectId);
        items.forEach(item => appendLibraryOption(select, item.id, item.name));
        return items;
    } catch (_) { return []; }
}

function appendLibraryOption(select, id, name) {
    if (select.querySelector(`option[value="${id}"]`)) return;
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = name;
    select.appendChild(opt);
}

// ── Segment table ─────────────────────────────────────────────────────────

function addSegment(t = '', tau = '', omega = '') {
    const tbody = document.getElementById('segmentRows');
    const tr = document.createElement('tr');
    tr.innerHTML =
        `<td><input class="seg-input seg-t"     type="number" step="0.1" min="0" value="${t}"></td>` +
        `<td><input class="seg-input seg-tau"   type="number" step="0.1"         value="${tau}"></td>` +
        `<td><input class="seg-input seg-omega" type="number" step="0.1" min="0" value="${omega}"></td>` +
        `<td><button class="seg-del" type="button" onclick="removeSegment(this)">×</button></td>`;
    tbody.appendChild(tr);
    tr.querySelectorAll('input').forEach(inp => inp.addEventListener('input', markProfileDirty));
}

function removeSegment(btn) {
    if (document.getElementById('segmentRows').querySelectorAll('tr').length <= 1) return;
    btn.closest('tr').remove();
    markProfileDirty();
}

function getSegments() {
    return Array.from(document.getElementById('segmentRows').querySelectorAll('tr'))
        .map(tr => ({
            start: parseFloat(tr.querySelector('.seg-t').value)     || 0,
            tau:   parseFloat(tr.querySelector('.seg-tau').value)   || 0,
            omega: parseFloat(tr.querySelector('.seg-omega').value) || 0,
        }))
        .sort((a, b) => a.start - b.start);
}

function clearSegments() { document.getElementById('segmentRows').innerHTML = ''; }

function markProfileDirty() {
    APP.testProfileData = null;
    document.getElementById('savedTestProfiles').value = '';
}

// ── Load from library ──────────────────────────────────────────────────────

async function loadMotorFromLibrary() {
    const id = document.getElementById('savedMotors').value;
    if (!id) return;
    try {
        const m = await apiCall('GET', `/motors/${id}/`);
        document.getElementById('kt').value = m.k_t;
        document.getElementById('ke').value = m.k_e;
        document.getElementById('keUnit').value = 'SI';
        document.getElementById('vmax').value = m.V_max;
        document.getElementById('motorR').value = m.R;
        document.getElementById('motorL').value = m.L;
        document.getElementById('motorJ').value = m.J_motor;
        APP.motorData = m;
    } catch (e) { alert('Error loading motor: ' + e.message); }
}

async function loadAbsorberFromLibrary() {
    const id = document.getElementById('savedAbsorbers').value;
    if (!id) return;
    try {
        const a = await apiCall('GET', `/absorbers/${id}/`);
        document.getElementById('jrotor').value = a.J_rotor;
        document.getElementById('tauAbsMax').value = a.tau_abs_max;
        document.getElementById('kpAbs').value = a.Kp_abs;
        document.getElementById('kiAbs').value = a.Ki_abs;
        APP.absorberData = a;
    } catch (e) { alert('Error loading absorber: ' + e.message); }
}

async function loadTestProfileFromLibrary() {
    const id = document.getElementById('savedTestProfiles').value;
    if (!id) return;
    try {
        const p = await apiCall('GET', `/test-profiles/${id}/`);
        document.getElementById('duration').value = p.duration;
        clearSegments();
        const cfg = p.config;
        if (cfg.segments?.length) {
            cfg.segments.forEach(s => addSegment(s.start, s.tau, s.omega));
        } else if (cfg.tau_sequence?.length) {
            cfg.tau_sequence.forEach((ev, i) => addSegment(ev.start, ev.value, cfg.omega_sequence?.[i]?.value ?? cfg.omega_constant ?? 5));
        } else {
            addSegment(0, cfg.tau_constant ?? 0, cfg.omega_constant ?? 5);
        }
        APP.testProfileData = p;
    } catch (e) { alert('Error loading profile: ' + e.message); }
}

// ── Save ───────────────────────────────────────────────────────────────────

async function saveMotor() {
    const name = prompt('Motor name:', 'Motor 1');
    if (name === null) return;
    const keRaw = parseFloat(document.getElementById('ke').value);
    const motorData = {
        name: name || 'Motor 1',
        k_t: parseFloat(document.getElementById('kt').value),
        k_e: keToSI(keRaw, document.getElementById('keUnit').value),
        R: parseFloat(document.getElementById('motorR').value),
        L: parseFloat(document.getElementById('motorL').value),
        J_motor: parseFloat(document.getElementById('motorJ').value),
        V_max: parseFloat(document.getElementById('vmax').value),
        N: 1, eta_f: 0.95, eta_b: 0.90,
        is_public: false
    };
    try {
        const result = await apiCall('POST', '/motors/', motorData);
        APP.motorData = result;
        appendLibraryOption(document.getElementById('savedMotors'), result.id, result.name);
        document.getElementById('savedMotors').value = result.id;
    } catch (e) { alert('Error saving motor: ' + e.message); }
}

async function saveAbsorber() {
    const name = prompt('Absorber name:', 'Absorber 1');
    if (name === null) return;
    const absorberData = {
        name: name || 'Absorber 1',
        J_rotor: parseFloat(document.getElementById('jrotor').value),
        tau_abs_max: parseFloat(document.getElementById('tauAbsMax').value),
        Kp_abs: parseFloat(document.getElementById('kpAbs').value),
        Ki_abs: parseFloat(document.getElementById('kiAbs').value),
        is_public: false
    };
    try {
        const result = await apiCall('POST', '/absorbers/', absorberData);
        APP.absorberData = result;
        appendLibraryOption(document.getElementById('savedAbsorbers'), result.id, result.name);
        document.getElementById('savedAbsorbers').value = result.id;
    } catch (e) { alert('Error saving absorber: ' + e.message); }
}

function buildProfilePayload(name) {
    const duration = parseFloat(document.getElementById('duration').value);
    const segs = getSegments();
    const tau_sequence   = segs.map((s, i) => ({ start: s.start, end: i < segs.length - 1 ? segs[i+1].start : duration, value: s.tau }));
    const omega_sequence = segs.map((s, i) => ({ start: s.start, end: i < segs.length - 1 ? segs[i+1].start : duration, value: s.omega }));
    return {
        name: name || 'Test Profile',
        test_type: 'custom', duration, dt: 0.001,
        config: { segments: segs, tau_sequence, omega_sequence,
                  tau_constant: segs[0]?.tau ?? 0, omega_constant: segs[0]?.omega ?? 5 },
        is_public: false
    };
}

async function saveTestProfile() {
    const name = prompt('Profile name:', 'Test Profile');
    if (name === null) return;
    try {
        const result = await apiCall('POST', '/test-profiles/', buildProfilePayload(name || 'Test Profile'));
        APP.testProfileData = result;
        appendLibraryOption(document.getElementById('savedTestProfiles'), result.id, result.name);
        document.getElementById('savedTestProfiles').value = result.id;
    } catch (e) { alert('Error saving profile: ' + e.message); }
}

// ── Simulation ─────────────────────────────────────────────────────────────

async function runSimulation() {
    if (!APP.motorData || !APP.absorberData) {
        alert('Please save or load a motor and absorber first');
        return;
    }
    try {
        let profile = APP.testProfileData;
        if (!profile) {
            profile = await apiCall('POST', '/test-profiles/', buildProfilePayload('Profile ' + new Date().toLocaleTimeString()));
            appendLibraryOption(document.getElementById('savedTestProfiles'), profile.id, profile.name);
            document.getElementById('savedTestProfiles').value = profile.id;
            APP.testProfileData = profile;
        }
        const result = await apiCall('POST', '/simulations/run_simulation/', {
            motor_id: APP.motorData.id,
            absorber_id: APP.absorberData.id,
            test_profile_id: profile.id,
            name: 'Run: ' + new Date().toLocaleString()
        });
        APP.currentSimulation = result;
        displayResults(result);
        generateTSCurve();
    } catch (e) { alert('Error running simulation: ' + e.message); }
}

function renderInset(canvasId, labels, datasets, isDual) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    if (APP.charts[canvasId]) APP.charts[canvasId].destroy();
    const scales = {
        x:  { ticks: { maxTicksLimit: 3, font: { size: 6 }, color: '#bbb' }, grid: { color: 'rgba(0,0,0,0.04)' }, border: { display: false } },
        y:  { position: 'left',  ticks: { maxTicksLimit: 3, font: { size: 6 }, color: '#bbb' }, grid: { color: 'rgba(0,0,0,0.04)' }, border: { display: false } }
    };
    if (isDual) scales.y1 = { position: 'right', ticks: { maxTicksLimit: 3, font: { size: 6 }, color: '#bbb' }, grid: { drawOnChartArea: false }, border: { display: false } };
    APP.charts[canvasId] = new Chart(ctx, {
        type: 'line',
        data: { labels, datasets },
        options: { responsive: true, maintainAspectRatio: false, animation: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales }
    });
}

function showChartsGrid() {
    document.getElementById('noResultsPlaceholder').style.display = 'none';
    document.getElementById('chartsGrid').style.display = '';
}

function displayResults(sim) {
    if (!sim.results) { alert('Simulation failed: ' + (sim.error_message || 'unknown error')); return; }
    const r = sim.results;

    showChartsGrid();

    // Store steady-state operating point (mean of last 30%) for T-S curve overlay
    const n30 = Math.floor(r.t.length * 0.7);
    const mean = arr => arr.slice(n30).reduce((a, b) => a + b, 0) / arr.slice(n30).length;
    APP.operatingPoint = { omega: mean(r.omega), tau: mean(r.tau_dut) };

    // Stat strip
    const nonZeroEta = r.eta.filter(x => x > 0);
    const avgEta = nonZeroEta.length ? nonZeroEta.reduce((a, b) => a + b) / nonZeroEta.length : 0;
    document.getElementById('stat-speed').textContent = Math.max(...r.omega).toFixed(1);
    document.getElementById('stat-torque').textContent = Math.max(...r.tau_dut).toFixed(2);
    document.getElementById('stat-current').textContent = Math.max(...r.i_q).toFixed(2);
    document.getElementById('stat-eta').textContent = (avgEta * 100).toFixed(1) + '%';
    document.getElementById('stat-temp').textContent = Math.max(...r.T).toFixed(1);
    document.getElementById('resultsSummaryStrip').style.display = '';
    document.getElementById('exportBtn').style.display = '';

    const labels = downsample(r.t).map(v => v.toFixed(2));
    const ds = arr => downsample(arr);
    const chartOpts = (yLabel, y1Label) => ({
        responsive: true, maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } },
        scales: {
            x: { title: { display: true, text: 'Time (s)', font: { size: 9 } }, ticks: { maxTicksLimit: 8, font: { size: 9 } } },
            y:  { position: 'left',  title: { display: true, text: yLabel,  font: { size: 9 } } },
            y1: { position: 'right', title: { display: true, text: y1Label, font: { size: 9 } }, grid: { drawOnChartArea: false } }
        }
    });

    // Torque & Speed
    const ctx1 = document.getElementById('torqueSpeedChart').getContext('2d');
    if (APP.charts.torqueSpeed) APP.charts.torqueSpeed.destroy();
    APP.charts.torqueSpeed = new Chart(ctx1, {
        type: 'line',
        data: { labels, datasets: [
            { label: 'Torque (N·m)', data: ds(r.tau_dut), borderColor: '#667eea', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y' },
            { label: 'Speed (rad/s)', data: ds(r.omega), borderColor: '#764ba2', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y1' }
        ]},
        options: chartOpts('Torque (N·m)', 'Speed (rad/s)')
    });

    // Efficiency & Temperature
    const ctx2 = document.getElementById('efficiencyTempChart').getContext('2d');
    if (APP.charts.efficiencyTemp) APP.charts.efficiencyTemp.destroy();
    APP.charts.efficiencyTemp = new Chart(ctx2, {
        type: 'line',
        data: { labels, datasets: [
            { label: 'Efficiency (%)', data: ds(r.eta.map(x => x * 100)), borderColor: '#f59e0b', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y' },
            { label: 'Temp (°C)', data: ds(r.T), borderColor: '#ef4444', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y1' }
        ]},
        options: chartOpts('Efficiency (%)', 'Temp (°C)')
    });

    // Phase current
    const ctx3 = document.getElementById('currentChart').getContext('2d');
    if (APP.charts.current) APP.charts.current.destroy();
    APP.charts.current = new Chart(ctx3, {
        type: 'line',
        data: { labels, datasets: [
            { label: 'i_q (A)', data: ds(r.i_q), borderColor: '#10b981', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0 }
        ]},
        options: {
            responsive: true, maintainAspectRatio: false, animation: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } },
            scales: {
                x: { title: { display: true, text: 'Time (s)', font: { size: 9 } }, ticks: { maxTicksLimit: 8, font: { size: 9 } } },
                y: { title: { display: true, text: 'Current (A)', font: { size: 9 } } }
            }
        }
    });

    // ── Inset charts (first 10% — take-off transient) ──────────────────────
    const n10 = Math.max(Math.floor(r.t.length * 0.05), 20);
    const slice = arr => downsample(arr.slice(0, n10), 120);
    const labels10 = slice(r.t).map(v => v.toFixed(3));
    renderInset('torqueSpeedInset', labels10, [
        { data: slice(r.tau_dut), borderColor: '#667eea', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y' },
        { data: slice(r.omega),   borderColor: '#764ba2', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y1' }
    ], true);
    renderInset('efficiencyTempInset', labels10, [
        { data: slice(r.eta.map(x => x * 100)), borderColor: '#f59e0b', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y' },
        { data: slice(r.T),                     borderColor: '#ef4444', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0, yAxisID: 'y1' }
    ], true);
    renderInset('currentInset', labels10, [
        { data: slice(r.i_q), borderColor: '#10b981', borderWidth: 1.5, fill: false, tension: 0.1, pointRadius: 0 }
    ], false);
}

// ── Torque–Speed Curve ─────────────────────────────────────────────────────

async function generateTSCurve() {
    if (!APP.motorData || !APP.absorberData) {
        alert('Please save or load a motor and absorber first');
        return;
    }
    const placeholder = document.getElementById('tsPlaceholder');
    placeholder.textContent = 'Generating…';
    placeholder.style.display = '';
    document.getElementById('tsCurveContainer').style.display = 'none';
    showChartsGrid();

    try {
        const data = await apiCall('POST', '/simulations/torque_speed_curve/', {
            motor_id: APP.motorData.id,
            absorber_id: APP.absorberData.id
        });
        placeholder.style.display = 'none';
        document.getElementById('tsCurveContainer').style.display = '';
        const ctx = document.getElementById('tsCurveChart').getContext('2d');
        if (APP.charts.tsCurve) APP.charts.tsCurve.destroy();
        const tsDatasets = [{
            type: 'line',
            label: 'Max Torque (N·m)',
            data: data.omega.map((o, i) => ({ x: o, y: data.tau[i] })),
            borderColor: '#667eea', backgroundColor: 'rgba(102,126,234,0.08)',
            borderWidth: 2, fill: true, tension: 0.3, pointRadius: 0
        }];
        if (APP.operatingPoint) {
            tsDatasets.push({
                type: 'scatter',
                label: 'Operating Point',
                data: [{ x: APP.operatingPoint.omega, y: APP.operatingPoint.tau }],
                backgroundColor: '#ef4444', borderColor: '#fff', borderWidth: 2,
                pointRadius: 7, pointHoverRadius: 9
            });
        }
        APP.charts.tsCurve = new Chart(ctx, {
            type: 'line',
            data: { datasets: tsDatasets },
            options: {
                responsive: true, maintainAspectRatio: false, animation: false,
                plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } },
                scales: {
                    x: { type: 'linear', title: { display: true, text: 'Speed (rad/s)', font: { size: 9 } }, ticks: { font: { size: 9 } } },
                    y: { title: { display: true, text: 'Torque (N·m)', font: { size: 9 } }, min: 0 }
                }
            }
        });
    } catch (e) {
        placeholder.textContent = 'Error generating curve';
        alert('Error: ' + e.message);
    }
}

// ── Export CSV ─────────────────────────────────────────────────────────────

function exportCSV() {
    if (!APP.currentSimulation?.results) return;
    const r = APP.currentSimulation.results;
    const keys    = ['t',       'omega',        'tau_dut',       'tau_abs',       'i_q',          'P_in',       'P_out',        'eta',         'T'];
    const headers = ['time_s', 'speed_rad_s', 'torque_dut_Nm', 'torque_abs_Nm', 'current_iq_A', 'power_in_W', 'power_out_W', 'efficiency', 'temperature_C'];
    const rows = r.t.map((_, i) => keys.map(k => r[k][i]).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const a = Object.assign(document.createElement('a'), {
        href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
        download: `motorhead_${APP.currentSimulation.id}.csv`
    });
    a.click();
    URL.revokeObjectURL(a.href);
}

// ── Auth ───────────────────────────────────────────────────────────────────

function logout() {
    if (confirm('Logout?')) window.location.href = '/admin/logout/';
}

// ── Init ───────────────────────────────────────────────────────────────────

// Names of items to auto-load on page start
const AUTO_LOAD = {
    motor:    'CubeMars GL30 KV290 w/ Encoder',
    absorber: 'Default Servo Motor',
    profile:  'Default Test Profile',
};

async function autoSelect(items, selectId, name, loadFn) {
    const match = items.find(i => i.name.toLowerCase() === name.toLowerCase());
    if (!match) return;
    document.getElementById(selectId).value = match.id;
    await loadFn();
}

document.addEventListener('DOMContentLoaded', async () => {
    document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(el => new bootstrap.Tooltip(el, { trigger: 'hover' }));
    const [motors, absorbers, profiles] = await Promise.all([
        fetchLibrary('/motors/', 'savedMotors'),
        fetchLibrary('/absorbers/', 'savedAbsorbers'),
        fetchLibrary('/test-profiles/', 'savedTestProfiles'),
    ]);

    await autoSelect(motors,    'savedMotors',        AUTO_LOAD.motor,    loadMotorFromLibrary);
    await autoSelect(absorbers, 'savedAbsorbers',     AUTO_LOAD.absorber, loadAbsorberFromLibrary);
    await autoSelect(profiles,  'savedTestProfiles',  AUTO_LOAD.profile,  loadTestProfileFromLibrary);

    document.getElementById('duration').addEventListener('input', markProfileDirty);

    // Seed default segments (overwritten if a profile auto-loads)
    if (!document.getElementById('segmentRows').querySelector('tr')) {
        addSegment(0,   0, 5);
        addSegment(0.2, 3, 5);
    }
});
