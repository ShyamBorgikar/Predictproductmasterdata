'use strict';

const cds = require('@sap/cds');
const { getMockProduct } = require('./mockData');

const log = cds.log('s4-product-client');

/** True when running in development / test without a real S/4HANA destination. */
const isMockMode = () => !process.env.S4HANA_URL;

/**
 * Fetch product attributes from S/4HANA (or from mock data in dev mode).
 *
 * Returns an object with:
 *   ProductType, ProductGroup, WarehouseProductGroup,
 *   StorageConditions, TemperatureConditionInd, WrhsMgmtPtwyAndStkRemovalStrgy
 */
async function getProductAttributes(productId, plant) {
  if (isMockMode()) {
    log.info(`[mock] getProductAttributes: productId=${productId} plant=${plant}`);
    return getMockProduct(productId);
  }

  const s4 = await cds.connect.to('S4HANA_PRODUCT');

  // 1. Read core product fields (ProductType, ProductGroup, WarehouseProductGroup)
  const productPath =
    `/A_Product('${encodeURIComponent(productId)}')` +
    `?$select=ProductType,ProductGroup,WarehouseProductGroup`;

  log.info(`GET ${productPath}`);
  const productResp = await s4.send({ method: 'GET', path: productPath });

  // 2. Read storage conditions (StorageConditions, TemperatureConditionInd)
  const storagePath =
    `/A_ProductStorage('${encodeURIComponent(productId)}')` +
    `?$select=StorageConditions,TemperatureConditionInd`;

  log.info(`GET ${storagePath}`);
  const storageResp = await s4.send({ method: 'GET', path: storagePath });

  // 3. Read current putaway/stock removal strategy from plant storage
  const plantStoragePath =
    `/A_ProductPlantStorage(Product='${encodeURIComponent(productId)}',Plant='${encodeURIComponent(plant)}')` +
    `?$select=WrhsMgmtPtwyAndStkRemovalStrgy`;

  log.info(`GET ${plantStoragePath}`);
  const plantStorageResp = await s4.send({ method: 'GET', path: plantStoragePath });

  return {
    ProductType: productResp.ProductType,
    ProductGroup: productResp.ProductGroup,
    WarehouseProductGroup: productResp.WarehouseProductGroup,
    StorageConditions: storageResp.StorageConditions,
    TemperatureConditionInd: storageResp.TemperatureConditionInd,
    WrhsMgmtPtwyAndStkRemovalStrgy: plantStorageResp.WrhsMgmtPtwyAndStkRemovalStrgy
  };
}

/**
 * Write-back the confirmed putaway indicator to S/4HANA product plant storage.
 * In mock mode, logs and returns true without making a real call.
 */
async function updatePutawayIndicator(productId, plant, indicator) {
  if (isMockMode()) {
    log.info(`[mock] updatePutawayIndicator: productId=${productId} plant=${plant} indicator=${indicator}`);
    return true;
  }

  const s4 = await cds.connect.to('S4HANA_PRODUCT');
  const path = `/A_ProductPlantStorage(Product='${encodeURIComponent(productId)}',Plant='${encodeURIComponent(plant)}')`;

  log.info(`PATCH ${path} body.WrhsMgmtPtwyAndStkRemovalStrgy=${indicator}`);
  await s4.send({
    method: 'PATCH',
    path,
    data: { WrhsMgmtPtwyAndStkRemovalStrgy: indicator }
  });

  return true;
}

module.exports = { getProductAttributes, updatePutawayIndicator };
