import { useState, useRef } from 'react';
import {
  ThemeProvider,
  FlexBox,
  Card,
  CardHeader,
  Button,
  Input,
  Label,
  MessageStrip,
  Toast,
  ObjectStatus,
  BusyIndicator
} from '@ui5/webcomponents-react';

// ── OData action helper ──────────────────────────────────────────────────────
const SERVICE = '/odata/v4/putaway';

async function callAction(actionName, params) {
  const res = await fetch(`${SERVICE}/${actionName}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      msg = err.error?.message || err.message || msg;
    } catch (_) { /* ignore */ }
    throw new Error(msg);
  }
  const data = await res.json();
  // OData v4 actions may wrap scalars in { value: ... }
  return data?.value !== undefined ? data.value : data;
}

// ── Confidence badge colour ──────────────────────────────────────────────────
function confidenceState(score) {
  if (score >= 0.8) return 'Positive';   // green
  if (score >= 0.6) return 'Critical';   // yellow
  return 'Negative';                      // red
}

// ── Row helper ───────────────────────────────────────────────────────────────
function DataRow({ label, value }) {
  return (
    <FlexBox style={{ marginBottom: '0.5rem', alignItems: 'center', gap: '1rem' }}>
      <Label style={{ width: '220px', fontWeight: 'bold' }}>{label}</Label>
      <span>{value ?? '—'}</span>
    </FlexBox>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [productId, setProductId] = useState('');
  const [plant, setPlant] = useState('');
  const [attributes, setAttributes] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [confirmedIndicator, setConfirmedIndicator] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toastOpen, setToastOpen] = useState(false);

  const toastRef = useRef(null);

  function clearState() {
    setAttributes(null);
    setPrediction(null);
    setConfirmedIndicator('');
    setError(null);
  }

  // ── Load product attributes ───────────────────────────────────────────────
  async function handleLoad() {
    if (!productId.trim() || !plant.trim()) {
      setError('Please enter both Product ID and Plant.');
      return;
    }
    clearState();
    setLoading(true);
    try {
      const attrs = await callAction('getProductAttributes', {
        productId: productId.trim(),
        plant: plant.trim()
      });
      setAttributes(attrs);
    } catch (err) {
      setError(`Failed to load product: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // ── Request prediction ────────────────────────────────────────────────────
  async function handlePredict() {
    setLoading(true);
    setPrediction(null);
    setError(null);
    try {
      const result = await callAction('predictPutawayIndicator', {
        productId: productId.trim(),
        plant: plant.trim()
      });
      setPrediction(result);
      setConfirmedIndicator(result.predictedIndicator || '');
    } catch (err) {
      setError(`Prediction failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // ── Confirm & write back ──────────────────────────────────────────────────
  async function handleConfirm() {
    if (!confirmedIndicator.trim()) {
      setError('Putaway indicator must not be empty before confirming.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await callAction('confirmPrediction', {
        productId: productId.trim(),
        plant: plant.trim(),
        confirmedIndicator: confirmedIndicator.trim()
      });
      setToastOpen(true);
      // Refresh attributes to show updated value
      const attrs = await callAction('getProductAttributes', {
        productId: productId.trim(),
        plant: plant.trim()
      });
      setAttributes(attrs);
      setPrediction(null);
    } catch (err) {
      setError(`Write-back failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const scorePercent = prediction
    ? `${(prediction.confidenceScore * 100).toFixed(1)} %`
    : null;
  const state = prediction ? confidenceState(prediction.confidenceScore) : null;

  return (
    <ThemeProvider>
      <div style={{ padding: '1.5rem', maxWidth: '800px', margin: '0 auto' }}>
        <h2 style={{ marginBottom: '1rem' }}>Putaway Control Indicator Predictor</h2>

        {/* ── Product Selection ─────────────────────────────────────────── */}
        <Card header={<CardHeader titleText="Product Selection" />} style={{ marginBottom: '1rem' }}>
          <div style={{ padding: '1rem' }}>
            <FlexBox style={{ gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
              <FlexBox direction="Column" style={{ gap: '0.25rem' }}>
                <Label required>Product ID</Label>
                <Input
                  placeholder="e.g. MAT-001"
                  value={productId}
                  onInput={e => setProductId(e.target.value)}
                  style={{ minWidth: '180px' }}
                />
              </FlexBox>
              <FlexBox direction="Column" style={{ gap: '0.25rem' }}>
                <Label required>Plant</Label>
                <Input
                  placeholder="e.g. 1000"
                  value={plant}
                  onInput={e => setPlant(e.target.value)}
                  style={{ minWidth: '120px' }}
                />
              </FlexBox>
              <FlexBox style={{ alignItems: 'flex-end' }}>
                <Button
                  design="Emphasized"
                  onClick={handleLoad}
                  disabled={loading}
                >
                  Load
                </Button>
              </FlexBox>
            </FlexBox>
          </div>
        </Card>

        {/* ── Error strip ───────────────────────────────────────────────── */}
        {error && (
          <MessageStrip
            design="Negative"
            onClose={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          >
            {error}
          </MessageStrip>
        )}

        {/* ── Busy indicator ────────────────────────────────────────────── */}
        {loading && (
          <FlexBox justifyContent="Center" style={{ marginBottom: '1rem' }}>
            <BusyIndicator active size="Medium" />
          </FlexBox>
        )}

        {/* ── Product Attributes ────────────────────────────────────────── */}
        {attributes && (
          <Card
            header={<CardHeader titleText="Product Attributes" />}
            style={{ marginBottom: '1rem' }}
          >
            <div style={{ padding: '1rem' }}>
              <DataRow label="Product ID" value={attributes.productId} />
              <DataRow label="Plant" value={attributes.plant} />
              <DataRow label="Product Type" value={attributes.productType} />
              <DataRow label="Product Group" value={attributes.productGroup} />
              <DataRow label="WH Material Group" value={attributes.warehouseProductGroup} />
              <DataRow label="Storage Conditions" value={attributes.storageConditions} />
              <DataRow label="Temperature Condition" value={attributes.temperatureConditionIndicator} />
              <DataRow label="Current Putaway Indicator" value={attributes.currentIndicator} />

              <FlexBox style={{ marginTop: '1rem' }}>
                <Button
                  design="Attention"
                  onClick={handlePredict}
                  disabled={loading}
                  icon="machine-learning"
                >
                  Predict Putaway Indicator
                </Button>
              </FlexBox>
            </div>
          </Card>
        )}

        {/* ── Prediction Result ─────────────────────────────────────────── */}
        {prediction && (
          <Card
            header={<CardHeader titleText="AI Prediction" />}
            style={{ marginBottom: '1rem' }}
          >
            <div style={{ padding: '1rem' }}>
              <DataRow label="Current Indicator" value={prediction.currentIndicator} />
              <DataRow label="Predicted Indicator" value={prediction.predictedIndicator} />
              <FlexBox style={{ marginBottom: '0.5rem', alignItems: 'center', gap: '1rem' }}>
                <Label style={{ width: '220px', fontWeight: 'bold' }}>Confidence Score</Label>
                <ObjectStatus state={state}>{scorePercent}</ObjectStatus>
              </FlexBox>

              <FlexBox style={{ marginTop: '1.25rem', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <FlexBox direction="Column" style={{ gap: '0.25rem' }}>
                  <Label>Confirm Indicator (editable)</Label>
                  <Input
                    value={confirmedIndicator}
                    onInput={e => setConfirmedIndicator(e.target.value)}
                    style={{ minWidth: '160px' }}
                  />
                </FlexBox>
                <Button
                  design="Positive"
                  onClick={handleConfirm}
                  disabled={loading || !confirmedIndicator.trim()}
                >
                  Confirm &amp; Update
                </Button>
              </FlexBox>
            </div>
          </Card>
        )}

        {/* ── Success toast ─────────────────────────────────────────────── */}
        <Toast
          ref={toastRef}
          open={toastOpen}
          onClose={() => setToastOpen(false)}
          placement="BottomCenter"
          duration={3000}
        >
          Product master updated successfully
        </Toast>
      </div>
    </ThemeProvider>
  );
}
