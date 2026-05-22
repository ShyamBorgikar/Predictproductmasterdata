namespace putaway;

type PredictionInput {
  productId                    : String;
  plant                        : String;
  productType                  : String;
  productGroup                 : String;
  warehouseProductGroup        : String;
  storageConditions            : String;
  temperatureConditionIndicator: String;
  currentIndicator             : String;
}

type PredictionResult {
  productId         : String;
  plant             : String;
  predictedIndicator: String;
  confidenceScore   : Decimal;
  currentIndicator  : String;
}

service PutawayPredictorService @(path: '/putaway') {
  action getProductAttributes    (productId: String, plant: String) returns PredictionInput;
  action predictPutawayIndicator (productId: String, plant: String) returns PredictionResult;
  action confirmPrediction       (productId: String, plant: String, confirmedIndicator: String) returns Boolean;
}
