import { useState } from 'react';
import { Download } from 'lucide-react';
import { EXPORT_FORMATS, VISUALIZATION_STYLES, VISUALIZATION_STYLE_METADATA } from '@chronos/shared';
import { Modal } from './Modal';
import { useToast } from './Toast';

export function ExportModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [bbox, setBbox] = useState({ west: -180, south: -90, east: 180, north: 90 });
  const [startDate, setStartDate] = useState('1984-01-01');
  const [endDate, setEndDate] = useState('2024-12-31');
  const [style, setStyle] = useState('natural');
  const [resolution, setResolution] = useState('');
  const [crs, setCrs] = useState('EPSG:4326');
  const [compression, setCompression] = useState({ enabled: true, quality: 85 });
  const [exportLayer, setExportLayer] = useState('landsat');
  const [format, setFormat] = useState<string>('geotiff');
  const { addToast } = useToast();

  const dateInvalid = Boolean(startDate && endDate && startDate > endDate);

  const handleSubmit = () => {
    if (dateInvalid) {
      addToast({ type: 'warning', title: 'Check the date range', message: 'The start date must come before the end date.' });
      return;
    }
    addToast({ type: 'success', title: 'Export queued', message: 'Your export has been queued.' });
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Export data"
      description="Choose an area, window and format. The export is prepared on the server."
      size="lg"
      icon={<Download className="h-5 w-5" aria-hidden="true" />}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSubmit}>
            Start export
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <fieldset>
          <legend className="label">Bounding box (west, south, east, north)</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['west', 'south', 'east', 'north'] as const).map((edge) => (
              <div key={edge}>
                <label htmlFor={`export-bbox-${edge}`} className="sr-only">
                  {edge}
                </label>
                <input
                  id={`export-bbox-${edge}`}
                  type="number"
                  step="0.0001"
                  min={edge === 'south' || edge === 'north' ? -90 : -180}
                  max={edge === 'south' || edge === 'north' ? 90 : 180}
                  value={bbox[edge]}
                  onChange={(event) => setBbox({ ...bbox, [edge]: Number.parseFloat(event.target.value) || 0 })}
                  className="input"
                  placeholder={edge}
                  aria-label={`${edge} bound`}
                />
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-faint">
            Current view: {bbox.west.toFixed(2)}, {bbox.south.toFixed(2)}, {bbox.east.toFixed(2)}, {bbox.north.toFixed(2)}
          </p>
        </fieldset>

        <fieldset>
          <legend className="label">Time range</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="export-start" className="sr-only">
                Start date
              </label>
              <input
                id="export-start"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="input"
                aria-invalid={dateInvalid}
              />
            </div>
            <div>
              <label htmlFor="export-end" className="sr-only">
                End date
              </label>
              <input
                id="export-end"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="input"
                aria-invalid={dateInvalid}
              />
            </div>
          </div>
          {dateInvalid && (
            <p className="field-error" role="alert">
              The start date must come before the end date.
            </p>
          )}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="export-style" className="label">
              Visualization style
            </label>
            <select id="export-style" value={style} onChange={(event) => setStyle(event.target.value)} className="input">
              {VISUALIZATION_STYLES.map((option) => (
                <option key={option} value={option}>
                  {VISUALIZATION_STYLE_METADATA[option as keyof typeof VISUALIZATION_STYLE_METADATA]?.label || option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="export-resolution" className="label">
              Resolution (m/px, optional)
            </label>
            <input
              id="export-resolution"
              type="number"
              min={1}
              max={10000}
              value={resolution}
              onChange={(event) => setResolution(event.target.value)}
              placeholder="Auto from zoom"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="export-crs" className="label">
              Coordinate reference system
            </label>
            <select id="export-crs" value={crs} onChange={(event) => setCrs(event.target.value)} className="input">
              <option value="EPSG:4326">EPSG:4326 (WGS84)</option>
              <option value="EPSG:3857">EPSG:3857 (Web Mercator)</option>
              <option value="EPSG:32662">EPSG:32662 (WGS84 / UTM 62N)</option>
              <option value="EPSG:6933">EPSG:6933 (EASE-Grid 2.0)</option>
            </select>
          </div>
          <div>
            <label htmlFor="export-layer" className="label">
              Export layer
            </label>
            <select
              id="export-layer"
              value={exportLayer}
              onChange={(event) => setExportLayer(event.target.value)}
              className="input"
            >
              <option value="landsat">Landsat</option>
              <option value="sentinel2">Sentinel-2</option>
              <option value="planet">Planet NICFI</option>
              <option value="night_lights">Night lights</option>
            </select>
          </div>
          <div>
            <label htmlFor="export-format" className="label">
              Export format
            </label>
            <select id="export-format" value={format} onChange={(event) => setFormat(event.target.value)} className="input">
              {EXPORT_FORMATS.map((option) => (
                <option key={option} value={option}>
                  {option.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="export-quality" className="label">
              Compression
            </label>
            <div className="flex items-center gap-2">
              <input
                id="export-compression"
                type="checkbox"
                checked={compression.enabled}
                onChange={(event) => setCompression({ ...compression, enabled: event.target.checked })}
                className="h-4 w-4 rounded border-line"
              />
              <label htmlFor="export-compression" className="text-xs text-ink-muted">
                Enabled
              </label>
              <input
                id="export-quality"
                type="number"
                min={1}
                max={100}
                value={compression.quality}
                disabled={!compression.enabled}
                onChange={(event) =>
                  setCompression({ ...compression, quality: Math.min(100, Math.max(1, Number(event.target.value) || 1)) })
                }
                className="input w-24"
                aria-label="Compression quality"
              />
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
