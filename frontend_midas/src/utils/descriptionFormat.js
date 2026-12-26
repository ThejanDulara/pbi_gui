export const TABLES_CAPTION = "Update the following tables to have the dashboards updated:";

export function parseDescription(raw) {
  const text = String(raw || "");
  const idx = text.indexOf(TABLES_CAPTION);
  if (idx === -1) {
    return {
      mainText: text,
      tablesText: "",
      hasTablesSection: false,
    };
  }

  const mainText = text.slice(0, idx).replace(/\r?\n\r?\n$/, "");
  const after = text.slice(idx + TABLES_CAPTION.length).replace(/^\r?\n/, "");
  return {
    mainText,
    tablesText: after,
    hasTablesSection: true,
  };
}

export function combineDescription(mainText, tablesText) {
  const main = String(mainText || "").trim();
  const tables = String(tablesText || "").trim();

  if (main && tables) {
    return `${main}\n\n${TABLES_CAPTION}\n${tables}`;
  }
  if (tables) {
    return `${TABLES_CAPTION}\n${tables}`;
  }
  return main;
}
