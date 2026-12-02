/* ==================== Weather App JavaScript ==================== */

class WeatherApp {
    constructor() {
        this.locations = JSON.parse(localStorage.getItem('weatherLocations')) || [];
        this.weatherData = {};
        this.isLoading = false;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.createStars();
        
        // Show splash screen and hide after 3 seconds with smooth transition
        setTimeout(() => {
            this.hideSplashScreen();
        }, 3000);
        
        this.renderWeatherCards();
        this.toggleDefaultCities();
        if (this.locations.length > 0) {
            this.updateAllWeather();
        }
    }

    setupEventListeners() {
        const searchBtn = document.getElementById('searchBtn');
        const searchInput = document.getElementById('searchInput');
        const popularBtns = document.querySelectorAll('.popular-btn');

        searchBtn.addEventListener('click', () => this.handleSearch());
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSearch();
        });

        searchInput.addEventListener('input', (e) => this.handleSearchInput(e));
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-section')) {
                document.getElementById('suggestions').classList.remove('show');
            }
        });

        popularBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const city = btn.dataset.city;
                this.addLocation(city);
            });
        });
    }

    handleSearchInput(e) {
        const value = e.target.value.trim();
        if (value.length < 2) {
            document.getElementById('suggestions').classList.remove('show');
            return;
        }

        this.searchLocations(value);
    }

    async searchLocations(query) {
        try {
            const response = await fetch(
                `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`
            );
            const data = await response.json();

            const suggestionsDiv = document.getElementById('suggestions');
            suggestionsDiv.innerHTML = '';

            if (data.results && data.results.length > 0) {
                data.results.forEach(result => {
                    const item = document.createElement('div');
                    item.className = 'suggestion-item';
                    const country = result.country || '';
                    const region = result.admin1 || '';
                    item.textContent = `${result.name}${region ? ', ' + region : ''}${country ? ', ' + country : ''}`;
                    item.onclick = () => this.selectLocation(result);
                    suggestionsDiv.appendChild(item);
                });
                suggestionsDiv.classList.add('show');
            }
        } catch (error) {
            console.error('Search error:', error);
        }
    }

    selectLocation(result) {
        const locationName = `${result.name}${result.country ? ', ' + result.country : ''}`;
        document.getElementById('searchInput').value = '';
        document.getElementById('suggestions').classList.remove('show');
        this.addLocation(locationName, result.latitude, result.longitude);
    }

    handleSearch() {
        const searchInput = document.getElementById('searchInput').value.trim();
        if (searchInput) {
            this.addLocation(searchInput);
        }
    }

    async addLocation(name, lat = null, lon = null) {
        try {
            this.showLoading(true);

            // If coordinates not provided, geocode the location
            if (!lat || !lon) {
                const response = await fetch(
                    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`
                );
                const data = await response.json();

                if (!data.results || data.results.length === 0) {
                    this.showToast('Location not found. Try another search.', 'error');
                    this.showLoading(false);
                    return;
                }

                const result = data.results[0];
                lat = result.latitude;
                lon = result.longitude;
                name = `${result.name}${result.country ? ', ' + result.country : ''}`;
            }

            // Check for duplicates
            if (this.locations.some(loc => loc.lat === lat && loc.lon === lon)) {
                this.showToast('This location is already added!', 'warning');
                this.showLoading(false);
                return;
            }

            // Add location
            const location = { name, lat, lon };
            this.locations.push(location);
            this.saveLocations();
            this.renderWeatherCards();
            this.toggleDefaultCities();

            // Fetch weather for new location
            await this.fetchWeather(location);
            this.showLoading(false);
            this.showToast(`Added ${name}! ✓`, 'success');
        } catch (error) {
            console.error('Add location error:', error);
            this.showToast('Error adding location', 'error');
            this.showLoading(false);
        }
    }

    async fetchWeather(location) {
        try {
            const response = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}&current=temperature_2m,weather_code,relative_humidity_2m,weather_code,wind_speed_10m&temperature_unit=celsius&wind_speed_unit=kmh&timezone=auto&forecast_days=1`
            );
            const data = await response.json();

            this.weatherData[`${location.lat},${location.lon}`] = data.current;
            this.renderWeatherCards();
        } catch (error) {
            console.error('Fetch weather error:', error);
        }
    }

    async updateAllWeather() {
        this.showLoading(true);
        for (const location of this.locations) {
            await this.fetchWeather(location);
        }
        this.showLoading(false);
    }

    removeLocation(index) {
        const location = this.locations[index];
        this.locations.splice(index, 1);
        delete this.weatherData[`${location.lat},${location.lon}`];
        this.saveLocations();
        this.renderWeatherCards();
        this.toggleDefaultCities();
        this.showToast(`Removed ${location.name}`, 'info');
    }

    saveLocations() {
        localStorage.setItem('weatherLocations', JSON.stringify(this.locations));
    }

    toggleDefaultCities() {
        const defaultCities = document.getElementById('defaultCities');
        defaultCities.style.display = this.locations.length === 0 ? 'block' : 'none';
    }

    renderWeatherCards() {
        const grid = document.getElementById('weatherGrid');

        if (this.locations.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <p>🌍 No locations added yet</p>
                    <small>Search and add your first location above</small>
                </div>
            `;
            return;
        }

        grid.innerHTML = '';
        this.locations.forEach((location, index) => {
            const key = `${location.lat},${location.lon}`;
            const weather = this.weatherData[key];
            const card = this.createWeatherCard(location, weather, index);
            grid.appendChild(card);
        });
    }

    createWeatherCard(location, weather, index) {
        const card = document.createElement('div');
        card.className = 'weather-card';

        if (!weather) {
            card.innerHTML = `
                <div class="card-header">
                    <div class="location-info">
                        <h3>${location.name}</h3>
                    </div>
                    <button class="remove-btn" onclick="app.removeLocation(${index})">✕</button>
                </div>
                <div style="text-align: center; padding: 20px;">
                    <div class="spinner" style="margin: 0 auto;"></div>
                </div>
            `;
            return card;
        }

        const weatherCode = weather.weather_code;
        const weatherInfo = this.getWeatherInfo(weatherCode);
        const temp = Math.round(weather.temperature_2m);

        card.innerHTML = `
            <div class="card-header">
                <div class="location-info">
                    <h3>${location.name}</h3>
                    <p>${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                </div>
                <button class="remove-btn" onclick="app.removeLocation(${index})">✕</button>
            </div>
            <div class="weather-icon">${weatherInfo.icon}</div>
            <div class="temperature">
                <span class="temp">${temp}°C</span>
            </div>
            <div class="weather-description">${weatherInfo.description}</div>
            <div class="weather-details">
                <div class="detail">
                    <div class="detail-label">Humidity</div>
                    <div class="detail-value">${weather.relative_humidity_2m}%</div>
                </div>
                <div class="detail">
                    <div class="detail-label">Wind Speed</div>
                    <div class="detail-value">${Math.round(weather.wind_speed_10m)} km/h</div>
                </div>
            </div>
        `;
        return card;
    }

    getWeatherInfo(code) {
        const weatherCodes = {
            0: { description: 'Clear sky', icon: '☀️' },
            1: { description: 'Mainly clear', icon: '🌤️' },
            2: { description: 'Partly cloudy', icon: '⛅' },
            3: { description: 'Overcast', icon: '☁️' },
            45: { description: 'Foggy', icon: '🌫️' },
            48: { description: 'Foggy', icon: '🌫️' },
            51: { description: 'Light drizzle', icon: '🌧️' },
            53: { description: 'Moderate drizzle', icon: '🌧️' },
            55: { description: 'Dense drizzle', icon: '🌧️' },
            61: { description: 'Slight rain', icon: '🌧️' },
            63: { description: 'Moderate rain', icon: '🌧️' },
            65: { description: 'Heavy rain', icon: '⛈️' },
            71: { description: 'Slight snow', icon: '❄️' },
            73: { description: 'Moderate snow', icon: '❄️' },
            75: { description: 'Heavy snow', icon: '❄️' },
            77: { description: 'Snow grains', icon: '❄️' },
            80: { description: 'Slight rain showers', icon: '🌧️' },
            81: { description: 'Moderate rain showers', icon: '⛈️' },
            82: { description: 'Violent rain showers', icon: '⛈️' },
            85: { description: 'Slight snow showers', icon: '🌨️' },
            86: { description: 'Heavy snow showers', icon: '🌨️' },
            95: { description: 'Thunderstorm', icon: '⛈️' },
            96: { description: 'Thunderstorm with hail', icon: '⛈️' },
            99: { description: 'Thunderstorm with hail', icon: '⛈️' },
        };

        return weatherCodes[code] || { description: 'Unknown', icon: '🌐' };
    }

    showLoading(show) {
        const spinner = document.getElementById('loadingSpinner');
        if (show) {
            spinner.classList.add('show');
        } else {
            spinner.classList.remove('show');
        }
    }

    showToast(message, type = 'info') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `toast show ${type}`;
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    createStars() {
        const starsContainer = document.getElementById('stars');
        const starCount = 50;

        for (let i = 0; i < starCount; i++) {
            const star = document.createElement('div');
            star.className = 'star';
            star.style.left = Math.random() * 100 + '%';
            star.style.top = Math.random() * 100 + '%';
            star.style.animationDelay = Math.random() * 3 + 's';
            starsContainer.appendChild(star);
        }
    }

    hideSplashScreen() {
        const splashScreen = document.getElementById('splashScreen');
        splashScreen.classList.add('fade-out');
        setTimeout(() => {
            splashScreen.style.display = 'none';
        }, 800);
    }
}

// Initialize the app
const app = new WeatherApp();

// Auto-refresh weather every 30 minutes
setInterval(() => {
    if (app.locations.length > 0) {
        app.updateAllWeather();
    }
}, 30 * 60 * 1000);
