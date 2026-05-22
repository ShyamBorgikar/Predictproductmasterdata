'use strict';

const cds = require('@sap/cds');
const { getProductAttributes, updatePutawayIndicator } = require('./lib/s4ProductClient');
const aiCore = require('./lib/aiCoreClient');

const log = cds.log('putaway-predictor-service');

module.exports = class PutawayPredictorService extends cds.ApplicationService {

  async init() {
    this.on('getProductAttributes', this._handleGetProductAttributes.bind(this));
    this.on('predictPutawayIndicator', this._handlePredictPutawayIndicator.bind(this));
    this.on('confirmPrediction', this._handleConfirmPrediction.bind(this));
    return super.init();
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // Action: getProductAttributes
  // ──────────────────────────────────────────────────────────────────────────────
  async _handleGetProductAttributes(req) {
    const { productId, plant } = req.data;

    if (!productId) return req.reject(400, 'productId is required');
    if (!plant) return req.reject(400, 'plant is required');

    log.info(`getProductAttributes: productId=${productId} plant=${plant}`);

    let attrs;
    try {
      attrs = await getProductAttributes(productId, plant);
    } catch (err) {
      log.error('S/4HANA read failed', err);
      const code = err.statusCode === 404 ? 404 : 502;
      return req.reject(code, err.message || 'Failed to read product attributes from S/4HANA');
    }

    return {
      productId,
      plant,
      productType: attrs.ProductType,
      productGroup: attrs.ProductGroup,
      warehouseProductGroup: attrs.WarehouseProductGroup,
      storageConditions: attrs.StorageConditions,
      temperatureConditionIndicator: attrs.TemperatureConditionInd,
      currentIndicator: attrs.WrhsMgmtPtwyAndStkRemovalStrgy
    };
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // Action: predictPutawayIndicator
  // ──────────────────────────────────────────────────────────────────────────────
  async _handlePredictPutawayIndicator(req) {
    const { productId, plant } = req.data;

    if (!productId) return req.reject(400, 'productId is required');
    if (!plant) return req.reject(400, 'plant is required');

    log.info(`predictPutawayIndicator: productId=${productId} plant=${plant}`);

    // Step 1: fetch product attributes from S/4HANA
    let attrs;
    try {
      attrs = await getProductAttributes(productId, plant);
    } catch (err) {
      log.error('S/4HANA read failed', err);
      const code = err.statusCode === 404 ? 404 : 502;
      return req.reject(code, err.message || 'Failed to read product attributes from S/4HANA');
    }

    // Step 2: call AI Core RPT-1 for prediction
    let prediction;
    try {
      prediction = await aiCore.predict({
        ProductType: attrs.ProductType,
        ProductGroup: attrs.ProductGroup,
        WarehouseProductGroup: attrs.WarehouseProductGroup,
        StorageConditions: attrs.StorageConditions,
        TemperatureConditionInd: attrs.TemperatureConditionInd
      });
    } catch (err) {
      log.error('AI Core prediction failed', err);
      return req.reject(502, err.message || 'AI Core inference call failed');
    }

    return {
      productId,
      plant,
      predictedIndicator: prediction.predictedIndicator,
      confidenceScore: prediction.confidenceScore,
      currentIndicator: attrs.WrhsMgmtPtwyAndStkRemovalStrgy
    };
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // Action: confirmPrediction
  // ──────────────────────────────────────────────────────────────────────────────
  async _handleConfirmPrediction(req) {
    const { productId, plant, confirmedIndicator } = req.data;

    if (!productId) return req.reject(400, 'productId is required');
    if (!plant) return req.reject(400, 'plant is required');
    if (!confirmedIndicator || confirmedIndicator.trim() === '') {
      return req.reject(400, 'confirmedIndicator must not be empty');
    }

    log.info(`confirmPrediction: productId=${productId} plant=${plant} indicator=${confirmedIndicator}`);

    try {
      await updatePutawayIndicator(productId, plant, confirmedIndicator.trim());
    } catch (err) {
      log.error('S/4HANA PATCH failed', err);
      return req.reject(502, err.message || 'Failed to update product master in S/4HANA');
    }

    return true;
  }
};
