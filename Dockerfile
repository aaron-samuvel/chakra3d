# syntax=docker/dockerfile:1
# ==========================================================================
# Chakra3D — multi-stage Docker build (Java 17, layered Spring Boot jar)
#
# Build with:   docker build -t chakra3d .
# Run locally:  docker run -p 8080:8080 chakra3d
#               (Render sets $PORT itself; the app listens on ${PORT:8080}.)
#
# IMPORTANT: run ./sync-static.sh first so src/main/resources/static/
# contains the latest frontend + packs.
# ==========================================================================

# --- Build stage: Maven + Temurin 17 --------------------------------------
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /app

# Dependencies first (cached layer) — rebuilds stay fast when only code changes.
COPY pom.xml .
RUN mvn -q dependency:go-offline

COPY src ./src

# Frame packs ship as zips in packs/ (binary files, uploaded separately)
# and are unpacked into the static resources at build time. Each zip holds
# a top-level <slug>/ folder, so this lands at static/packs/<slug>/.
COPY packs ./packs
RUN mkdir -p src/main/resources/static/packs && \
    for z in packs/*-pack.zip; do \
      [ -e "$z" ] || continue; \
      (cd src/main/resources/static/packs && jar xf "/app/$z"); \
    done && \
    mkdir -p src/main/resources/static/assets/posters && \
    if [ -e packs/posters.zip ]; then \
      (cd src/main/resources/static/assets/posters && jar xf "/app/packs/posters.zip"); \
    fi

RUN mvn -q -DskipTests package

# Extract the layered jar (Spring Boot layertools).
RUN java -Djarmode=layertools -jar target/chakra3d-*.jar extract --destination /layers

# --- Runtime stage: JRE only ----------------------------------------------
FROM eclipse-temurin:17-jre
WORKDIR /app

COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./

# Render's free tier has 512 MB RAM; cap the heap so the JVM stays inside it.
ENV JAVA_OPTS="-Xmx384m"
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:${PORT:-8080}/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS org.springframework.boot.loader.launch.JarLauncher"]
