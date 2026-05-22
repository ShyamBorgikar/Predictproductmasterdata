'use strict';

const cds = require('@sap/cds');

const log = cds.log('ai-core-client');

// AI Core connection constants
const TOKEN_URL =
  'https://g5lqz52qks59068b.authentication.eu10.hana.ondemand.com/oauth/token';
const DEPLOYMENT_URL =
  'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2/inference/deployments/d15c117f2fffc6a1';
const RESOURCE_GROUP = 'default';

// In-memory token cache
let _cachedToken = null;
let _tokenExpiresAt = 0;

/** True when running without real AI Core credentials. */
const isMockMode = () => !process.env.AI_CORE_CLIENT_SECRET;

/**
 * Fetch (or return cached) a bearer token from AI Core.
 * Uses OAuth 2.0 Client Credentials grant.
 */
async function getToken() {
  const now = Date.now();
  if (_cachedToken && now < _tokenExpiresAt) {
    return _cachedToken;
  }

  const clientId = process.env.AI_CORE_CLIENT_ID ||
    'sb-861e6556-eb17-4db5-9e7d-ac769e1e5189!b532675|aicore!b540';
  const clientSecret = process.env.AI_CORE_CLIENT_SECRET;

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret
  });

  log.info('Fetching AI Core OAuth token');
  const resp = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });

  if (!resp.ok) {
    const text = await resp.text();
    log.error(`Token fetch failed: ${resp.status} ${text}`);
    const err = new Error(`AI Core token fetch failed: ${resp.status}`);
    err.statusCode = 502;
    throw err;
  }

  const json = await resp.json();
  _cachedToken = json.access_token;
  // Cache until (expires_in - 60) seconds from now
  _tokenExpiresAt = now + (json.expires_in - 60) * 1000;
  return _cachedToken;
}

/**
 * Call the RPT-1 inference endpoint with product feature input.
 *
 * @param {object} features - Product attributes for prediction
 * @param {string} features.ProductType
 * @param {string} features.ProductGroup
 * @param {string} features.WarehouseProductGroup
 * @param {string} features.StorageConditions
 * @param {string} features.TemperatureConditionInd
 * @returns {{ predictedIndicator: string, confidenceScore: number }}
 */
async function predict(features) {
  if (isMockMode()) {
    log.info('[mock] AI Core predict: returning stub result');
    return { predictedIndicator: 'A', confidenceScore: 0.87 };
  }

  const token = await getToken();

  const payload = {
    instances: [{
      ProductType: features.ProductType || '',
      ProductGroup: features.ProductGroup || '',
      WarehouseProductGroup: features.WarehouseProductGroup || '',
      StorageConditions: features.StorageConditions || '',
      TemperatureConditionInd: features.TemperatureConditionInd || ''
    }]
  };

  log.info(`POST ${DEPLOYMENT_URL} (AI-Resource-Group: ${RESOURCE_GROUP})`);
  const resp = await fetch(DEPLOYMENT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'AI-Resource-Group': RESOURCE_GROUP
    },
    body: JSON.stringify(payload)
  });

  if (!resp.ok) {
    const text = await resp.text();
    log.error(`Inference call failed: ${resp.status} ${text}`);
    const err = new Error(`AI Core inference failed: ${resp.status}`);
    err.statusCode = 502;
    throw err;
  }

  const result = await resp.json();

  // Extract prediction from response (RPT-1 returns predictions array)
  const prediction = result.predictions?.[0] ?? result;
  const predictedIndicator =
    prediction.predicted_indicator ??
    prediction.PutawayControlIndicator ??
    prediction.label ??
    'UNKNOWN';
  const confidenceScore =
    prediction.confidence_score ??
    prediction.confidence ??
    prediction.score ??
    0;

  return { predictedIndicator, confidenceScore };
}

// Export for testability (allow replacing _resetCache in tests)
function _resetCache() {
  _cachedToken = null;
  _tokenExpiresAt = 0;
}

module.exports = { predict, _resetCache };
