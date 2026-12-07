# SafeSpace

CAT304 Project

## How to Run SafeSpace Locally

Follow these steps to set up and run the SafeSpace application on your computer.

### 1. Prerequisites

Make sure you have installed:

- **Git** – to clone the project.
- **Node.js and npm** – for the React Native / Expo frontend.
- **Java JDK 25** – for the Spring Boot backend.
- **Android Studio** – for Android emulator support (optional if using a physical phone).
- **Expo Go** – for normal application testing.
- **SafeSpace Development App** – for testing Firebase push notifications.

**Note:** Maven is managed through the included Maven Wrapper. You do not need to install Maven separately.

### 2. Clone the Repository

Open CMD and run:

```cmd
git clone https://github.com/iynixx/SafeSpace.git
cd SafeSpace
```

Install frontend dependencies:

```cmd
cd mobile
npm install
cd ..
```

### 3. Start the Backend Server

Open the first CMD terminal.

Navigate to your SafeSpace project folder. For example:

```cmd
cd /d C:\Users\User\SafeSpace-GitHub
```

Start the backend:

```cmd
start-backend.bat
```

Wait until the following message appears:

```text
Started SafeSpaceApplication
```

The backend runs on port `8080`.

Keep this terminal open.

### 4. Start the Frontend

Open a second CMD terminal and navigate to the `mobile` folder:

```cmd
cd /d C:\Users\User\SafeSpace-GitHub\mobile
```

Choose one of the following options.

#### Option A: Normal Testing with Expo Go

Run:

```cmd
start-expo-go.bat
```

Scan the displayed QR code using Expo Go on your phone.

#### Option B: Testing with the Development App

Use this option when testing Firebase push notifications.

Run:

```cmd
start-expo-dev.bat
```

Scan the displayed QR code using the SafeSpace Development App.

### 5. Network Requirements

- Connect your computer and mobile phone to the same Wi-Fi network.
- The Expo startup scripts automatically detect your computer's Wi-Fi IPv4 address.
- The scripts automatically configure the frontend API address.
- You do not need to manually update the `.env` file whenever your IP address changes.
- If the application cannot connect to the backend, check that the backend is running and that Windows Firewall allows the required connections.

### 6. Important Notes

- Keep both backend and frontend terminal windows open while using the application.
- Backend uses port `8080`.
- Expo uses port `8081` by default.
- After restarting your computer, repeat Steps 3 and 4.
- Run only one Expo mode at a time unless you intentionally configure different ports.

### Quick Reference

| Purpose | Startup command |
|---|---|
| Backend | `start-backend.bat` |
| Normal testing | `start-expo-go.bat` |
| Push notification testing | `start-expo-dev.bat` |
