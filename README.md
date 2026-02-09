[README.md](https://github.com/user-attachments/files/25194724/README.md)
# Backend Meteorológico - Instalación y Uso

## Instalación:
1. Instalar Node.js (v16 o superior)
2. Navegar a la carpeta backend: `cd backend`
3. Instalar dependencias: `npm install`

## Ejecución:
- Desarrollo: `npm run dev`
- Producción: `npm start`

## Endpoints disponibles:
- GET `/` - Información de la API
- GET `/api/cities` - Lista de ciudades disponibles
- GET `/api/weather/:cityName` - Pronóstico para ciudad específica

## Ejemplos de uso:
```bash
# Obtener ciudades
curl http://localhost:3001/api/cities

# Obtener pronóstico de París
curl http://localhost:3001/api/weather/paris
# 🌤️ EuroWeather - Proyecto Meteorológico Profesional

Sistema completo de pronóstico meteorológico con backend propio que consume la API 7Timer.

## 🎯 Características Principales

- ✅ **Backend Node.js/Express** propio que elimina problemas de CORS
- ✅ **Datos REALES** de la API 7Timer (sin simulaciones)
- ✅ **Arquitectura profesional** Full Stack
- ✅ **Manejo completo de errores** HTTP/API
- ✅ **Interfaz moderna y responsive**
- ✅ **Documentación técnica completa**

## 🏗️ Arquitectura
