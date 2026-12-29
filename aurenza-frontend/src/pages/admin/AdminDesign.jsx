import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ExternalLink,
  Eye,
  Heart,
  Layout,
  Palette,
  RotateCcw,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Type,
  Undo2,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { useStoreConfig } from '../../context/StoreConfigContext';
import {
  BODY_FONT_OPTIONS,
  BUTTON_RADIUS_OPTIONS,
  DEFAULT_DESIGN_CONFIG,
  DESIGN_COLOR_GROUPS,
  DESIGN_PRESETS,
  DISPLAY_FONT_OPTIONS,
  FOOTER_COLOR_FIELDS,
  HEADER_COLOR_FIELDS,
  HEADER_STYLE_OPTIONS,
  HEX_COLOR_RE,
  SECTION_PADDING_OPTIONS,
  SHADOW_OPTIONS,
  applyDesignToDocument,
  buildDesignCssVars,
  contrastRatio,
  sanitizeDesignConfig,
} from '../../utils/themeDesign';

const TABS = [
  { id: 'colors', label: 'Colors & Buttons', icon: Palette },
  { id: 'chrome', label: 'Header & Footer', icon: Layout },
  { id: 'typography', label: 'Typography & Sizes', icon: Type },
  { id: 'layout', label: 'Layout & Shapes', icon: Sparkles },
];

const HEADING_WEIGHT_OPTIONS = [
  { value: 400, label: '400 · Regular' },
  { value: 500, label: '500 · Medium' },
  { value: 600, label: '600 · Semibold' },
  { value: 700, label: '700 · Bold' },
];

const ContrastBadge = ({ fgHex, bgHex }) => {
  const ratio = contrastRatio(fgHex, bgHex);
  if (!ratio) return null;

  let toneClass = 'bg-[color-mix(in_srgb,var(--color-danger)_14%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_40%,transparent)]';
  let text = `${ratio}:1 Low`;
  if (ratio >= 4.5) {
    toneClass = 'bg-[color-mix(in_srgb,var(--color-success)_14%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_40%,transparent)]';
    text = `${ratio}:1 AA`;
  } else if (ratio >= 3) {
    toneClass = 'bg-[color-mix(in_srgb,var(--color-accent)_16%,transparent)] text-[var(--color-accent-text)] border-[color-mix(in_srgb,var(--color-accent)_40%,transparent)]';
    text = `${ratio}:1 Large`;
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[var(--radius-pill)] border text-xs font-medium whitespace-nowrap ${toneClass}`}
      title="WCAG contrast ratio against its paired surface color"
    >
      {text}
    </span>
  );
};

const ColorFieldRow = ({ field, value, pairedValue, defaultValue, onChange }) => {
  const [hexInput, setHexInput] = useState(value || defaultValue);

  useEffect(() => {
    setHexInput(value || defaultValue);
  }, [value, defaultValue]);

  const handleHexChange = (next) => {
    const formatted = next.startsWith('#') ? next.toUpperCase() : `#${next.toUpperCase()}`;
    setHexInput(formatted);
    if (HEX_COLOR_RE.test(formatted)) {
      onChange(field.key, formatted);
    }
  };

  const handleHexBlur = () => {
    if (!HEX_COLOR_RE.test(hexInput)) {
      setHexInput(value || defaultValue);
    }
  };

  const safeColor = HEX_COLOR_RE.test(value || '') ? value : defaultValue;
  const isModified = safeColor !== defaultValue;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-b hairline-rule last:border-b-0">
      <div className="min-w-0 flex-1 pr-2">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={`design-${field.key}`}
            className="text-sm font-semibold text-[var(--color-ink)]"
          >
            {field.label}
          </label>
          {field.contrastAgainst && pairedValue && (
            <ContrastBadge fgHex={safeColor} bgHex={pairedValue} />
          )}
        </div>
        <p className="text-xs text-[var(--color-ink-muted)] mt-1 leading-relaxed">
          <span className="font-medium text-[var(--color-ink-secondary)]">Applies to:</span>{' '}
          {field.appliesTo}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <input
          id={`design-${field.key}`}
          type="color"
          value={safeColor}
          onChange={(e) => onChange(field.key, e.target.value.toUpperCase())}
          aria-label={`${field.label} color picker`}
          className="w-10 h-10 p-0.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] cursor-pointer shrink-0"
        />
        <input
          type="text"
          value={hexInput}
          onChange={(e) => handleHexChange(e.target.value)}
          onBlur={handleHexBlur}
          maxLength={7}
          aria-label={`${field.label} hex code`}
          className="w-24 h-10 px-2.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink)] text-xs font-mono uppercase"
        />
        <button
          type="button"
          onClick={() => onChange(field.key, defaultValue)}
          disabled={!isModified}
          title={isModified ? `Reset to ${defaultValue}` : 'Matches default'}
          aria-label={`Reset ${field.label}`}
          className="w-9 h-9 rounded-lg border border-[var(--color-border)] flex items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-strong)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer bg-transparent"
        >
          <Undo2 size={14} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

const StorefrontLivePreview = ({ draft, cssVars }) => {
  const displayFont = DISPLAY_FONT_OPTIONS.find((f) => f.id === draft.fontDisplay)?.stack || 'Georgia, serif';
  const bodyFont = BODY_FONT_OPTIONS.find((f) => f.id === draft.fontSans)?.stack || 'system-ui, sans-serif';
  const gridColsClass = draft.productGridCols === 3 ? 'grid-cols-3' : 'grid-cols-2';
  const previewCardRadius = `${draft.radiusCard}px`;
  const previewBtnRadius = `${draft.radiusButton}px`;
  const previewImgRadius = `${draft.radiusImage}px`;
  const headerBottomBorder = draft.headerStyle === 'bordered' ? draft.colorAccent : draft.colorBorder;

  return (
    <div
      className="rounded-[var(--radius-card)] border border-[var(--color-border-strong)] overflow-hidden"
      style={{
        ...cssVars,
        backgroundColor: draft.colorBg,
        color: draft.colorInk,
        fontFamily: bodyFont,
      }}
      aria-label="Live storefront design preview"
    >
      {/* Preview Announcement Bar */}
      <div
        className="px-3 py-1.5 text-center text-[11px] font-medium truncate"
        style={{
          backgroundColor: draft.headerAnnouncementBg,
          color: draft.headerAnnouncementText,
        }}
      >
        Free insured Pakistan delivery above Rs. 8,000
      </div>

      {/* Preview Sticky Header */}
      <div
        className="px-4 flex items-center justify-between gap-2"
        style={{
          height: `${Math.max(48, Math.round(draft.headerHeight * 0.72))}px`,
          backgroundColor: draft.headerStyle === 'glass' ? cssVars['--header-bg'] : draft.headerBg,
          borderBottom: `1px solid ${headerBottomBorder}`,
          color: draft.headerText,
        }}
      >
        <span
          className="text-sm font-semibold tracking-[0.18em] shrink-0"
          style={{
            fontFamily: displayFont,
            color: draft.headerWordmarkColor,
          }}
        >
          AURENZA
        </span>
        <div className="hidden sm:flex items-center gap-3 text-[11px] font-medium opacity-90">
          <span>Collections</span>
          <span>Bridal</span>
          <span>Gift Box</span>
        </div>
        <div className="flex items-center gap-2 opacity-90">
          <Search size={13} strokeWidth={1.5} aria-hidden="true" />
          <Heart size={13} strokeWidth={1.5} aria-hidden="true" />
          <User size={13} strokeWidth={1.5} aria-hidden="true" />
          <ShoppingBag size={13} strokeWidth={1.5} aria-hidden="true" />
        </div>
      </div>

      {/* Preview Hero Band */}
      <div
        className="px-5 py-6"
        style={{
          backgroundColor: draft.colorBg,
          borderBottom: `1px solid ${draft.colorBorder}`,
        }}
      >
        <p
          className="text-[11px] uppercase tracking-[0.16em] font-semibold"
          style={{ color: draft.colorAccentText }}
        >
          Lahore Fine Jewellery
        </p>
        <h4
          className="mt-1.5 leading-tight"
          style={{
            fontFamily: displayFont,
            fontWeight: draft.headingWeight,
            fontSize: `${Math.round(22 * draft.headingScale)}px`,
            color: draft.colorInk,
          }}
        >
          Gold &amp; pearl shaped for quiet permanence.
        </h4>
        <p
          className="mt-2 leading-relaxed"
          style={{
            fontSize: `${Math.max(12, draft.baseFontSize - 3)}px`,
            color: draft.colorInkSecondary,
          }}
        >
          Hand-cast 18k &amp; 22k pieces dispatched from Gulberg in PKR.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center px-4 py-2 text-xs font-medium transition-colors"
            style={{
              backgroundColor: draft.colorPrimary,
              color: draft.colorOnPrimary,
              borderRadius: previewBtnRadius,
              border: `1px solid ${draft.colorPrimary}`,
            }}
          >
            Shop Collection
          </span>
          <span
            className="inline-flex items-center px-4 py-2 text-xs font-medium"
            style={{
              backgroundColor: draft.colorSurface,
              color: draft.colorInk,
              borderRadius: previewBtnRadius,
              border: `1px solid ${draft.colorBorderStrong}`,
            }}
          >
            Virtual Try-On
          </span>
        </div>
      </div>

      {/* Preview Alternate Section + Cards */}
      <div
        className="px-4 py-5"
        style={{ backgroundColor: draft.colorSurfaceSubtle }}
      >
        <div className="flex items-center justify-between mb-3">
          <span
            className="text-sm font-medium"
            style={{
              fontFamily: displayFont,
              fontWeight: draft.headingWeight,
              color: draft.colorInk,
            }}
          >
            Featured Pieces ({draft.productGridCols} cols)
          </span>
          <span
            className="text-[11px] font-medium underline"
            style={{ color: draft.colorPrimaryText }}
          >
            View all
          </span>
        </div>

        <div className={`grid ${gridColsClass} gap-2.5`}>
          {[
            { name: 'Zoya Signet Ring', price: 'Rs. 4,900', badge: 'Sale' },
            { name: 'Meher Pearl Drops', price: 'Rs. 6,200', badge: 'New' },
            ...(draft.productGridCols === 3
              ? [{ name: 'Noor Kundan Choker', price: 'Rs. 14,500', badge: 'Bridal' }]
              : []),
          ].map((item) => (
            <div
              key={item.name}
              className="p-2 flex flex-col"
              style={{
                backgroundColor: draft.colorSurface,
                border: `1px solid ${draft.colorBorder}`,
                borderRadius: previewCardRadius,
                boxShadow: cssVars['--shadow-elevated'],
              }}
            >
              <div
                className="relative aspect-[4/3] mb-2 overflow-hidden flex items-center justify-center"
                style={{
                  backgroundColor: draft.colorBg,
                  borderRadius: previewImgRadius,
                  border: `1px solid ${draft.colorBorder}`,
                }}
              >
                <Sparkles
                  size={18}
                  strokeWidth={1.3}
                  style={{ color: draft.colorAccentOnDark }}
                  aria-hidden="true"
                />
                <span
                  className="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[10px] font-semibold leading-none"
                  style={{
                    backgroundColor: draft.colorPrimary,
                    color: draft.colorOnPrimary,
                    borderRadius: previewBtnRadius,
                  }}
                >
                  {item.badge}
                </span>
              </div>
              <p
                className="text-[11px] font-medium truncate"
                style={{ fontFamily: displayFont, color: draft.colorInk }}
              >
                {item.name}
              </p>
              <p
                className="text-[11px] font-semibold mt-0.5"
                style={{ color: draft.colorPrimaryText }}
              >
                {item.price}
              </p>
              <p
                className="text-[10px] mt-0.5"
                style={{ color: draft.colorSuccess }}
              >
                In stock
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Preview Mini Footer */}
      <div
        className="px-4 py-4 flex items-center justify-between gap-2"
        style={{
          backgroundColor: draft.footerBg,
          color: draft.footerText,
          borderTop: `1px solid ${cssVars['--footer-border']}`,
        }}
      >
        <div>
          <p
            className="text-xs font-semibold tracking-[0.16em]"
            style={{ fontFamily: displayFont, color: draft.footerAccent }}
          >
            AURENZA
          </p>
          <p className="text-[11px] mt-0.5 opacity-80">Gulberg, Lahore · PKR</p>
        </div>
        <span
          className="px-3 py-1.5 text-[11px] font-semibold shrink-0"
          style={{
            backgroundColor: draft.footerAccent,
            color: cssVars['--footer-cta-ink'],
            borderRadius: previewBtnRadius,
          }}
        >
          Subscribe
        </span>
      </div>
    </div>
  );
};

const AdminDesign = () => {
  const { config, refreshStoreConfig } = useStoreConfig();
  const savedConfig = useMemo(
    () => sanitizeDesignConfig(config?.designConfig),
    [config?.designConfig]
  );

  const [draft, setDraft] = useState(savedConfig);
  const [activeTab, setActiveTab] = useState('colors');
  const [saving, setSaving] = useState(false);
  const [livePreviewActive, setLivePreviewActive] = useState(false);
  const livePreviewRef = useRef(false);
  const savedConfigRef = useRef(savedConfig);

  useEffect(() => {
    livePreviewRef.current = livePreviewActive;
  }, [livePreviewActive]);

  useEffect(() => {
    savedConfigRef.current = savedConfig;
    setDraft(savedConfig);
  }, [savedConfig]);

  // If user enabled live preview on document, keep it synced with draft edits; revert on unmount if unsaved
  useEffect(() => {
    if (livePreviewActive) {
      applyDesignToDocument(draft);
    }
  }, [draft, livePreviewActive]);

  useEffect(() => {
    return () => {
      if (livePreviewRef.current) {
        applyDesignToDocument(savedConfigRef.current);
      }
    };
  }, []);

  const hasChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedConfig),
    [draft, savedConfig]
  );

  const previewCssVars = useMemo(() => buildDesignCssVars(draft), [draft]);

  const updateField = (key, value) => {
    setDraft((prev) => ({
      ...prev,
      [key]: value,
      ...(key !== 'presetId' ? { presetId: 'custom' } : {}),
    }));
  };

  const applyPreset = (preset) => {
    setDraft(sanitizeDesignConfig({ ...preset.values, presetId: preset.id }));
    toast.success(`Loaded "${preset.name}" into editor`);
  };

  const handleResetToDefault = () => {
    setDraft({ ...DEFAULT_DESIGN_CONFIG });
    toast.success('Reset draft to default Midnight Blue & Charcoal theme');
  };

  const handleDiscardChanges = () => {
    setDraft(savedConfig);
    if (livePreviewActive) {
      applyDesignToDocument(savedConfig);
      setLivePreviewActive(false);
    }
    toast.success('Reverted to last saved design');
  };

  const handleToggleLivePreview = () => {
    if (livePreviewActive) {
      applyDesignToDocument(savedConfig);
      setLivePreviewActive(false);
      toast('Live document preview turned off');
    } else {
      applyDesignToDocument(draft);
      setLivePreviewActive(true);
      toast.success('Applying draft live across the browser');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleanDraft = sanitizeDesignConfig(draft);
      const { data } = await api.put('/admin/ops/store-config', {
        designConfig: cleanDraft,
      });
      const { adminAlertEmail: _a, smtpConfigured: _s, ...publicData } = data || {};
      await refreshStoreConfig(publicData);
      const applied = sanitizeDesignConfig(publicData?.designConfig || cleanDraft);
      setDraft(applied);
      setLivePreviewActive(false);
      applyDesignToDocument(applied);
      toast.success('Design published across the storefront');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.userMessage || 'Could not save design settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Primary Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b hairline-rule">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-text)]">
            Storefront Appearance Engine
          </p>
          <h1 className="font-display text-2xl sm:text-3xl mt-1 text-[var(--color-ink)]">
            Design Studio
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] mt-1 max-w-2xl">
            Customize colors, header, footer, fonts, font sizes, spacing, card shapes, and layout columns. Every setting shows where it applies and checks contrast before publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasChanges && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium bg-[color-mix(in_srgb,var(--color-accent)_16%,transparent)] text-[var(--color-accent-text)] border border-[color-mix(in_srgb,var(--color-accent)_40%,transparent)]">
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            onClick={handleToggleLivePreview}
            className="btn-secondary btn-compact"
          >
            <Eye size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>{livePreviewActive ? 'Stop Live Mode' : 'Preview Live'}</span>
          </button>
          <button
            type="button"
            onClick={handleDiscardChanges}
            disabled={!hasChanges || saving}
            className="btn-secondary btn-compact"
          >
            <Undo2 size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Discard</span>
          </button>
          <button
            type="button"
            onClick={handleResetToDefault}
            disabled={saving}
            className="btn-secondary btn-compact"
          >
            <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Default</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn-primary btn-compact"
          >
            <Save size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>{saving ? 'Publishing...' : 'Save & Publish'}</span>
          </button>
        </div>
      </div>

      {/* Curated One-Click Theme Presets */}
      <section aria-label="Theme presets">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display text-lg text-[var(--color-ink)]">
            One-Click Theme Presets
          </h2>
          <Link
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary-text)] hover:underline"
          >
            <span>Open Storefront</span>
            <ExternalLink size={13} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {DESIGN_PRESETS.map((preset) => {
            const isSelected = draft.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`text-left p-4 rounded-[var(--radius-card)] border transition-all cursor-pointer bg-[var(--color-surface)] ${
                  isSelected
                    ? 'border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]'
                    : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center -space-x-1">
                    {preset.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="w-6 h-6 rounded-full border border-[rgba(255,255,255,0.22)] shrink-0"
                        style={{ backgroundColor: hex }}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-text)]">
                      <Check size={14} strokeWidth={2} aria-hidden="true" />
                      Active
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">{preset.name}</p>
                <p className="text-xs text-[var(--color-ink-muted)] mt-1 leading-relaxed">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Editor + Sticky Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] gap-6 items-start">
        {/* Left: Organized Customization Tabs */}
        <div className="space-y-5 min-w-0">
          <div
            className="flex flex-wrap gap-2 border-b hairline-rule pb-3"
            role="tablist"
            aria-label="Design customization categories"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[var(--radius-pill)] text-sm font-medium border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border-[var(--color-primary)]'
                      : 'bg-[var(--color-surface)] text-[var(--color-ink-secondary)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: Colors & Buttons */}
          {activeTab === 'colors' && (
            <div className="space-y-5">
              {DESIGN_COLOR_GROUPS.map((group) => (
                <section
                  key={group.title}
                  className="rounded-[var(--radius-card)] bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6"
                >
                  <h3 className="font-display text-lg text-[var(--color-ink)]">{group.title}</h3>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-1 mb-2">{group.description}</p>
                  <div className="mt-2">
                    {group.fields.map((field) => (
                      <ColorFieldRow
                        key={field.key}
                        field={field}
                        value={draft[field.key]}
                        pairedValue={field.contrastAgainst ? draft[field.contrastAgainst] : null}
                        defaultValue={DEFAULT_DESIGN_CONFIG[field.key]}
                        onChange={updateField}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {/* TAB 2: Header & Footer */}
          {activeTab === 'chrome' && (
            <div className="space-y-5">
              <section className="rounded-[var(--radius-card)] bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6">
                <h3 className="font-display text-lg text-[var(--color-ink)]">
                  Header &amp; Announcement Bar
                </h3>
                <p className="text-xs text-[var(--color-ink-muted)] mt-1 mb-3">
                  Customize the sticky top navigation bar, brand wordmark color, height, glass style, and promotional top banner across all storefront pages.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-b hairline-rule">
                  <div>
                    <label htmlFor="design-headerHeight" className="block text-sm font-semibold text-[var(--color-ink)]">
                      Header Height: <span className="text-[var(--color-accent-text)] font-mono">{draft.headerHeight}px</span>
                    </label>
                    <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                      Applies to: Desktop sticky navigation bar vertical height (60–96px).
                    </p>
                    <input
                      id="design-headerHeight"
                      type="range"
                      min={60}
                      max={96}
                      step={2}
                      value={draft.headerHeight}
                      onChange={(e) => updateField('headerHeight', Number(e.target.value))}
                      className="w-full accent-[var(--color-accent)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="design-headerStyle" className="block text-sm font-semibold text-[var(--color-ink)]">
                      Header Surface Style
                    </label>
                    <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                      Applies to: Blur transparency and bottom border line under the header.
                    </p>
                    <select
                      id="design-headerStyle"
                      value={draft.headerStyle}
                      onChange={(e) => updateField('headerStyle', e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink)] text-sm"
                    >
                      {HEADER_STYLE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-1">
                  {HEADER_COLOR_FIELDS.map((field) => (
                    <ColorFieldRow
                      key={field.key}
                      field={field}
                      value={draft[field.key]}
                      pairedValue={field.contrastAgainst ? draft[field.contrastAgainst] : null}
                      defaultValue={DEFAULT_DESIGN_CONFIG[field.key]}
                      onChange={updateField}
                    />
                  ))}
                </div>
              </section>

              <section className="rounded-[var(--radius-card)] bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6">
                <h3 className="font-display text-lg text-[var(--color-ink)]">Footer Design</h3>
                <p className="text-xs text-[var(--color-ink-muted)] mt-1 mb-2">
                  Applies to the newsletter strip, 4-column navigation links, mobile accordion headers, and copyright band.
                </p>
                <div className="mt-2">
                  {FOOTER_COLOR_FIELDS.map((field) => (
                    <ColorFieldRow
                      key={field.key}
                      field={field}
                      value={draft[field.key]}
                      pairedValue={field.contrastAgainst ? draft[field.contrastAgainst] : null}
                      defaultValue={DEFAULT_DESIGN_CONFIG[field.key]}
                      onChange={updateField}
                    />
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: Typography & Sizes */}
          {activeTab === 'typography' && (
            <section className="rounded-[var(--radius-card)] bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6 space-y-6">
              <div>
                <h3 className="font-display text-lg text-[var(--color-ink)]">
                  Font Pairing &amp; Scale
                </h3>
                <p className="text-xs text-[var(--color-ink-muted)] mt-1">
                  Selected Google Fonts load dynamically across the storefront with clean system fallbacks.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="design-fontDisplay" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Heading Font Family
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: H1–H4 headings, AURENZA wordmark, hero titles &amp; product names.
                  </p>
                  <select
                    id="design-fontDisplay"
                    value={draft.fontDisplay}
                    onChange={(e) => updateField('fontDisplay', e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink)] text-sm"
                  >
                    {DISPLAY_FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="design-fontSans" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Body &amp; UI Font Family
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Paragraphs, buttons, navigation links, prices, forms &amp; checkout.
                  </p>
                  <select
                    id="design-fontSans"
                    value={draft.fontSans}
                    onChange={(e) => updateField('fontSans', e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink)] text-sm"
                  >
                    {BODY_FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t hairline-rule">
                <div>
                  <label htmlFor="design-baseFontSize" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Body Font Size: <span className="text-[var(--color-accent-text)] font-mono">{draft.baseFontSize}px</span>
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Global reading text (14px minimum enforced).
                  </p>
                  <input
                    id="design-baseFontSize"
                    type="range"
                    min={14}
                    max={18}
                    step={1}
                    value={draft.baseFontSize}
                    onChange={(e) => updateField('baseFontSize', Number(e.target.value))}
                    className="w-full accent-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label htmlFor="design-headingScale" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Heading Scale: <span className="text-[var(--color-accent-text)] font-mono">{draft.headingScale.toFixed(2)}×</span>
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Fluid H1 &amp; H2 hero/section headline size.
                  </p>
                  <input
                    id="design-headingScale"
                    type="range"
                    min={0.85}
                    max={1.25}
                    step={0.05}
                    value={draft.headingScale}
                    onChange={(e) => updateField('headingScale', Number(e.target.value))}
                    className="w-full accent-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label htmlFor="design-headingWeight" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Heading Weight
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Thickness of all display titles &amp; H1–H4.
                  </p>
                  <select
                    id="design-headingWeight"
                    value={draft.headingWeight}
                    onChange={(e) => updateField('headingWeight', Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink)] text-sm"
                  >
                    {HEADING_WEIGHT_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-[var(--radius-card)] bg-[var(--color-bg)] border border-[var(--color-border)] p-5">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--color-accent-text)] mb-2">
                  Type Specimen
                </p>
                <p
                  style={{
                    fontFamily: DISPLAY_FONT_OPTIONS.find((f) => f.id === draft.fontDisplay)?.stack,
                    fontWeight: draft.headingWeight,
                    fontSize: `${Math.round(32 * draft.headingScale)}px`,
                    lineHeight: 1.15,
                  }}
                >
                  Crafted in Lahore for timeless poise.
                </p>
                <p
                  className="mt-2 text-[var(--color-ink-secondary)]"
                  style={{
                    fontFamily: BODY_FONT_OPTIONS.find((f) => f.id === draft.fontSans)?.stack,
                    fontSize: `${draft.baseFontSize}px`,
                  }}
                >
                  Hand-finished 18k &amp; 22k gold-dipped brass, natural baroque pearls, and uncut polki kundan priced transparently in PKR.
                </p>
              </div>
            </section>
          )}

          {/* TAB 4: Layout & Shapes */}
          {activeTab === 'layout' && (
            <section className="rounded-[var(--radius-card)] bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6 space-y-6">
              <div>
                <h3 className="font-display text-lg text-[var(--color-ink)]">
                  Layout, Spacing &amp; Corner Shapes
                </h3>
                <p className="text-xs text-[var(--color-ink-muted)] mt-1">
                  Control page width, section breathing room, product grid density, button shape, card roundness, and shadow depth.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="design-containerMaxWidth" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Content Max Width: <span className="text-[var(--color-accent-text)] font-mono">{draft.containerMaxWidth}px</span>
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Main container width across header, sections, grids &amp; footer.
                  </p>
                  <input
                    id="design-containerMaxWidth"
                    type="range"
                    min={1080}
                    max={1560}
                    step={20}
                    value={draft.containerMaxWidth}
                    onChange={(e) => updateField('containerMaxWidth', Number(e.target.value))}
                    className="w-full accent-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[var(--color-ink)]">
                    Product Grid Columns (Desktop)
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Homepage featured row &amp; Collections catalog grid (1280px+).
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[3, 4].map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => updateField('productGridCols', cols)}
                        className={`h-10 rounded-lg border text-sm font-medium cursor-pointer transition-colors ${
                          draft.productGridCols === cols
                            ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border-[var(--color-primary)]'
                            : 'bg-[var(--color-bg)] text-[var(--color-ink-secondary)] border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        {cols} Columns
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t hairline-rule">
                <div>
                  <label className="block text-sm font-semibold text-[var(--color-ink)]">
                    Section Vertical Spacing
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Top &amp; bottom breathing room between homepage sections.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {SECTION_PADDING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateField('sectionPaddingY', opt.id)}
                        className={`h-10 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          draft.sectionPaddingY === opt.id
                            ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border-[var(--color-primary)]'
                            : 'bg-[var(--color-bg)] text-[var(--color-ink-secondary)] border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="design-shadowStrength" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Card Shadow Depth
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Elevation shadow on product cards, drawers &amp; hovered buttons.
                  </p>
                  <select
                    id="design-shadowStrength"
                    value={draft.shadowStrength}
                    onChange={(e) => updateField('shadowStrength', e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink)] text-sm"
                  >
                    {SHADOW_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t hairline-rule">
                <div>
                  <label htmlFor="design-radiusCard" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Card Corner Radius: <span className="text-[var(--color-accent-text)] font-mono">{draft.radiusCard}px</span>
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Product cards, modals &amp; panels.
                  </p>
                  <input
                    id="design-radiusCard"
                    type="range"
                    min={0}
                    max={24}
                    step={2}
                    value={draft.radiusCard}
                    onChange={(e) => updateField('radiusCard', Number(e.target.value))}
                    className="w-full accent-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label htmlFor="design-radiusImage" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Image Corner Radius: <span className="text-[var(--color-accent-text)] font-mono">{draft.radiusImage}px</span>
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: Lookbook frames &amp; editorial photos.
                  </p>
                  <input
                    id="design-radiusImage"
                    type="range"
                    min={0}
                    max={28}
                    step={2}
                    value={draft.radiusImage}
                    onChange={(e) => updateField('radiusImage', Number(e.target.value))}
                    className="w-full accent-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label htmlFor="design-radiusButton" className="block text-sm font-semibold text-[var(--color-ink)]">
                    Button Shape
                  </label>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 mb-2">
                    Applies to: All primary, secondary &amp; newsletter buttons.
                  </p>
                  <select
                    id="design-radiusButton"
                    value={draft.radiusButton}
                    onChange={(e) => updateField('radiusButton', Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink)] text-sm"
                  >
                    {BUTTON_RADIUS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Right: Sticky Live Mini-Storefront Preview */}
        <aside className="xl:sticky xl:top-24 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg text-[var(--color-ink)]">Live Preview</h3>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Updates instantly as you edit colors, fonts, header, footer &amp; shapes.
              </p>
            </div>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink-secondary)]">
              {draft.presetId === 'custom' ? 'Custom' : 'Preset'}
            </span>
          </div>

          <StorefrontLivePreview draft={draft} cssVars={previewCssVars} />

          <div className="rounded-[var(--radius-card)] bg-[var(--color-surface)] border border-[var(--color-border)] p-4 text-xs text-[var(--color-ink-muted)] leading-relaxed">
            <p className="font-semibold text-[var(--color-ink)] mb-1">Publishing tip</p>
            Click <strong className="text-[var(--color-ink)]">Save &amp; Publish</strong> to apply your look globally for all visitors. Use <strong className="text-[var(--color-ink)]">Preview Live</strong> to inspect changes across the whole browser before saving.
          </div>
        </aside>
      </div>
    </div>
  );
};

export default AdminDesign;
