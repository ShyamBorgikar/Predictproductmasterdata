#!/bin/sh
set -e

echo "=== Custom build: Putaway Control Indicator Predictor ==="
echo "COMPONENT_TYPE=${COMPONENT_TYPE}"
echo "OUTPUT_PATH=${OUTPUT_PATH}"

# Step 1: CDS production build (React UI dist already pre-built and present)
echo "--- Step 1: CDS build --production ---"
cds build --production

# Step 2: Include pre-built React UI dist in the CDS output
echo "--- Step 2: Copy React UI dist into gen/srv ---"
if [ -d "app/react-ui/dist" ]; then
  mkdir -p gen/srv/app/react-ui
  cp -r app/react-ui/dist gen/srv/app/react-ui/
  echo "React UI dist copied."
else
  echo "WARNING: app/react-ui/dist not found, skipping UI copy."
fi

# Step 3: Copy built service to /outputs (platform runtime stage reads from here)
OUT="${OUTPUT_PATH:-/outputs}"
echo "--- Step 3: Copy gen/srv to ${OUT} ---"
mkdir -p "${OUT}"
cp -r gen/srv/. "${OUT}/"

echo "=== Build complete! ==="
ls -la "${OUT}/"
