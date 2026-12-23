# The sandbox for players' bots. Build from the top folder of the repository:
#   docker build -f docker/Dockerfile -t aceofalgo-sandbox .
FROM python:3.11-slim
RUN pip install --no-cache-dir numpy==2.3.5
COPY aceofalgo /opt/league/aceofalgo
ENV PYTHONPATH=/opt/league PYTHONDONTWRITEBYTECODE=1 \
    OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
RUN python -m compileall -q /opt/league
USER 65534:65534
WORKDIR /opt/league
ENTRYPOINT ["python", "-m", "aceofalgo.sandbox.host"]
