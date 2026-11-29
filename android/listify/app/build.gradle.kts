plugins {
    id("com.android.application")
}

android {
    namespace = "studio.mystify.listify"
    compileSdk = 35

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = "studio.mystify.listify"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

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
}

tasks.register<Exec>("makeSounds") {
    workingDir = rootProject.projectDir
    commandLine("python3", "tools/make_sounds.py")
}

tasks.named("preBuild").configure {
    dependsOn("makeSounds")
}
