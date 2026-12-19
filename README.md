# Foro Académico

**Matías Muñoz**
Ingeniería en Desarrollo de Software, Duoc UC
Desarrollo Full Stack III (DSY2205), Evaluación Final Transversal, Semana 9

Tienda de accesorios tecnológicos con cinco productos, pago simulado, pedidos propios y administración de entregas. Incluye el foro responsive sobre Programación, Bases de datos, Desarrollo web, Ciberseguridad e Inteligencia artificial. Angular consume las API REST de Usuarios, Foro y Moderación. Los datos se conservan en Oracle. El diseño visual y la estructura de navegación provienen de la Experiencia 2.

## Código fuente

| Ruta | Contenido |
| --- | --- |
| `frontend` | Angular 21, Bootstrap 5.3, formularios reactivos, rutas, cliente HTTP, pruebas Karma y configuración SonarQube. |
| `sistema-foros-en-linea` | Servicios Spring Boot de usuarios, foro y moderación, módulo común, manifiestos y colección Postman. |
| `scripts` | Esquemas Oracle, datos de evaluación, migraciones y consultas de verificación. |
| `arquetipo-servicio` | Arquetipo Maven de un servicio con aplicación, controlador, DTO, servicio y Actuator. |

## Aplicación local en Windows

Requisitos de la evaluación. Node.js 24, Java 21, Maven, Chrome y Docker Desktop para Oracle Free y la bandeja SMTP local. Angular, los tres servicios, Karma y SonarQube pueden ejecutarse directamente en Windows.

1. Desde `sistema-foros-en-linea`, copia `.env.ejemplo` a `.env`. Configura las claves locales de Oracle y un secreto JWT aleatorio de al menos 32 bytes.
2. Ejecuta `docker compose up -d --wait oracle correo`. En una instalación nueva, el contenedor aplica los scripts automáticamente. Si conservas un Oracle de la semana 5, ejecuta `scripts/06_recuperacion.sql` como `MM_USUARIOS` antes de arrancar esta versión. Para una base de Semana 8, ejecuta `scripts/07_tienda.sql` como `MM_FORO` una única vez. La configuración Compose de Semana 9 utiliza un volumen independiente.
3. En `sistema-foros-en-linea`, ejecuta `mvn verify` o `.\mvnw.cmd verify`. Con `JAVA_HOME` apuntando al JDK 21, abre tres terminales en ese directorio y ejecuta un servicio por terminal.

   ```powershell
   .\herramientas\iniciar-usuarios.ps1
   .\herramientas\iniciar-foro.ps1
   .\herramientas\iniciar-moderacion.ps1
   ```

4. En `frontend`, ejecuta `npm ci` y `npm start`. Accede a `http://localhost:4200`. El proxy local dirige las solicitudes a los servicios de los puertos 8081, 8082 y 8083. Sus comprobaciones están disponibles en `/actuator/health`.
5. La recuperación envía un mensaje a la bandeja SMTP de evaluación en `http://localhost:8025`. Registra una cuenta de prueba para comprobar el cambio de contraseña. En la pantalla local de ingreso también están las cuentas precargadas de usuario y administrador.

La ejecución opcional de la aplicación completa en Docker usa `docker compose up -d --build` desde `sistema-foros-en-linea` y la interfaz queda en `http://localhost:8080`. Usa los mismos esquemas Oracle y el mismo proxy por origen. La ejecución de Karma y SonarQube se realiza en el host.

## Pruebas y cobertura

Desde `frontend`, ejecuta `npm test -- --no-watch`. Si Chrome no se detecta automáticamente, define `CHROME_BIN` con la ruta del ejecutable. Karma exige un mínimo global del 80 % en sentencias, ramas, funciones y líneas. El informe HTML y el archivo LCOV se generan en `coverage/frontend`.

Para reproducir el análisis local, inicia SonarQube Community Build desde su distribución ZIP en Windows. En esa instalación genera un token de análisis. Desde `frontend`, configura `SONAR_HOST_URL` con `http://127.0.0.1:9000` y `SONAR_TOKEN` con el token de la instancia. Ejecuta `npx --yes @sonar/scan@5.1.0` y abre el proyecto `foro-academico-dsy2205-s9` para ver la cobertura importada.

Desde `sistema-foros-en-linea`, con las API activas, ejecuta la colección de integración.

```powershell
npx --yes --package newman@6 newman run postman/Foro_academico.postman_collection.json -e postman/Foro_local.postman_environment.json
```

## Tienda y API
* GET /api/tienda/productos: catálogo público.
* POST /api/tienda/pedidos: cuerpo JSON {"productoId":1,"cantidad":2}, sesión obligatoria.
* GET /api/tienda/pedidos: listado del titular autenticado.
* GET /api/tienda/administracion/pedidos: listado global de administrador.
* PUT /api/tienda/administracion/pedidos/:id/entregar: cambia el estado.

La compra registra el precio obtenido en el servidor, aplica una cantidad entera de 1 a 20 y devuelve PAGADO como simulación académica. La tienda trabaja con un producto y varias unidades por pedido. Se conserva el nombre del producto y total histórico. El usuario administrador puede marcarlo ENTREGADO.

Para SonarQube backend, desde `sistema-foros-en-linea` ejecuta `mvn verify` y posteriormente `npx --yes @sonar/scan@5.1.0` con SONAR_HOST_URL y SONAR_TOKEN configurados. El proyecto importa `reporte-cobertura/target/site/jacoco-aggregate/jacoco.xml`.

Para Docker Lab, publica el puerto del frontend y configura HOST_WEB=0.0.0.0. Las llamadas Angular usan rutas relativas /api y Nginx resuelve los servicios por DNS interno de Compose. Abre la URL pública del puerto 8080 asignada por el laboratorio. El puerto de Mailpit está ligado a localhost por defecto. Accede desde el laboratorio de manera controlada.

## Arquetipo Maven

Desde la raíz del proyecto, instala el arquetipo y genera un microservicio de muestra.

```powershell
mvn -f arquetipo-servicio/pom.xml install
mvn org.apache.maven.plugins:maven-archetype-plugin:3.4.1:generate '-DarchetypeGroupId=cl.matiasmunoz' '-DarchetypeArtifactId=arquetipo-servicio' '-DarchetypeVersion=1.0.0' '-DgroupId=cl.matiasmunoz.ejemplo' '-DartifactId=servicio-ejemplo' '-Dpackage=cl.matiasmunoz.ejemplo' '-Dversion=1.0.0' '-DinteractiveMode=false'
mvn -f servicio-ejemplo/pom.xml verify
```

El servicio generado expone `GET /api/estado` y `GET /actuator/health`.

## Configuración para Oracle Cloud

El perfil de despliegue conecta Spring Boot a Oracle Autonomous Database mediante JDBC Thin y wallet. El manifiesto incluye proxy HTTPS y SMTP autenticado. Los esquemas de usuarios y foro pueden instalarse con los scripts entregados. [Configuración del entorno Oracle Cloud](sistema-foros-en-linea/DESPLIEGUE_NUBE.md)
