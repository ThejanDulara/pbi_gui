import React, { useEffect, useState } from "react";
import AddDashboardDialog from "../components/AddDashboardDialog";
import UpdateDashboardDialog from "../components/UpdateDashboardDialog";
import RefreshScheduleDialog from "../components/RefreshScheduleDialog";
import { getDashboards, getOptions, deleteDashboard } from "../api/client";
import { checkAuth } from "../authCheck";
import { toast } from "react-toastify";
import { parseDescription, TABLES_CAPTION } from "../utils/descriptionFormat";
import { getNextRefreshInfo } from "../utils/refreshSchedule";

const DEFAULT_DATABASE_LINK = "https://db.mtmgrouplk.agency/";

export default function DashboardsPage() {
  const [options, setOptions] = useState({ categories: [], clients: [], created_bys: [] });
  const [filters, setFilters] = useState({ category: "", client: "", created_by: "" });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [allDashboards, setAllDashboards] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [selectedDashboard, setSelectedDashboard] = useState(null);
  const [search, setSearch] = useState("");
  const [user, setUser] = useState(null);

  const loadAuth = async () => {
    const u = await checkAuth();
    if (u && u.authorized) {
      setUser(u);
    }
  };

  const loadOptions = async () => {
    const opt = await getOptions();
    if (opt.ok) setOptions(opt);
  };

  const loadDashboards = async () => {
    setLoading(true);
    const list = await getDashboards({ ...filters, search });
    if (list.ok) setItems(list.items || []);
    setLoading(false);
  };

  const loadAllDashboards = async () => {
    const res = await getDashboards({});
    if (res.ok) setAllDashboards(res.items || []);
  };

  useEffect(() => {
    loadOptions();
    loadAuth();
    loadAllDashboards();
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    loadDashboards();
  }, [filters.category, filters.client, filters.created_by, search]);

  const clearFilters = () => setFilters({ category: "", client: "", created_by: "" });

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this dashboard?")) return;
    try {
      const res = await deleteDashboard(id);
      if (res.ok) {
        toast.success("Dashboard deleted successfully");
        loadDashboards();
      } else {
        toast.error("Failed to delete dashboard: " + (res.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error while deleting");
    }
  };

  return (
    <section style={R.pageWrapper}>
      <div style={R.pageInner}>

        {/* ===== HEADER ===== */}
        <div style={R.headerCard}>
          <div>
            <h1 style={R.title}>Power BI Dashboards</h1>
            <p style={R.subtitle}>
              Centralized library of Power BI dashboards with smart filtering.
            </p>
          </div>
          <div style={R.headerActions}>
            {user?.isAdmin && (
              <button
                style={R.scheduleBtn}
                onClick={() => {
                  loadAllDashboards();
                  setScheduleOpen(true);
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                <span>Auto Refresh Schedule</span>
              </button>
            )}
            <button style={R.primaryBtn} onClick={() => setDialogOpen(true)}>
              + Add Dashboard
            </button>
          </div>
        </div>

        {/* ===== FILTERS ===== */}
        <div style={R.filtersCard}>
          <div style={R.filtersGrid}>
            <FilterInput
              label="Search"
              value={search}
              onChange={setSearch}
            />

            <FilterSelect
              label="Category"
              value={filters.category}
              onChange={(v) => setFilters(p => ({ ...p, category: v }))}
              options={options.categories}
            />

            <FilterSelect
              label="Client"
              value={filters.client}
              onChange={(v) => setFilters(p => ({ ...p, client: v }))}
              options={options.clients}
            />

            {user?.isAdmin && (
              <FilterSelect
                label="PBI Created By"
                value={filters.created_by}
                onChange={(v) => setFilters(p => ({ ...p, created_by: v }))}
                options={options.created_bys}
              />
            )}
          </div>

          <div style={R.filterFooter}>
            <button style={R.secondaryBtn} onClick={clearFilters}>
              Clear Filters
            </button>
            <span style={R.resultCount}>
              {loading ? "Loading..." : `${items.length} dashboard(s)`}
            </span>
          </div>
        </div>

        {/* ===== DASHBOARD LIST ===== */}
        <div style={R.cardsGrid}>
          {loading ? (
            <div style={R.emptyCard}>Loading dashboards...</div>
          ) : items.length === 0 ? (
            <div style={R.emptyCard}>No dashboards found.</div>
          ) : (
            items.map((d) => (
              <DashboardCard
                key={d.id}
                d={d}
                onEdit={() => {
                  setSelectedDashboard(d);
                  setEditOpen(true);
                }}
                user={user}
                onDelete={handleDelete}
                now={now}
              />
            ))
          )}
        </div>
      </div>

      {/* ===== DIALOGS ===== */}
      <AddDashboardDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        options={options}
        onCreated={loadDashboards}
        styles={R}
        user={user}
      />

      <UpdateDashboardDialog
        open={editOpen}
        dashboard={selectedDashboard}
        onClose={() => setEditOpen(false)}
        onUpdated={() => {
          loadDashboards();
          loadAllDashboards();
        }}
        options={options}
        user={user}
      />

      <RefreshScheduleDialog
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        dashboards={allDashboards}
        onUpdated={() => {
          loadDashboards();
          loadAllDashboards();
        }}
      />
    </section>
  );
}

/* ===== COMPONENTS ===== */

function FilterInput({ label, value, onChange }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={R.filterLabel}>{label}</div>
      <input
        style={R.input}
        placeholder="Search dashboard..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={R.filterLabel}>{label}</div>
      <select style={R.input} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {(options || []).map((x) => (
          <option key={x} value={x}>{x}</option>
        ))}
      </select>
    </div>
  );
}

function DashboardCard({ d, onEdit, user, onDelete, now }) {
  const [expanded, setExpanded] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const databaseLink = d.database_link || DEFAULT_DATABASE_LINK;
  const { mainText, tablesText, hasTablesSection } = parseDescription(d.description);
  const showTablesCallout = hasTablesSection && tablesText.trim().length > 0;
  const nextRefresh = getNextRefreshInfo(d.refresh_times, now);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(d.link);
      alert("Dashboard link copied!");
    } catch (err) {
      alert("Failed to copy link");
    }
  };

  return (
    <div style={R.card}>
      <div style={R.cardHeader}>
        {/* Top Row: Topic on left, all action buttons on right */}
        <div style={R.cardTopRow}>
          <div style={R.cardHeaderLeft}>
            <h3 style={R.cardTitle}>{d.topic}</h3>

            <div style={R.badges}>
              <span style={R.badge}>{d.category}</span>
              <span style={R.badge}>{d.client}</span>
              {nextRefresh && (
                <span
                  style={R.nextRefreshChip}
                  title={`Scheduled refreshes: ${nextRefresh.allFormatted}`}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                  <span style={R.nextRefreshLabel}>Next Auto Refresh:</span>{" "}
                  {nextRefresh.label}
                </span>
              )}
            </div>

            <div style={R.subMetaRow}>
              <span style={R.dataToChip}>
                <span style={R.dataToLabel}>Data To:</span> {d.data_to}
              </span>

              <button
                type="button"
                style={R.detailsToggleBtn}
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
              >
                <span>{expanded ? "Hide Details" : "More Details"}</span>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.18s ease",
                  }}
                >
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>

              <button
                type="button"
                style={R.howToToggleBtn}
                onClick={() => setShowHowTo((prev) => !prev)}
                aria-expanded={showHowTo}
              >
                <span>{showHowTo ? "Hide Instructions" : "How to Update"}</span>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    transform: showHowTo ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.18s ease",
                  }}
                >
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>
            </div>
          </div>

          <div style={R.topActions}>
            <button
              type="button"
              style={R.dbAccessBtn}
              onClick={() => window.open(databaseLink, "_blank", "noopener,noreferrer")}
              title={databaseLink}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
              </svg>
              <span>Click here to access Database</span>
            </button>

            <button style={R.secondaryBtnCompact} onClick={handleCopy} title="Copy Dashboard Link">
              Copy Dashboard Link
            </button>

            <button style={R.secondaryBtnCompact} onClick={onEdit}>
              Update
            </button>

            {/* Delete Button - only for Admin or Creator */}
            {(user?.isAdmin || (user?.userId && String(user.userId) === String(d.user_id))) && (
              <button
                style={{ ...R.secondaryBtnCompact, background: "#fff5f5", color: "#e53e3e", border: "1px solid #feb2b2" }}
                onClick={() => onDelete(d.id)}
              >
                Delete
              </button>
            )}

            <button
              style={R.primaryBtnCompact}
              onClick={() => window.open(d.link, "_blank", "noopener,noreferrer")}
            >
              Open
            </button>
          </div>
        </div>

        {/* Always-visible Important Tables Callout */}
        {showTablesCallout && (
          <div style={R.tablesCallout}>
            <span style={R.tablesCalloutTitle}>{TABLES_CAPTION}</span>
            <div style={R.tablesCalloutBody}>{tablesText}</div>
          </div>
        )}

        {/* Collapsible How to Update Instructions */}
        {showHowTo && (
          <div style={R.howToBox}>
            <div style={R.howToTitle}>How to update:</div>
            <ol style={R.howToList}>
              <li>Update the relevant tables in the database.</li>
              <li>Click Update and enter your name and the latest date covered by the data.</li>
              <li>Wait until the next scheduled refresh is complete, then click Open to access the Power BI dashboard and verify that it is up to date.</li>
            </ol>
          </div>
        )}
      </div>

      {/* Collapsible Details Section */}
      {expanded && (
        <div style={R.cardBody}>
          {mainText && (
            <div style={{ ...R.desc, whiteSpace: "pre-line" }}>{mainText}</div>
          )}

          <div style={R.metaGrid}>
            <Meta label="PBI Created By" value={user?.isAdmin ? d.created_by : "BA Team"} />
            <Meta label="PBI Updated By" value={user?.isAdmin ? d.updated_by : "BA Team"} />
            <Meta label="Database Updated By" value={d.database_updated_by || "—"} />
            <Meta label="Last Updated" value={d.last_updated_date} />
            <Meta label="Data From" value={d.data_from} />
            <Meta label="Data To" value={d.data_to} />
            <Meta label="Published Account" value={d.published_account} />
          </div>

          <div style={R.expandedLinkRow}>
            <span style={R.link} title={d.link}>{d.link}</span>
          </div>
        </div>
      )}
    </div>
  );
}


function Meta({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 700, color: "#4a5568" }}>{label}</div>
      <div style={{ fontSize: 14 }}>{value}</div>
    </div>
  );
}

/* ===== STYLES (ProgramSelector-inspired) ===== */

const R = {
  pageWrapper: {
    minHeight: "100vh",
    background: "#d5e9f7",
    padding: "32px 16px",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
  },
  pageInner: { maxWidth: 1200, margin: "0 auto" },

  headerCard: {
    background: "#ffffff",
    borderRadius: 16,
    padding: 24,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 24,
    boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },

  scheduleBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "13px 18px",
    background: "#edf2f7",
    color: "#2c5282",
    border: "1px solid #bee3f8",
    borderRadius: 30,
    fontWeight: 700,
    fontSize: 14,
    cursor: "pointer",
  },

  title: { fontSize: 26, fontWeight: 800, margin: 0 },
  subtitle: { color: "#4a5568", marginTop: 6 },

  filtersCard: {
    background: "#ffffff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 14,
  },

  filterFooter: {
    marginTop: 14,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },

  cardsGrid: { display: "grid", gap: 10 },

  card: {
    background: "#ffffff",
    borderRadius: 14,
    boxShadow: "0 4px 14px rgba(0,0,0,0.07)",
    overflow: "hidden",
  },

  cardHeader: {
    padding: "12px 16px",
    background: "#f8fafc",
  },

  cardTopRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 10,
  },

  cardHeaderLeft: {
    flex: "1 1 260px",
    minWidth: 0,
  },

  topActions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },

  dbAccessBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "7px 12px",
    background: "#ffffff",
    color: "#2b6cb0",
    border: "1px solid #90cdf4",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
    boxShadow: "0 1px 4px rgba(43, 108, 176, 0.12)",
  },

  secondaryBtnCompact: {
    padding: "7px 11px",
    background: "#edf2f7",
    color: "#2d3748",
    border: "1px solid #cbd5e0",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  primaryBtnCompact: {
    padding: "7px 14px",
    background: "#4299e1",
    color: "white",
    border: "none",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  cardTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 700,
    color: "#1a202c",
  },

  badges: {
    marginTop: 6,
    display: "flex",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },

  badge: {
    padding: "3px 10px",
    background: "#ffffff",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
    color: "#2d3748",
    border: "1px solid #cbd5e0",
  },

  subMetaRow: {
    marginTop: 8,
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },

  dataToChip: {
    fontSize: 12,
    color: "#2d3748",
    background: "#ebf8ff",
    border: "1px solid #bee3f8",
    padding: "3px 10px",
    borderRadius: 8,
    fontWeight: 600,
  },

  dataToLabel: {
    color: "#2b6cb0",
    fontWeight: 700,
  },

  nextRefreshChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    fontSize: 11,
    color: "#22543d",
    background: "#f0fff4",
    border: "1px solid #9ae6b4",
    padding: "3px 10px",
    borderRadius: 999,
    fontWeight: 600,
  },

  nextRefreshLabel: {
    color: "#276749",
    fontWeight: 700,
  },

  detailsToggleBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "3px 10px",
    background: "transparent",
    color: "#4a5568",
    border: "1px solid #cbd5e0",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },

  howToToggleBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "3px 10px",
    background: "#fff5f5",
    color: "#c53030",
    border: "1px solid #feb2b2",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },

  howToBox: {
    marginTop: 10,
    padding: "10px 14px",
    background: "#fff5f5",
    border: "1px solid #feb2b2",
    borderLeft: "4px solid #e53e3e",
    borderRadius: 8,
    fontSize: 13,
    color: "#742a2a",
    lineHeight: 1.5,
  },

  howToTitle: {
    fontWeight: 700,
    marginBottom: 4,
    color: "#9b2c2c",
  },

  howToList: {
    margin: 0,
    paddingLeft: 18,
  },

  cardBody: {
    padding: "12px 16px 14px",
    borderTop: "1px solid #e2e8f0",
    background: "#ffffff",
  },

  tablesCallout: {
    marginTop: 10,
    padding: "8px 12px",
    background: "#fffbeb",
    border: "1px solid #f6e05e",
    borderLeft: "4px solid #d69e2e",
    borderRadius: 8,
    fontSize: 13,
    lineHeight: 1.45,
  },

  tablesCalloutTitle: {
    display: "block",
    fontWeight: 700,
    color: "#975a16",
    marginBottom: 2,
  },

  tablesCalloutBody: {
    whiteSpace: "pre-line",
    color: "#744210",
    fontWeight: 500,
  },

  expandedLinkRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTop: "1px solid #edf2f7",
    display: "flex",
    alignItems: "center",
  },

  desc: {
    color: "#4a5568",
    lineHeight: 1.6,
    marginBottom: 12,
  },

  metaGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 12,
  },

  cardFooter: {
    padding: 16,
    borderTop: "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "center",
  },

  link: {
    fontSize: 12,
    color: "#4a5568",
    maxWidth: 500,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  actions: { display: "flex", gap: 10 },

  input: {
    padding: "12px",
    borderRadius: 12,
    border: "1px solid #cbd5e0",
    outline: "none",
    fontSize: 14,
  },

  filterLabel: {
    fontSize: 13,
    fontWeight: 700,
    color: "#2d3748",
  },

  primaryBtn: {
    padding: "14px 22px",
    background: "#4299e1",
    color: "white",
    border: "none",
    borderRadius: 30,
    fontWeight: 700,
    cursor: "pointer",
  },

  primaryBtnSmall: {
    padding: "10px 16px",
    background: "#4299e1",
    color: "white",
    border: "none",
    borderRadius: 30,
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },

  secondaryBtn: {
    padding: "12px 16px",
    background: "#edf2f7",
    border: "none",
    borderRadius: 12,
    fontWeight: 700,
    cursor: "pointer",
  },

  secondaryBtnSmall: {
    padding: "10px 14px",
    background: "#edf2f7",
    border: "none",
    borderRadius: 12,
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },

  emptyCard: {
    background: "#ffffff",
    borderRadius: 16,
    padding: 20,
    textAlign: "center",
    color: "#4a5568",
  },
  /* ===== MODAL FIX (REQUIRED) ===== */
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.35)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    zIndex: 1000,
  },

  modal: {
    width: "100%",
    maxWidth: 860,
    background: "#ffffff",
    borderRadius: 18,
    boxShadow: "0 18px 60px rgba(0,0,0,0.20)",
    overflow: "hidden",
  },

  modalHeader: {
    padding: 16,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    background: "#edf2f7",
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: 900,
    color: "#2c5282",
  },

  modalFooter: {
    padding: 16,
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    borderTop: "1px solid #e2e8f0",
  },

  iconBtn: {
    background: "transparent",
    border: "none",
    fontSize: 18,
    cursor: "pointer",
    fontWeight: 900,
  },

  errorBox: {
    margin: 16,
    background: "#fff5f5",
    border: "1px solid #feb2b2",
    color: "#9b2c2c",
    padding: 12,
    borderRadius: 12,
    fontWeight: 700,
  },

};
