plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.aerovis.tv"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.aerovis.tv"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1"
    }

    // the web app (the web/ folder at the repo root) goes into assets as-is
    sourceSets["main"].assets.srcDir("../../web")

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    // Android Auto (the car's screen)
    implementation("androidx.car.app:app:1.4.0")
}
