export function to24Hour(hour12, minute, period) {
  let h = Number(hour12);
  const m = minute === "30" ? "30" : "00";
  if (period === "AM") {
    if (h === 12) h = 0;
  } else {
    if (h !== 12) h += 12;
  }
  return `${String(h).padStart(2, "0")}:${m}`;
}

export function formatTime12h(time24) {
  if (!time24 || typeof time24 !== "string" || !time24.includes(":")) return "";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = mStr.padStart(2, "0");
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

export function getNextRefreshInfo(times, now = new Date()) {
  if (!Array.isArray(times) || times.length === 0) return null;

  const valid = [...new Set(times)]
    .filter((t) => typeof t === "string" && /^\d{2}:(00|30)$/.test(t))
    .sort();

  if (valid.length === 0) return null;

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const allFormatted = valid.map(formatTime12h).join(", ");

  for (const t of valid) {
    const [h, m] = t.split(":").map(Number);
    if (h * 60 + m > nowMinutes) {
      return {
        label: formatTime12h(t),
        isTomorrow: false,
        allFormatted,
      };
    }
  }

  return {
    label: `${formatTime12h(valid[0])} (Tomorrow)`,
    isTomorrow: true,
    allFormatted,
  };
}
