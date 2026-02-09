// server.js - Backend para consumir API 7Timer y manejar reservas SQLite
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3002;

// Configuración
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Servir archivos estáticos

// Base de datos
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
    if (err) {
        console.error('❌ Error al conectar con SQLite:', err.message);
    } else {
        console.log('✅ Conectado a la base de datos SQLite');
        
        // Verificar que la tabla de reservas existe
        db.run(`
            CREATE TABLE IF NOT EXISTS reservas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                email TEXT NOT NULL,
                destino TEXT NOT NULL,
                fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                estado TEXT DEFAULT 'pendiente'
            )
        `, (err) => {
            if (err) {
                console.error('❌ Error al verificar tabla reservas:', err);
            } else {
                console.log('✅ Tabla "reservas" verificada/creada');
            }
        });
    }
});

// Base de datos de ciudades (para la API del clima)
const citiesDB = {
    'paris': { lat: 48.8566, lon: 2.3522, name: "París", country: "Francia" },
    'london': { lat: 51.5074, lon: -0.1278, name: "Londres", country: "Reino Unido" },
    'madrid': { lat: 40.4168, lon: -3.7038, name: "Madrid", country: "España" },
    'rome': { lat: 41.9028, lon: 12.4964, name: "Roma", country: "Italia" },
    'berlin': { lat: 52.5200, lon: 13.4050, name: "Berlín", country: "Alemania" },
    'amsterdam': { lat: 52.3676, lon: 4.9041, name: "Ámsterdam", country: "Países Bajos" }
};

// Endpoint para obtener clima de una ciudad
app.get('/api/weather/:cityId', async (req, res) => {
    try {
        const cityId = req.params.cityId.toLowerCase();
        const city = citiesDB[cityId];
        
        if (!city) {
            return res.status(404).json({ error: 'Ciudad no encontrada' });
        }
        
        console.log(`🌍 Consultando API 7Timer para: ${city.name}`);
        
        // Consultar API 7Timer
        const apiUrl = `http://www.7timer.info/bin/api.pl?lon=${city.lon}&lat=${city.lat}&product=civillight&output=json`;
        const response = await fetch(apiUrl);
        
        if (!response.ok) {
            throw new Error(`Error en API 7Timer: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Verificar que tenemos datos
        if (!data.dataseries || !Array.isArray(data.dataseries)) {
            throw new Error('Datos inválidos de la API');
        }
        
        // Preparar respuesta
        const forecast = data.dataseries.slice(0, 7).map(day => ({
            date: day.date,
            temp2m: day.temp2m,
            weather: day.weather,
            wind10m_max: day.wind10m_max || 3,
            rh2m: day.rh2m || 65,
            prec_amount: day.prec_amount || 0
        }));
        
        res.json({
            success: true,
            city: {
                name: city.name,
                country: city.country
            },
            forecast: forecast,
            timestamp: new Date().toISOString(),
            source: '7Timer API'
        });
        
    } catch (error) {
        console.error('❌ Error en backend:', error);
        res.status(500).json({
            success: false,
            error: 'Error al obtener datos meteorológicos',
            message: error.message
        });
    }
});

// ================== ENDPOINTS PARA RESERVAS SQLite ==================

// 1. Endpoint para guardar reservas en SQLite
app.post('/api/reservas', (req, res) => {
    try {
        const { nombre, email, destino } = req.body;
        
        console.log(`📝 Recibiendo reserva: ${nombre}, ${email}, ${destino}`);
        
        // Validación básica
        if (!nombre || !email || !destino) {
            return res.status(400).json({
                success: false,
                error: 'Todos los campos son obligatorios'
            });
        }
        
        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                success: false,
                error: 'Formato de email inválido'
            });
        }
        
        // Insertar en la base de datos
        const sql = `INSERT INTO reservas (nombre, email, destino) VALUES (?, ?, ?)`;
        
        db.run(sql, [nombre, email, destino], function(err) {
            if (err) {
                console.error('❌ Error al insertar reserva:', err.message);
                return res.status(500).json({
                    success: false,
                    error: 'Error al guardar la reserva en la base de datos',
                    details: err.message
                });
            }
            
            console.log(`✅ Reserva guardada con ID: ${this.lastID}`);
            
            res.json({
                success: true,
                message: `¡Gracias ${nombre}! Hemos recibido tu solicitud para ${destino}. Un agente se pondrá en contacto contigo en ${email} en las próximas 24 horas.`,
                reservaId: this.lastID,
                timestamp: new Date().toISOString()
            });
        });
        
    } catch (error) {
        console.error('❌ Error en POST /api/reservas:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor',
            details: error.message
        });
    }
});

// 2. Endpoint para ver todas las reservas (para desarrollo/admin)
app.get('/api/reservas', (req, res) => {
    const sql = `SELECT * FROM reservas ORDER BY fecha_creacion DESC`;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('❌ Error al obtener reservas:', err);
            return res.status(500).json({
                success: false,
                error: 'Error al obtener reservas'
            });
        }
        
        res.json({
            success: true,
            count: rows.length,
            reservas: rows,
            message: 'Reservas obtenidas correctamente'
        });
    });
});

// 3. Endpoint para ver estadísticas de reservas
app.get('/api/reservas/estadisticas', (req, res) => {
    const sql = `
        SELECT 
            COUNT(*) as total,
            COUNT(DISTINCT email) as usuarios_unicos,
            destino,
            COUNT(*) as cantidad,
            DATE(fecha_creacion) as fecha
        FROM reservas 
        GROUP BY destino, DATE(fecha_creacion)
        ORDER BY cantidad DESC
    `;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('❌ Error al obtener estadísticas:', err);
            return res.status(500).json({
                success: false,
                error: 'Error al obtener estadísticas'
            });
        }
        
        res.json({
            success: true,
            estadisticas: rows
        });
    });
});

// 4. Endpoint para obtener ciudades disponibles
app.get('/api/ciudades', (req, res) => {
    const ciudades = Object.entries(citiesDB).map(([id, data]) => ({
        id,
        name: data.name,
        country: data.country,
        lat: data.lat,
        lon: data.lon
    }));
    
    res.json({
        success: true,
        ciudades: ciudades
    });
});

// 5. Endpoint para obtener reservas por email
app.get('/api/reservas/email/:email', (req, res) => {
    const email = req.params.email;
    const sql = `SELECT * FROM reservas WHERE email = ? ORDER BY fecha_creacion DESC`;
    
    db.all(sql, [email], (err, rows) => {
        if (err) {
            console.error('❌ Error al obtener reservas por email:', err);
            return res.status(500).json({
                success: false,
                error: 'Error al obtener reservas'
            });
        }
        
        res.json({
            success: true,
            count: rows.length,
            reservas: rows
        });
    });
});

// Endpoint de prueba
app.get('/api/test', (req, res) => {
    // Verificar conexión a la base de datos
    db.get("SELECT COUNT(*) as count FROM sqlite_master WHERE type='table'", (err, row) => {
        const dbStatus = err ? '❌ Error' : '✅ Conectada';
        
        res.json({
            message: 'Backend funcionando correctamente',
            database: dbStatus,
            tables: row ? row.count : 'N/A',
            cities: Object.keys(citiesDB),
            endpoints: [
                'GET /api/test',
                'GET /api/weather/:cityId',
                'POST /api/reservas',
                'GET /api/reservas',
                'GET /api/ciudades',
                'GET /api/reservas/estadisticas',
                'GET /api/reservas/email/:email'
            ]
        });
    });
});

// Ruta para ver la base de datos en navegador (solo desarrollo)
app.get('/admin/db-view', (req, res) => {
    const sql = `SELECT * FROM reservas ORDER BY id DESC`;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            return res.status(500).send(`Error: ${err.message}`);
        }
        
        let html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Admin - Base de Datos</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    table { border-collapse: collapse; width: 100%; margin-top: 20px; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background-color: #f2f2f2; }
                    tr:nth-child(even) { background-color: #f9f9f9; }
                    .success { color: green; }
                    .error { color: red; }
                </style>
            </head>
            <body>
                <h1>📊 Base de Datos de Reservas</h1>
                <p>Total de reservas: ${rows.length}</p>
        `;
        
        if (rows.length > 0) {
            html += `
                <table>
                    <tr>
                        <th>ID</th>
                        <th>Nombre</th>
                        <th>Email</th>
                        <th>Destino</th>
                        <th>Fecha</th>
                        <th>Estado</th>
                    </tr>
            `;
            
            rows.forEach(row => {
                html += `
                    <tr>
                        <td>${row.id}</td>
                        <td>${row.nombre}</td>
                        <td>${row.email}</td>
                        <td>${row.destino}</td>
                        <td>${new Date(row.fecha_creacion).toLocaleString()}</td>
                        <td>${row.estado}</td>
                    </tr>
                `;
            });
            
            html += `</table>`;
        } else {
            html += `<p class="error">No hay reservas en la base de datos.</p>`;
        }
        
        html += `
                <br>
                <a href="/api/reservas">Ver datos en JSON</a> | 
                <a href="/api/test">Test del sistema</a>
            </body>
            </html>
        `;
        
        res.send(html);
    });
});

// Ruta raíz
app.get('/', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>EuroWeather Backend</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 40px; }
                h1 { color: #3a86ff; }
                .endpoint { background: #f5f5f5; padding: 10px; margin: 5px 0; border-left: 4px solid #3a86ff; }
                .method { font-weight: bold; color: #8338ec; }
            </style>
        </head>
        <body>
            <h1>🌍 EuroWeather Backend API</h1>
            <p>Servidor funcionando correctamente en puerto ${PORT}</p>
            
            <h2>📡 Endpoints disponibles:</h2>
            <div class="endpoint">
                <span class="method">GET</span> <code>/api/test</code> - Verificar estado del servidor
            </div>
            <div class="endpoint">
                <span class="method">GET</span> <code>/api/weather/:cityId</code> - Pronóstico del tiempo
            </div>
            <div class="endpoint">
                <span class="method">POST</span> <code>/api/reservas</code> - Crear nueva reserva
            </div>
            <div class="endpoint">
                <span class="method">GET</span> <code>/api/reservas</code> - Ver todas las reservas
            </div>
            <div class="endpoint">
                <span class="method">GET</span> <code>/api/ciudades</code> - Lista de ciudades
            </div>
            <div class="endpoint">
                <span class="method">GET</span> <code>/admin/db-view</code> - Vista admin de la base de datos
            </div>
            
            <br>
            <p><a href="/api/test">🔗 Probar conexión</a></p>
            <p><a href="/admin/db-view">📊 Ver base de datos</a></p>
            
            <h3>🌐 Frontend:</h3>
            <p>El frontend debe estar en la misma carpeta que este servidor.</p>
            <p>Accede a <a href="/index.html">index.html</a> para usar la aplicación.</p>
        </body>
        </html>
    `);
});

// Manejo de errores 404
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint no encontrado',
        available: [
            '/api/test',
            '/api/weather/:cityId',
            '/api/reservas'
        ]
    });
});

// ================== INICIAR SERVIDOR ==================

app.listen(PORT, () => {
    console.log(`
    ============================================
    ✅ Backend EuroWeather ejecutándose
    🔗 URL: http://localhost:${PORT}
    ============================================
    
    🌍 Endpoints principales:
       - GET  /api/test                    - Verificar estado
       - GET  /api/weather/:cityId         - Pronóstico del tiempo
       - POST /api/reservas                - Crear reserva (Base de Datos SQLite)
       - GET  /api/reservas                - Ver todas las reservas
       - GET  /admin/db-view               - Vista admin de base de datos
    
    📁 Archivo de base de datos: ${dbPath}
    
    🚀 Frontend disponible en: http://localhost:${PORT}/index.html
    ============================================
    `);
});

// Manejar cierre de la aplicación
process.on('SIGINT', () => {
    db.close((err) => {
        if (err) {
            console.error('❌ Error al cerrar la base de datos:', err.message);
        } else {
            console.log('✅ Base de datos cerrada correctamente');
        }
        process.exit(0);
    });
});