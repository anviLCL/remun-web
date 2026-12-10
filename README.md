# RemunWeb — Sistema de Remuneraciones Chile (Multi-Empresa)

Aplicación web full-stack de **Remuneraciones de Chile** construida con **Next.js 16 (App Router) + TypeScript + Tailwind CSS + SQLite (`node:sqlite`)**, diseñada para operar múltiples empresas agrícolas y comerciales con integración directa de cosecha desde **Sistema Sofía**.

## Funcionalidades principales
- **Multi-empresa y Multi-periodo:** gestión simultánea de empresas con su CCAF, Mutualidad, parámetros mensuales y respaldo por periodo (`AAAA-MM`).
- **Sistema Sofía (CSV de cosecha por kg):**
  - Importación multi-archivo en el formato real sin encabezado (`DD-MM-YYYY_FG.csv` → `RUT;KG;DD-MM-YYYY`).
  - Tarifario configurable por código de fruta/faena (**`FE`**, **`FG`**, **`FQ`** y códigos personalizados en `$/kg`).
  - Bloqueo automático de duplicados en base de datos por `(Empresa + Periodo + RUT + Fecha + Código)`.
  - Alta rápida de temporeros sin ficha (con movimiento Previred Cód. `7`) y aplicación consolidada directa a las liquidaciones del mes.
- **Motor de Remuneraciones Chile (2026):**
  - UF, UTM (recalcula automáticamente la Tabla de Impuesto Único 2ª Categoría), sueldo mínimo, topes imponibles AFP/Salud/AFC, factor horas extras, SIS, distribución CCAF/Fonasa (4,2% / 2,8%), cargas familiares por tramos y aportes Reforma Previsional (`% Expectativa de Vida` y `% Rentabilidad Protegida`).
- **Exportaciones oficiales:**
  - **Previred 105 campos** separados por punto y coma (`;`), incluyendo líneas `00` (principal) y `01` (movimientos adicionales en el mismo mes).
  - **Libro de Remuneraciones Electrónico (LRE / L.E.)** para la Dirección del Trabajo.
  - **Libro de Remuneraciones Excel (CSV)** y **Nómina Bancaria (CSV)**.
- **Movimientos de Trabajadores para Previred (`0`–`13`):** contrataciones, retiros, licencias médicas, accidentes del trabajo, permisos sin goce y ausentismos.
- **Contratos y Finiquitos legales imprimibles (PDF):** Obra/Faena agrícola, Plazo Fijo, Indefinido y calculadora legal de finiquitos (Art. 159 / 160 / 161 / 163) con registro automático del retiro Previred (Cód. `2`).
- **Bitácora de auditoría** de cambios por usuario.

---

## Requisitos
- **Node.js 22.5 o superior** (utiliza `node:sqlite` nativo, sin compilación C++ adicional).

## Instalación y ejecución local

```bash
git clone https://github.com/anviLCL/remun-web.git
cd remun-web
npm install
npm run dev
```

Luego abre `http://localhost:3000` en tu navegador.

La base de datos SQLite se crea e inicializa automáticamente en `data/remunweb.db` con empresas de ejemplo, tarifas iniciales (`FE`, `FG`, `FQ`) y parámetros 2026.

## Modo producción (con login obligatorio)

Para activar la pantalla de login obligatoria en un servidor productivo, define las variables de entorno:

```bash
export REMUNWEB_REQUIRE_LOGIN=true
export REMUNWEB_SECRET="cambia-esta-clave-por-una-segura"
npm run build
npm run start
```

Credenciales iniciales precargadas:
- **Correo:** `admin@agrotrigo.cl`
- **Contraseña:** `admin123`

## Despliegue en Railway

El repositorio incluye `Dockerfile` (con **Node.js 22** para `node:sqlite`), `.dockerignore` y `railway.toml` listos para desplegar:

1. En [Railway](https://railway.com), crea un proyecto nuevo → **Deploy from GitHub repo** → selecciona `anviLCL/remun-web`.
2. Agrega un **Volume** al servicio con **Mount Path** `/app/data` (indispensable para que la base de datos SQLite `remunweb.db` persista entre despliegues).
3. En la pestaña **Variables**, configura:
   - `REMUNWEB_REQUIRE_LOGIN=true`
   - `REMUNWEB_SECRET=<una-clave-larga-y-aleatoria>`
4. En **Settings → Networking**, haz clic en **Generate Domain** para obtener tu URL pública con HTTPS.

