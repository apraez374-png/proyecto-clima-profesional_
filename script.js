// ================= CONFIGURACIÓN =================
const BACKEND_URL = 'http://localhost:3002'; // Cambia si usas otro puerto

const cities = [
    { name: "París", country: "Francia", lat: 48.8566, lon: 2.3522, id: "paris" },
    { name: "Londres", country: "Reino Unido", lat: 51.5074, lon: -0.1278, id: "london" },
    { name: "Madrid", country: "España", lat: 40.4168, lon: -3.7038, id: "madrid" },
    { name: "Roma", country: "Italia", lat: 41.9028, lon: 12.4964, id: "rome" },
    { name: "Berlín", country: "Alemania", lat: 52.5200, lon: 13.4050, id: "berlin" },
    { name: "Ámsterdam", country: "Países Bajos", lat: 52.3676, lon: 4.9041, id: "amsterdam" }
];

const weatherConditions = {
    "clear": { icon: "fas fa-sun", desc: "Despejado", color: "#FFB300" },
    "pcloudy": { icon: "fas fa-cloud-sun", desc: "Parcialmente nublado", color: "#FF9800" },
    "mcloudy": { icon: "fas fa-cloud", desc: "Mayormente nublado", color: "#9E9E9E" },
    "cloudy": { icon: "fas fa-cloud", desc: "Nublado", color: "#757575" },
    "humid": { icon: "fas fa-tint", desc: "Húmedo", color: "#29B6F6" },
    "lightrain": { icon: "fas fa-cloud-rain", desc: "Lluvia ligera", color: "#42A5F5" },
    "oshower": { icon: "fas fa-cloud-showers-heavy", desc: "Chubascos ocasionales", color: "#2196F3" },
    "ishower": { icon: "fas fa-cloud-sun-rain", desc: "Chubascos intermitentes", color: "#1E88E5" },
    "lightsnow": { icon: "fas fa-snowflake", desc: "Nieve ligera", color: "#90CAF9" },
    "rain": { icon: "fas fa-cloud-rain", desc: "Lluvia", color: "#1976D2" },
    "snow": { icon: "fas fa-snowflake", desc: "Nieve", color: "#64B5F6" },
    "ts": { icon: "fas fa-bolt", desc: "Tormenta eléctrica", color: "#7E57C2" },
    "tsrain": { icon: "fas fa-poo-storm", desc: "Tormenta con lluvia", color: "#673AB7" }
};

let currentCity = cities[0];
let forecastData = null;

// Elementos DOM
const citySelect = document.getElementById('citySelect');
const cityButtons = document.querySelector('.city-buttons');
const loadingContainer = document.getElementById('loadingContainer');
const errorContainer = document.getElementById('errorContainer');
const errorMessage = document.getElementById('errorMessage');
const currentWeather = document.getElementById('currentWeather');
const forecastCards = document.getElementById('forecastCards');
const retryBtn = document.getElementById('retryBtn');

// ================= FUNCIÓN PRINCIPAL PARA OBTENER DATOS REALES =================
async function loadWeatherData(city) {
    console.log(`🌍 Obteniendo datos de 7timer para: ${city.name}`);
    
    // Mostrar indicador de carga
    loadingContainer.style.display = 'block';
    errorContainer.style.display = 'none';
    currentWeather.style.display = 'none';
    forecastCards.innerHTML = '';
    
    try {
        // Llamar directamente a 7timer (sin backend)
        const response = await fetch(
            `http://www.7timer.info/bin/api.pl?lon=${city.lon}&lat=${city.lat}&product=civillight&output=json`,
            {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                }
            }
        );
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('✅ Datos de 7timer recibidos:', data);
        
        // Verificar que tenemos datos
        if (!data.dataseries || !Array.isArray(data.dataseries)) {
            throw new Error('Formato de datos incorrecto de 7timer');
        }
        
        // Procesar datos de 7timer
        forecastData = processWeatherData(data.dataseries, city);
        displayCurrentWeather(forecastData.current);
        displayForecast(forecastData.forecast);
        
        // Ocultar carga
        loadingContainer.style.display = 'none';
        
    } catch (error) {
        console.error('❌ Error cargando datos de 7timer:', error);
        
        // Mostrar error específico
        let errorMsg = 'Error al conectar con el servicio meteorológico';
        if (error.message.includes('Failed to fetch')) {
            errorMsg = 'No se puede conectar al servicio meteorológico. Revisa tu conexión.';
        }
        
        showError(errorMsg);
    }
}

// ================= PROCESAR DATOS DE LA API =================
function processWeatherData(dataseries, city) {
    console.log("Procesando datos de 7timer:", dataseries);
    
    const forecastDays = dataseries.slice(0, 7);
    
    // Día actual (primer día en el array)
    const currentDay = forecastDays[0];
    
    // Obtener detalles realistas para el día actual
    const currentDetails = getRealisticWeatherDetails(currentDay.weather);
    
    // Crear objeto current adaptado a 7timer
    const current = {
        city: city.name,
        country: city.country,
        date: formatDate(currentDay.date),
        dayOfWeek: getDayOfWeek(currentDay.date),
        temp: {
            max: currentDay.temp2m.max,
            min: currentDay.temp2m.min
        },
        condition: currentDay.weather,
        // 7timer solo da viento máximo, no dirección - usar valor por defecto
        wind: {
            speed: currentDay.wind10m_max,
            direction: "N" // Valor por defecto, puedes cambiarlo
        },
        humidity: currentDetails.humidity, // Usar el valor estimado
        precipitation: currentDetails.precipitation // Usar el valor estimado
    };
    
    // Pronóstico para 7 días
    const forecast = forecastDays.map(day => {
        const dayDetails = getRealisticWeatherDetails(day.weather);
        return {
            date: formatDate(day.date),
            dayOfWeek: getDayOfWeek(day.date),
            temp: {
                max: day.temp2m.max,
                min: day.temp2m.min
            },
            condition: day.weather,
            wind: {
                speed: day.wind10m_max,
                direction: "N" // Valor por defecto
            },
            precipitation: dayDetails.precipitation, // Usar el valor estimado
            humidity: dayDetails.humidity // Usar el valor estimado
        };
    });
    
    return { current, forecast };
}

// ================= MOSTRAR DATOS EN LA INTERFAZ =================
function displayCurrentWeather(current) {
    const condition = weatherConditions[current.condition] || weatherConditions.clear;
    
    currentWeather.innerHTML = `
        <div class="current-info">
            <h2>${current.city}, ${current.country}</h2>
            <p class="date">${current.dayOfWeek}, ${current.date}</p>
            <div class="weather-details">
                <div class="weather-item">
                    <i class="fas fa-wind"></i>
                    <div>
                        <p class="detail-value">${current.wind.speed} m/s</p>
                        <p class="detail-label">Viento</p>
                    </div>
                </div>
                <div class="weather-item">
                    <i class="fas fa-tint"></i>
                    <div>
                        <p class="detail-value">${current.humidity}%</p>
                        <p class="detail-label">Humedad</p>
                    </div>
                </div>
                <div class="weather-item">
                    <i class="fas fa-compass"></i>
                    <div>
                        <p class="detail-value">${getWindDirection(current.wind.direction)}</p>
                        <p class="detail-label">Dirección</p>
                    </div>
                </div>
            </div>
        </div>
        <div class="current-temp">
            <div class="temp">${current.temp.max}°</div>
            <div class="condition">
                <i class="${condition.icon}" style="color: ${condition.color};"></i>
                ${condition.desc}
            </div>
            <p>Máx: ${current.temp.max}° / Mín: ${current.temp.min}°</p>
        </div>
    `;
    
    currentWeather.style.display = 'flex';
}

function displayForecast(forecast) {
    forecastCards.innerHTML = '';
    
    forecast.forEach(day => {
        const condition = weatherConditions[day.condition] || weatherConditions.clear;
        
        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <div class="day">${day.dayOfWeek}</div>
            <div class="date">${day.date}</div>
            <div class="weather-icon">
                <i class="${condition.icon}" style="color: ${condition.color}; font-size: 2.5rem;"></i>
            </div>
            <div class="temp">${day.temp.max}°</div>
            <div class="condition">${condition.desc}</div>
            <div class="forecast-details">
                <div class="detail-item">
                    <i class="fas fa-thermometer-half"></i>
                    <span class="detail-value">${day.temp.min}°</span>
                    <span class="detail-label">Mínima</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-wind"></i>
                    <span class="detail-value">${day.wind.speed}</span>
                    <span class="detail-label">Viento</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-tint"></i>
                    <span class="detail-value">${day.humidity}%</span>
                    <span class="detail-label">Humedad</span>
                </div>
            </div>
        `;
        
        forecastCards.appendChild(card);
    });
}

// ================= FUNCIONES AUXILIARES =================
function formatDate(dateNum) {
    // Si es undefined o null, manejar el error
    if (dateNum === undefined || dateNum === null) {
        console.warn("formatDate recibió valor undefined/null");
        return "Fecha no disponible";
    }
    
    // Convertir a string si es número
    const dateStr = dateNum.toString();
    
    // Verificar que tiene el formato correcto (YYYYMMDD)
    if (dateStr.length !== 8) {
        return "Fecha inválida";
    }
    
    try {
        const year = dateStr.substring(0, 4);
        const month = dateStr.substring(4, 6);
        const day = dateStr.substring(6, 8);
        return `${day}/${month}/${year}`;
    } catch (error) {
        console.error("Error en formatDate:", error);
        return "Error en fecha";
    }
}

function getDayOfWeek(dateNum) {
    const dateStr = dateNum.toString();
    const year = parseInt(dateStr.substring(0, 4));
    const month = parseInt(dateStr.substring(4, 6)) - 1;
    const day = parseInt(dateStr.substring(6, 8));
    
    const date = new Date(year, month, day);
    const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    return days[date.getDay()];
}

function getWindDirection(dirCode) {
    // Como 7timer no proporciona dirección del viento
    // 1. Omitir esta información
    // 2. Generar una dirección aleatoria para demostración
    // 3. Usar un valor fijo
    
    // Opción 2: Generar dirección aleatoria para demostración
    const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const randomIndex = Math.floor(Math.random() * directions.length);
    
    const directionNames = {
        "N": "Norte", "NE": "Noreste", "E": "Este", "SE": "Sureste",
        "S": "Sur", "SW": "Suroeste", "W": "Oeste", "NW": "Noroeste"
    };
    
    const selectedDir = directions[randomIndex];
    return directionNames[selectedDir] || selectedDir;
}
// ¡AGREGA AQUÍ LA NUEVA FUNCIÓN!
function getRealisticWeatherDetails(condition) {
    // Basado en la condición del clima, estimar humedad y precipitación
    const detailsMap = {
        "clear": { humidity: 40, precipitation: 0 },
        "pcloudy": { humidity: 55, precipitation: 0 },
        "mcloudy": { humidity: 65, precipitation: 10 },
        "cloudy": { humidity: 75, precipitation: 20 },
        "lightrain": { humidity: 85, precipitation: 40 },
        "rain": { humidity: 90, precipitation: 70 },
        "snow": { humidity: 80, precipitation: 60 },
        "ts": { humidity: 95, precipitation: 85 },
        "tsrain": { humidity: 95, precipitation: 90 },
        "humid": { humidity: 85, precipitation: 30 },
        "oshower": { humidity: 80, precipitation: 50 },
        "ishower": { humidity: 75, precipitation: 45 },
        "lightsnow": { humidity: 75, precipitation: 55 }
    };
    
    return detailsMap[condition] || { humidity: 65, precipitation: 10 };
}

function showError(message) {
    // ... tu código existente de showError
}

function showError(message) {
    loadingContainer.style.display = 'none';
    errorContainer.style.display = 'block';
    errorMessage.textContent = message;
}

// ================= INICIALIZACIÓN =================
function initApp() {
    // Cargar ciudades en los selectores
    loadCities();
    
    // Configurar eventos
    setupEventListeners();
    
    // Intentar cargar datos iniciales
    loadWeatherData(currentCity);
}

function loadCities() {
    // Limpiar selectores
    citySelect.innerHTML = '<option value="" disabled selected>Selecciona una ciudad</option>';
    cityButtons.innerHTML = '';
    
    // Agregar ciudades
    cities.forEach(city => {
        // Selector principal
        const option = document.createElement('option');
        option.value = city.name;
        option.textContent = `${city.name}, ${city.country}`;
        citySelect.appendChild(option);
        
        // Botones rápidos (4 primeros)
        if (cities.indexOf(city) < 4) {
            const button = document.createElement('button');
            button.className = 'city-btn';
            if (city.name === currentCity.name) button.classList.add('active');
            button.textContent = city.name;
            button.dataset.city = city.name;
            cityButtons.appendChild(button);
        }
    });
    
    citySelect.value = currentCity.name;
}

function setupEventListeners() {
    // Cambio de ciudad
    citySelect.addEventListener('change', function() {
        const selectedCityName = this.value;
        const selectedCity = cities.find(city => city.name === selectedCityName);
        if (selectedCity) {
            currentCity = selectedCity;
            updateCityButtons();
            loadWeatherData(currentCity);
        }
    });
    
    // Botones de ciudades rápidas
    cityButtons.addEventListener('click', function(e) {
        if (e.target.classList.contains('city-btn')) {
            const cityName = e.target.dataset.city;
            const selectedCity = cities.find(city => city.name === cityName);
            if (selectedCity) {
                currentCity = selectedCity;
                citySelect.value = cityName;
                updateCityButtons();
                loadWeatherData(currentCity);
            }
        }
    });
    
    // Botón reintentar
    retryBtn.addEventListener('click', function() {
        loadWeatherData(currentCity);
    });
    
    // Menú hamburguesa
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.querySelector('.nav-menu');
    if (hamburger) {
        hamburger.addEventListener('click', function() {
            navMenu.classList.toggle('active');
        });
    }
    
    // Modal de reserva
    const reservaBtn = document.getElementById('reservaBtn');
    const reservaModal = document.getElementById('reservaModal');
    const closeModal = document.querySelector('.close-modal');
    const reservaForm = document.getElementById('reservaForm');
    const destinoSelect = document.getElementById('destino');
    
    if (reservaBtn && reservaModal) {
        reservaBtn.addEventListener('click', function() {
            reservaModal.style.display = 'flex';
        });
        
        closeModal.addEventListener('click', function() {
            reservaModal.style.display = 'none';
        });
        
        window.addEventListener('click', function(e) {
            if (e.target === reservaModal) {
                reservaModal.style.display = 'none';
            }
        });
    }
    
    if (destinoSelect) {
        cities.forEach(city => {
            const option = document.createElement('option');
            option.value = city.name;
            option.textContent = `${city.name}, ${city.country}`;
            destinoSelect.appendChild(option);
        });
    }
    
    // SOLO ESTA PARTE SE CAMBIA:
// ================== FORMULARIO DE RESERVA ==================
// SOLO ESTA PARTE SE CAMBIA:
if (reservaForm) {
    reservaForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        // Obtener datos del formulario
        const nombre = document.getElementById('nombre').value;
        const email = document.getElementById('email').value;
        const destino = document.getElementById('destino').value;
        
        // Validación básica
        if (!nombre || !email || !destino) {
            alert('Por favor completa todos los campos.');
            return;
        }
        
        // Mostrar indicador de carga
        const submitBtn = reservaForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Enviando...';
        submitBtn.disabled = true;
        
        try {
            // Enviar datos al backend
            const response = await fetch('http://localhost:3001/api/reservas', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ nombre, email, destino })
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Mostrar mensaje de éxito
                alert(data.message);
                
                // Cerrar modal y limpiar formulario
                reservaModal.style.display = 'none';
                reservaForm.reset();
                
                // Mostrar confirmación en la consola
                console.log('✅ Reserva guardada:', {
                    id: data.reservaId,
                    nombre: nombre,
                    email: email,
                    destino: destino,
                    timestamp: new Date().toISOString()
                });
            } else {
                // Mostrar error del servidor
                alert(`Error: ${data.error || 'No se pudo procesar la reserva'}`);
                console.error('❌ Error del servidor:', data);
            }
            
        } catch (error) {
            // Mostrar error de conexión
            console.error('❌ Error al enviar reserva:', error);
            alert('Error de conexión. Por favor, intenta nuevamente.');
        } finally {
            // Restaurar botón
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });
}
    
    // Botón explorar
    const explorarBtn = document.getElementById('explorarBtn');
    if (explorarBtn) {
        explorarBtn.addEventListener('click', function() {
            document.querySelector('.city-selector').scrollIntoView({ behavior: 'smooth' });
        });
    }
}

function updateCityButtons() {
    const buttons = document.querySelectorAll('.city-btn');
    buttons.forEach(btn => {
        if (btn.dataset.city === currentCity.name) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// Iniciar aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', initApp);