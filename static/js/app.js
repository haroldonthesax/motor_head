// Global state
const APP = {
    canvas: null,
    motorData: null,
    absorberData: null,
    currentSimulation: null,
    charts: {}
};

// Initialize Fabric canvas
function initCanvas() {
    APP.canvas = new fabric.Canvas('fabricCanvas', {
        backgroundColor: '#fafafa',
        selection: true,
        preserveObjectStacking: true
    });

    // Add motor component
    const motor = new fabric.Rect({
        left: 50,
        top: 100,
        width: 80,
        height: 60,
        fill: '#667eea',
        rx: 4,
        ry: 4,
        selectable: true,
        hasControls: true,
    });
    motor.set({ data: { type: 'motor', name: 'Motor (DUT)' } });
    motor.on('mousedown', () => editComponent('motor'));

    // Add absorber component
    const absorber = new fabric.Rect({
        left: 370,
        top: 100,
        width: 80,
        height: 60,
        fill: '#764ba2',
        rx: 4,
        ry: 4,
        selectable: true,
        hasControls: true,
    });
    absorber.set({ data: { type: 'absorber', name: 'Absorber' } });
    absorber.on('mousedown', () => editComponent('absorber'));

    // Add connector line
    const line = new fabric.Line([130, 130], [370, 130], {
        stroke: '#999',
        strokeWidth: 2,
        selectable: false,
        evented: false
    });

    // Add labels
    const motorLabel = new fabric.Text('Motor\n(DUT)', {
        left: 60,
        top: 110,
        fontSize: 12,
        fill: 'white',
        textAlign: 'center',
        selectable: false,
        evented: false
    });

    const absorberLabel = new fabric.Text('Absorber\n(Load)', {
        left: 380,
        top: 110,
        fontSize: 12,
        fill: 'white',
        textAlign: 'center',
        selectable: false,
        evented: false
    });

    APP.canvas.add(line, motor, absorber, motorLabel, absorberLabel);
    APP.canvas.renderAll();
}

// Edit component parameters
function editComponent(type) {
    const title = type === 'motor' ? 'Motor Parameters' : 'Absorber Parameters';
    alert(`Click on the form fields to edit ${title} parameters`);
}

// API calls
async function apiCall(method, endpoint, data = null) {
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    if (data) opts.body = JSON.stringify(data);

    const resp = await fetch(`/api${endpoint}`, opts);
    if (!resp.ok) {
        const err = await resp.json();
        throw new Error(JSON.stringify(err));
    }
    return resp.json();
}

// Save motor
async function saveMotor() {
    const motorData = {
        name: document.getElementById('motorName').value || 'Motor 1',
        k_t: parseFloat(document.getElementById('kt').value),
        k_e: parseFloat(document.getElementById('ke').value),
        R: 0.5,
        L: 0.002,
        J_motor: 0.001,
        V_max: parseFloat(document.getElementById('vmax').value),
        N: 10,
        eta_f: 0.95,
        eta_b: 0.90,
        is_public: false
    };

    try {
        const result = await apiCall('POST', '/motors/', motorData);
        APP.motorData = result;
        alert('Motor saved! ID: ' + result.id);
    } catch (e) {
        alert('Error saving motor: ' + e.message);
    }
}

// Save absorber
async function saveAbsorber() {
    const absorberData = {
        name: document.getElementById('absorberName').value || 'Absorber 1',
        J_rotor: parseFloat(document.getElementById('jrotor').value),
        Kp_abs: 500.0,
        Ki_abs: 800.0,
        tau_abs_max: 30.0,
        is_public: false
    };

    try {
        const result = await apiCall('POST', '/absorbers/', absorberData);
        APP.absorberData = result;
        alert('Absorber saved! ID: ' + result.id);
    } catch (e) {
        alert('Error saving absorber: ' + e.message);
    }
}

// Run simulation
async function runSimulation() {
    if (!APP.motorData || !APP.absorberData) {
        alert('Please save motor and absorber first');
        return;
    }

    // Create test profile
    const profileData = {
        name: document.getElementById('profileName').value || 'Test Profile',
        test_type: 'custom',
        duration: parseFloat(document.getElementById('duration').value),
        dt: 0.001,
        config: {
            tau_constant: parseFloat(document.getElementById('tauCmd').value),
            omega_constant: parseFloat(document.getElementById('omegaCmd').value),
            tau_sequence: [{
                start: 0.2,
                end: 10.0,
                value: parseFloat(document.getElementById('tauCmd').value)
            }],
            omega_sequence: [{
                start: 0,
                end: 10.0,
                value: parseFloat(document.getElementById('omegaCmd').value)
            }]
        },
        is_public: false
    };

    try {
        // Create test profile
        const profile = await apiCall('POST', '/test-profiles/', profileData);

        // Run simulation
        const simData = {
            motor_id: APP.motorData.id,
            absorber_id: APP.absorberData.id,
            test_profile_id: profile.id,
            name: 'Run: ' + new Date().toLocaleString()
        };

        const result = await apiCall('POST', '/simulations/run_simulation/', simData);
        APP.currentSimulation = result;

        // Display results
        displayResults(result);
    } catch (e) {
        alert('Error running simulation: ' + e.message);
    }
}

// Display simulation results
function displayResults(sim) {
    if (!sim.results) {
        alert('No results yet or simulation failed');
        return;
    }

    document.getElementById('resultsPanel').style.display = 'block';
    document.getElementById('chartsRow').style.display = 'flex';

    const results = sim.results;

    // Summary stats
    const summary = `
        <p><strong>Status:</strong> ${sim.status}</p>
        <p><strong>Max Speed:</strong> ${Math.max(...results.omega).toFixed(2)} rad/s</p>
        <p><strong>Max Torque:</strong> ${Math.max(...results.tau_dut).toFixed(2)} N·m</p>
        <p><strong>Max Current:</strong> ${Math.max(...results.i_q).toFixed(2)} A</p>
        <p><strong>Avg Efficiency:</strong> ${(results.eta.reduce((a, b) => a + b) / results.eta.length * 100).toFixed(1)}%</p>
        <p><strong>Peak Temp:</strong> ${Math.max(...results.T).toFixed(1)} °C</p>
    `;
    document.getElementById('resultsSummary').innerHTML = summary;

    // Chart 1: Torque & Speed
    const ctx1 = document.getElementById('torqueSpeedChart').getContext('2d');
    if (APP.charts.torqueSpeed) APP.charts.torqueSpeed.destroy();
    APP.charts.torqueSpeed = new Chart(ctx1, {
        type: 'line',
        data: {
            labels: results.t.map((_, i) => (i % Math.floor(results.t.length / 10) === 0 ? (results.t[i]).toFixed(1) : '')),
            datasets: [
                {
                    label: 'Torque (N·m)',
                    data: results.tau_dut,
                    borderColor: '#667eea',
                    borderWidth: 2,
                    fill: false,
                    tension: 0.1,
                    yAxisID: 'y'
                },
                {
                    label: 'Speed (rad/s)',
                    data: results.omega,
                    borderColor: '#764ba2',
                    borderWidth: 2,
                    fill: false,
                    tension: 0.1,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                y: { position: 'left', title: { display: true, text: 'Torque (N·m)' } },
                y1: { position: 'right', title: { display: true, text: 'Speed (rad/s)' } }
            }
        }
    });

    // Chart 2: Efficiency & Temperature
    const ctx2 = document.getElementById('efficiencyTempChart').getContext('2d');
    if (APP.charts.efficiencyTemp) APP.charts.efficiencyTemp.destroy();
    APP.charts.efficiencyTemp = new Chart(ctx2, {
        type: 'line',
        data: {
            labels: results.t.map((_, i) => (i % Math.floor(results.t.length / 10) === 0 ? (results.t[i]).toFixed(1) : '')),
            datasets: [
                {
                    label: 'Efficiency (%)',
                    data: results.eta.map(x => x * 100),
                    borderColor: '#f59e0b',
                    borderWidth: 2,
                    fill: false,
                    tension: 0.1,
                    yAxisID: 'y'
                },
                {
                    label: 'Temperature (°C)',
                    data: results.T,
                    borderColor: '#ef4444',
                    borderWidth: 2,
                    fill: false,
                    tension: 0.1,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                y: { position: 'left', title: { display: true, text: 'Efficiency (%)' } },
                y1: { position: 'right', title: { display: true, text: 'Temperature (°C)' } }
            }
        }
    });
}

// Logout
function logout() {
    if (confirm('Logout?')) {
        window.location.href = '/admin/logout/';
    }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', initCanvas);
