# OEM Excel Parameter Matrix Comparator

Full-stack **Angular + Node.js** application that reads `.xlsx` / `.xls` files from `oem-data/` (or uploaded folders), groups matching and similar **Descriptions** across all OEMs, and displays each OEM's separated **Parameters** in a live-updating comparison matrix.

## Features
- **Auto-Loads by Default:** Opens straight into the OEM parameter matrix from `oem-data/`.
- **Live File Sync:** Automatically refreshes the UI whenever any `.xlsx` file in `oem-data/` is added or edited.
- **Smart Search:** Search by **OEM** (e.g. `bajaj`), **Parameter** (e.g. `leadby` matches `Lead By`, `Lead_By`, `leadby`), or **Description** (exact & similar word matching).
- **Future Database Ready:** Uses `backend/adapters/dataSourceAdapter.js` so you can plug in PostgreSQL, MySQL, or MongoDB later without changing the frontend.

## Quick Start

1. Drop your OEM folders and `.xlsx` files into **`oem-data/`**.
2. **Backend (Terminal 1):**
   ```bash
   cd backend
   npm install
   npm start
   ```
3. **Frontend (Terminal 2):**
   ```bash
   cd frontend
   npm install
   npm start
   ```
4. Open **`http://localhost:4200`**.
