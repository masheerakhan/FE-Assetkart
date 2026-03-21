import { useState, useRef, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import Draggable from 'react-draggable';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import '../../styles/admin/ESignPlacement.css';

// ── Local bundled worker (no CDN / CSP risk) ───────────────────────────────
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).href;

// ── Modes ──────────────────────────────────────────────────────────────────
const MODES = [
  { value: 'single',         label: 'Single Page' },
  { value: 'all_pages',      label: 'All Pages' },
  { value: 'selected_pages', label: 'Selected Pages' },
  { value: 'manual',         label: 'Manual' },
];

// ── Stamp preview size ─────────────────────────────────────────────────────
//
// Controls the visual size of the drag box in the editor.
// Also used to compute stamp footprint in PDF-space coordinates when
// converting to Surepass positions (see previewToProvider).
//
//   STAMP_W_PCT — preview box width  as % of rendered page width
//   STAMP_H_PCT — preview box height as % of rendered page height
//
const STAMP_W_PCT = 25; // % of page width
const STAMP_H_PCT = 8;  // % of page height

// ── Provider coordinate model ──────────────────────────────────────────────
//
// SOURCE OF TRUTH: Surepass /api/v1/esign/initialize Apidog spec.
//   config.positions: { "1": [{ x: integer, y: integer }], ... }
//   x and y are INTEGER PDF-space coordinates (type: "integer" in schema).
//   The API example uses x:10, y:20 which places the stamp near the
//   bottom-left corner — consistent with PDF standard bottom-left origin.
//
// PROVIDER_ORIGIN: 'bottom-left' — PDF standard, y=0 at bottom of page.
//   Our editor preview uses top-left origin (y=0 at top).
//   previewToProvider() handles the axis conversion.
//
// PROVIDER_OFFSET_X / PROVIDER_OFFSET_Y: additive fine-tune in PDF POINTS.
//   Applied after the main conversion. Start at 0 and tune after one real test.
//   Positive X → shift stamp right. Positive Y → shift stamp up (provider space).
//
const PROVIDER_ORIGIN    = 'bottom-left'; // 'bottom-left' | 'top-left'
const PROVIDER_OFFSET_X  = 0;            // PDF points, fine-tune
const PROVIDER_OFFSET_Y  = 0;            // PDF points, fine-tune

// ── PDF coordinate conversion ──────────────────────────────────────────────
//
// Converts editor preview position (top-left %, top-left page origin) to
// integer Surepass PDF-space coordinates.
//
// Args:
//   previewX, previewY  — 0–100, top-left corner of stamp in editor space
//   pageWidthPts        — actual PDF page width in points (from react-pdf)
//   pageHeightPts       — actual PDF page height in points (from react-pdf)
//
// Conversion (bottom-left origin):
//   stampLeft = previewX% × pageWidth
//   stampTop  = previewY% × pageHeight       (distance from page top to stamp top)
//   pdfX = stampLeft
//   pdfY = pageHeight − stampTop − stampHeight   (distance from page bottom to stamp bottom)
//
// Output: { x: integer, y: integer } suitable for Surepass config.positions.
//
const previewToProvider = (previewX, previewY, pageWidthPts, pageHeightPts) => {
  const stampHPts = (STAMP_H_PCT / 100) * pageHeightPts;

  const stampLeftPts = (previewX / 100) * pageWidthPts;
  const stampTopPts  = (previewY / 100) * pageHeightPts;

  let pdfX, pdfY;
  if (PROVIDER_ORIGIN === 'bottom-left') {
    pdfX = stampLeftPts;
    pdfY = pageHeightPts - stampTopPts - stampHPts;
  } else {
    // top-left origin: y = distance from page top to stamp top
    pdfX = stampLeftPts;
    pdfY = stampTopPts;
  }

  return {
    x: Math.round(Math.max(0, pdfX + PROVIDER_OFFSET_X)),
    y: Math.round(Math.max(0, pdfY + PROVIDER_OFFSET_Y)),
  };
};

// ── Box factory ────────────────────────────────────────────────────────────
let _nextId = 0;
const newId  = () => `b${++_nextId}`;
// Default: top-left of stamp at 10% from left, 80% from top (near bottom-left)
const mkBox  = (x = 10, y = 80) => ({ id: newId(), x, y });

// ── px ↔ % helpers for editor drag (top-left anchor, top-left page origin) ─
//
// These are EDITOR-ONLY helpers for converting between DOM pixels and the
// 0–100% preview coordinates stored in box state. They are NOT the provider
// coordinate conversion — that is handled by previewToProvider() at confirm.
//
const pxToCoords = (px, py, W, H) => ({
  x: Math.min(100, Math.max(0, Math.round((px / W) * 100))),
  y: Math.min(100, Math.max(0, Math.round((py / H) * 100))),
});
const coordsToPx = (x, y, W, H) => ({
  px: (x / 100) * W,
  py: (y / 100) * H,
});

// ── SigBox: individual draggable signature placeholder ─────────────────────
const SigBox = ({ box, cW, cH, isSelected, onSelect, onMove, onDelete }) => {
  const nodeRef = useRef(null);
  const { px, py } = coordsToPx(box.x, box.y, cW, cH);

  const handle = (_, data) => {
    const c = pxToCoords(data.x, data.y, cW, cH);
    onMove(box.id, c.x, c.y);
  };

  return (
    <Draggable
      nodeRef={nodeRef}
      position={{ x: px, y: py }}
      bounds="parent"
      onDrag={handle}
      onStop={handle}
    >
      <div
        ref={nodeRef}
        className={`esign-sig-box${isSelected ? ' selected' : ''}`}
        style={{ width: `${STAMP_W_PCT}%`, height: `${STAMP_H_PCT}%` }}
        onMouseDown={e => { e.stopPropagation(); onSelect(box.id); }}
      >
        <span className="esign-sig-label">✍ Signature</span>
        <button
          type="button"
          className="esign-sig-delete"
          onMouseDown={e => e.stopPropagation()}
          onClick={e => { e.stopPropagation(); onDelete(box.id); }}
          title="Remove this box"
        >×</button>
      </div>
    </Draggable>
  );
};

// ── Coord inputs for a selected box ───────────────────────────────────────
const CoordEditor = ({ box, onUpdate }) => {
  const clamp = v => Math.min(100, Math.max(0, Number(v)));
  return (
    <div className="esign-coord-editor">
      <div className="esign-coord-row">
        <div className="esign-coord-field">
          <label>X %</label>
          <input
            type="number" min={0} max={100}
            value={box.x}
            onChange={e => onUpdate(box.id, clamp(e.target.value), box.y)}
          />
        </div>
        <div className="esign-coord-field">
          <label>Y %</label>
          <input
            type="number" min={0} max={100}
            value={box.y}
            onChange={e => onUpdate(box.id, box.x, clamp(e.target.value))}
          />
        </div>
      </div>
      <p className="esign-coord-hint">Editor preview % · 0,0 = top-left · converted to PDF coordinates on confirm</p>
    </div>
  );
};

// ── Main modal ──────────────────────────────────────────────────────────────
const ESignPlacementModal = ({ doc, pageCount: initPageCount, onConfirm, onCancel }) => {
  const [mode,        setMode]        = useState('single');
  const [currentPage, setCurrentPage] = useState(1);
  const [numPages,    setNumPages]    = useState(initPageCount || 1);
  const [pdfReady,    setPdfReady]    = useState(false);
  const [pdfError,    setPdfError]    = useState(false);

  // Actual PDF page dimensions in points (per page, captured from react-pdf).
  // Used by previewToProvider() — NOT the DOM rendered size.
  // { [pageNum]: { width: number, height: number } }  (PDF user units / points)
  const [pageDimensions, setPageDimensions] = useState({});

  // Container DOM measurement (for drag math only)
  const wrapperRef = useRef(null);
  const [cW, setCW] = useState(0);
  const [cH, setCH] = useState(0);

  // ── Shared-mode state (single / all_pages / selected_pages) ───────────────
  const initialBox = mkBox();
  const [boxes,         setBoxes]         = useState([initialBox]);
  const [selectedBoxId, setSelectedBoxId] = useState(initialBox.id);

  const [page, setPage]               = useState(1);
  const [selectedPages, setSelectedPages] = useState([1]);

  // ── Manual-mode state ─────────────────────────────────────────────────────
  const [manualBoxes,         setManualBoxes]         = useState({});
  const [manualSelectedBoxId, setManualSelectedBoxId] = useState(null);

  // ── Container measurement via ResizeObserver ───────────────────────────────
  useEffect(() => {
    if (!wrapperRef.current) return;
    const ro = new ResizeObserver(() => {
      if (wrapperRef.current) {
        setCW(wrapperRef.current.offsetWidth);
        setCH(wrapperRef.current.offsetHeight);
      }
    });
    ro.observe(wrapperRef.current);
    return () => ro.disconnect();
  }, []);

  const measureNow = () => {
    if (wrapperRef.current) {
      setCW(wrapperRef.current.offsetWidth);
      setCH(wrapperRef.current.offsetHeight);
    }
  };

  // ── Capture PDF page dimensions from react-pdf Page ───────────────────────
  //
  // page.view = [x1, y1, x2, y2] in PDF user units (points, 72 DPI baseline).
  // Stored per page number so multi-page documents with different page sizes work.
  //
  const handlePageLoadSuccess = (page) => {
    const w = page.view[2] - page.view[0];
    const h = page.view[3] - page.view[1];
    setPageDimensions(prev => ({ ...prev, [currentPage]: { width: w, height: h } }));
  };

  // Returns PDF dimensions for a given page. Falls back to first loaded page,
  // then to standard A4 (595 × 842 pts) if nothing is loaded yet.
  const getPageDims = (pageNum) => {
    if (pageDimensions[pageNum]) return pageDimensions[pageNum];
    const firstLoaded = pageDimensions[Object.keys(pageDimensions)[0]];
    return firstLoaded || { width: 595, height: 842 };
  };

  // ── Shared-mode helpers ────────────────────────────────────────────────────
  const addSharedBox = () => {
    const b = mkBox(15 + (boxes.length % 5) * 5, 80);
    setBoxes(prev => [...prev, b]);
    setSelectedBoxId(b.id);
  };

  const moveSharedBox = (id, x, y) => {
    setBoxes(prev => prev.map(b => b.id === id ? { ...b, x, y } : b));
    setSelectedBoxId(id);
  };

  const deleteSharedBox = (id) => {
    setBoxes(prev => {
      const next = prev.filter(b => b.id !== id);
      if (selectedBoxId === id) setSelectedBoxId(next[0]?.id ?? null);
      return next.length ? next : [mkBox()];
    });
  };

  const updateSharedBoxCoord = (id, x, y) => {
    setBoxes(prev => prev.map(b => b.id === id ? { ...b, x, y } : b));
  };

  // ── Manual-mode helpers ────────────────────────────────────────────────────
  const pgKey = String(currentPage);

  const addManualBox = () => {
    const existing = manualBoxes[pgKey] || [];
    const b = mkBox(15 + (existing.length % 5) * 5, 80);
    setManualBoxes(prev => ({ ...prev, [pgKey]: [...(prev[pgKey] || []), b] }));
    setManualSelectedBoxId(b.id);
  };

  const moveManualBox = (id, x, y) => {
    setManualBoxes(prev => ({
      ...prev,
      [pgKey]: (prev[pgKey] || []).map(b => b.id === id ? { ...b, x, y } : b),
    }));
    setManualSelectedBoxId(id);
  };

  const deleteManualBox = (id) => {
    setManualBoxes(prev => {
      const updated = (prev[pgKey] || []).filter(b => b.id !== id);
      const next = { ...prev };
      if (updated.length === 0) delete next[pgKey];
      else next[pgKey] = updated;
      if (manualSelectedBoxId === id) setManualSelectedBoxId(null);
      return next;
    });
  };

  const updateManualBoxCoord = (id, x, y) => {
    setManualBoxes(prev => ({
      ...prev,
      [pgKey]: (prev[pgKey] || []).map(b => b.id === id ? { ...b, x, y } : b),
    }));
  };

  // ── Click-to-add in manual mode ────────────────────────────────────────────
  const handlePageClick = (e) => {
    if (mode !== 'manual') return;
    if (e.target.closest('.esign-sig-box')) return;
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const c = pxToCoords(e.clientX - rect.left, e.clientY - rect.top, cW, cH);
    const b = { id: newId(), x: c.x, y: c.y };
    setManualBoxes(prev => ({ ...prev, [pgKey]: [...(prev[pgKey] || []), b] }));
    setManualSelectedBoxId(b.id);
  };

  // ── Derived: which boxes to render on the current page ─────────────────────
  const visibleBoxes = (() => {
    if (mode === 'manual')         return manualBoxes[pgKey] || [];
    if (mode === 'single')         return currentPage === page ? boxes : [];
    if (mode === 'all_pages')      return boxes;
    if (mode === 'selected_pages') return selectedPages.includes(currentPage) ? boxes : [];
    return [];
  })();

  // ── Active selected box for the coord editor ──────────────────────────────
  const activeSelectedId = mode === 'manual' ? manualSelectedBoxId : selectedBoxId;
  const activeBoxList    = mode === 'manual' ? (manualBoxes[pgKey] || []) : boxes;
  const selectedBox      = activeBoxList.find(b => b.id === activeSelectedId) ?? null;

  // ── Summary strings ────────────────────────────────────────────────────────
  const boxCount = (mode === 'manual')
    ? Object.values(manualBoxes).reduce((s, arr) => s + arr.length, 0)
    : boxes.length;

  const replicationSummary = (() => {
    if (mode === 'all_pages')
      return `${boxes.length} signature box${boxes.length > 1 ? 'es' : ''} will appear on all ${numPages} pages`;
    if (mode === 'selected_pages' && selectedPages.length > 0)
      return `${boxes.length} signature box${boxes.length > 1 ? 'es' : ''} will appear on ${selectedPages.length} selected page${selectedPages.length > 1 ? 's' : ''}`;
    return null;
  })();

  const placedPages = Object.keys(manualBoxes)
    .map(Number)
    .sort((a, b) => a - b);

  // ── Confirm / build output ─────────────────────────────────────────────────
  //
  // Coordinate flow:
  //   Editor state:   preview (x%, y%), top-left anchor, top-left page origin
  //   → previewToProvider():  PDF-space integers, PROVIDER_ORIGIN anchor
  //   → Surepass positions:   { "page": [{ x: int, y: int }, ...] }
  //
  // For shared modes (single/all_pages/selected_pages), all boxes use the
  // dimensions of the reference page (the page currently shown in the editor).
  // For manual mode, each page's boxes use that page's own dimensions.
  //
  const handleConfirm = () => {
    if (mode === 'selected_pages' && selectedPages.length === 0) {
      alert('Select at least one page first.');
      return;
    }
    if (mode === 'manual' && Object.keys(manualBoxes).length === 0) {
      alert('Add at least one placement first.');
      return;
    }

    // Convert one editor box to Surepass integer coordinates for a given page.
    const toProvider = (box, pageNum) => {
      const { width, height } = getPageDims(pageNum);
      return previewToProvider(box.x, box.y, width, height);
    };

    // Reference page for shared modes: the page admin is currently viewing.
    const refPage = (mode === 'single') ? page : currentPage;

    let positions;
    if (mode === 'all_pages') {
      // All pages get the same boxes. Use reference page dimensions.
      // (If page sizes differ across the document, switch to manual mode.)
      positions = boxes.length === 1
        ? toProvider(boxes[0], refPage)
        : { positions: boxes.map(b => toProvider(b, refPage)) };
    } else if (mode === 'selected_pages') {
      positions = boxes.length === 1
        ? { pages: selectedPages, ...toProvider(boxes[0], refPage) }
        : { pages: selectedPages, positions: boxes.map(b => toProvider(b, refPage)) };
    } else if (mode === 'manual') {
      const out = {};
      Object.entries(manualBoxes).forEach(([pg, bxs]) => {
        out[pg] = bxs.map(b => toProvider(b, Number(pg)));
      });
      positions = out;
    } else { // single
      positions = boxes.length === 1
        ? { page, ...toProvider(boxes[0], page) }
        : { page, positions: boxes.map(b => toProvider(b, page)) };
    }

    // Dev-mode debug: compare both models side by side
    if (import.meta.env.DEV) {
      const refDims = getPageDims(refPage);
      console.group('[ESignPlacement] Confirm debug');
      console.log('mode:', mode, '| reference page:', refPage);
      console.log('PDF page dimensions (pts):', pageDimensions,
        '| fallback used:', Object.keys(pageDimensions).length === 0);
      console.log('stamp footprint:', {
        STAMP_W_PCT, STAMP_H_PCT,
        stampW_pts: ((STAMP_W_PCT / 100) * refDims.width).toFixed(1),
        stampH_pts: ((STAMP_H_PCT / 100) * refDims.height).toFixed(1),
      });
      console.log('PROVIDER_ORIGIN:', PROVIDER_ORIGIN,
        '| offsets:', { PROVIDER_OFFSET_X, PROVIDER_OFFSET_Y });
      console.log('editor preview boxes (%):', mode === 'manual' ? manualBoxes : boxes);
      console.log('outgoing provider positions (integer PDF pts):', JSON.stringify(positions, null, 2));
      console.groupEnd();
    }

    onConfirm(mode, positions);
  };

  const goToPage = (pg) => setCurrentPage(Math.min(Math.max(1, pg), numPages));

  return (
    <div className="esign-placement-overlay" onClick={onCancel}>
      <div className="esign-placement-modal" onClick={e => e.stopPropagation()}>

        {/* ── Header ── */}
        <div className="esign-placement-header">
          <div>
            <h3 className="esign-placement-title">Signature Placement</h3>
            <p className="esign-placement-doc-name">{doc.title}</p>
          </div>
          <button className="esign-placement-close" onClick={onCancel} aria-label="Close">×</button>
        </div>

        {/* ── Two-pane body ── */}
        <div className="esign-placement-body">

          {/* ══ LEFT SIDEBAR ══ */}
          <div className="esign-placement-sidebar">

            {/* Mode selector */}
            <div className="esign-sidebar-section">
              <p className="esign-sidebar-label">Placement Mode</p>
              <div className="esign-mode-tabs">
                {MODES.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`esign-mode-tab${mode === opt.value ? ' active' : ''}`}
                    onClick={() => setMode(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Single: page picker */}
            {mode === 'single' && (
              <div className="esign-sidebar-section">
                <p className="esign-sidebar-label">Target Page</p>
                <input
                  type="number" min={1} max={numPages}
                  className="esign-page-input"
                  value={page}
                  onChange={e => {
                    const v = Math.min(Math.max(1, Number(e.target.value)), numPages);
                    setPage(v);
                    setCurrentPage(v);
                  }}
                />
              </div>
            )}

            {/* Selected Pages: chip grid */}
            {mode === 'selected_pages' && (
              <div className="esign-sidebar-section">
                <p className="esign-sidebar-label">Pages ({selectedPages.length} selected)</p>
                <div className="esign-page-chips">
                  {Array.from({ length: numPages }, (_, i) => i + 1).map(pg => (
                    <button
                      key={pg} type="button"
                      className={`esign-page-chip${selectedPages.includes(pg) ? ' active' : ''}`}
                      onClick={() => setSelectedPages(prev =>
                        prev.includes(pg) ? prev.filter(p => p !== pg) : [...prev, pg].sort((a, b) => a - b)
                      )}
                    >
                      {pg}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Box list — shared modes */}
            {mode !== 'manual' && (
              <div className="esign-sidebar-section">
                <div className="esign-boxlist-header">
                  <p className="esign-sidebar-label">Signature Boxes ({boxes.length})</p>
                  <button type="button" className="esign-btn-add-box" onClick={addSharedBox}>+ Add</button>
                </div>
                <div className="esign-box-list">
                  {boxes.map((b, i) => (
                    <div
                      key={b.id}
                      className={`esign-box-item${selectedBoxId === b.id ? ' selected' : ''}`}
                      onClick={() => setSelectedBoxId(b.id)}
                    >
                      <span className="esign-box-item-num">Box {i + 1}</span>
                      <span className="esign-box-item-coords">x={b.x}% y={b.y}%</span>
                      <button
                        type="button"
                        className="esign-box-item-del"
                        onClick={e => { e.stopPropagation(); deleteSharedBox(b.id); }}
                        disabled={boxes.length === 1}
                        title={boxes.length === 1 ? 'At least one box required' : 'Remove'}
                      >×</button>
                    </div>
                  ))}
                </div>
                {selectedBox && (
                  <CoordEditor box={selectedBox} onUpdate={(id, x, y) => updateSharedBoxCoord(id, x, y)} />
                )}
                {replicationSummary && (
                  <p className="esign-replication-summary">{replicationSummary}</p>
                )}
              </div>
            )}

            {/* Manual mode */}
            {mode === 'manual' && (
              <>
                {placedPages.length > 0 && (
                  <div className="esign-sidebar-section">
                    <p className="esign-sidebar-label">
                      Placed Pages ({placedPages.length}) · {boxCount} total box{boxCount !== 1 ? 'es' : ''}
                    </p>
                    <div className="esign-manual-pages">
                      {placedPages.map(pg => {
                        const count = manualBoxes[String(pg)].length;
                        return (
                          <div
                            key={pg}
                            className={`esign-manual-page-row${currentPage === pg ? ' current' : ''}`}
                            onClick={() => setCurrentPage(pg)}
                          >
                            <span>Page {pg}</span>
                            <span className="esign-manual-box-count">{count} box{count > 1 ? 'es' : ''}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="esign-sidebar-section">
                  <div className="esign-boxlist-header">
                    <p className="esign-sidebar-label">
                      Page {currentPage} Boxes ({(manualBoxes[pgKey] || []).length})
                    </p>
                    <button type="button" className="esign-btn-add-box" onClick={addManualBox}>+ Add</button>
                  </div>
                  {(manualBoxes[pgKey] || []).length === 0 && (
                    <p className="esign-manual-empty">
                      Click the PDF or press "+ Add" to place a box on page {currentPage}.
                    </p>
                  )}
                  <div className="esign-box-list">
                    {(manualBoxes[pgKey] || []).map((b, i) => (
                      <div
                        key={b.id}
                        className={`esign-box-item${manualSelectedBoxId === b.id ? ' selected' : ''}`}
                        onClick={() => setManualSelectedBoxId(b.id)}
                      >
                        <span className="esign-box-item-num">Box {i + 1}</span>
                        <span className="esign-box-item-coords">x={b.x}% y={b.y}%</span>
                        <button
                          type="button"
                          className="esign-box-item-del"
                          onClick={e => { e.stopPropagation(); deleteManualBox(b.id); }}
                          title="Remove"
                        >×</button>
                      </div>
                    ))}
                  </div>
                  {selectedBox && (
                    <CoordEditor box={selectedBox} onUpdate={(id, x, y) => updateManualBoxCoord(id, x, y)} />
                  )}
                </div>
              </>
            )}

            {/* Actions */}
            <div className="esign-sidebar-actions">
              <button type="button" className="esign-btn-cancel"  onClick={onCancel}>Cancel</button>
              <button type="button" className="esign-btn-confirm" onClick={handleConfirm}>
                Next: Select Users →
              </button>
            </div>
          </div>

          {/* ══ RIGHT PREVIEW ══ */}
          <div className="esign-placement-preview">

            {/* Page nav bar */}
            <div className="esign-preview-nav">
              <button type="button" className="esign-nav-btn" disabled={currentPage <= 1}    onClick={() => goToPage(currentPage - 1)}>‹</button>
              <span className="esign-nav-page">Page {currentPage} / {numPages}</span>
              <button type="button" className="esign-nav-btn" disabled={currentPage >= numPages} onClick={() => goToPage(currentPage + 1)}>›</button>
              {doc.file_url && (
                <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="esign-nav-external">
                  Open PDF ↗
                </a>
              )}
              <span className="esign-preview-approx-note">Drag to position · converted to signing coordinates on confirm</span>
            </div>

            {/* Scrollable page area */}
            <div className="esign-preview-scroll">
              <div
                className="esign-page-wrapper"
                ref={wrapperRef}
                onClick={handlePageClick}
                style={{ cursor: mode === 'manual' ? 'crosshair' : 'default' }}
              >
                {doc.file_url ? (
                  <Document
                    file={doc.file_url}
                    onLoadSuccess={({ numPages: n }) => { setNumPages(n); setPdfReady(true); measureNow(); }}
                    onLoadError={() => setPdfError(true)}
                    loading={<div className="esign-pdf-loading">Loading PDF…</div>}
                  >
                    <Page
                      pageNumber={currentPage}
                      width={cW > 0 ? cW : undefined}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                      onLoadSuccess={handlePageLoadSuccess}
                      onRenderSuccess={measureNow}
                    />
                  </Document>
                ) : (
                  <div className="esign-pdf-placeholder"><p>No PDF URL available</p></div>
                )}

                {pdfError && (
                  <div className="esign-pdf-error">
                    <p>Could not load PDF preview.</p>
                    {doc.file_url && <a href={doc.file_url} target="_blank" rel="noopener noreferrer">Open PDF directly ↗</a>}
                  </div>
                )}

                {!pdfError && pdfReady && cW > 0 && cH > 0 && visibleBoxes.map(box => (
                  <SigBox
                    key={box.id}
                    box={box}
                    cW={cW}
                    cH={cH}
                    isSelected={box.id === activeSelectedId}
                    onSelect={id => mode === 'manual' ? setManualSelectedBoxId(id) : setSelectedBoxId(id)}
                    onMove={mode === 'manual' ? moveManualBox : moveSharedBox}
                    onDelete={mode === 'manual' ? deleteManualBox : deleteSharedBox}
                  />
                ))}
              </div>
            </div>

            {/* Status bar */}
            <div className="esign-preview-hint">
              {mode === 'single'         && `${boxes.length} box${boxes.length > 1 ? 'es' : ''} on page ${page}.`}
              {mode === 'all_pages'      && replicationSummary}
              {mode === 'selected_pages' && (selectedPages.length > 0 ? replicationSummary : 'No pages selected yet.')}
              {mode === 'manual'         && (
                (manualBoxes[pgKey] || []).length > 0
                  ? `Page ${currentPage}: ${(manualBoxes[pgKey] || []).length} box${(manualBoxes[pgKey] || []).length > 1 ? 'es' : ''} placed. Click to add more.`
                  : `Click PDF to place a signature box, or press "+ Add" in the sidebar.`
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ESignPlacementModal;
