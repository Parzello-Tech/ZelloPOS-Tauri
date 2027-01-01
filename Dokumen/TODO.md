# TODO — ZelloPOS Tauri

## Android / Play Store
- [ ] **Tambahkan iklan AdMob (Android)**
  - Integrasikan SDK / plugin AdMob ke project Android Tauri (`src-tauri/gen/android`).
  - Tambahkan kembali izin `com.google.android.gms.permission.AD_ID` di `src-tauri/gen/android/app/src/main/AndroidManifest.xml`.
  - Tambahkan `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-6360290376727097~2675779110" />` di dalam `<application>` (App ID produksi dari `pos_mobile_fork`).
  - Perbarui pernyataan **ID Iklan (AD_ID)** di Google Play Console menjadi **"Ya"** kembali saat rilis versi yang sudah memasang AdMob.
