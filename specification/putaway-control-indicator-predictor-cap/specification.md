# Specification: putaway-control-indicator-predictor-cap

> **Guidelines**: Read [guidelines.md](../guidelines.md) and [guidelines-cap.md](../guidelines-cap.md) before executing ANY tasks below. Follow all constraints described there throughout execution.

## Basic Setup

- [x] Read the project input (`product-requirements-document.md`, `intent.md`, or the user prompt that triggered this specification)
- [x] Invoke the `cap-development` skill from `assets/putaway-control-indicator-predictor-cap/` to set up the CAP project structure
- [x] Install dependencies (`npm install`), validate the project starts (`cds watch`) and responds

## CDS Data Model

- [x] Define CDS entity `Products` with fields: `productId` (key), `productType`, `productGroup`, `warehouseProductGroup`
- [x] Define CDS entity `ProductStorageData` with fields: `productId` (key), `storageConditions`, `temperatureConditionIndicator`
- [x] Define CDS entity `ProductPlantStorage` with fields: `productId` (key), `plant` (key), `putawayStockRemovalStrategy` (current stored value in S/4HANA — field `WrhsMgmtPtwyAndStkRemovalStrgy`)
- [x] Define CDS entity `PredictionRequest` with fields: `productId`, `plant`, `productType`, `productGroup`, `warehouseProductGroup`, `storageConditions`, `temperatureConditionIndicator`
- [x] Define CDS entity `PredictionResult` with fields: `productId`, `plant`, `predictedIndicator`, `confidenceScore`, `currentIndicator`
- [x] Define CDS service `PutawayPredictorService` exposing:
  - `action getProductAttributes(productId: String, plant: String) returns PredictionRequest` — reads from S/4HANA
  - `action predictPutawayIndicator(productId: String, plant: String) returns PredictionResult` — reads attributes + calls AI Core RPT-1
  - `action confirmPrediction(productId: String, plant: String, confirmedIndicator: String) returns Boolean` — PATCHes S/4HANA product master

## S/4HANA Product Master API Integration (OData)

> API ORD ID: `sap.s4:apiResource:OP_API_PRODUCT_SRV_0001:v1`
> Spec file: `specification/putaway-control-indicator-predictor-cap/api-specs/product-master-a2x.json`

- [x] Create a CAP destination configuration for the S/4HANA system (destination name: `S4HANA_PRODUCT`) using `cds.env` / `package.json` `cds.requires`
- [x] Implement `getProductAttributes` handler:
  - Call `GET /A_Product('{productId}')` to retrieve `ProductType`, `ProductGroup`, `WarehouseProductGroup` from `A_ProductType` schema
  - Call `GET /A_ProductStorage('{productId}')` to retrieve `StorageConditions`, `TemperatureConditionInd` from `A_ProductStorageType` schema
  - Call `GET /A_ProductPlantStorage(Product='{productId}',Plant='{plant}')` to retrieve current `WrhsMgmtPtwyAndStkRemovalStrgy` from `A_ProductPlantStorageType` schema
  - Return all fields as `PredictionRequest` payload
- [x] Add mock data for local development (3–5 sample products in `test/data/`) so the service runs without a real S/4HANA system
- [x] Use `@sap/cds`'s `cds.connect.to('S4HANA_PRODUCT')` pattern to call the OData API; mock the destination in `package.json#cds.requires` for local runs

## SAP AI Core RPT-1 Integration

> **Connection details** (store secrets as environment variables — never hardcode in source files):
>
> | Parameter | Value |
> |---|---|
> | Token URL | `https://g5lqz52qks59068b.authentication.eu10.hana.ondemand.com/oauth/token` |
> | Client ID | `sb-861e6556-eb17-4db5-9e7d-ac769e1e5189!b532675|aicore!b540` |
> | Client Secret | Read from env var `AI_CORE_CLIENT_SECRET` — **never commit to source** |
> | AI API Base URL | `https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com` |
> | RPT-1 Deployment URL | `https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2/inference/deployments/d15c117f2fffc6a1` |

- [x] Implement an `AiCoreClient` helper module (`srv/lib/aiCoreClient.js`) responsible for:
  - Fetching an OAuth 2.0 bearer token via `POST https://g5lqz52qks59068b.authentication.eu10.hana.ondemand.com/oauth/token` using client credentials grant (`client_id` from env `AI_CORE_CLIENT_ID`, `client_secret` from env `AI_CORE_CLIENT_SECRET`)
  - Caching the token in memory until `expires_in - 60` seconds to avoid redundant token fetches
  - Exposing a `predict(features)` method that POSTs to `https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2/inference/deployments/d15c117f2fffc6a1` with header `Authorization: Bearer <token>` and header `AI-Resource-Group: default`
- [x] Implement `predictPutawayIndicator` handler:
  - First call `getProductAttributes` to gather input features
  - Compose RPT-1 inference payload: `{ "instances": [{ "ProductType": "...", "ProductGroup": "...", "WarehouseProductGroup": "...", "StorageConditions": "...", "TemperatureConditionInd": "..." }] }`
  - Invoke `AiCoreClient.predict(payload)` to POST to the RPT-1 deployment endpoint
  - Parse response: extract `predicted_indicator` and `confidence_score` from AI Core response body
  - Return `PredictionResult` with `predictedIndicator`, `confidenceScore`, and `currentIndicator` (from product master)
- [x] Add the following entries to `package.json#cds.requires` for local development (credentials read from process env at runtime):
  ```json
  "AI_CORE": {
    "kind": "rest",
    "credentials": {
      "url": "https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com",
      "authentication": "OAuth2ClientCredentials",
      "tokenServiceURL": "https://g5lqz52qks59068b.authentication.eu10.hana.ondemand.com/oauth/token",
      "clientId": "[env:AI_CORE_CLIENT_ID]",
      "clientSecret": "[env:AI_CORE_CLIENT_SECRET]"
    }
  }
  ```
- [x] Document required environment variables in a `env.sample` file (no values — keys only): `AI_CORE_CLIENT_ID`, `AI_CORE_CLIENT_SECRET`
- [x] In local/test mode, mock `AiCoreClient` with a stub that returns a fixed `predictedIndicator = "A"` and `confidenceScore = 0.87` when `AI_CORE_CLIENT_SECRET` is not set
- [x] Log errors from AI Core calls (token fetch failures, HTTP 4xx/5xx from inference endpoint) and surface them as meaningful CAP error messages (HTTP 502)

## Write-back Handler

- [x] Implement `confirmPrediction` handler:
  - Accept `productId`, `plant`, `confirmedIndicator`
  - Call `PATCH /A_ProductPlantStorage(Product='{productId}',Plant='{plant}')` with body `{ "WrhsMgmtPtwyAndStkRemovalStrgy": "{confirmedIndicator}" }`
  - Return `true` on success; throw CAP error on failure
- [x] Validate `confirmedIndicator` is non-empty before issuing the PATCH
- [x] Add error handling for 4xx/5xx from S/4HANA and surface as CAP user-facing errors

## React UI (SAP UI5 Web Components)

- [x] Scaffold React UI under `assets/putaway-control-indicator-predictor-cap/ui/` following the `cap-development` skill UI guidelines
- [x] **Product Selection screen**: input field for Product ID + Plant; "Load" button calls `getProductAttributes` action; display fetched attributes in a read-only form (Product Type, Product Group, WH Material Group, Storage Conditions, Temp. Condition)
- [x] **Prediction Panel**: "Predict" button calls `predictPutawayIndicator`; display:
  - Current Putaway/Stock Removal Strategy (from product master)
  - Predicted Putaway Indicator (from RPT-1)
  - Confidence Score (formatted as percentage)
  - Visual indicator (green/yellow/red based on confidence threshold: ≥80% green, 60–79% yellow, <60% red)
- [x] **Confirmation Action**: "Confirm & Update" button (enabled only after prediction loaded); pre-fills indicator with the predicted value but allows manual override via input; calls `confirmPrediction` action
- [x] **Result Feedback**: show success toast "Product master updated successfully" or error message banner on failure
- [x] Use SAP UI5 Web Components (`@ui5/webcomponents-react`): `Input`, `Button`, `Form`, `FormItem`, `MessageStrip`, `Toast`, `Card`, `Text`, `Badge` (for confidence color)
- [x] Connect UI to CAP backend via `/odata/v4/PutawayPredictorService` endpoint

## Testing

- [x] Write unit tests for `getProductAttributes` handler: mock S/4HANA OData responses and verify correct field mapping
- [x] Write unit tests for `predictPutawayIndicator` handler: mock AI Core response and verify `PredictionResult` structure
- [x] Write unit tests for `confirmPrediction` handler: mock PATCH success and verify return value; test validation error on empty indicator
- [x] Run all tests with `npm test` inside `assets/putaway-control-indicator-predictor-cap/`

## Validation

- [x] Implement all backend functionality from PRD also in the UI (frontend in `assets/putaway-control-indicator-predictor-cap/ui/`)
- [x] Run `cds compile srv/` to validate CDS models compile without errors
- [x] Write tests for custom handler logic following `cap-development` skill testing guidelines — never test generic CRUD
- [x] Run `cds watch` and curl endpoints to confirm service starts and responds correctly
