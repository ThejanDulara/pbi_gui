import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { updateRefreshSchedule } from "../api/client";
import { to24Hour, formatTime12h } from "../utils/refreshSchedule";

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = ["00", "30"];

export default function RefreshScheduleDialog({ open, onClose, dashboards = [], onUpdated }) {
  const [hour, setHour] = useState("10");
  const [minute, setMinute] = useState("00");
  const [period, setPeriod] = useState("AM");
  const [times, setTimes] = useState([]);

  const [applyTo, setApplyTo] = useState("all"); // "all" | "specific"
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open) {
      setErr("");
      setSaving(false);
      setSearchQuery("");
      setSelectedIds([]);
      setApplyTo("all");

      // Pre-load existing common schedule if dashboards already have one
      const firstWithTimes = dashboards.find(
        (d) => Array.isArray(d.refresh_times) && d.refresh_times.length > 0
      );
      setTimes(firstWithTimes ? [...firstWithTimes.refresh_times] : []);
    }
  }, [open]);

  const filteredDashboards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dashboards;
    return dashboards.filter((d) =>
      `${d.topic} ${d.client} ${d.category}`.toLowerCase().includes(q)
    );
  }, [dashboards, searchQuery]);

  if (!open) return null;

  const handleAddTime = () => {
    const t24 = to24Hour(hour, minute, period);
    if (times.includes(t24)) {
      toast.info(`${formatTime12h(t24)} is already in the list`);
      return;
    }
    setTimes((prev) => [...prev, t24].sort());
  };

  const handleRemoveTime = (t24) => {
    setTimes((prev) => prev.filter((x) => x !== t24));
  };

  const toggleDashboard = (dashboard) => {
    setSelectedIds((prev) => {
      const exists = prev.includes(dashboard.id);
      const next = exists
        ? prev.filter((id) => id !== dashboard.id)
        : [...prev, dashboard.id];

      // If selecting a single specific dashboard, load its existing times if any
      if (next.length === 1 && !exists && Array.isArray(dashboard.refresh_times)) {
        setTimes([...dashboard.refresh_times]);
      }
      return next;
    });
  };

  const handleSave = async () => {
    setErr("");
    if (applyTo === "specific" && selectedIds.length === 0) {
      setErr("Please select at least one dashboard.");
      return;
    }

    setSaving(true);
    try {
      const res = await updateRefreshSchedule({
        times,
        apply_to: applyTo,
        dashboard_ids: applyTo === "specific" ? selectedIds : [],
      });

      if (!res.ok) {
        const msg = res.error || "Failed to save refresh schedule";
        setErr(msg);
        toast.error(msg);
        return;
      }

      toast.success(
        applyTo === "all"
          ? `Auto refresh schedule updated for all ${res.updated_count} dashboard(s)!`
          : `Auto refresh schedule updated for ${res.updated_count} selected dashboard(s)!`
      );
      onUpdated?.();
      onClose();
    } catch {
      setErr("Network error. Please try again.");
      toast.error("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={S.backdrop} onMouseDown={onClose}>
      <div style={S.modal} onMouseDown={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={S.modalHeader}>
          <div style={S.modalTitle}>Auto Refresh Schedule</div>
          <button type="button" style={S.closeBtn} onClick={onClose}>
            ✕
          </button>
        </div>

        {err && <div style={S.errorBox}>{err}</div>}

        <div style={S.content}>
          {/* Time Picker */}
          <div style={S.section}>
            <div style={S.label}>Add Schedule Time (30-min intervals)</div>
            <div style={S.timeRow}>
              <div style={S.timeField}>
                <span style={S.subLabel}>Hour</span>
                <select
                  style={S.select}
                  value={hour}
                  onChange={(e) => setHour(e.target.value)}
                  disabled={saving}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <span style={S.colon}>:</span>

              <div style={S.timeField}>
                <span style={S.subLabel}>Minute</span>
                <select
                  style={S.select}
                  value={minute}
                  onChange={(e) => setMinute(e.target.value)}
                  disabled={saving}
                >
                  {MINUTES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div style={S.timeField}>
                <span style={S.subLabel}>AM / PM</span>
                <select
                  style={S.select}
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  disabled={saving}
                >
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>

              <button
                type="button"
                style={S.addBtn}
                onClick={handleAddTime}
                disabled={saving}
              >
                + Add Time
              </button>
            </div>
          </div>

          {/* Added Times List */}
          <div style={S.section}>
            <div style={S.labelRow}>
              <span style={S.label}>Scheduled Times ({times.length})</span>
              {times.length > 0 && (
                <button
                  type="button"
                  style={S.clearLink}
                  onClick={() => setTimes([])}
                  disabled={saving}
                >
                  Clear All
                </button>
              )}
            </div>

            {times.length === 0 ? (
              <div style={S.emptyTimes}>
                No times added yet. Pick a time above and click "+ Add Time".
              </div>
            ) : (
              <div style={S.chipsWrap}>
                {times.map((t) => (
                  <span key={t} style={S.timeChip}>
                    <span>{formatTime12h(t)}</span>
                    <button
                      type="button"
                      style={S.chipRemove}
                      onClick={() => handleRemoveTime(t)}
                      aria-label={`Remove ${formatTime12h(t)}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Target Scope */}
          <div style={S.section}>
            <div style={S.label}>Apply Schedule To</div>
            <div style={S.radioRow}>
              <label
                style={{
                  ...S.radioCard,
                  ...(applyTo === "all" ? S.radioCardActive : {}),
                }}
              >
                <input
                  type="radio"
                  name="applyTo"
                  checked={applyTo === "all"}
                  onChange={() => setApplyTo("all")}
                  disabled={saving}
                />
                <span>All Dashboard Cards ({dashboards.length})</span>
              </label>

              <label
                style={{
                  ...S.radioCard,
                  ...(applyTo === "specific" ? S.radioCardActive : {}),
                }}
              >
                <input
                  type="radio"
                  name="applyTo"
                  checked={applyTo === "specific"}
                  onChange={() => setApplyTo("specific")}
                  disabled={saving}
                />
                <span>Specific Dashboard(s)</span>
              </label>
            </div>

            {applyTo === "specific" && (
              <div style={S.specificBox}>
                <input
                  style={S.searchInput}
                  placeholder="Search dashboard by topic, client, or category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  disabled={saving}
                />

                <div style={S.dropdownList}>
                  {filteredDashboards.length === 0 ? (
                    <div style={S.emptyList}>No matching dashboards.</div>
                  ) : (
                    filteredDashboards.map((d) => {
                      const checked = selectedIds.includes(d.id);
                      return (
                        <label
                          key={d.id}
                          style={{
                            ...S.dropdownItem,
                            background: checked ? "#ebf8ff" : "transparent",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDashboard(d)}
                            disabled={saving}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={S.itemTopic}>{d.topic}</div>
                            <div style={S.itemMeta}>
                              {d.category} • {d.client}
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                <div style={S.selectedCount}>
                  {selectedIds.length} dashboard(s) selected
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={S.modalFooter}>
          <button type="button" style={S.cancelBtn} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" style={S.submitBtn} onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Apply Schedule"}
          </button>
        </div>
      </div>
    </div>
  );
}

const S = {
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    zIndex: 1000,
  },
  modal: {
    width: "100%",
    maxWidth: 620,
    maxHeight: "90vh",
    display: "flex",
    flexDirection: "column",
    background: "#ffffff",
    borderRadius: 18,
    boxShadow: "0 20px 60px rgba(0,0,0,0.28)",
    overflow: "hidden",
  },
  modalHeader: {
    padding: "20px 26px",
    background: "linear-gradient(135deg, #3182ce, #2c5282)",
    color: "#ffffff",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: { fontSize: 20, fontWeight: 800 },
  closeBtn: {
    background: "transparent",
    border: "none",
    color: "#ffffff",
    fontSize: 18,
    cursor: "pointer",
  },
  errorBox: {
    margin: "16px 26px 0",
    padding: "12px 14px",
    background: "#fff5f5",
    border: "1px solid #feb2b2",
    color: "#c53030",
    borderRadius: 10,
    fontSize: 13,
    fontWeight: 600,
  },
  content: {
    padding: "22px 26px",
    overflowY: "auto",
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 20,
  },
  section: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  labelRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: 14,
    fontWeight: 700,
    color: "#2d3748",
  },
  subLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: "#718096",
  },
  timeRow: {
    display: "flex",
    alignItems: "flex-end",
    flexWrap: "wrap",
    gap: 10,
  },
  timeField: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  colon: {
    fontSize: 20,
    fontWeight: 800,
    color: "#4a5568",
    paddingBottom: 8,
  },
  select: {
    padding: "10px 14px",
    borderRadius: 10,
    border: "2px solid #e2e8f0",
    fontSize: 14,
    fontWeight: 600,
    background: "#ffffff",
    minWidth: 78,
  },
  addBtn: {
    padding: "11px 18px",
    borderRadius: 10,
    border: "none",
    background: "#3182ce",
    color: "#ffffff",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  },
  clearLink: {
    background: "transparent",
    border: "none",
    color: "#e53e3e",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },
  emptyTimes: {
    padding: "12px 14px",
    background: "#f7fafc",
    border: "1px dashed #cbd5e0",
    borderRadius: 10,
    fontSize: 13,
    color: "#718096",
  },
  chipsWrap: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
  timeChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 12px",
    background: "#ebf8ff",
    border: "1px solid #90cdf4",
    color: "#2b6cb0",
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 700,
  },
  chipRemove: {
    background: "transparent",
    border: "none",
    color: "#2b6cb0",
    fontSize: 16,
    fontWeight: 800,
    cursor: "pointer",
    lineHeight: 1,
    padding: 0,
  },
  radioRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
  },
  radioCard: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "11px 14px",
    borderRadius: 10,
    border: "2px solid #e2e8f0",
    fontSize: 13,
    fontWeight: 700,
    color: "#2d3748",
    cursor: "pointer",
  },
  radioCardActive: {
    borderColor: "#3182ce",
    background: "#ebf8ff",
    color: "#2b6cb0",
  },
  specificBox: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    marginTop: 4,
  },
  searchInput: {
    padding: "10px 12px",
    borderRadius: 10,
    border: "2px solid #e2e8f0",
    fontSize: 13,
    outline: "none",
  },
  dropdownList: {
    maxHeight: 200,
    overflowY: "auto",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    background: "#ffffff",
  },
  dropdownItem: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    padding: "9px 12px",
    borderBottom: "1px solid #edf2f7",
    cursor: "pointer",
  },
  itemTopic: {
    fontSize: 13,
    fontWeight: 700,
    color: "#1a202c",
  },
  itemMeta: {
    fontSize: 11,
    color: "#718096",
    marginTop: 2,
  },
  emptyList: {
    padding: 14,
    textAlign: "center",
    fontSize: 13,
    color: "#718096",
  },
  selectedCount: {
    fontSize: 12,
    fontWeight: 700,
    color: "#4a5568",
  },
  modalFooter: {
    padding: "16px 26px",
    display: "flex",
    justifyContent: "flex-end",
    gap: 12,
    borderTop: "1px solid #e2e8f0",
  },
  cancelBtn: {
    padding: "11px 20px",
    borderRadius: 10,
    border: "2px solid #e2e8f0",
    background: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
  },
  submitBtn: {
    padding: "11px 22px",
    borderRadius: 10,
    border: "none",
    background: "#3182ce",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
  },
};
