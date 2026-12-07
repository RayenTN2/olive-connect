# Build: tests are skipped here (some need MongoDB Atlas or Docker); run them before building the image
FROM eclipse-temurin:17-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw -q dependency:go-offline
COPY src src
COPY docker/application.properties src/main/resources/application.properties
RUN ./mvnw -q package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
# imports/: the sensor inbox and the files already read (a volume in docker-compose.yml)
RUN useradd --system --uid 1001 olive && mkdir -p imports && chown olive imports
COPY --from=build /src/target/*.jar app.jar
USER olive
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
