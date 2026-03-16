# Kits-Arcade Gestión 🕹️

Una aplicación moderna y eficiente para la gestión financiera de kits arcade. Controla tus ingresos, gastos y tendencias de venta con una interfaz elegante y herramientas de análisis potentes.

## ✨ Características

- **Dashboard Interactivo**: Gráficos dinámicos para visualizar el flujo de caja, gastos por categoría y tendencias de venta.
- **Gestión de Productos**: Clasificación por categorías (Wallapop, Ebay, etc.) y subproductos personalizados.
- **Consultas Rápidas**: Obtén instantáneamente datos sobre tus productos más vendidos, mejores periodos de beneficios y categorías más rentables.
- **Exportación PDF Profesional**: Genera informes completos que incluyen gráficos, resúmenes de consultas y el historial detallado de movimientos.
- **Modo Maximizado**: Visualización inmersiva de gráficos y tablas.
- **Base de Datos Local**: Almacenamiento persistente y seguro mediante SQLite.

## 🚀 Tecnologías

El proyecto utiliza un stack moderno para garantizar el rendimiento y la portabilidad:

- **Frontend**: [Vite](https://vitejs.dev/) + Vanilla JS / CSS.
- **Gráficos**: [Chart.js](https://www.chartjs.org/).
- **Exportación**: [jsPDF](https://github.com/parallax/jsPDF) + [AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable).
- **Backend**: [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/).
- **Base de Datos**: [SQLite](https://www.sqlite.org/).
- **Portabilidad**: Preparado para [Electron](https://www.electronjs.org/).

## 🛠️ Instalación y Uso

### Prerrequisitos

- Node.js (v16 o superior recomendado).

### Pasos para ejecutar localmente

1. **Clonar el repositorio**:
   ```bash
   git clone https://github.com/tu-usuario/kits-gestion.git
   cd kits-gestion
   ```

2. **Instalar dependencias**:
   ```bash
   npm install
   ```

3. **Ejecutar en modo desarrollo**:
   Este comando lanza tanto el servidor de la base de datos como el frontend de Vite simultáneamente:
   ```bash
   npm run dev:all
   ```

4. **Acceder a la aplicación**:
   Abre tu navegador en `http://localhost:5173`.

## 📦 Estructura del Proyecto

- `/src`: Lógica y estilos del frontend.
- `/server`: Servidor API y configuración de la base de datos local.
- `index.html`: Punto de entrada de la aplicación.
- `electron_main.js`: Configuración para convertir la app en ejecutable de escritorio.

## 📄 Licencia

Este proyecto es privado. Consulta con el autor para más información.

---
Desarrollado con ❤️ por Jordi-bit.
