# IHIS Android Patient App (Kotlin + Compose)

Android client scaffold for IHIS pilot usage.

## Features in this scaffold

- Login with API credentials
- Timeline fetch for selected/current patient
- Consent listing and grant/revoke actions (role dependent)
- Activity log for field demos

## Open in Android Studio

1. Open folder:
   - `/Users/vincentdania/Documents/ihims/apps/android-patient`
2. Let Android Studio sync Gradle files.
3. Run on emulator/device.

## API endpoint

Configured in `app/build.gradle.kts`:

- `http://10.0.2.2:4000/` (Android emulator loopback to host machine)

For a physical device, change `API_BASE_URL` to your machine IP, for example:
- `http://192.168.1.20:4000/`

## Note

Gradle wrapper files are not included in this scaffold. Android Studio can generate/manage wrappers during project setup.
