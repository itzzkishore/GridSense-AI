# Use Python 3.10 slim image
FROM python:3.10-slim

# Set working directory
WORKDIR /app

# Set environment variables
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

# Install system dependencies (curl is used if Railway leaves a Git LFS pointer)
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for better caching
COPY backend/requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application
COPY backend/ .

# Create models directory matching ModelRegistry (_MODELS_DIR = /app/app/models)
# and fetch the real Git LFS binary if the host cloned only an LFS pointer file.
RUN mkdir -p app/models && \
    MODEL_FILE="app/models/xgboost_model_SOUTH_TN_TNEB.joblib.bak" && \
    if [ ! -f "$MODEL_FILE" ] || [ "$(wc -c < "$MODEL_FILE")" -lt 1000000 ]; then \
      echo "Fetching real SOUTH_TN_TNEB model binary from GitHub LFS..." && \
      curl -fL "https://media.githubusercontent.com/media/itzzkishore/GridSense-AI/main/backend/app/models/xgboost_model_SOUTH_TN_TNEB.joblib.bak" -o "$MODEL_FILE" && \
      test "$(wc -c < "$MODEL_FILE")" -gt 1000000; \
    fi && \
    ls -lh "$MODEL_FILE"

# Expose port (Railway injects $PORT at runtime)
EXPOSE 8000

# Run the application
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]