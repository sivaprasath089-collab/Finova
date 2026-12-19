plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.finova.companion"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.finova.companion"
        // Android 8.0 Oreo is API 26. Keep all runtime code compatible with API 26+.
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}
