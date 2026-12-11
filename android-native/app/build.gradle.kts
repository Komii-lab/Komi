import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

fun loadEnvMap(repoRoot: File): Map<String, String> {
    val map = linkedMapOf<String, String>()
    for (fileName in listOf(".env", ".env.local")) {
        val envFile = repoRoot.resolve(fileName)
        if (envFile.exists() && envFile.isFile) {
            for (rawLine in envFile.readLines(Charsets.UTF_8)) {
                val line = rawLine.trim()
                if (line.isEmpty() || line.startsWith("#")) continue
                val eqIndex = line.indexOf('=')
                if (eqIndex <= 0) continue
                val key = line.substring(0, eqIndex).trim().removePrefix("export ").trim()
                var value = line.substring(eqIndex + 1).trim()
                if ((value.startsWith("\"") && value.endsWith("\"") && value.length >= 2) ||
                    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
                ) {
                    value = value.substring(1, value.length - 1)
                }
                if (key.isNotEmpty()) {
                    map[key] = value
                }
            }
        }
    }
    return map
}

val envMap = loadEnvMap(rootProject.projectDir.parentFile)
val rawApiBaseUrl = listOf(
    envMap["KOMI_API_BASE_URL"],
    envMap["NEXT_PUBLIC_APP_URL"],
    envMap["NEXT_PUBLIC_SITE_URL"],
    System.getenv("KOMI_API_BASE_URL"),
    System.getenv("NEXT_PUBLIC_APP_URL"),
    System.getenv("NEXT_PUBLIC_SITE_URL")
).firstOrNull { !it.isNullOrBlank() } ?: "https://komi-lab.vercel.app"

val apiBaseUrl = rawApiBaseUrl.trim().trimEnd('/').replace("\"", "\\\"")
val buildDate = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

val keystoreProperties = Properties()
val nativeKeystoreFile = file("../keystore.properties")
val legacyKeystoreFile = file("../../android/keystore.properties")
val keystoreFile = if (nativeKeystoreFile.exists()) nativeKeystoreFile else legacyKeystoreFile
val hasKeystoreFile = keystoreFile.exists()
if (hasKeystoreFile) {
    keystoreFile.inputStream().use { keystoreProperties.load(it) }
}
val storeFilePath = keystoreProperties.getProperty("storeFile")?.trim().orEmpty()
val hasKeystore = hasKeystoreFile &&
    storeFilePath.isNotEmpty() &&
    keystoreFile.parentFile.resolve(storeFilePath).exists()

android {
    namespace = "app.komi.staff"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.komi.staff"
        minSdk = 24
        targetSdk = 35
        versionCode = 26
        versionName = "3.0.3-native"

        buildConfigField("String", "API_BASE_URL", "\"$apiBaseUrl\"")
        buildConfigField("String", "BUILD_DATE", "\"$buildDate\"")
        buildConfigField("String", "APP_VERSION_NAME", "\"3.0.3-native\"")
    }

    if (hasKeystore) {
        signingConfigs {
            create("release") {
                storeFile = keystoreFile.parentFile.resolve(storeFilePath)
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasKeystore) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.15"
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.3")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.3")
    implementation("androidx.activity:activity-compose:1.9.0")
    implementation(platform("androidx.compose:compose-bom:2024.06.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended:1.6.8")
    implementation("androidx.work:work-runtime-ktx:2.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20231013")
}
