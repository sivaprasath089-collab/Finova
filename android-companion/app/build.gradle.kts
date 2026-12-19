plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.finova.companion"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.finova.companion"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "0.2.0"
        buildConfigField("String", "SUPABASE_URL", "\"https://kofsvbivhxwqgojnprqf.supabase.co\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"sb_publishable_Aet1kraZxu1ZGymav5o1kw_s30H91FI\"")
        buildConfigField("String", "FINOVA_WEB_URL", "\"https://sivaprasath089-collab.github.io/Finova/\"")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    signingConfigs {
        create("release") {
            val keystorePath = System.getenv("ANDROID_UPLOAD_KEYSTORE_PATH")
            val keystorePassword = System.getenv("ANDROID_UPLOAD_KEYSTORE_PASSWORD")
            val keyAliasValue = System.getenv("ANDROID_UPLOAD_KEY_ALIAS")
            val keyPasswordValue = System.getenv("ANDROID_UPLOAD_KEY_PASSWORD")
            if (!keystorePath.isNullOrBlank() &&
                !keystorePassword.isNullOrBlank() &&
                !keyAliasValue.isNullOrBlank() &&
                !keyPasswordValue.isNullOrBlank()
            ) {
                storeFile = file(keystorePath)
                storePassword = keystorePassword
                keyAlias = keyAliasValue
                keyPassword = keyPasswordValue
            }
        }
    }

    // Lite is a separate installable edition that deliberately excludes the notification listener.
    // The full UPI companion remains available on its existing branch.
    flavorDimensions += "edition"
    productFlavors {
        create("full") {
            dimension = "edition"
        }
        create("lite") {
            dimension = "edition"
            applicationIdSuffix = ".lite"
            versionNameSuffix = "-lite"
        }
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            val signingReady = listOf(
                "ANDROID_UPLOAD_KEYSTORE_PATH",
                "ANDROID_UPLOAD_KEYSTORE_PASSWORD",
                "ANDROID_UPLOAD_KEY_ALIAS",
                "ANDROID_UPLOAD_KEY_PASSWORD"
            ).all { !System.getenv(it).isNullOrBlank() }
            if (signingReady) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    buildFeatures { buildConfig = true }
}

dependencies {
    implementation("androidx.security:security-crypto:1.1.0")
    implementation("androidx.work:work-runtime-ktx:2.10.1")
    testImplementation("junit:junit:4.13.2")
}
