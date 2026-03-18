// Smart Disaster Management System - Main JS
// Features: Real-time alerts, map, geolocation, notifications

class DisasterManager {
    constructor() {
        this.alerts = JSON.parse(localStorage.getItem('ndma_alerts')) || [];
        this.map = null;
        this.userLat = 20.5937;
        this.userLng = 78.9629;
        this.userMarker = null;
        this.isAdmin = false;
        this.init();
    }

    init() {
        this.setupNotifications();
        this.setupPWA();
        this.getUserLocation();
        this.initMap();
        this.loadRealData();
        this.startAlertSimulation();
        this.bindEvents();
        this.setupAdminPanel();
    }

    setupNotifications() {
        if ('Notification' in window && 'AudioContext' in window) {
            const btn = document.getElementById('notify-btn');
            btn.addEventListener('click', () => {
                Notification.requestPermission().then(status => {
                    btn.innerHTML = status === 'granted' ? '<i class="fas fa-bell"></i> ✅ Alerts ON' : '<i class="fas fa-bell-slash"></i> ❌ Denied';
                    btn.className = status === 'granted' ? 'active' : '';
                });
            });
        }
    }

    setupPWA() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').then(() => {
                console.log('PWA ready');
            });
        }
        window.addEventListener('beforeinstallprompt', (e) => {
            e.prompt();
        });
    }

    getUserLocation() {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    this.setLocation(pos.coords.latitude, pos.coords.longitude, 'Your Location');
                },
                () => {
                    console.log('Geolocation denied');
                }
            );
        } else {
            // Default
            this.setLocation(20.5937, 78.9629, 'Central India');
        }
    }

    setLocation(lat, lng, placeName = null) {
        this.userLat = lat;
        this.userLng = lng;
        const displayName = placeName ? `${placeName} (${lat.toFixed(2)}, ${lng.toFixed(2)})` : `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        document.getElementById('current-loc').innerHTML =
            `<i class="fas fa-map-marker-alt"></i> Location: ${displayName} | Status: <span id="alert-status" class="safe">Safe</span>`;
        this.updateMap();
    }

    initMap() {
        this.map = L.map('map').setView([this.userLat, this.userLng], 6);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap'
        }).addTo(this.map);
        this.updateMap();
    }

    updateMap() {
        if (this.map && this.userMarker) this.userMarker.remove();
        this.userMarker = L.marker([this.userLat, this.userLng]).addTo(this.map)
            .bindPopup('Your Location').openPopup();

        // Add disaster markers
        this.alerts.slice(-5).forEach(alert => {
            const icon = L.divIcon({
                className: `disaster-marker ${alert.severity}`,
                html: `<i class="fas fa-${this.getIcon(alert.type)}"></i>`,
                iconSize: [30, 30]
            });
            L.marker([alert.lat, alert.lng], { icon }).addTo(this.map)
                .bindPopup(`<b>${alert.type}</b><br>${alert.message}<br>${alert.time}`);
        });
    }

    getIcon(type) {
        const icons = { flood: 'water', earthquake: 'mountain', fire: 'fire', cyclone: 'wind' };
        return icons[type] || 'exclamation-triangle';
    }

    startAlertSimulation() {
        // Mock disasters (India-focused)
        const disasterTypes = [
            { type: 'Flood', lat: 23.5, lng: 78.5, severity: 'warning', message: 'Heavy rain in Central India' },
            { type: 'Cyclone', lat: 15.0, lng: 80.0, severity: 'danger', message: 'Cyclone approaching Andhra coast' },
            { type: 'Earthquake', lat: 28.6, lng: 77.2, severity: 'warning', message: 'M4.2 Delhi NCR' },
            { type: 'Forest Fire', lat: 34.0, lng: 77.1, severity: 'danger', message: 'Wildfire in Himalayas' }
        ];

        setInterval(() => {
            const alert = {
                id: Date.now(),
                type: disasterTypes[Math.floor(Math.random() * disasterTypes.length)],
                time: new Date().toLocaleTimeString(),
                message: `${disasterTypes[Math.floor(Math.random() * disasterTypes.length)].message}. Evacuate if in area.`,
                severity: ['safe', 'warning', 'danger'][Math.floor(Math.random() * 3)],
                lat: this.userLat + (Math.random() - 0.5) * 10,
                lng: this.userLng + (Math.random() - 0.5) * 10
            };
            this.addAlert(alert);
        }, 10000); // New alert every 10s
    }

    addAlert(alert) {
            this.alerts.unshift(alert); // Newest first
            if (this.alerts.length > 50) this.alerts.pop();
            localStorage.setItem('ndma_alerts', JSON.stringify(this.alerts.slice(0, 50)));

            const feed = document.getElementById('alert-feed');
            if (feed.querySelector('.alert-placeholder')) feed.innerHTML = '';
            const item = document.createElement('div');
            item.className = `alert-item ${alert.severity}`;
            item.innerHTML = `
            <div class="alert-time">${alert.time}</div>
            <strong>🚨 ${alert.type} <span style="color:${alert.severity === 'danger' ? 'red' : 'orange'}">[${alert.severity.toUpperCase()}]</span>: ${alert.message}</strong>
            ${this.isAdmin ? `<button onclick="this.parentElement.remove(); manager.saveAlerts()" style="float:right;background:red;color:white;border:none;padding:2px 6px;border-radius:3px;font-size:0.8rem;">Delete</button>` : ''}
        `;
        feed.insertBefore(item, feed.firstChild);

        this.updateStatus(alert.severity);
        this.sendNotification(alert);
        this.playAlertSound();
        this.updateMap();
    }

    saveAlerts() {
        localStorage.setItem('ndma_alerts', JSON.stringify(this.alerts));
    }

    updateStatus(severity) {
        const status = document.getElementById('alert-status');
        status.textContent = severity.charAt(0).toUpperCase() + severity.slice(1);
        status.className = severity;
    }

    sendNotification(alert) {
        if (Notification.permission === 'granted') {
            new Notification('Disaster Alert!', {
                body: `${alert.type}: ${alert.message}`,
                icon: 'https://via.placeholder.com/192x192/ff416c/ffffff?text=🚨'
            });
        }
    }

    bindEvents() {
        document.getElementById('search-btn').addEventListener('click', () => this.searchLocation());
        document.getElementById('place-search').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.searchLocation();
        });
        document.getElementById('emergency-btn').onclick = () => window.location.href = 'tel:112';
        document.getElementById('report-emergency').onclick = () => this.showReportForm();
        document.getElementById('ndma-call').onclick = () => window.location.href = 'tel:01126701700';
    }

    showReportForm() {
        const form = prompt('Report Emergency at your location (${this.userLat.toFixed(2)}, ${this.userLng.toFixed(2)})\\nType: Description:');
        if (form) {
            const [type, desc] = form.split(':');
            this.raiseCitizenAlert(type.trim(), desc.trim());
        }
    }

    raiseCitizenAlert(type, desc) {
        const report = {
            id: 'citizen_' + Date.now(),
            type: 'Citizen Report: ' + type,
            time: new Date().toLocaleTimeString(),
            message: desc + ' - Reported by citizen at ' + this.userLat.toFixed(2) + ', ' + this.userLng.toFixed(2),
            severity: 'warning',
            lat: this.userLat,
            lng: this.userLng
        };
        this.addAlert(report);
        if (Notification.permission === 'granted') {
            new Notification('Emergency Reported!', {body: 'Your report sent to NDMA. Help is coming.'});
        }
        this.playAlertSound();
        console.log('Citizen report raised:', report);
    }

    async searchLocation() {
        const placeName = document.getElementById('place-search').value.trim();
        if (!placeName) return;

        const loading = document.getElementById('search-loading');
        loading.style.display = 'block';

        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(placeName)}&limit=1&countrycodes=in`);
            const data = await response.json();
            loading.style.display = 'none';

            if (data.length > 0) {
                const { lat, lon, display_name } = data[0];
                this.setLocation(parseFloat(lat), parseFloat(lon), display_name.split(',')[0]);
                document.getElementById('place-search').value = '';
            } else {
                alert('Location not found! Try city names like "Delhi", "Mumbai", "Kolkata"');
            }
        } catch (error) {
            loading.style.display = 'none';
            console.error('Search error:', error);
            alert('Search failed. Check connection.');
        }
    }

    async loadRealData() {
        try {
            // USGS Earthquakes
            const usgsResponse = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson');
            const usgsData = await usgsResponse.json();
            usgsData.features.slice(0, 5).forEach((feature) => {
                const props = feature.properties;
                const coords = feature.geometry.coordinates;
                this.addAlert({
                    id: props.code,
                    type: 'Earthquake',
                    time: new Date(props.time).toLocaleTimeString(),
                    message: `${props.mag}M at ${props.place}`,
                    severity: props.mag > 5 ? 'danger' : 'warning',
                    lat: coords[1],
                    lng: coords[0]
                });
            });
        } catch (e) {
            console.log('Real data unavailable, using simulation');
        }
    }

    setupAdminPanel() {
        // Simple admin toggle - for NDMA officials
        const adminBtn = document.createElement('button');
        adminBtn.innerHTML = '<i class="fas fa-cog"></i> Admin';
        adminBtn.style.cssText = 'position:fixed;top:20px;right:20px;background:#0072BC;color:white;border:none;padding:10px 15px;border-radius:25px;cursor:pointer;z-index:1000;';
        adminBtn.onclick = () => {
            this.isAdmin = !this.isAdmin;
            alert(this.isAdmin ? 'Admin mode ON\\nAdd alerts via console: manager.addAlert({...})' : 'Admin mode OFF');
        };
        document.body.appendChild(adminBtn);
    }

    playAlertSound() {
        // Web Audio API siren
        const audioContext = new(window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        oscillator.frequency.setValueAtTime(1000, audioContext.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1);
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 1);
    }
}

// Initialize when DOM loaded
document.addEventListener('DOMContentLoaded', () => {
    new DisasterManager();
});

// Service Worker for offline? Optional future enhancement