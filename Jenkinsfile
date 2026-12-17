
pipeline {
  agent any

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Install and Test') {
      steps {
        bat 'npm install'
        bat 'npm test'
      }
    }

    stage('SonarQube Analysis') {
      steps {
        script {
          def scannerHome = tool 'SonarScanner'
          withSonarQubeEnv('SonarQube') {
            bat "\"${scannerHome}\\bin\\sonar-scanner.bat\""
          }
        }
      }
    }

    stage('Docker Build') {
      steps {
        bat 'docker build -t eventflow:%BUILD_NUMBER% .'
      }
    }

    stage('Run Container') {
      steps {
        bat 'docker rm -f eventflow-demo 2>NUL || exit /b 0'
        bat 'docker run -d --name eventflow-demo -p 3000:3000 -v eventflow-data:/app/data -e ADMIN_PASSWORD=ChangeThisBeforeDemo123! eventflow:%BUILD_NUMBER%'
      }
    }
  }
}
