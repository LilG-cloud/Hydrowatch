
import './style.css';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

const API_URL = `${API_BASE_URL}/api`;

const elements = {
  connection: document.getElementById('connection-status'),
  updated: document.getElementById('last-updated'),
  percentage: document.getElementById('water-percentage'),
  waterLevel: document.getElementById('water-level'),
  distance: document.getElementById('distance'),
  sensorValue: document.getElementById('sensor-value'),
  tankStatus: document.getElementById('tank-status'),
  waterFill: document.getElementById('water-fill'),
  tankLabel: document.getElementById('tank-label'),
  tankName: document.getElementById('tank-name'),
  tankCapacity: document.getElementById('tank-capacity'),
  infoName: document.getElementById('info-name'),
  infoLocation: document.getElementById('info-location'),
  infoCapacity: document.getElementById('info-capacity'),
  infoWarning: document.getElementById('info-warning'),
  infoCritical: document.getElementById('info-critical'),
  readingsTable: document.getElementById('readings-table'),
  refreshButton: document.getElementById('refresh-button')
};

function formatNumber(value, decimals = 1) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(decimals) : '--';
}

function formatDate(value) {
  if (!value) return '--';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '--';

  return date.toLocaleString();
}

function getTankStatus(waterLevel, tank) {
  const warning = Number(tank.warning_level_cm);
  const critical = Number(tank.critical_level_cm);

  if (waterLevel <= critical) {
    return 'Critical';
  }

  if (waterLevel <= warning) {
    return 'Warning';
  }

  return 'Normal';
}

function updateTankDashboard(tank) {
  const percentage = Math.max(
    0,
    Math.min(100, Number(tank.water_percentage) || 0)
  );

  const waterLevel = Number(tank.water_level_cm) || 0;
  const status = tank.water_level_cm == null
    ? 'No Reading'
    : getTankStatus(waterLevel, tank);

  // Monitoring cards
  elements.percentage.textContent = `${percentage.toFixed(1)}%`;
  elements.waterLevel.textContent =
    `${formatNumber(tank.water_level_cm)} cm`;
  elements.distance.textContent =
    `${formatNumber(tank.distance_cm)} cm`;

  elements.sensorValue.textContent =
    tank.water_sensor_value ?? '--';

  // Water tank visualization
  elements.waterFill.style.height = `${percentage}%`;
  elements.tankLabel.textContent = `${percentage.toFixed(1)}%`;

  // Tank details
  elements.tankName.textContent = tank.tank_name;
  elements.tankCapacity.textContent =
    `Capacity: ${formatNumber(tank.capacity_cm)} cm`;

  // Status
  elements.tankStatus.textContent = status;
  elements.tankStatus.className =
    `status-badge ${status.toLowerCase().replace(' ', '-')}`;

  // Tank information
  elements.infoName.textContent = tank.tank_name;
  elements.infoLocation.textContent = tank.location || '--';

  elements.infoCapacity.textContent =
    `${formatNumber(tank.capacity_cm)} cm`;

  elements.infoWarning.textContent =
    `${formatNumber(tank.warning_level_cm)} cm`;

  elements.infoCritical.textContent =
    `${formatNumber(tank.critical_level_cm)} cm`;

  elements.updated.textContent =
    tank.last_reading_at
      ? `Last reading: ${formatDate(tank.last_reading_at)}`
      : 'No sensor readings received yet';
}

async function loadTankData() {
  const response = await fetch(`${API_URL}/tanks`);

  if (!response.ok) {
    throw new Error('Unable to retrieve tank information.');
  }

  const data = await response.json();

  if (!data.success || !data.tanks.length) {
    throw new Error('No tank information found.');
  }

  updateTankDashboard(data.tanks[0]);

  await loadReadingHistory(data.tanks[0].id);
}

async function loadReadingHistory(tankId) {
  const response = await fetch(
    `${API_URL}/tanks/${tankId}/readings`
  );

  if (!response.ok) {
    throw new Error('Unable to retrieve sensor history.');
  }

  const data = await response.json();

  if (!data.success) {
    throw new Error('Reading history request failed.');
  }

  displayReadings(data.readings);
}

function displayReadings(readings) {
  if (!readings.length) {
    elements.readingsTable.innerHTML = `
      <tr>
        <td colspan="6">No sensor readings available.</td>
      </tr>
    `;
    return;
  }

  elements.readingsTable.innerHTML = readings.map(reading => `
    <tr>
      <td>${reading.id}</td>
      <td>${formatNumber(reading.distance_cm)} cm</td>
      <td>${formatNumber(reading.water_level_cm)} cm</td>
      <td>${formatNumber(reading.water_percentage)}%</td>
      <td>${reading.water_sensor_value ?? '--'}</td>
      <td>${formatDate(reading.created_at)}</td>
    </tr>
  `).join('');
}

async function refreshDashboard() {
  elements.refreshButton.disabled = true;
  elements.refreshButton.textContent = 'Refreshing...';

  try {
    await loadTankData();

    elements.connection.textContent = 'Connected';
    elements.updated.textContent += ' • Dashboard refreshed';
  } catch (error) {
    console.error('Dashboard error:', error);

    elements.connection.textContent = 'Disconnected';
    elements.updated.textContent = error.message;

    elements.readingsTable.innerHTML = `
      <tr>
        <td colspan="6">Unable to load sensor readings.</td>
      </tr>
    `;
  } finally {
    elements.refreshButton.disabled = false;
    elements.refreshButton.textContent = '↻ Refresh Data';
  }
}

// Manual refresh
elements.refreshButton.addEventListener(
  'click',
  refreshDashboard
);

// Initial dashboard load
refreshDashboard();

// Automatically refresh every 5 seconds
setInterval(refreshDashboard, 5000);
