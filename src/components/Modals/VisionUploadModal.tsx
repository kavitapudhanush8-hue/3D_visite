import React, { useEffect, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Upload, X } from 'lucide-react';
import { apiClient, VisionAnalysisResponse } from '../../services/apiClient';
import { useViewerStore } from '../../store/useViewerStore';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export const VisionUploadModal: React.FC = () => {
  const open = useViewerStore((s) => s.visionModalOpen);
  const setOpen = useViewerStore((s) => s.setVisionModalOpen);
  const setVehicleId = useViewerStore((s) => s.setVehicleId);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<VisionAnalysisResponse | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setResult(null);
    setError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Unsupported file type. Please upload JPEG, PNG, or WebP.');
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_BYTES) {
      setError('File exceeds the 5 MB upload limit.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setAnalyzing(true);
    setError(null);
    try {
      const response = await apiClient.analyzeVehicleImage(selectedFile);
      setResult(response);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Vision analysis service is unavailable.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmVehicle = () => {
    if (result?.suggested_vehicle_id) {
      setVehicleId(result.suggested_vehicle_id);
      setOpen(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vision-modal-title"
    >
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-title-row">
            <Camera size={18} />
            <h3 id="vision-modal-title">Vehicle Photo Analysis</h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close photo analysis dialog"
            onClick={() => setOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-notice">
          <AlertTriangle size={16} />
          <p>
            An exterior photograph shows visible features only and cannot reveal
            hidden internal assemblies. Matching 3D models require explicit user
            confirmation.
          </p>
        </div>

        <label className="upload-dropzone">
          <Upload size={20} />
          <span>Select JPEG, PNG, or WebP image (max 5 MB)</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
          />
        </label>

        {previewUrl && (
          <div className="upload-preview">
            <img src={previewUrl} alt="Uploaded vehicle preview" />
          </div>
        )}

        {error && (
          <div className="assistant-error" role="alert">
            {error}
          </div>
        )}

        {result && (
          <div className="vision-result">
            <div className="reply-meta">
              <span>SUGGESTED MATCH</span>
              <b>{Math.round(result.confidence * 100)}% CONFIDENCE</b>
            </div>
            <strong>{result.suggested_label}</strong>
            <p className="muted-copy">
              Category: {result.detected_category} · Features:{' '}
              {result.visible_features.join(', ')}
            </p>
            <small className="reply-disclaimer">
              {result.internal_limitation_notice}
            </small>
            {result.matched_model_available && result.suggested_vehicle_id ? (
              <button
                type="button"
                className="focus-btn"
                onClick={handleConfirmVehicle}
              >
                <CheckCircle2 size={15} /> Confirm & Load Suggested 3D Model
              </button>
            ) : (
              <p className="assistant-error">
                No verified 3D asset matches this vehicle yet.
              </p>
            )}
          </div>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="tool-btn"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
          <button
            type="button"
            className="tool-btn active"
            disabled={!selectedFile || analyzing}
            onClick={() => void handleAnalyze()}
          >
            {analyzing ? 'Analyzing...' : 'Analyze Image'}
          </button>
        </div>
      </div>
    </div>
  );
};
