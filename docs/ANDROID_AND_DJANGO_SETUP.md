# Android & Django Backend Setup Guide

This guide covers building and running the React Native Android client (`/mobile`) and Django REST + MySQL backend (`/backend`) in an external environment equipped with Android Studio / EAS and MySQL 8.

> **Preview Sandbox Notice:** The AI Studio Build container runs only the Node.js Web + Express + SQLite workspace (`npm run dev` on port `3000`). Java JDK, Gradle, Android SDK, `adb`, Python `pip`, and MySQL are not installed in the container, so Android APK compilation and live Django/MySQL execution must be run externally using the steps below.

---

## 1. Backend Setup (Django REST Framework + MySQL)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create a MySQL 8 database and configure environment variables:

```sql
CREATE DATABASE smartlife CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'smartlife_user'@'localhost' IDENTIFIED BY 'replace-with-strong-password';
GRANT ALL PRIVILEGES ON smartlife.* TO 'smartlife_user'@'localhost';
FLUSH PRIVILEGES;
```

```bash
export DJANGO_SECRET_KEY="replace-with-random-secret"
export DB_NAME="smartlife"
export DB_USER="smartlife_user"
export DB_PASSWORD="replace-with-strong-password"
export DB_HOST="127.0.0.1"
export DB_PORT="3306"
export GEMINI_API_KEY="your-gemini-api-key"

python manage.py makemigrations workspace
python manage.py migrate
python manage.py test workspace
python manage.py runserver 0.0.0.0:8000
```

Interactive OpenAPI Swagger docs will be available at `http://localhost:8000/api/docs/`.

---

## 2. React Native Android Setup (`/mobile`)

```bash
cd mobile
npm install
npm run typecheck
npm test
```

Point the mobile client to your Django backend (`10.0.2.2` routes to localhost inside the Android Emulator):

```bash
export EXPO_PUBLIC_API_URL="http://10.0.2.2:8000/api"
```

### Run on Android Emulator / Physical Device

```bash
npx expo prebuild --platform android
npx expo run:android
```

### Build Android APK / App Bundle (EAS)

```bash
npx eas-cli build --platform android --profile preview      # Distributable APK
npx eas-cli build --platform android --profile production   # Play Store AAB
```

---

## 3. Source Line-Count Audit Script

From the repository root, run:

```bash
node scripts/count-lines.mjs
```

The script separates React Native mobile source, Django backend source, Express web backend, legacy React web frontend, tests, documentation, and configuration files while excluding `node_modules`, `dist`, `data`, lockfiles, and binary assets.
