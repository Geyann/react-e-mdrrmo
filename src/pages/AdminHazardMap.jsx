import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Polygon, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../createClient';
import {
  HAZARD_FILTER_OPTIONS,
  CATEGORY_ICONS as TAXONOMY_ICONS,
} from '../utils/HazardTaxonomy';

// ─── Fix Leaflet Default Icon ───────────────────────────────────────────────
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl:
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl:
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// ─── Custom SVG Marker Factory ──────────────────────────────────────────────
const createColoredIcon = (color, pulse = false) => {
  const colorKey = color.replace('#', '');
  const pulseFilter = pulse
    ? `<filter id="pulse-${colorKey}"><feDropShadow dx="0" dy="0" stdDeviation="5" flood-color="${color}" flood-opacity="0.7"><animate attributeName="stdDeviation" values="2;8;2" dur="1.5s" repeatCount="indefinite"/></feDropShadow></filter>`
    : '';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="46" viewBox="0 0 32 46">
      <defs>${pulseFilter}</defs>
      <path d="M16 0C7.16 0 0 7.16 0 16C0 27.1 16 46 16 46S32 27.1 32 16C32 7.16 24.84 0 16 0Z" 
            fill="${color}" stroke="#fff" stroke-width="2" ${pulse ? `filter="url(#pulse-${colorKey})"` : ''}/>
      <circle cx="16" cy="16" r="7" fill="#fff" opacity="0.95"/>
      <path d="M12 16l3 3 5-6" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
  return L.divIcon({
    html: svg,
    className: 'bg-transparent !border-none',
    iconSize: [32, 46],
    iconAnchor: [16, 46],
    popupAnchor: [0, -50],
    tooltipAnchor: [0, -52],
  });
};

// ─── Color Maps ─────────────────────────────────────────────────────────────
const HAZARD_COLORS = {
  critical: '#dc2626',
  high: '#ea580c',
  medium: '#eab308',
  low: '#22c55e',
};

const CATEGORY_ICONS = {
  ...TAXONOMY_ICONS,
};

const CATEGORIES = HAZARD_FILTER_OPTIONS.map((o) => ({
  id: o.id,
  label: o.label,
}));

const RISK_LEVELS = [
  { id: 'all', label: 'All Levels' },
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

const STATUSES = [
  { id: 'all', label: 'All Statuses' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

const REVIEW_STATUSES = [
  { id: 'all', label: 'All Review States' },
  { id: 'pending', label: 'Unreviewed' },
  { id: 'under_review', label: 'Under Review' },
  { id: 'resolved', label: 'Resolved' },
];

const REVIEW_STATUS_META = {
  pending: {
    label: 'Unreviewed',
    className: 'bg-slate-100 text-slate-700 border-slate-300',
    dotClass: 'bg-slate-400',
  },
  under_review: {
    label: 'Under Review',
    className: 'bg-indigo-100 text-indigo-700 border-indigo-300',
    dotClass: 'bg-indigo-500',
  },
  resolved: {
    label: 'Resolved',
    className: 'bg-emerald-100 text-emerald-700 border-emerald-300',
    dotClass: 'bg-emerald-500',
  },
};

// ─── Helpers ────────────────────────────────────────────────────────────────
const getPhotoUrls = (photoPaths, bucket = 'hazard-photos') => {
  if (!photoPaths || !Array.isArray(photoPaths) || photoPaths.length === 0) return [];
  return photoPaths.map((path) => {
    if (typeof path === 'string' && (path.startsWith('http://') || path.startsWith('https://'))) {
      return path;
    }
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data?.publicUrl || path;
  });
};

const formatDate = (d) => {
  if (!d) return 'N/A';
  try {
    return new Date(d).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d;
  }
};

const timeAgo = (d) => {
  if (!d) return '';
  const sec = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
};

const hasValidCoords = (r) => {
  const lat = parseFloat(r?.latitude);
  const lng = parseFloat(r?.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng);
};

// ════════════════════════════════════════════════════════════════════════════
//  LIGHTBOX
// ════════════════════════════════════════════════════════════════════════════
const Lightbox = ({ images, currentIndex, onClose, onPrev, onNext }) => {
  if (!images || images.length === 0) return null;
  const img = images[currentIndex];
  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="relative max-w-5xl max-h-[90vh] mx-4" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onClose}
          className="absolute -top-10 right-0 text-white/70 hover:text-white text-sm font-semibold transition"
        >
          Close [X]
        </button>
        {images.length > 1 && (
          <>
            <button
              onClick={onPrev}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-white/70 hover:text-white text-3xl transition"
            >
              ‹
            </button>
            <button
              onClick={onNext}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-white/70 hover:text-white text-3xl transition"
            >
              ›
            </button>
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-white/50 text-sm">
              {currentIndex + 1} / {images.length}
            </div>
          </>
        )}
        <img
          src={img}
          alt={`Hazard photo ${currentIndex + 1}`}
          className="max-w-full max-h-[85vh] rounded-lg shadow-2xl object-contain"
        />
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
//  DETAIL PANEL
// ════════════════════════════════════════════════════════════════════════════
const EDITABLE_FIELDS = [
  'hazard_category',
  'risk_level',
  'address',
  'landmark',
  'date_observed',
  'time_observed',
  'hazard_description',
  'recommended_action',
  'reporter_name',
  'reporter_contact',
  'latitude',
  'longitude',
];

const buildEditForm = (report) => ({
  hazard_category: report?.hazard_category || '',
  risk_level: (report?.risk_level || '').toLowerCase(),
  address: report?.address || '',
  landmark: report?.landmark || '',
  date_observed: report?.date_observed || '',
  time_observed: report?.time_observed || '',
  hazard_description: report?.hazard_description || '',
  recommended_action: report?.recommended_action || '',
  reporter_name: report?.reporter_name || '',
  reporter_contact: report?.reporter_contact || '',
  latitude: report?.latitude != null ? String(report.latitude) : '',
  longitude: report?.longitude != null ? String(report.longitude) : '',
});

const DetailPanel = ({
  report,
  onClose,
  onUpdateStatus,
  onToggleHeatmap,
  onDelete,
  heatmapVisible,
  photos,
  onOpenLightbox,
  staffMembers,
  onAssign,
  onClearAssignment,
  onUpdateReviewStatus,
  onUpdateDetails,
  saving,
}) => {
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [assignError, setAssignError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState(() => buildEditForm(report));
  const [editError, setEditError] = useState('');

  useEffect(() => {
    setSelectedStaffId('');
    setAssignError('');
    setIsEditing(false);
    setEditError('');
    setEditForm(buildEditForm(report));
  }, [report?.id]);

  if (!report) return null;

  const displayStatus = report.status || 'pending';
  const isPending = displayStatus === 'pending';
  const riskColor = HAZARD_COLORS[report.risk_level?.toLowerCase()] || '#3b82f6';

  const reviewStatus = report.review_status || 'pending';
  const reviewMeta = REVIEW_STATUS_META[reviewStatus] || REVIEW_STATUS_META.pending;
  const assignedStaffId = report.assigned_to_staff_id;
  const assignedName = report.assigned_to_name;
  const hasAssignment = Boolean(assignedStaffId);

  // Staff/admin can edit while reviewing (pending or under_review). Resolved stays read-only unless reset.
  const canEditDetails =
    reviewStatus === 'pending' ||
    reviewStatus === 'under_review' ||
    displayStatus === 'pending';

  const handleAssign = async () => {
    setAssignError('');
    if (!selectedStaffId) {
      setAssignError('Select a staff member first.');
      return;
    }
    const chosen = staffMembers.find((s) => String(s.id) === String(selectedStaffId));
    if (!chosen) {
      setAssignError('Selected staff member was not found.');
      return;
    }
    await onAssign(report, chosen);
    setSelectedStaffId('');
  };

  const startEdit = () => {
    setEditForm(buildEditForm(report));
    setEditError('');
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setEditForm(buildEditForm(report));
    setEditError('');
    setIsEditing(false);
  };

  const onEditChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveDetails = async () => {
    setEditError('');
    if (!editForm.address?.trim()) {
      setEditError('Address is required.');
      return;
    }
    if (!editForm.hazard_description?.trim()) {
      setEditError('Description is required.');
      return;
    }
    if (!editForm.hazard_category?.trim()) {
      setEditError('Category is required.');
      return;
    }
    if (!editForm.risk_level?.trim()) {
      setEditError('Risk level is required.');
      return;
    }

    const lat = editForm.latitude.trim() === '' ? null : parseFloat(editForm.latitude);
    const lng = editForm.longitude.trim() === '' ? null : parseFloat(editForm.longitude);
    if (editForm.latitude.trim() !== '' && !Number.isFinite(lat)) {
      setEditError('Latitude must be a valid number.');
      return;
    }
    if (editForm.longitude.trim() !== '' && !Number.isFinite(lng)) {
      setEditError('Longitude must be a valid number.');
      return;
    }

    const payload = {
      hazard_category: editForm.hazard_category.trim(),
      risk_level: editForm.risk_level.trim().toLowerCase(),
      address: editForm.address.trim(),
      landmark: editForm.landmark.trim() || null,
      date_observed: editForm.date_observed.trim() || null,
      time_observed: editForm.time_observed.trim() || null,
      hazard_description: editForm.hazard_description.trim(),
      recommended_action: editForm.recommended_action.trim() || null,
      reporter_name: editForm.reporter_name.trim() || null,
      reporter_contact: editForm.reporter_contact.trim() || null,
      latitude: lat,
      longitude: lng,
    };

    const ok = await onUpdateDetails(report, payload);
    if (ok) {
      setIsEditing(false);
      setEditError('');
    }
  };

  const categoryOptions = (() => {
    const base = CATEGORIES.filter((c) => c.id !== 'all');
    const current = (editForm.hazard_category || report.hazard_category || '').trim();
    if (
      current &&
      !base.some((c) => c.id.toLowerCase() === current.toLowerCase() || c.label.toLowerCase() === current.toLowerCase())
    ) {
      return [{ id: current, label: current }, ...base];
    }
    return base;
  })();
  const riskOptions = RISK_LEVELS.filter((r) => r.id !== 'all');

  return (
    <div className="w-[420px] bg-slate-50 border-l border-slate-200 overflow-y-auto flex flex-col h-full font-sans shrink-0">
      {/* Header */}
      <div className="bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-lg transition">
            <svg className="w-5 h-5 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              {CATEGORY_ICONS[report.hazard_category?.toLowerCase()] || '⚠️'}
              {report.hazard_category} Hazard
            </h2>
            <p className="text-xs text-slate-500">Report #{report.id?.toString().slice(0, 8)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="px-2.5 py-1 text-xs font-semibold rounded-md capitalize"
            style={{ backgroundColor: riskColor + '20', color: riskColor }}
          >
            {report.risk_level || 'N/A'}
          </span>
          <span
            className={`px-2.5 py-1 text-xs font-semibold rounded-md border capitalize ${
              isPending
                ? 'bg-amber-100 text-amber-700 border-amber-300'
                : displayStatus === 'approved'
                  ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                  : 'bg-red-100 text-red-700 border-red-300'
            }`}
          >
            {displayStatus}
          </span>
        </div>
      </div>

      {/* Review & Assignment */}
      <div className="px-5 pt-4 pb-3 border-b border-slate-200 bg-white">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-slate-900 font-semibold flex items-center gap-1.5">
            Review & Assignment
          </p>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full border ${reviewMeta.className}`}
          >
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${reviewMeta.dotClass}`} />
            {reviewMeta.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 mb-4">
          {['pending', 'under_review', 'resolved'].map((s) => {
            const meta = REVIEW_STATUS_META[s];
            const active = reviewStatus === s;
            return (
              <button
                key={s}
                type="button"
                disabled={saving || active}
                onClick={() => onUpdateReviewStatus(report, s)}
                className={`px-2 py-2 text-xs font-semibold rounded-lg border transition ${
                  active
                    ? `${meta.className} cursor-default`
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        {hasAssignment ? (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 mb-3">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                {(assignedName || '?').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-indigo-900 truncate">
                  {assignedName || 'Unnamed staff'}
                </p>
                <p className="text-[11px] text-indigo-700">
                  {report.assigned_at ? `Assigned ${timeAgo(report.assigned_at)}` : 'Assigned'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => onClearAssignment(report)}
              className="w-full mt-1 px-3 py-1.5 text-xs font-semibold rounded-md border border-indigo-300 bg-white text-indigo-700 hover:bg-indigo-100 transition disabled:opacity-50"
            >
              Clear Assignment
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 mb-3 italic">No staff assigned yet.</p>
        )}

        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
          {hasAssignment ? 'Reassign to another staff member' : 'Assign to staff member'}
        </label>
        <div className="flex gap-2">
          <select
            value={selectedStaffId}
            onChange={(e) => {
              setSelectedStaffId(e.target.value);
              setAssignError('');
            }}
            disabled={saving || staffMembers.length === 0}
            className="flex-1 min-w-0 px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50"
          >
            <option value="">
              {staffMembers.length === 0 ? 'No active staff found' : 'Select a staff member...'}
            </option>
            {staffMembers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name || s.username || s.email || `Staff #${s.id}`}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAssign}
            disabled={saving || !selectedStaffId}
            className="px-3 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition disabled:opacity-50"
          >
            {hasAssignment ? 'Reassign' : 'Assign'}
          </button>
        </div>
        {assignError && <p className="text-[11px] text-red-600 mt-1.5">{assignError}</p>}

        {report.reviewed_by_name && (
          <p className="text-[11px] text-slate-500 mt-3 pt-3 border-t border-slate-200">
            Last reviewed by <strong>{report.reviewed_by_name}</strong>
            {report.reviewed_at ? ` · ${timeAgo(report.reviewed_at)}` : ''}
          </p>
        )}
      </div>

      {/* Photos */}
      {photos.length > 0 && (
        <div className="px-5 pt-4 pb-2 border-b border-slate-200">
          <p className="text-sm text-slate-900 font-semibold mb-2.5">Photos ({photos.length})</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {photos.map((url, i) => (
              <img
                key={i}
                src={url}
                alt={`Photo ${i + 1}`}
                onClick={() => onOpenLightbox(photos, i)}
                className="w-24 h-20 object-cover rounded-lg border border-slate-300 cursor-pointer hover:border-purple-500 transition flex-shrink-0"
              />
            ))}
          </div>
        </div>
      )}

      {/* Details (view / edit) */}
      <div className="px-5 py-4 space-y-4 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-slate-900 font-semibold">Report Details</p>
          {canEditDetails && !isEditing && (
            <button
              type="button"
              onClick={startEdit}
              disabled={saving}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition disabled:opacity-50"
            >
              Edit details
            </button>
          )}
          {isEditing && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={cancelEdit}
                disabled={saving}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDetails}
                disabled={saving}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          )}
        </div>

        {editError && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {editError}
          </p>
        )}

        {isEditing ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={editForm.hazard_category}
                  onChange={(e) => onEditChange('hazard_category', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select category…</option>
                  {categoryOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Risk level</label>
                <select
                  value={editForm.risk_level}
                  onChange={(e) => onEditChange('risk_level', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select risk…</option>
                  {riskOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Description *</label>
              <textarea
                rows={3}
                value={editForm.hazard_description}
                onChange={(e) => onEditChange('hazard_description', e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Recommended action</label>
              <textarea
                rows={2}
                value={editForm.recommended_action}
                onChange={(e) => onEditChange('recommended_action', e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Reporter</label>
                <input
                  type="text"
                  value={editForm.reporter_name}
                  onChange={(e) => onEditChange('reporter_name', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Contact</label>
                <input
                  type="text"
                  value={editForm.reporter_contact}
                  onChange={(e) => onEditChange('reporter_contact', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date observed</label>
                <input
                  type="date"
                  value={editForm.date_observed || ''}
                  onChange={(e) => onEditChange('date_observed', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Time observed</label>
                <input
                  type="time"
                  value={(editForm.time_observed || '').toString().slice(0, 5)}
                  onChange={(e) => onEditChange('time_observed', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Address *</label>
              <input
                type="text"
                value={editForm.address}
                onChange={(e) => onEditChange('address', e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Landmark</label>
              <input
                type="text"
                value={editForm.landmark}
                onChange={(e) => onEditChange('landmark', e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Latitude</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 14.32000"
                  value={editForm.latitude}
                  onChange={(e) => onEditChange('latitude', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Longitude</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 120.76000"
                  value={editForm.longitude}
                  onChange={(e) => onEditChange('longitude', e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Corrections are logged in Admin remarks so admins can review what changed.
            </p>
          </div>
        ) : (
          <>
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">Description</p>
              <p className="text-sm text-slate-700 leading-relaxed">
                {report.hazard_description || 'No description provided.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Reporter</p>
                <p className="text-sm text-slate-700">{report.reporter_name || 'Anonymous'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Contact</p>
                <p className="text-sm text-slate-700">{report.reporter_contact || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Date Observed</p>
                <p className="text-sm text-slate-700">{report.date_observed || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Time Observed</p>
                <p className="text-sm text-slate-700">{report.time_observed || 'N/A'}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">Location</p>
              <p className="text-sm text-slate-700">{report.address || 'No address'}</p>
              {report.landmark && (
                <p className="text-sm text-slate-600 mt-1">Near: {report.landmark}</p>
              )}
              {hasValidCoords(report) && (
                <p className="text-sm text-slate-500 mt-1">
                  {parseFloat(report.latitude).toFixed(5)}, {parseFloat(report.longitude).toFixed(5)}
                </p>
              )}
            </div>

            {report.recommended_action && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Recommended Action</p>
                <p className="text-sm text-slate-700 italic">{report.recommended_action}</p>
              </div>
            )}
          </>
        )}

        {/* Change log / admin remarks — always visible so admin can review staff corrections */}
        {report.admin_remarks && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs font-semibold text-amber-800 mb-1.5 flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500" />
              Admin / staff notes & corrections
            </p>
            <pre className="text-xs text-amber-900 whitespace-pre-wrap font-sans leading-relaxed">
              {report.admin_remarks}
            </pre>
          </div>
        )}

        <div className="pt-2 border-t border-slate-200">
          <p className="text-sm text-slate-500">
            Submitted {timeAgo(report.created_at) || formatDate(report.created_at)}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="px-5 py-4 border-t border-slate-200 bg-white space-y-3">
        <div className="flex gap-3">
          {isPending ? (
            <>
              <button
                onClick={() => onUpdateStatus(report, 'approved')}
                disabled={saving}
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-50"
              >
                Approve
              </button>
              <button
                onClick={() => onUpdateStatus(report, 'rejected')}
                disabled={saving}
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50"
              >
                Reject
              </button>
            </>
          ) : (
            <button
              onClick={() => onUpdateStatus(report, 'pending')}
              disabled={saving}
              className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition disabled:opacity-50"
            >
              Reset to Pending
            </button>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => onToggleHeatmap(report)}
            disabled={saving}
            className={`flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg border transition disabled:opacity-50 ${
              heatmapVisible
                ? 'bg-purple-600 border-purple-500 text-white hover:bg-purple-700'
                : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {heatmapVisible ? 'Hide from Heatmap' : 'Show on Heatmap'}
          </button>
          <button
            onClick={() => onDelete(report)}
            disabled={saving}
            className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Boundary Data (NAIC) ──
const naicBoundaryRaw = [
  [120.676693, 14.346669], [120.683441, 14.335786], [120.723202, 14.313171],
  [120.726786, 14.310712], [120.73377, 14.306325], [120.736533, 14.303019],
  [120.737455, 14.302343], [120.745282, 14.294946], [120.745602, 14.294668],
  [120.745803, 14.29452], [120.746162, 14.294151], [120.746301, 14.294031],
  [120.74645, 14.293735], [120.747109, 14.293254], [120.747533, 14.292911],
  [120.747852, 14.292674], [120.748284, 14.292371], [120.748703, 14.292116],
  [120.749145, 14.291734], [120.749515, 14.291505], [120.74952, 14.291427],
  [120.749729, 14.291396], [120.750271, 14.291021], [120.750813, 14.290548],
  [120.751204, 14.290262], [120.756628, 14.286374], [120.758951, 14.283754],
  [120.760941, 14.282012], [120.761349, 14.281711], [120.763151, 14.280016],
  [120.763296, 14.279912], [120.763398, 14.279792], [120.763548, 14.279813],
  [120.763682, 14.279725], [120.763763, 14.279626], [120.764036, 14.279434],
  [120.764192, 14.279293], [120.76439, 14.278862], [120.765098, 14.278269],
  [120.765227, 14.278087], [120.765517, 14.277874], [120.766091, 14.277261],
  [120.766504, 14.27697], [120.769116, 14.274531], [120.76932, 14.274391],
  [120.769433, 14.274235], [120.769449, 14.274043], [120.769395, 14.273622],
  [120.769313, 14.273443], [120.769302, 14.273188], [120.769733, 14.273133],
  [120.770565, 14.272956], [120.77086, 14.27292], [120.771487, 14.273045],
  [120.771745, 14.27307], [120.772024, 14.273034], [120.77234, 14.272889],
  [120.772689, 14.272785], [120.773274, 14.272452], [120.77357, 14.272161],
  [120.773681, 14.272114], [120.773944, 14.272187], [120.774239, 14.272389],
  [120.77432, 14.27266], [120.774271, 14.273705], [120.774411, 14.274277],
  [120.774658, 14.274453], [120.775044, 14.27449], [120.775377, 14.274448],
  [120.775736, 14.274329], [120.776047, 14.274079], [120.776369, 14.274043],
  [120.776605, 14.274058], [120.777463, 14.274308], [120.777748, 14.274251],
  [120.77793, 14.274074], [120.778064, 14.273767], [120.778064, 14.273414],
  [120.778193, 14.273148], [120.77823, 14.272915], [120.778466, 14.272618],
  [120.77867, 14.272582], [120.778767, 14.27267], [120.778831, 14.27293],
  [120.778976, 14.273065], [120.779276, 14.273159], [120.779684, 14.273112],
  [120.780247, 14.273096], [120.780355, 14.273003], [120.780489, 14.272748],
  [120.780628, 14.272462], [120.781251, 14.271958], [120.781723, 14.271755],
  [120.782066, 14.271688], [120.78257, 14.271823], [120.782849, 14.271708],
  [120.783064, 14.271537], [120.783262, 14.271495], [120.783573, 14.271485],
  [120.783927, 14.271209], [120.784228, 14.270918], [120.784748, 14.270674],
  [120.785456, 14.270258], [120.786057, 14.270086], [120.786465, 14.270081],
  [120.786722, 14.27004], [120.787017, 14.26991], [120.787135, 14.269754],
  [120.788637, 14.269083], [120.788788, 14.269088], [120.788879, 14.269192],
  [120.788949, 14.2694], [120.789056, 14.26939], [120.789142, 14.269333],
  [120.789673, 14.268724], [120.789877, 14.268298], [120.789909, 14.267788],
  [120.789807, 14.267575], [120.789812, 14.267373], [120.789973, 14.267029],
  [120.790424, 14.266847], [120.790885, 14.266842], [120.792081, 14.266265],
  [120.792666, 14.265771], [120.792816, 14.265527], [120.792806, 14.264981],
  [120.792859, 14.264752], [120.79302, 14.264529], [120.793294, 14.264061],
  [120.793626, 14.263837], [120.794694, 14.263452], [120.79508, 14.263177],
  [120.7953, 14.262896], [120.795332, 14.262397], [120.795386, 14.26222],
  [120.795606, 14.261747], [120.7956, 14.26038], [120.795681, 14.260219],
  [120.795944, 14.260099], [120.7964, 14.259985], [120.797001, 14.259725],
  [120.797279, 14.259553], [120.797414, 14.25935], [120.797296, 14.25895],
  [120.797124, 14.258674], [120.796668, 14.258508], [120.796405, 14.258331],
  [120.796303, 14.258056], [120.796228, 14.257276], [120.796292, 14.256527],
  [120.796518, 14.255519], [120.796571, 14.25504], [120.79655, 14.254619],
  [120.796486, 14.254323], [120.796545, 14.253954], [120.796689, 14.253621],
  [120.797011, 14.253356], [120.797306, 14.253226], [120.797821, 14.253143],
  [120.798234, 14.252961], [120.798637, 14.252862], [120.79876, 14.252685],
  [120.798916, 14.251583], [120.799066, 14.251198], [120.799291, 14.251021],
  [120.800493, 14.250564], [120.800793, 14.250584], [120.801115, 14.25072],
  [120.801437, 14.251136], [120.802016, 14.25178], [120.802435, 14.251936],
  [120.802789, 14.251884], [120.80325, 14.251645], [120.803593, 14.251125],
  [120.80315, 14.250772], [120.804151, 14.250345], [120.804666, 14.249836],
  [120.805385, 14.249295], [120.805771, 14.24916], [120.80604, 14.249181],
  [120.806351, 14.249295], [120.806565, 14.249097], [120.806544, 14.248671],
  [120.806726, 14.247824], [120.807118, 14.247345], [120.807885, 14.246986],
  [120.808164, 14.246633], [120.808239, 14.246238], [120.808389, 14.245884],
  [120.808336, 14.245343], [120.80869, 14.244761], [120.809307, 14.244054],
  [120.809934, 14.243217], [120.81053, 14.241543], [120.810653, 14.240815],
  [120.811356, 14.240118], [120.811999, 14.239728], [120.812327, 14.239832],
  [120.812654, 14.240066], [120.813029, 14.240128], [120.813421, 14.239946],
  [120.813657, 14.239504], [120.813501, 14.238194], [120.814156, 14.23679],
  [120.814725, 14.236317], [120.815331, 14.236041], [120.815776, 14.235225],
  [120.816275, 14.234539], [120.816801, 14.233702], [120.816908, 14.233572],
  [120.817798, 14.233993], [120.818222, 14.234144], [120.81848, 14.234388],
  [120.818571, 14.234346], [120.81878, 14.234341], [120.819021, 14.234424],
  [120.819386, 14.234617], [120.819869, 14.235152], [120.82032, 14.235584],
  [120.820513, 14.23549], [120.821076, 14.236041], [120.821387, 14.236275],
  [120.822541, 14.236951], [120.822959, 14.237243], [120.823404, 14.237627],
  [120.823619, 14.237846], [120.824692, 14.239068], [120.824794, 14.238964],
  [120.825271, 14.239291], [120.825556, 14.23964], [120.826591, 14.24018],
  [120.82687, 14.24044], [120.827385, 14.240789], [120.827873, 14.240279],
  [120.829074, 14.239333], [120.829439, 14.239593], [120.829782, 14.239146],
  [120.830748, 14.238178], [120.831499, 14.237076], [120.831864, 14.23744],
  [120.832679, 14.23795], [120.834235, 14.235974], [120.835319, 14.236431],
  [120.836209, 14.237045], [120.836563, 14.237752], [120.836853, 14.237752],
  [120.837185, 14.237544], [120.837604, 14.237461], [120.838376, 14.238012],
  [120.839331, 14.238771], [120.839589, 14.238917], [120.840511, 14.239302],
  [120.841305, 14.239707], [120.841606, 14.239811], [120.842217, 14.240123],
  [120.842915, 14.240373], [120.843548, 14.240633], [120.844245, 14.240809],
  [120.844513, 14.240913], [120.845232, 14.241101], [120.847882, 14.241953],
  [120.848848, 14.241995], [120.849631, 14.242889], [120.849717, 14.242661],
  [120.851036, 14.243056], [120.851562, 14.243128], [120.853697, 14.243711],
  [120.854427, 14.243773], [120.854641, 14.243836], [120.854888, 14.243856],
  [120.855103, 14.243908], [120.855328, 14.244106], [120.855532, 14.2442],
  [120.856025, 14.244324], [120.856476, 14.244501], [120.856948, 14.24473],
  [120.857227, 14.244803], [120.858278, 14.245208], [120.858783, 14.245395],
  [120.859179, 14.245603], [120.859373, 14.245603], [120.859469, 14.245624],
  [120.859609, 14.245811], [120.859759, 14.245624], [120.860317, 14.245988],
  [120.861218, 14.246435], [120.861105, 14.246591], [120.861019, 14.246685],
  [120.86095, 14.246836], [120.860955, 14.247064], [120.860998, 14.247283],
  [120.861014, 14.247579], [120.861073, 14.247818], [120.861025, 14.247933],
  [120.860596, 14.248422], [120.860108, 14.248676], [120.859979, 14.249004],
  [120.860011, 14.249186], [120.859947, 14.249383], [120.859426, 14.249643],
  [120.858777, 14.249758], [120.858493, 14.250007], [120.858343, 14.249992],
  [120.858209, 14.250018], [120.858166, 14.250132], [120.858064, 14.250184],
  [120.85794, 14.250174], [120.857774, 14.25022], [120.857624, 14.25034],
  [120.857082, 14.250714], [120.857028, 14.250933], [120.857077, 14.251172],
  [120.857098, 14.251286], [120.857184, 14.251349], [120.857157, 14.251666],
  [120.857168, 14.251796], [120.857087, 14.251931], [120.857012, 14.252009],
  [120.856894, 14.252087], [120.856782, 14.252113], [120.856159, 14.252056],
  [120.855612, 14.252264], [120.855446, 14.252363], [120.855328, 14.252524],
  [120.85528, 14.252747], [120.855119, 14.253075], [120.854802, 14.253205],
  [120.854539, 14.253189], [120.854411, 14.253241], [120.85425, 14.253371],
  [120.854335, 14.253636], [120.854459, 14.253746], [120.85448, 14.254016],
  [120.854464, 14.254546], [120.854405, 14.254681], [120.854276, 14.254728],
  [120.854196, 14.254723], [120.854056, 14.254645], [120.853961, 14.254619],
  [120.853322, 14.254562], [120.852887, 14.254552], [120.852656, 14.254484],
  [120.852415, 14.254562], [120.85212, 14.254697], [120.852034, 14.254869],
  [120.852141, 14.256023], [120.851959, 14.256886], [120.851508, 14.257136],
  [120.851229, 14.257479], [120.850822, 14.257676], [120.850425, 14.25752],
  [120.850317, 14.257385], [120.849835, 14.257489], [120.849663, 14.25778],
  [120.849459, 14.257895], [120.84932, 14.258103], [120.849328, 14.258425],
  [120.849481, 14.258955], [120.849416, 14.259413], [120.849234, 14.25961],
  [120.849094, 14.260026], [120.848848, 14.260109], [120.848558, 14.260151],
  [120.848322, 14.260172], [120.847625, 14.260151], [120.847517, 14.260057],
  [120.847313, 14.26013], [120.847356, 14.260359], [120.847228, 14.261305],
  [120.847324, 14.26299], [120.847204, 14.263278], [120.845954, 14.263309],
  [120.845227, 14.263806], [120.843419, 14.264399], [120.843118, 14.264549],
  [120.842153, 14.264747], [120.841772, 14.265215], [120.840431, 14.265797],
  [120.839111, 14.266754], [120.838553, 14.266946], [120.83799, 14.267502],
  [120.837395, 14.2677], [120.836445, 14.268469], [120.835635, 14.26965],
  [120.835351, 14.270362], [120.835129, 14.270509], [120.834857, 14.270622],
  [120.83431, 14.271402], [120.83402, 14.271573], [120.832829, 14.272135],
  [120.831757, 14.272863], [120.830977, 14.273624], [120.830464, 14.27475],
  [120.830324, 14.274895], [120.828388, 14.27553], [120.827851, 14.275997],
  [120.826564, 14.276678], [120.82592, 14.27672], [120.825355, 14.276904],
  [120.825027, 14.277107], [120.824477, 14.278675], [120.82452, 14.279278],
  [120.824584, 14.279522], [120.824193, 14.27999], [120.823662, 14.280026],
  [120.82319, 14.280328], [120.82298, 14.280843], [120.822948, 14.282111],
  [120.822423, 14.282324], [120.822074, 14.282844], [120.821768, 14.28339],
  [120.821301, 14.283795], [120.820679, 14.28391], [120.81981, 14.284513],
  [120.819317, 14.284664], [120.81915, 14.285209], [120.818506, 14.285901],
  [120.818329, 14.286062], [120.818024, 14.286566], [120.817389, 14.286896],
  [120.816975, 14.286984], [120.81643, 14.287161], [120.816548, 14.287429],
  [120.816854, 14.287965], [120.817292, 14.288653], [120.81726, 14.288892],
  [120.817013, 14.289105], [120.816766, 14.28923], [120.816366, 14.289358],
  [120.816329, 14.289519], [120.814059, 14.329502], [120.813791, 14.32959],
  [120.813625, 14.329601], [120.813507, 14.329575], [120.813389, 14.329559],
  [120.81319, 14.329543], [120.81296, 14.329627], [120.812697, 14.330697],
  [120.812767, 14.330973], [120.812895, 14.331196], [120.812981, 14.331451],
  [120.812976, 14.332407], [120.812622, 14.333041], [120.812461, 14.333546],
  [120.812176, 14.333847], [120.811978, 14.334221], [120.81171, 14.334419],
  [120.811479, 14.334393], [120.811018, 14.334689], [120.810626, 14.334881],
  [120.810288, 14.335141], [120.81002, 14.335396], [120.809897, 14.335599],
  [120.809859, 14.335812], [120.809736, 14.335952], [120.808641, 14.336243],
  [120.808142, 14.336285], [120.807869, 14.336357], [120.807606, 14.336633],
  [120.807488, 14.336893], [120.807343, 14.337085], [120.807053, 14.337251],
  [120.806614, 14.337215], [120.806496, 14.337251], [120.806308, 14.337454],
  [120.806131, 14.337818], [120.805643, 14.338493], [120.805369, 14.33919],
  [120.8045, 14.339767], [120.803095, 14.340884], [120.802842, 14.341144],
  [120.802687, 14.341456], [120.802698, 14.341804], [120.802853, 14.342012],
  [120.802799, 14.342142], [120.80171, 14.342953], [120.801061, 14.34327],
  [120.79928, 14.343618], [120.798736, 14.343921], [120.797247, 14.345437],
  [120.79641, 14.346357], [120.796142, 14.346419], [120.795552, 14.34617],
  [120.794391, 14.345532], [120.793377, 14.3452], [120.792655, 14.345151],
  [120.790778, 14.34564], [120.790064, 14.345842], [120.788729, 14.346414],
  [120.788329, 14.346525], [120.787951, 14.346398], [120.787827, 14.346201],
  [120.787854, 14.345842], [120.788181, 14.344798], [120.78808, 14.344621],
  [120.787817, 14.344626], [120.787039, 14.345084], [120.78573, 14.345707],
  [120.784617, 14.34573], [120.782468, 14.346045], [120.782134, 14.346156],
  [120.781753, 14.346354], [120.781417, 14.346684], [120.781304, 14.346866],
  [120.781143, 14.347396], [120.781047, 14.347952], [120.780961, 14.348087],
  [120.744502, 14.377321], [120.708761, 14.406043], [120.708354, 14.403861],
  [120.687116, 14.363579], [120.686765, 14.362958],
];

// ════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ════════════════════════════════════════════════════════════════════════════
const AdminHazardMap = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeReport, setActiveReport] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedRisk, setSelectedRisk] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedReview, setSelectedReview] = useState('all');
  const [showPendingOnly, setShowPendingOnly] = useState(false);
  const [isRealistic, setIsRealistic] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [heatmapToggles, setHeatmapToggles] = useState({});
  const [snackbar, setSnackbar] = useState({ show: false, message: '', type: 'info' });
  const [confirmAction, setConfirmAction] = useState(null);
  const [lightbox, setLightbox] = useState({ open: false, images: [], index: 0 });
  const [showReport, setShowReport] = useState(false);
  const [staffMembers, setStaffMembers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [showTools, setShowTools] = useState(false);

  const flippedBoundary = useMemo(() => naicBoundaryRaw.map((c) => [c[1], c[0]]), []);
  const bounds = useMemo(() => L.latLngBounds(flippedBoundary), [flippedBoundary]);
  const worldBounds = [
    [-90, -180],
    [-90, 180],
    [90, 180],
    [90, -180],
  ];
  const maskCoords = [worldBounds, flippedBoundary];

  const showSnackbar = useCallback((message, type = 'info') => {
    setSnackbar({ show: true, message, type });
    setTimeout(() => setSnackbar({ show: false, message: '', type: 'info' }), 4000);
  }, []);

  // ── Fetch active staff ──
  const fetchStaffMembers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('staff_users')
        .select('id, full_name, username, email, role, department, is_active')
        .order('full_name', { ascending: true });

      if (error) throw error;

      const activeStaff = (data || []).filter(
        (s) => s.is_active !== false && String(s.role || '').toLowerCase() !== 'admin',
      );
      setStaffMembers(activeStaff);
    } catch (err) {
      console.error('Staff fetch error:', err);
      setStaffMembers([]);
    }
  }, []);

  // ── Fetch reports ──
  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('hazard_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setReports(data || []);
      const toggles = {};
      (data || []).forEach((r) => {
        toggles[r.id] = r.show_on_heatmap !== false;
      });
      setHeatmapToggles(toggles);
    } catch (err) {
      console.error('Fetch error:', err);
      showSnackbar('Failed to load reports', 'error');
    } finally {
      setLoading(false);
    }
  }, [showSnackbar]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    fetchStaffMembers();
  }, [fetchStaffMembers]);

  // Keep active report in sync after mutations
  useEffect(() => {
    if (!activeReport?.id) return;
    const fresh = reports.find((r) => r.id === activeReport.id);
    if (fresh) {
      setActiveReport(fresh);
    } else {
      // Report was deleted
      setActiveReport(null);
    }
  }, [reports]); // intentionally only depend on reports

  // ── Stats ──
  const stats = useMemo(() => {
    const s = {
      total: reports.length,
      pending: 0,
      approved: 0,
      rejected: 0,
      critical: 0,
      high: 0,
      underReview: 0,
      assigned: 0,
    };
    reports.forEach((r) => {
      const st = r.status || 'pending';
      if (st === 'pending') s.pending++;
      else if (st === 'approved') s.approved++;
      else if (st === 'rejected') s.rejected++;

      if ((r.review_status || 'pending') === 'under_review') s.underReview++;
      if (r.assigned_to_staff_id) s.assigned++;
      if (r.risk_level?.toLowerCase() === 'critical') s.critical++;
      if (r.risk_level?.toLowerCase() === 'high') s.high++;
    });
    return s;
  }, [reports]);

  // ── Filtered reports ──
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const st = r.status || 'pending';
      const rs = r.review_status || 'pending';

      if (showPendingOnly && st !== 'pending') return false;
      if (selectedCategory !== 'all' && r.hazard_category?.toLowerCase() !== selectedCategory)
        return false;
      if (selectedRisk !== 'all' && r.risk_level?.toLowerCase() !== selectedRisk) return false;
      if (selectedStatus !== 'all' && st !== selectedStatus) return false;
      if (selectedReview !== 'all' && rs !== selectedReview) return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const haystack = [
          r.hazard_description,
          r.address,
          r.reporter_name,
          r.assigned_to_name,
          r.hazard_category,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    reports,
    showPendingOnly,
    selectedCategory,
    selectedRisk,
    selectedStatus,
    selectedReview,
    searchQuery,
  ]);

  // ── Update status (approve / reject / reset) ──
  const updateStatus = useCallback(
    async (report, newStatus) => {
      if (saving) return;
      setSaving(true);
      try {
        const { error } = await supabase
          .from('hazard_reports')
          .update({ status: newStatus })
          .eq('id', report.id);
        if (error) throw error;

        showSnackbar(`Report ${newStatus}`, 'success');
        window.dispatchEvent(new Event('mdrrmo:notif-refresh'));
        await fetchReports();
      } catch (err) {
        console.error(err);
        showSnackbar('Failed to update status', 'error');
      } finally {
        setSaving(false);
      }
    },
    [fetchReports, saving, showSnackbar],
  );

  // ── Update review status ──
  const updateReviewStatus = useCallback(
    async (report, newReviewStatus) => {
      if (saving) return;
      setSaving(true);
      try {
        let reviewerName = null;
        let reviewerStaffId = null;
        let reviewerAuthId = null;

        // Prefer staff session, fall back to auth user
        const staffRaw = localStorage.getItem('currentStaff');
        if (staffRaw) {
          try {
            const parsed = JSON.parse(staffRaw);
            // hazard_reports.reviewed_by_staff_id is bigint (staff_users.id).
            // The stored session id can be a UUID, so only keep numeric ids.
            const rawId = parsed?.staff_id ?? parsed?.id;
            reviewerStaffId = /^\d+$/.test(String(rawId ?? '')) ? Number(rawId) : null;
            reviewerName = parsed?.full_name || parsed?.username || null;
          } catch {
            /* ignore */
          }
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          reviewerAuthId = user.id;
          if (!reviewerName) {
            reviewerName = user.user_metadata?.full_name || user.email || null;
          }
        }

        const payload = {
          review_status: newReviewStatus,
          reviewed_by_staff_id: reviewerStaffId,
          reviewed_by_name: reviewerName,
          reviewed_at: new Date().toISOString(),
        };
        if (reviewerAuthId) payload.reviewed_by = reviewerAuthId;

        const { data: updated, error } = await supabase
          .from('hazard_reports')
          .update(payload)
          .eq('id', report.id)
          .select('id, review_status');
        if (error) throw error;
        if (!updated || updated.length === 0) {
          throw new Error(
            'No row was updated. Check the hazard_reports UPDATE policy (RLS) for your role.',
          );
        }

        const msg =
          newReviewStatus === 'resolved'
            ? 'Marked as resolved'
            : newReviewStatus === 'under_review'
              ? 'Marked as under review'
              : 'Review reset to pending';
        showSnackbar(msg, 'success');
        await fetchReports();
      } catch (err) {
        console.error('Review status update error:', err);
        showSnackbar(
          `Failed to update review status: ${err?.message || 'unknown error'}`,
          'error',
        );
      } finally {
        setSaving(false);
      }
    },
    [fetchReports, saving, showSnackbar],
  );

  // ── Assign to staff ──
  const assignToStaff = useCallback(
    async (report, staff) => {
      if (saving) return;
      setSaving(true);
      try {
        const staffName =
          staff.full_name || staff.username || staff.email || `Staff #${staff.id}`;

        const { error } = await supabase
          .from('hazard_reports')
          .update({
            assigned_to_staff_id: staff.id,
            assigned_to_name: staffName,
            assigned_at: new Date().toISOString(),
            // Move into review on first assignment
            review_status:
              report.review_status && report.review_status !== 'pending'
                ? report.review_status
                : 'under_review',
          })
          .eq('id', report.id);
        if (error) throw error;

        showSnackbar(`Assigned to ${staffName}`, 'success');
        window.dispatchEvent(new Event('mdrrmo:notif-refresh'));
        await fetchReports();
      } catch (err) {
        console.error('Assign error:', err);
        showSnackbar('Failed to assign report', 'error');
      } finally {
        setSaving(false);
      }
    },
    [fetchReports, saving, showSnackbar],
  );

  // ── Clear assignment ──
  const clearAssignment = useCallback(
    async (report) => {
      if (saving) return;
      setSaving(true);
      try {
        const { error } = await supabase
          .from('hazard_reports')
          .update({
            assigned_to_staff_id: null,
            assigned_to_name: null,
            assigned_at: null,
          })
          .eq('id', report.id);
        if (error) throw error;

        showSnackbar('Assignment cleared', 'success');
        window.dispatchEvent(new Event('mdrrmo:notif-refresh'));
        await fetchReports();
      } catch (err) {
        console.error('Clear assignment error:', err);
        showSnackbar('Failed to clear assignment', 'error');
      } finally {
        setSaving(false);
      }
    },
    [fetchReports, saving, showSnackbar],
  );

  // ── Update report details (staff corrections during review) ──
  const updateDetails = useCallback(
    async (report, payload) => {
      if (saving) return false;
      setSaving(true);
      try {
        // Resolve who is making the edit (staff session preferred)
        let editorName = 'Staff';
        const staffRaw = localStorage.getItem('currentStaff');
        if (staffRaw) {
          try {
            const parsed = JSON.parse(staffRaw);
            editorName =
              parsed?.full_name || parsed?.username || parsed?.email || editorName;
          } catch {
            /* ignore */
          }
        } else {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user) {
            editorName =
              user.user_metadata?.full_name || user.email || editorName;
          }
        }

        const fieldLabels = {
          hazard_category: 'Category',
          risk_level: 'Risk level',
          address: 'Address',
          landmark: 'Landmark',
          date_observed: 'Date observed',
          time_observed: 'Time observed',
          hazard_description: 'Description',
          recommended_action: 'Recommended action',
          reporter_name: 'Reporter',
          reporter_contact: 'Contact',
          latitude: 'Latitude',
          longitude: 'Longitude',
        };

        const changes = [];
        for (const key of Object.keys(payload)) {
          const before = report[key];
          const after = payload[key];
          const beforeStr =
            before == null || before === ''
              ? '(empty)'
              : String(before);
          const afterStr =
            after == null || after === ''
              ? '(empty)'
              : String(after);
          // Normalize comparison for numbers
          const same =
            String(before ?? '').trim().toLowerCase() ===
            String(after ?? '').trim().toLowerCase();
          if (!same) {
            changes.push(
              `• ${fieldLabels[key] || key}: "${beforeStr}" → "${afterStr}"`,
            );
          }
        }

        if (changes.length === 0) {
          showSnackbar('No changes detected', 'info');
          return true;
        }

        const stamp = new Date().toLocaleString('en-PH', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const logBlock = `[Correction by ${editorName} · ${stamp}]\n${changes.join('\n')}`;
        const prevRemarks = (report.admin_remarks || '').trim();
        const nextRemarks = prevRemarks
          ? `${logBlock}\n---\n${prevRemarks}`
          : logBlock;

        const { error } = await supabase
          .from('hazard_reports')
          .update({
            ...payload,
            admin_remarks: nextRemarks,
            // Keep under review when staff is correcting details
            review_status:
              report.review_status === 'resolved'
                ? report.review_status
                : 'under_review',
          })
          .eq('id', report.id);

        if (error) throw error;

        showSnackbar('Report details updated', 'success');
        window.dispatchEvent(new Event('mdrrmo:notif-refresh'));
        await fetchReports();
        return true;
      } catch (err) {
        console.error('Update details error:', err);
        showSnackbar(
          `Failed to update details: ${err?.message || 'unknown error'}`,
          'error',
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [fetchReports, saving, showSnackbar],
  );

  // ── Toggle heatmap visibility ──
  const toggleHeatmap = useCallback(
    async (report) => {
      if (saving) return;
      setSaving(true);
      const current = heatmapToggles[report.id] ?? true;
      const next = !current;
      try {
        const { error } = await supabase
          .from('hazard_reports')
          .update({ show_on_heatmap: next })
          .eq('id', report.id);
        if (error) throw error;

        setHeatmapToggles((prev) => ({ ...prev, [report.id]: next }));
        showSnackbar(next ? 'Shown on heatmap' : 'Hidden from heatmap', 'success');
        await fetchReports();
      } catch (err) {
        console.error(err);
        showSnackbar('Failed to update heatmap visibility', 'error');
      } finally {
        setSaving(false);
      }
    },
    [fetchReports, heatmapToggles, saving, showSnackbar],
  );

  // ── Delete report ──
  const deleteReport = useCallback(
    async (report) => {
      if (saving) return;
      setSaving(true);
      try {
        const { error } = await supabase.from('hazard_reports').delete().eq('id', report.id);
        if (error) throw error;

        setActiveReport(null);
        setConfirmAction(null);
        showSnackbar('Report deleted', 'success');
        window.dispatchEvent(new Event('mdrrmo:notif-refresh'));
        await fetchReports();
      } catch (err) {
        console.error(err);
        showSnackbar('Failed to delete report', 'error');
      } finally {
        setSaving(false);
      }
    },
    [fetchReports, saving, showSnackbar],
  );

  // ── Batch approve ──
  const batchApprove = useCallback(async () => {
    if (saving) return;
    const pending = reports.filter((r) => (r.status || 'pending') === 'pending');
    if (pending.length === 0) {
      setConfirmAction(null);
      return;
    }
    setSaving(true);
    try {
      const ids = pending.map((r) => r.id);
      const { error } = await supabase
        .from('hazard_reports')
        .update({ status: 'approved' })
        .in('id', ids);
      if (error) throw error;

      setConfirmAction(null);
      showSnackbar(`Approved ${ids.length} report(s)`, 'success');
      window.dispatchEvent(new Event('mdrrmo:notif-refresh'));
      await fetchReports();
    } catch (err) {
      console.error(err);
      showSnackbar('Failed to batch approve', 'error');
    } finally {
      setSaving(false);
    }
  }, [fetchReports, reports, saving, showSnackbar]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (selectedRisk !== 'all' ? 1 : 0) +
    (selectedStatus !== 'all' ? 1 : 0) +
    (selectedReview !== 'all' ? 1 : 0) +
    (showPendingOnly ? 1 : 0);

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedRisk('all');
    setSelectedStatus('all');
    setSelectedReview('all');
    setShowPendingOnly(false);
  };

  // ── Render ──
  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-50">
      {/* Snackbar */}
      {snackbar.show && (
        <div
          className={`fixed top-20 right-6 z-[9998] px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white ${
            snackbar.type === 'error'
              ? 'bg-red-600'
              : snackbar.type === 'success'
                ? 'bg-emerald-600'
                : 'bg-slate-700'
          }`}
        >
          {snackbar.message}
        </div>
      )}

      {/* Confirm dialog */}
      {confirmAction && (
        <div className="fixed inset-0 z-[9998] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">{confirmAction.title}</h3>
            <p className="text-sm text-slate-600 mb-6">{confirmAction.message}</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmAction.onConfirm();
                }}
                className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition ${
                  confirmAction.danger
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {confirmAction.action}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox.open && (
        <Lightbox
          images={lightbox.images}
          currentIndex={lightbox.index}
          onClose={() => setLightbox({ open: false, images: [], index: 0 })}
          onPrev={() =>
            setLightbox((prev) => ({
              ...prev,
              index: prev.index === 0 ? prev.images.length - 1 : prev.index - 1,
            }))
          }
          onNext={() =>
            setLightbox((prev) => ({
              ...prev,
              index: prev.index === prev.images.length - 1 ? 0 : prev.index + 1,
            }))
          }
        />
      )}

      {/* Top bar */}
      <div className="bg-white border-b border-slate-200 p-4 flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Admin Hazard Map</h1>
          <p className="text-xs text-slate-500">NAIC Area • Click a pin to view details</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          {[
            { label: 'Total', value: stats.total, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
            { label: 'Pending', value: stats.pending, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
            { label: 'Approved', value: stats.approved, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
            { label: 'Critical', value: stats.critical, color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
            { label: 'In Review', value: stats.underReview, color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200' },
            { label: 'Assigned', value: stats.assigned, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
          ].map((s) => (
            <div
              key={s.label}
              className={`px-3 py-1.5 rounded-md border ${s.bg} flex items-center gap-2`}
            >
              <span className={`text-sm font-semibold ${s.color}`}>{s.value}</span>
              <span className={`text-xs ${s.color}`}>{s.label}</span>
            </div>
          ))}

          <button
            onClick={fetchReports}
            className="ml-2 p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md border border-slate-300 transition"
            title="Refresh"
          >
            <svg
              className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
          <button
            onClick={() => setShowReport(true)}
            className="ml-1 px-3 py-2 text-sm font-semibold rounded-md border bg-purple-600 border-purple-500 text-white hover:bg-purple-700 transition"
          >
            Summary Report
          </button>
        </div>
      </div>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* LEFT SIDEBAR — search + reports, full height top to bottom */}
        <div className="w-80 h-full bg-white border-r border-slate-200 flex flex-col shrink-0 shadow-sm">
          <div className="p-4 border-b border-slate-200">
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="Search reports..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Reports list */}
          <div className="flex-1 overflow-y-auto p-4">
            <p className="text-sm text-purple-700 mb-3 font-semibold">
              Reports ({filteredReports.length}/{stats.total})
            </p>
            {filteredReports.length === 0 ? (
              <div className="text-center text-slate-500 text-sm py-10">
                No results found
              </div>
            ) : (
              <div className="space-y-2">
                {filteredReports.map((report) => {
                  const hc = HAZARD_COLORS[report.risk_level?.toLowerCase()] || '#3b82f6';
                  const rptStatus = report.status || 'pending';
                  const isPending = rptStatus === 'pending';
                  const isActive = activeReport?.id === report.id;
                  const photos = getPhotoUrls(report.hazard_photos);
                  const reviewStatus = report.review_status || 'pending';
                  const reviewMeta = REVIEW_STATUS_META[reviewStatus];
                  const assignee = report.assigned_to_name;

                  return (
                    <div
                      key={report.id}
                      onClick={() => setActiveReport(report)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        isActive
                          ? 'bg-purple-50 border-purple-300 shadow-sm'
                          : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span
                          className="px-2 py-0.5 text-xs font-semibold rounded capitalize"
                          style={{ backgroundColor: hc + '20', color: hc }}
                        >
                          {report.risk_level || '?'}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-xs font-semibold rounded border capitalize ${
                            isPending
                              ? 'bg-amber-100 text-amber-700 border-amber-300'
                              : rptStatus === 'approved'
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                : 'bg-red-100 text-red-700 border-red-300'
                          }`}
                        >
                          {rptStatus}
                        </span>
                        {reviewStatus !== 'pending' && (
                          <span
                            className={`px-2 py-0.5 text-xs font-semibold rounded border ${reviewMeta.className}`}
                          >
                            {reviewMeta.label}
                          </span>
                        )}
                        <span className="px-2 py-0.5 text-xs rounded bg-slate-100 text-slate-700">
                          {report.hazard_category}
                        </span>
                        {photos.length > 0 && (
                          <span className="text-xs text-sky-600">📸 {photos.length}</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-900 line-clamp-1 mb-1">
                        {report.hazard_description || 'No description'}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{report.address || ''}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {report.reporter_name || 'Anonymous'} • {report.date_observed || ''}
                      </p>
                      {assignee && (
                        <p className="text-xs text-indigo-700 mt-1 truncate">
                          👤 Assigned to <strong>{assignee}</strong>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* MAP */}
        <div className="flex-1 relative h-full">
          {loading && (
            <div className="absolute inset-0 z-[1000] bg-blue-600 px-4 dark:bg-blue-900 flex items-center justify-center backdrop-blur-sm">
              <div className="text-center">
                <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-purple-200 text-sm font-semibold">Loading hazard data...</p>
              </div>
            </div>
          )}

          {/* Filter toggle button (left side of map) */}
          <button
            onClick={() => setShowTools((v) => !v)}
            aria-expanded={showTools}
            title="Quick actions & filters"
            className={`absolute top-6 left-6 z-[1001] flex items-center gap-2 px-3 py-2.5 rounded-xl border shadow-lg text-sm font-semibold transition ${
              showTools
                ? 'bg-purple-600 border-purple-500 text-white'
                : 'bg-white border-slate-200 text-purple-700 hover:bg-purple-50'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 4h18M6 12h12M10 20h4" />
            </svg>
            Filters
            {activeFilterCount > 0 && (
              <span className="min-w-[1.25rem] h-5 px-1 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Quick actions & filters panel */}
          {showTools && (
            <div className="absolute top-20 left-6 z-[1001] w-72 max-h-[calc(100%-6rem)] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">Quick Actions & Filters</h2>
                <button
                  onClick={() => setShowTools(false)}
                  className="p-1 rounded-md text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-sm text-purple-700 font-semibold mb-3">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setShowPendingOnly(!showPendingOnly)}
                className={`px-3 py-2 text-sm font-semibold rounded-lg border transition flex items-center justify-center gap-1 ${
                  showPendingOnly
                    ? 'bg-amber-600 border-amber-500 text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Pending
              </button>
              <button
                onClick={() =>
                  setConfirmAction({
                    title: 'Approve All Pending?',
                    message: `This will approve ${stats.pending} pending reports. They will appear on the user heatmap.`,
                    action: `Approve ${stats.pending}`,
                    onConfirm: batchApprove,
                  })
                }
                disabled={stats.pending === 0 || saving}
                className="px-3 py-2 text-sm font-semibold rounded-lg border bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-700 transition flex items-center justify-center gap-1 disabled:opacity-50"
              >
                Approve All
              </button>
            </div>
          </div>

          <div className="pt-3 space-y-3">
            <h2 className="text-sm text-purple-700 font-semibold">Filters</h2>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {CATEGORY_ICONS[c.id] || ''} {c.label}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedRisk}
                onChange={(e) => setSelectedRisk(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {RISK_LEVELS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={selectedReview}
              onChange={(e) => setSelectedReview(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {REVIEW_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => setIsRealistic(!isRealistic)}
              className="w-full px-3 py-2 text-sm font-semibold rounded-lg border bg-purple-600 border-purple-500 text-white hover:bg-purple-700 transition"
            >
              {isRealistic ? 'Standard Map' : 'Satellite View'}
            </button>
          </div>

              {activeFilterCount > 0 && (
                <button
                  onClick={resetFilters}
                  className="mt-3 w-full px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}

          <div className="absolute bottom-6 left-6 z-[1000] bg-white border border-slate-200 rounded-xl p-4 shadow-xl">
            <p className="text-sm text-slate-900 font-semibold mb-2">Risk Level</p>
            {[
              { label: 'Critical', color: '#dc2626' },
              { label: 'High', color: '#ea580c' },
              { label: 'Medium', color: '#eab308' },
              { label: 'Low', color: '#22c55e' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2 py-1">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-xs text-slate-700">{item.label}</span>
              </div>
            ))}
            <div className="border-t border-slate-200 mt-3 pt-3">
              <p className="text-sm text-slate-900 font-semibold mb-2">Status</p>
              {[
                { label: 'Pending', color: '#f59e0b' },
                { label: 'Approved', color: '#10b981' },
                { label: 'Rejected', color: '#ef4444' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 py-1">
                  <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: item.color }} />
                  <span className="text-xs text-slate-700">{item.label}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-200 mt-3 pt-3 text-xs text-slate-500">
              Click a pin for details
            </div>
          </div>

          

          <MapContainer
            bounds={bounds}
            maxBounds={bounds}
            maxBoundsViscosity={1.0}
            zoom={12}
            minZoom={12}
            maxZoom={19}
            className="h-full w-full"
            style={{ background: '#f8fafc' }}
          >
            <TileLayer
              key={isRealistic ? 'realistic' : 'standard'}
              url={
                isRealistic
                  ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
                  : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
              }
              attribution={isRealistic ? '&copy; Esri' : '&copy; OpenStreetMap'}
            />

            <Polygon
              positions={maskCoords}
              pathOptions={{
                fillColor: isRealistic ? '#000' : '#f8fafc',
                fillOpacity: 0.55,
                color: 'transparent',
              }}
            />

            <Polygon
              positions={flippedBoundary}
              pathOptions={{
                color: '#9333ea',
                fillOpacity: 0,
                weight: 2,
                dashArray: '5, 5',
                opacity: 0.7,
              }}
            />

            {filteredReports
              .filter(hasValidCoords)
              .map((report) => {
                const riskColor = HAZARD_COLORS[report.risk_level?.toLowerCase()] || '#3b82f6';
                const rptStatus = report.status || 'pending';
                const isPending = rptStatus === 'pending';
                const isActive = activeReport?.id === report.id;

                return (
                  <Marker
                    key={report.id}
                    position={[parseFloat(report.latitude), parseFloat(report.longitude)]}
                    icon={createColoredIcon(
                      isActive ? '#9333ea' : isPending ? '#f59e0b' : riskColor,
                      isPending || isActive,
                    )}
                    eventHandlers={{
                      click: () => setActiveReport(report),
                    }}
                  />
                );
              })}
          </MapContainer>
        </div>

        {/* RIGHT DETAIL PANEL */}
        {activeReport && (
          <DetailPanel
            report={activeReport}
            onClose={() => setActiveReport(null)}
            onUpdateStatus={updateStatus}
            onToggleHeatmap={toggleHeatmap}
            onDelete={(report) =>
              setConfirmAction({
                title: 'Delete Report?',
                message:
                  'This permanently deletes the report and all its data. This cannot be undone.',
                action: 'Delete',
                danger: true,
                onConfirm: () => deleteReport(report),
              })
            }
            heatmapVisible={heatmapToggles[activeReport.id] ?? true}
            photos={getPhotoUrls(activeReport.hazard_photos)}
            onOpenLightbox={(images, index) => setLightbox({ open: true, images, index })}
            staffMembers={staffMembers}
            onAssign={assignToStaff}
            onClearAssignment={clearAssignment}
            onUpdateReviewStatus={updateReviewStatus}
            onUpdateDetails={updateDetails}
            saving={saving}
          />
        )}

        {showReport && (
          <HazardSummaryReportModal
            reportData={reports}
            onClose={() => setShowReport(false)}
          />
        )}
      </div>
    </div>
  );
};

export default AdminHazardMap;

// =============================================
// HAZARD SUMMARY REPORT MODAL (unchanged logic, cleaned)
// =============================================
const HazardSummaryReportModal = ({ reportData, onClose }) => {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const todayKey = (() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  })();

  const applyPreset = (from, to) => {
    setFromDate(from);
    setToDate(to);
  };

  const toKey = (dateStr) => (dateStr ? String(dateStr).split('T')[0] : '');

  const filtered = useMemo(() => {
    return (reportData || []).filter((r) => {
      const key = toKey(r.date_observed);
      if (fromDate && key < fromDate) return false;
      if (toDate && key > toDate) return false;
      return true;
    });
  }, [reportData, fromDate, toDate]);

  const data = filtered;
  const pct = (count) => (data.length ? Math.round((count / data.length) * 100) : 0);

  const statusOf = (r) => (r.status || 'pending').toLowerCase();
  const riskOf = (r) => (r.risk_level || 'Unknown').toLowerCase();

  const statusCounts = { pending: 0, approved: 0, rejected: 0, other: 0 };
  data.forEach((r) => {
    const s = statusOf(r);
    if (statusCounts[s] !== undefined) statusCounts[s] += 1;
    else statusCounts.other += 1;
  });

  const riskCounts = { critical: 0, high: 0, medium: 0, low: 0, other: 0 };
  data.forEach((r) => {
    const lv = riskOf(r);
    if (riskCounts[lv] !== undefined) riskCounts[lv] += 1;
    else riskCounts.other += 1;
  });

  const categoryCounts = {};
  data.forEach((r) => {
    const c = r.hazard_category || 'Uncategorized';
    categoryCounts[c] = (categoryCounts[c] || 0) + 1;
  });
  const categoryData = Object.entries(categoryCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  const topCategory = categoryData[0] || null;

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyTotals = MONTHS.map((name) => ({ name, count: 0 }));
  data.forEach((r) => {
    const m = Number(toKey(r.date_observed).split('-')[1]);
    if (m >= 1 && m <= 12) monthlyTotals[m - 1].count += 1;
  });
  const activeMonths = monthlyTotals.filter((m) => m.count > 0);
  const peakMonth = activeMonths.length
    ? activeMonths.reduce((a, b) => (b.count > a.count ? b : a))
    : null;

  const heatmapVisibleCount = data.filter((r) => r.show_on_heatmap !== false).length;

  const generatedAt = new Date().toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const rangeLabel =
    fromDate || toDate ? `${fromDate || 'Start'} → ${toDate || 'End'}` : 'All dates';

  const RISK_COLORS = {
    critical: '#dc2626',
    high: '#ea580c',
    medium: '#eab308',
    low: '#22c55e',
  };

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handlePrint = () => {
    // (same print logic as original – kept intact)
    const card = (label, value, sub) => `
      <div class="card">
        <div class="card-label">${escapeHtml(label)}</div>
        <div class="card-value">${escapeHtml(value)}</div>
        ${sub ? `<div class="card-sub">${escapeHtml(sub)}</div>` : ''}
      </div>`;

    const topCards = `
      ${card('Total Reports', data.length, 'In coverage')}
      ${card('Critical Risk', riskCounts.critical, `${pct(riskCounts.critical)}% of total`)}
      ${card('Peak Month', peakMonth ? peakMonth.name : '—', peakMonth ? `${peakMonth.count} reports` : 'No data')}
      ${card('Top Category', topCategory ? topCategory.name : '—', topCategory ? `${topCategory.count} reports` : 'No data')}
    `;

    const statusCards = `
      ${card('Pending', statusCounts.pending, `${pct(statusCounts.pending)}% of total`)}
      ${card('Approved', statusCounts.approved, `${pct(statusCounts.approved)}% of total`)}
      ${card('Rejected', statusCounts.rejected, `${pct(statusCounts.rejected)}% of total`)}
      ${card('Other / Reset', statusCounts.other, `${pct(statusCounts.other)}% of total`)}
    `;

    const riskCards = `
      ${card('Critical', riskCounts.critical, `${pct(riskCounts.critical)}% of total`)}
      ${card('High', riskCounts.high, `${pct(riskCounts.high)}% of total`)}
      ${card('Medium', riskCounts.medium, `${pct(riskCounts.medium)}% of total`)}
      ${card('Low', riskCounts.low, `${pct(riskCounts.low)}% of total`)}
    `;

    const categoryRows = categoryData.length
      ? categoryData
          .map(
            (d) => `
        <tr>
          <td>${escapeHtml(d.name)}</td>
          <td class="center">${d.count}</td>
          <td class="center">${pct(d.count)}%</td>
        </tr>`,
          )
          .join('')
      : `<tr><td colspan="3">No reports in the covered range.</td></tr>`;

    const detailRows = data.length
      ? data
          .map(
            (r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${escapeHtml(r.date_observed || '—')}</td>
          <td>${escapeHtml(r.hazard_category || '—')}</td>
          <td>${escapeHtml(r.risk_level || '—')}</td>
          <td>${escapeHtml(statusOf(r))}</td>
          <td>${escapeHtml(r.address || '—')}</td>
        </tr>`,
          )
          .join('')
      : `<tr><td colspan="6">No reports in the covered range.</td></tr>`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Hazard Report Summary</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    h1 { margin: 0; font-size: 22px; text-align: center; color: #000; }
    h2 { margin: 0 0 10px; font-size: 14px; color: #000; }
    .section-title {
      margin: 0 0 12px;
      font-size: 15px;
      font-weight: 800;
      color: #000000;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 6px;
    }
    .header {
      text-align: center;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .muted { color: #334155; font-size: 11px; }
    .grid-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 18px;
    }
    .card {
      border-radius: 10px;
      padding: 10px 12px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #000000;
    }
    .card-label { font-size: 10px; font-weight: 700; }
    .card-value { font-size: 20px; font-weight: 800; margin-top: 2px; word-break: break-word; }
    .card-sub { font-size: 10px; margin-top: 2px; color: #334155; }
    .section { margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 7px;
      text-align: left;
      vertical-align: top;
      word-wrap: break-word;
      overflow-wrap: anywhere;
      background: #ffffff;
      color: #000000;
    }
    th { font-size: 10px; border-bottom: 2px solid #94a3b8; }
    td.center, th.center { text-align: center; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    .avoid-break { page-break-inside: avoid; break-inside: avoid; }
    .notes {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 16px;
    }
    .notes ul { margin: 6px 0 0; padding-left: 18px; }
    .footer {
      border-top: 1px solid #cbd5e1;
      padding-top: 10px;
      text-align: center;
      color: #334155;
      font-size: 10px;
    }
    @media print {
      html, body {
        height: auto !important;
        overflow: visible !important;
        background: #ffffff !important;
        color: #000000 !important;
      }
      * {
        background: #ffffff !important;
        background-color: #ffffff !important;
        box-shadow: none !important;
        color: #000000 !important;
      }
      table, th, td, .card, .notes {
        background: #ffffff !important;
        border-color: #cbd5e1 !important;
        color: #000000 !important;
      }
    }
  </style>
</head>
<body>
  <div class="header avoid-break">
    <h1>HAZARD REPORT SUMMARY</h1>
    <p class="muted">Generated: ${escapeHtml(generatedAt)}</p>
    <p class="muted">Coverage: ${escapeHtml(rangeLabel)}</p>
    <p class="muted">Reports in coverage: ${data.length}</p>
  </div>

  <div class="section avoid-break">
    <div class="grid-4">${topCards}</div>
  </div>

  <div class="section avoid-break">
    <h2>Status Overview</h2>
    <div class="grid-4">${statusCards}</div>
  </div>

  <div class="section avoid-break">
    <h2>Risk Level Overview</h2>
    <div class="grid-4">${riskCards}</div>
  </div>

  <div class="section avoid-break">
    <h2 class="section-title">Reports by Hazard Category</h2>
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th class="center">Count</th>
          <th class="center">Share</th>
        </tr>
      </thead>
      <tbody>${categoryRows}</tbody>
    </table>
  </div>

  <div class="section">
    <h2 class="section-title avoid-break">Detailed Records — All ${data.length} Report${data.length === 1 ? '' : 's'} in Coverage</h2>
    <table>
      <thead>
        <tr>
          <th style="width:5%">#</th>
          <th style="width:14%">Date Observed</th>
          <th style="width:16%">Category</th>
          <th style="width:12%">Risk</th>
          <th style="width:12%">Status</th>
          <th>Address</th>
        </tr>
      </thead>
      <tbody>${detailRows}</tbody>
    </table>
  </div>

  <div class="notes avoid-break">
    <h2>Notes</h2>
    <ul>
      <li>${heatmapVisibleCount} of ${data.length} reports are currently visible on the public heatmap.</li>
      <li>Reporter names and contact details are intentionally excluded from this summary.</li>
      <li>Coverage is based on each report's observed date, not submission date.</li>
    </ul>
  </div>

  <div class="footer avoid-break">
    <p>This report is system-generated and reflects data at the time of generation.</p>
    <p>© 2023 E-MDRRMO</p>
  </div>
</body>
</html>`;

    const existing = document.getElementById('hazard-summary-print-frame');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'hazard-summary-print-frame';
    iframe.setAttribute('title', 'Hazard Summary Print');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow.document;
    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (err) {
        console.error('Print failed:', err);
      }
      setTimeout(() => {
        try {
          iframe.remove();
        } catch {
          /* ignore */
        }
      }, 60_000);
    };

    if (iframe.contentWindow.document.readyState === 'complete') {
      setTimeout(triggerPrint, 300);
    } else {
      iframe.onload = () => setTimeout(triggerPrint, 300);
    }
  };

  const Card = ({ label, value, sub, color }) => (
    <div className={`p-4 rounded-xl border ${color}`}>
      <p className="text-xs font-bold opacity-70">{label}</p>
      <p className="text-2xl font-bold mt-1 truncate">{value}</p>
      {sub && <p className="text-xs opacity-70 mt-1">{sub}</p>}
    </div>
  );

  const CountTable = ({ title, rows: tableRows }) => (
    <div>
      <h2 className="font-bold text-slate-800 mb-3">{title}</h2>
      {tableRows.length === 0 ? (
        <p className="text-sm text-slate-500">No reports in the covered range.</p>
      ) : (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-slate-100">
              <th className="p-2 text-left font-bold border border-slate-200 text-slate-700">Name</th>
              <th className="p-2 text-center font-bold border border-slate-200 text-slate-700">Count</th>
              <th className="p-2 text-center font-bold border border-slate-200 text-slate-700">Share</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((d) => (
              <tr key={d.name} className="border-b border-slate-100">
                <td className="p-2 border border-slate-200 font-semibold text-slate-700 capitalize">
                  {d.name}
                </td>
                <td className="p-2 border border-slate-200 text-center text-slate-600">{d.count}</td>
                <td className="p-2 border border-slate-200 text-center text-slate-600">
                  {pct(d.count)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  const modal = (
    <div
      className="fixed inset-0 bg-black/50 flex items-start justify-center z-[9997] p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-200 sticky top-0 bg-white z-10 rounded-t-2xl">
          <h3 className="font-bold text-slate-800">Hazard Summary Report</h3>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <span className="text-slate-400 text-sm">→</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              type="button"
              onClick={() => applyPreset('', '')}
              className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl hover:bg-slate-100 transition"
            >
              All Time
            </button>
            <button
              type="button"
              onClick={() => applyPreset(`${todayKey.slice(0, 8)}01`, todayKey)}
              className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl hover:bg-slate-100 transition"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => applyPreset(todayKey, todayKey)}
              className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl hover:bg-slate-100 transition"
            >
              Today
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold text-sm"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-xl font-bold text-slate-700 text-sm hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        </div>

        <div className="p-8 text-slate-800 max-h-[70vh] overflow-y-auto">
          <div className="text-center border-b border-slate-200 pb-6 mb-8">
            <h1 className="text-2xl font-black text-slate-900">HAZARD REPORT SUMMARY</h1>
            <p className="text-sm text-slate-500 mt-2">Generated: {generatedAt}</p>
            <p className="text-xs text-slate-400 mt-1">Coverage: {rangeLabel}</p>
            <p className="text-xs text-slate-400 mt-1">Reports in coverage: {data.length}</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
            <Card
              label="Total Reports"
              value={data.length}
              sub="In coverage"
              color="bg-blue-50 border-blue-200 text-blue-700"
            />
            <Card
              label="Critical Risk"
              value={riskCounts.critical}
              sub={`${pct(riskCounts.critical)}% of total`}
              color="bg-red-50 border-red-200 text-red-700"
            />
            <Card
              label="Peak Month"
              value={peakMonth ? peakMonth.name : '—'}
              sub={peakMonth ? `${peakMonth.count} reports` : 'No data'}
              color="bg-violet-50 border-violet-200 text-violet-700"
            />
            <Card
              label="Top Category"
              value={topCategory ? topCategory.name : '—'}
              sub={topCategory ? `${topCategory.count} reports` : 'No data'}
              color="bg-rose-50 border-rose-200 text-rose-700"
            />
          </div>

          <div className="mb-8">
            <h2 className="font-bold text-slate-800 mb-3">Status Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card
                label="Pending"
                value={statusCounts.pending}
                sub={`${pct(statusCounts.pending)}% of total`}
                color="bg-yellow-50 border-yellow-200 text-yellow-700"
              />
              <Card
                label="Approved"
                value={statusCounts.approved}
                sub={`${pct(statusCounts.approved)}% of total`}
                color="bg-green-50 border-green-200 text-green-700"
              />
              <Card
                label="Rejected"
                value={statusCounts.rejected}
                sub={`${pct(statusCounts.rejected)}% of total`}
                color="bg-red-50 border-red-200 text-red-700"
              />
              <Card
                label="Other / Reset"
                value={statusCounts.other}
                sub={`${pct(statusCounts.other)}% of total`}
                color="bg-slate-50 border-slate-200 text-slate-700"
              />
            </div>
          </div>

          <div className="mb-8">
            <h2 className="font-bold text-slate-800 mb-3">Risk Level Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card
                label="Critical"
                value={riskCounts.critical}
                sub={`${pct(riskCounts.critical)}% of total`}
                color="bg-red-50 border-red-200 text-red-700"
              />
              <Card
                label="High"
                value={riskCounts.high}
                sub={`${pct(riskCounts.high)}% of total`}
                color="bg-orange-50 border-orange-200 text-orange-700"
              />
              <Card
                label="Medium"
                value={riskCounts.medium}
                sub={`${pct(riskCounts.medium)}% of total`}
                color="bg-yellow-50 border-yellow-200 text-yellow-700"
              />
              <Card
                label="Low"
                value={riskCounts.low}
                sub={`${pct(riskCounts.low)}% of total`}
                color="bg-green-50 border-green-200 text-green-700"
              />
            </div>
          </div>

          <div className="mb-8">
            <CountTable title="Reports by Hazard Category" rows={categoryData} />
          </div>

          <div className="mb-8">
            <h2 className="font-bold text-slate-800 mb-3">
              Detailed Records — All {data.length} Report{data.length === 1 ? '' : 's'} in Coverage
            </h2>
            {data.length === 0 ? (
              <p className="text-sm text-slate-500">No reports in the covered range.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="p-2 text-left font-bold border border-slate-200 text-slate-700">#</th>
                      <th className="p-2 text-left font-bold border border-slate-200 text-slate-700">
                        Date Observed
                      </th>
                      <th className="p-2 text-left font-bold border border-slate-200 text-slate-700">
                        Category
                      </th>
                      <th className="p-2 text-left font-bold border border-slate-200 text-slate-700">Risk</th>
                      <th className="p-2 text-left font-bold border border-slate-200 text-slate-700">
                        Status
                      </th>
                      <th className="p-2 text-left font-bold border border-slate-200 text-slate-700">
                        Address
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((r, i) => {
                      const risk = riskOf(r);
                      return (
                        <tr key={r.id} className="border-b border-slate-100">
                          <td className="p-2 border border-slate-200 text-slate-500">{i + 1}</td>
                          <td className="p-2 border border-slate-200 text-slate-700">
                            {r.date_observed || '—'}
                          </td>
                          <td className="p-2 border border-slate-200 text-slate-700 capitalize">
                            {r.hazard_category || '—'}
                          </td>
                          <td
                            className="p-2 border border-slate-200 font-semibold capitalize"
                            style={{ color: RISK_COLORS[risk] || '#3b82f6' }}
                          >
                            {r.risk_level || '—'}
                          </td>
                          <td className="p-2 border border-slate-200 text-slate-700 capitalize">
                            {statusOf(r)}
                          </td>
                          <td className="p-2 border border-slate-200 text-slate-600">
                            {r.address || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mb-8 p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <h2 className="font-bold text-slate-800 mb-2">Notes</h2>
            <ul className="text-sm text-slate-600 list-disc list-inside space-y-1">
              <li>
                {heatmapVisibleCount} of {data.length} reports are currently visible on the public
                heatmap.
              </li>
              <li>Reporter names and contact details are intentionally excluded from this summary.</li>
              <li>Coverage is based on each report&apos;s observed date, not submission date.</li>
            </ul>
          </div>

          <div className="pt-4 border-t border-slate-200 text-center text-xs text-slate-500">
            <p>This report is system-generated and reflects data at the time of generation.</p>
            <p className="mt-1">© 2023 E-MDRRMO</p>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modal, document.body);
  }
  return modal;
};
