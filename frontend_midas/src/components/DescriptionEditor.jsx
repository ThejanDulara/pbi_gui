import React from "react";
import { TABLES_CAPTION, parseDescription, combineDescription } from "../utils/descriptionFormat";

export default function DescriptionEditor({ value, onChange, disabled = false }) {
  const { mainText, tablesText } = parseDescription(value);

  const handleMainChange = (e) => {
    const nextMain = e.target.value;
    // Keep the structured format intact while typing
    if (tablesText.length > 0) {
      onChange(`${nextMain}\n\n${TABLES_CAPTION}\n${tablesText}`);
    } else {
      onChange(nextMain);
    }
  };

  const handleTablesChange = (e) => {
    const nextTables = e.target.value;
    if (nextTables.length > 0) {
      onChange(`${mainText}\n\n${TABLES_CAPTION}\n${nextTables}`);
    } else {
      onChange(mainText);
    }
  };

  return (
    <div style={boxStyles.wrapper}>
      <textarea
        style={boxStyles.topInput}
        rows={2}
        value={mainText}
        onChange={handleMainChange}
        placeholder="Enter dashboard description..."
        disabled={disabled}
      />

      <div style={boxStyles.tablesSection}>
        <div style={boxStyles.caption}>{TABLES_CAPTION}</div>

        <textarea
          style={boxStyles.bottomInput}
          rows={3}
          value={tablesText}
          onChange={handleTablesChange}
          placeholder="List the tables to update..."
          disabled={disabled}
        />
      </div>
    </div>
  );
}

export { combineDescription, parseDescription, TABLES_CAPTION };

const boxStyles = {
  wrapper: {
    border: "2px solid #e2e8f0",
    borderRadius: 12,
    background: "#ffffff",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  },
  topInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 16px 10px",
    border: "none",
    outline: "none",
    fontSize: 14,
    fontFamily: "inherit",
    resize: "vertical",
    minHeight: 48,
    background: "transparent",
  },
  tablesSection: {
    background: "#fffbeb",
    borderTop: "1px solid #f6e05e",
    borderLeft: "4px solid #d69e2e",
    display: "flex",
    flexDirection: "column",
  },
  caption: {
    padding: "8px 14px 4px",
    fontSize: 14,
    fontWeight: 700,
    color: "#975a16",
    userSelect: "none",
  },
  bottomInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "4px 14px 12px",
    border: "none",
    outline: "none",
    fontSize: 14,
    fontFamily: "inherit",
    color: "#744210",
    resize: "vertical",
    minHeight: 68,
    background: "transparent",
  },
};
