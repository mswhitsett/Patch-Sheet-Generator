import React, { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { jsPDF } from "jspdf";
import "./styles.css";

const sourceTypes = ["DX1", "DX2", "DX3", "DX4", "Dante"];

const wirelessInstruments = [
  "Red Wireless",
  "White Wireless",
  "Green Wireless",
  "Blue Wireless",
  "Yellow Wireless",
  "Green 2 Wireless",
  "Black Wireless"
];

const instrumentGroups = [
  { label: "Drums", instruments: ["Kick In", "Kick Out", "Snare Top", "Snare Bottom", "HiHat", "Tom 1", "Tom 2", "Tom 3", "Tom 1 Gate", "Tom 2 Gate", "Tom 3 Gate", "OVH L", "OVH R", "SPD L", "SPD R"] },
  { label: "Aux Percussion", instruments: ["Aux Perc OVH", "Aux Perc Tom", "Aux Perc Snare", "Cajon Front", "Cajon Back"] },
  { label: "Bass", instruments: ["Bass", "Bass Dirty", "Synth Bass"] },
  { label: "Keys / Strings", instruments: ["Piano L", "Piano R", "Keys L", "Keys R", "Cello", "Violin"] },
  { label: "Electric / Acoustic Guitars", instruments: ["EG1 L", "EG1 R", "EG2 L", "EG2 R", "Acoustic 1", "Acoustic 2"] },
  { label: "Vocals", instruments: ["BGVS 1", "BGVS 2", "BGVS 3", "BGVS 4"] },
  { label: "Talkback", instruments: ["Talkback Drums", "Talkback Keys", "Talkback MD", "Talkback"] },
  { label: "Dante / Tracks", instruments: ["Tracks Pad L", "Tracks Pad R", "Tracks EG L", "Tracks EG R", "Tracks Orch L", "Tracks Orch R", "Tracks Bass", "Tracks Perc", "Click", "Guide"] },
  { label: "Wireless", instruments: wirelessInstruments }
];

const danteInstruments = ["Tracks Pad L", "Tracks Pad R", "Tracks EG L", "Tracks EG R", "Tracks Orch L", "Tracks Orch R", "Tracks Bass", "Tracks Perc", "Click", "Guide", "Keys L", "Keys R"];
const instrumentOptions = instrumentGroups.flatMap((group) => group.instruments);

const sortOrder = {
  Drums: 1,
  "Aux Percussion": 2,
  Bass: 3,
  "Keys / Strings": 4,
  "Electric / Acoustic Guitars": 5,
  Vocals: 6,
  Talkback: 7,
  Other: 8,
  "Dante / Tracks": 9,
  Wireless: 10
};

const drumSortOrder = [
  "Kick In",
  "Kick Out",
  "Snare Top",
  "Snare Bottom",
  "HiHat",
  "Tom 1",
  "Tom 2",
  "OVH L",
  "OVH R"
];

const starterSheet = {
  id: "sheet-1",
  title: "Patch Sheet - May 17, 2026",
  date: "2026-05-17",
  name: "",
  rows: [
    { id: "1", instrument: "Kick In", sourceType: "DX2", input: 1 },
    { id: "2", instrument: "Kick Out", sourceType: "DX2", input: 2 },
    { id: "3", instrument: "Snare Top", sourceType: "DX2", input: 3 },
    { id: "4", instrument: "Snare Bottom", sourceType: "DX2", input: 4 },
    { id: "5", instrument: "HiHat", sourceType: "DX2", input: 5 },
    { id: "6", instrument: "Tom 1", sourceType: "DX2", input: 6 },
    { id: "7", instrument: "Tom 2", sourceType: "DX2", input: 7 },
    { id: "8", instrument: "OVH L", sourceType: "DX2", input: 8 },
    { id: "9", instrument: "OVH R", sourceType: "DX2", input: 9 },
    { id: "10", instrument: "SPD L", sourceType: "DX2", input: 10 },
    { id: "11", instrument: "Aux Perc OVH", sourceType: "DX1", input: 3 },
    { id: "12", instrument: "Bass", sourceType: "DX2", input: 14 },
    { id: "13", instrument: "Piano L", sourceType: "DX3", input: 3 },
    { id: "14", instrument: "Piano R", sourceType: "DX3", input: 4 },
    { id: "15", instrument: "Acoustic 1", sourceType: "DX4", input: 10 },
    { id: "16", instrument: "EG1 L", sourceType: "DX3", input: 10 },
    { id: "17", instrument: "EG1 R", sourceType: "DX3", input: 10 },
    { id: "18", instrument: "EG2 L", sourceType: "DX3", input: 11 },
    { id: "19", instrument: "EG2 R", sourceType: "DX3", input: 12 },
    { id: "20", instrument: "Tracks Pad L", sourceType: "Dante", input: 1 },
    { id: "21", instrument: "Tracks Pad R", sourceType: "Dante", input: 2 },
    { id: "22", instrument: "Keys L", sourceType: "Dante", input: 3 },
    { id: "23", instrument: "Keys R", sourceType: "Dante", input: 4 },
    { id: "24", instrument: "Tracks Orch L", sourceType: "Dante", input: 5 },
    { id: "25", instrument: "Tracks Orch R", sourceType: "Dante", input: 6 },
    { id: "26", instrument: "Tracks Bass", sourceType: "Dante", input: 7 },
    { id: "27", instrument: "Tracks Perc", sourceType: "Dante", input: 8 },
    { id: "28", instrument: "Click", sourceType: "Dante", input: 9 }
  ]
};

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatDateForTitle(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function nextSunday(fromDate = new Date()) {
  const date = new Date(fromDate);
  const daysUntilSunday = (7 - date.getDay()) % 7 || 7;
  date.setDate(date.getDate() + daysUntilSunday);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

const inputOptions = Array.from({ length: 16 }, (_, i) => i + 1);

export function translatePatch(sourceType, physicalInput) {
  const input = Number(physicalInput);
  if (!sourceType || !input) return { foh: "", broadcast: "" };
  if (sourceType === "Dante") return { foh: `IO Port 1 - ch${54 + input}`, broadcast: `IO Port 1 - ch${92 + input}` };
  if (sourceType === "DX1") return { foh: `DX1/2 - ch${input}`, broadcast: `IO Port 1 - ch${input + 12}` };
  if (sourceType === "DX2") return { foh: `DX1/2 - ch${input + 16}`, broadcast: `IO Port 1 - ch${input + 28}` };
  if (sourceType === "DX3") return { foh: `DX3/4 - ch${input}`, broadcast: `IO Port 1 - ch${input + 44}` };
  if (sourceType === "DX4") return { foh: `DX3/4 - ch${input + 16}`, broadcast: `IO Port 1 - ch${input + 60}` };
  return { foh: "", broadcast: "" };
}

function groupForInstrument(instrument, sourceType) {
  if (sourceType === "Dante") return "Dante / Tracks";
  const match = instrumentGroups.find((group) => group.instruments.includes(instrument));
  if (match?.label === "Dante / Tracks") return "Other";
  return match?.label || "Other";
}

function drumRank(instrument) {
  const index = drumSortOrder.indexOf(instrument);
  return index === -1 ? 999 : index;
}

function wirelessRank(instrument) {
  const index = wirelessInstruments.indexOf(instrument);
  return index === -1 ? 999 : index;
}

function sortRowsForReadability(rows) {
  return [...rows].sort((a, b) => {
    const groupA = groupForInstrument(a.instrument, a.sourceType);
    const groupB = groupForInstrument(b.instrument, b.sourceType);
    const rankA = sortOrder[groupA] || sortOrder.Other;
    const rankB = sortOrder[groupB] || sortOrder.Other;

    if (rankA !== rankB) return rankA - rankB;

    if (groupA === "Drums") {
      const drumRankA = drumRank(a.instrument);
      const drumRankB = drumRank(b.instrument);
      if (drumRankA !== drumRankB) return drumRankA - drumRankB;
      return (a.instrument || "").localeCompare(b.instrument || "");
    }

    if (groupA === "Dante / Tracks") {
      const inputA = Number(a.input || 0);
      const inputB = Number(b.input || 0);
      if (inputA !== inputB) return inputA - inputB;
      return (a.instrument || "").localeCompare(b.instrument || "");
    }

    if (groupA === "Wireless") {
      const wirelessRankA = wirelessRank(a.instrument);
      const wirelessRankB = wirelessRank(b.instrument);
      if (wirelessRankA !== wirelessRankB) return wirelessRankA - wirelessRankB;
      return (a.instrument || "").localeCompare(b.instrument || "");
    }

    return (a.instrument || "").localeCompare(b.instrument || "");
  });
}

function sortSheetsNewestFirst(sheets) {
  return [...sheets].sort((a, b) => {
    const dateCompare = String(b.date || "").localeCompare(String(a.date || ""));
    if (dateCompare !== 0) return dateCompare;
    return String(b.id || "").localeCompare(String(a.id || ""));
  });
}

function getPreviousSheet(sheets, activeSheet) {
  const olderSheets = sheets.filter((sheet) => sheet.id !== activeSheet.id && String(sheet.date || "") < String(activeSheet.date || ""));
  return sortSheetsNewestFirst(olderSheets)[0] || null;
}

function sortForExport(rows) {
  return sortRowsForReadability(rows);
}

function formatPhysicalPatch(row) {
  if (!row.sourceType || !row.input) return "Unpatched";
  return `${row.sourceType} ch${row.input}`;
}

function compareRows(previousRows, currentRows) {
  const previousByInstrument = new Map(previousRows.map((row) => [row.instrument.toLowerCase().trim(), row]));
  return currentRows.map((currentRow) => {
    const previousRow = previousByInstrument.get(currentRow.instrument.toLowerCase().trim());
    if (!previousRow) return { type: "Added", instrument: currentRow.instrument || "Unnamed input", before: "", after: formatPhysicalPatch(currentRow) };
    const before = formatPhysicalPatch(previousRow);
    const after = formatPhysicalPatch(currentRow);
    return before !== after ? { type: "Moved", instrument: currentRow.instrument || "Unnamed input", before, after } : null;
  }).filter(Boolean);
}

function findConflicts(rows) {
  const map = new Map();
  rows.forEach((row) => {
    if (!row.sourceType || !row.input) return;
    const key = `${row.sourceType}-${row.input}`;
    const existing = map.get(key) || [];
    existing.push(row);
    map.set(key, existing);
  });
  return [...map.entries()]
    .filter(([, matches]) => matches.length > 1)
    .map(([key, matches]) => ({ key, input: formatPhysicalPatch(matches[0]), instruments: matches.map((row) => row.instrument || "Unnamed input") }));
}

function getInputAssignment(rows, sourceType, input) {
  return rows.find((row) => row.sourceType === sourceType && Number(row.input) === Number(input));
}

function getStereoMate(instrument) {
  if (!instrument) return null;
  if (instrument.endsWith(" L")) return instrument.replace(/ L$/, " R");
  if (instrument.endsWith(" R")) return instrument.replace(/ R$/, " L");
  return null;
}

function isLeftStereoInstrument(instrument) {
  return instrument?.endsWith(" L") && instrumentOptions.includes(getStereoMate(instrument));
}

function findStereoWarnings(rows) {
  const warnings = [];
  const byInstrument = new Map(rows.map((row) => [row.instrument, row]));

  rows.forEach((row) => {
    if (!isLeftStereoInstrument(row.instrument)) return;
    const rightName = getStereoMate(row.instrument);
    const right = byInstrument.get(rightName);

    if (Number(row.input) % 2 === 0) {
      warnings.push(`${row.instrument} starts on an even input (${formatPhysicalPatch(row)}). Stereo pairs should usually start on an odd input.`);
    }

    if (!right) {
      warnings.push(`${row.instrument} is missing its stereo pair: ${rightName}.`);
      return;
    }

    if (row.sourceType !== right.sourceType || Number(right.input) !== Number(row.input) + 1) {
      warnings.push(`${row.instrument}/${rightName} are not patched as adjacent inputs.`);
    }
  });

  return warnings;
}

function safeLoadSheets() {
  try {
    const saved = localStorage.getItem("waymakerPatchSheets");
    return saved ? JSON.parse(saved).map((sheet) => ({ name: "", ...sheet })) : [starterSheet];
  } catch {
    return [starterSheet];
  }
}

function safeFileName(value) {
  return String(value || "Patch Sheet")
    .replace(/[^a-z0-9\-_ ]/gi, "")
    .trim()
    .replaceAll(" ", "_");
}

const optionalPatchColumns = [
  { field: "fohIp", label: "FOH IP#" },
  { field: "monitorsIp", label: "Monitors IP#" },
  { field: "broadcastIp", label: "Broadcast IP#" },
  { field: "me1Patch", label: "ME1 Patch" }
];

function exportHeaders(showInputNumbers) {
  const headers = ["Instrument", "FOH Patch", "Broadcast Patch"];
  if (showInputNumbers) headers.push(...optionalPatchColumns.map(({ label }) => label));
  return headers;
}

function exportValues(row, showInputNumbers) {
  const patch = translatePatch(row.sourceType, row.input);
  const values = [row.instrument, patch.foh, patch.broadcast];
  if (showInputNumbers) values.push(...optionalPatchColumns.map(({ field }) => row[field] ?? ""));
  return values;
}

function createPatchSheetPdf(sheet, options = {}) {
  const { autoPrint = false, includeWireless = true } = options;
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });

  const pageWidth = 612;
  const pageHeight = 792;
  const margin = { top: 54, right: 36, bottom: 54, left: 36 };
  const titleY = margin.top;
  const subtitleY = titleY + 20;
  const tableTop = margin.top + (sheet.name ? 66 : 48);
  const rowHeight = 20;
  const colWidths = sheet.showInputNumbers ? [110, 86, 92, 48, 66, 76, 62] : [170, 150, 160];
  const tableWidth = colWidths.reduce((sum, width) => sum + width, 0);
  const startX = (pageWidth - tableWidth) / 2;
  const bottomLimit = pageHeight - margin.bottom;

  const sorted = sortForExport(sheet.rows);
  const standardRows = sorted.filter((row) => groupForInstrument(row.instrument, row.sourceType) !== "Dante / Tracks" && groupForInstrument(row.instrument, row.sourceType) !== "Wireless");
  const danteRows = sorted.filter((row) => groupForInstrument(row.instrument, row.sourceType) === "Dante / Tracks");
  const wirelessRows = includeWireless ? sorted.filter((row) => groupForInstrument(row.instrument, row.sourceType) === "Wireless") : [];

  function drawTitle() {
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(sheet.title, pageWidth / 2, titleY, { align: "center" });
    if (sheet.name) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(12);
      doc.text(sheet.name, pageWidth / 2, subtitleY, { align: "center" });
    }
  }

  function drawCell(text, x, y, width, height, fill = false, bold = false) {
    if (fill) {
      doc.setFillColor(217, 217, 217);
      doc.rect(x, y, width, height, "F");
    }
    doc.setDrawColor(0, 0, 0);
    doc.rect(x, y, width, height);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    const fontSize = sheet.showInputNumbers ? 10 : 12;
    const value = String(text || "");
    doc.setFontSize(fontSize);
    const textWidth = doc.getTextWidth(value);
    if (textWidth > width - 16) doc.setFontSize(fontSize * (width - 16) / textWidth);
    doc.text(value, x + 8, y + 14);
  }

  function drawCells(values, y, header = false) {
    let x = startX;
    values.forEach((value, index) => {
      drawCell(value, x, y, colWidths[index], rowHeight, header);
      x += colWidths[index];
    });
    return y + rowHeight;
  }

  function drawHeader(y) {
    return drawCells(exportHeaders(sheet.showInputNumbers), y, true);
  }

  function ensureSpace(y, neededRows = 1) {
    if (y + rowHeight * neededRows <= bottomLimit) return y;
    doc.addPage();
    drawTitle();
    return drawHeader(tableTop);
  }

  function drawRow(row, y) {
    return drawCells(exportValues(row, sheet.showInputNumbers), y);
  }

  function drawSection(label, rows, y) {
    if (rows.length === 0) return y;
    y = ensureSpace(y, 2);
    drawCell(label, startX, y, tableWidth, rowHeight, true, true);
    y += rowHeight;
    rows.forEach((row) => {
      y = ensureSpace(y);
      y = drawRow(row, y);
    });
    return y;
  }

  drawTitle();
  let y = drawHeader(tableTop);

  standardRows.forEach((row) => {
    y = ensureSpace(y);
    y = drawRow(row, y);
  });

  y = drawSection("DANTE", danteRows, y);
  y = drawSection("WIRELESS", wirelessRows, y);

  if (autoPrint) doc.autoPrint();
  return doc;
}

function savePatchSheetPdf(sheet, options = {}) {
  createPatchSheetPdf(sheet, options).save(`${safeFileName(`${sheet.title} ${sheet.name || ""}`)}.pdf`);
}

async function printPatchSheetPdf(sheet, options = {}) {
  const doc = createPatchSheetPdf(sheet, options);
  const pdfBase64 = doc.output("datauristring").split(",")[1];
  try {
    await invoke("print_pdf", { pdfBase64, filename: safeFileName(sheet.title) });
  } catch (error) {
    console.error(error);
    doc.save(`${safeFileName(sheet.title)}_Print.pdf`);
    alert("The app could not open Preview's print dialog automatically. I saved a print-ready PDF instead.");
  }
}

const customInstrumentOption = "__custom__";

function blankNewInput() {
  return { instrument: "", customInstrumentName: "", sourceType: "DX1", input: 1, addStereoMate: false };
}

export default function App() {
  const [sheets, setSheets] = useState(safeLoadSheets);
  const [activeSheetId, setActiveSheetId] = useState(() => localStorage.getItem("activePatchSheetId") || "sheet-1");
  const [isExportView, setIsExportView] = useState(false);
  const [isAddPopoverOpen, setIsAddPopoverOpen] = useState(false);
  const [duplicateDate, setDuplicateDate] = useState(null);
  const [newInput, setNewInput] = useState(blankNewInput);
  const [lastAddedInput, setLastAddedInput] = useState(null);
  const [hideWireless, setHideWireless] = useState(() => localStorage.getItem("hideWirelessMics") === "true");

  useEffect(() => {
    localStorage.setItem("waymakerPatchSheets", JSON.stringify(sheets));
    localStorage.setItem("activePatchSheetId", activeSheetId);
  }, [sheets, activeSheetId]);

  useEffect(() => {
    localStorage.setItem("hideWirelessMics", String(hideWireless));
  }, [hideWireless]);

  const activeSheet = sheets.find((sheet) => sheet.id === activeSheetId) || sheets[0];
  const isFinal = activeSheet.status === "final";
  const archivedSheets = useMemo(() => sortSheetsNewestFirst(sheets), [sheets]);
  const previousSheet = useMemo(() => getPreviousSheet(sheets, activeSheet), [sheets, activeSheet]);
  const changes = useMemo(() => previousSheet ? compareRows(previousSheet.rows, activeSheet.rows) : [], [previousSheet, activeSheet]);
  const conflicts = useMemo(() => findConflicts(activeSheet.rows), [activeSheet.rows]);
  const stereoWarnings = useMemo(() => findStereoWarnings(activeSheet.rows), [activeSheet.rows]);
  const visibleRows = useMemo(() => hideWireless ? activeSheet.rows.filter((row) => groupForInstrument(row.instrument, row.sourceType) !== "Wireless") : activeSheet.rows, [activeSheet.rows, hideWireless]);
  const popupConflict = getInputAssignment(activeSheet.rows, newInput.sourceType, newInput.input);

  function updateActiveSheet(updater) {
    setSheets((current) => current.map((sheet) => sheet.id === activeSheet.id && sheet.status !== "final" ? updater(sheet) : sheet));
  }

  function changeStatus(status) {
    setIsAddPopoverOpen(false);
    setSheets((current) => current.map((sheet) => sheet.id === activeSheet.id ? { ...sheet, status } : sheet));
  }

  function updateRow(rowId, field, value, { autoRoute = true } = {}) {
    updateActiveSheet((sheet) => ({
      ...sheet,
      rows: sheet.rows.map((row) => {
        if (row.id !== rowId) return row;
        const updated = { ...row, [field]: value };
        if (field === "sourceType") updated.input = 1;
        if (field === "instrument" && autoRoute && danteInstruments.includes(value)) updated.sourceType = "Dante";
        return updated;
      })
    }));
  }

  function openAddInputPopover() {
    setDuplicateDate(null);
    setNewInput(blankNewInput());
    setLastAddedInput(null);
    setIsAddPopoverOpen((current) => !current);
  }

  const isCustomInstrument = newInput.instrument === customInstrumentOption;
  const newInstrumentName = isCustomInstrument ? newInput.customInstrumentName.trim() : newInput.instrument;

  function addInput({ keepOpen = false } = {}) {
    if (!newInstrumentName) return;
    const rowsToAdd = [{ id: createId(), instrument: newInstrumentName, sourceType: newInput.sourceType, input: Number(newInput.input) }];
    const mate = getStereoMate(newInput.instrument);
    if (!isCustomInstrument && newInput.addStereoMate && mate) {
      rowsToAdd.push({ id: createId(), instrument: mate, sourceType: newInput.sourceType, input: Number(newInput.input) + 1 });
    }
    updateActiveSheet((sheet) => ({ ...sheet, rows: [...sheet.rows, ...rowsToAdd] }));
    setLastAddedInput({ instrument: newInstrumentName, sourceType: newInput.sourceType, input: Number(newInput.input) });
    if (!keepOpen) {
      setIsAddPopoverOpen(false);
      setNewInput(blankNewInput());
    }
  }

  function deleteRow(rowId) {
    updateActiveSheet((sheet) => ({ ...sheet, rows: sheet.rows.filter((row) => row.id !== rowId) }));
  }

  function duplicateSheet(event) {
    event.preventDefault();
    const date = duplicateDate;
    if (!date) return;
    const newSheet = {
      id: createId(),
      title: `Patch Sheet - ${formatDateForTitle(date)}`,
      date,
      status: "draft",
      showInputNumbers: Boolean(activeSheet.showInputNumbers),
      name: activeSheet.name || "",
      rows: activeSheet.rows.map((row) => ({ ...row, id: createId() }))
    };
    setSheets((current) => [...current, newSheet]);
    setActiveSheetId(newSheet.id);
    setDuplicateDate(null);
  }

  function updateSheetDate(date) {
    updateActiveSheet((sheet) => ({ ...sheet, date, title: `Patch Sheet - ${formatDateForTitle(date)}` }));
  }

  function sortActiveSheet() {
    updateActiveSheet((sheet) => ({ ...sheet, rows: sortRowsForReadability(sheet.rows) }));
  }

  function exportPdf() {
    setDuplicateDate(null);
    setIsAddPopoverOpen(false);
    setIsExportView(true);
  }

  const modalStereoMate = getStereoMate(newInput.instrument);
  const canAddStereoMate = isLeftStereoInstrument(newInput.instrument) && Number(newInput.input) < inputOptions.length;
  const includeWirelessInExport = !hideWireless;

  if (isExportView) {
    const sorted = sortForExport(activeSheet.rows);
    const standardRows = sorted.filter((row) => groupForInstrument(row.instrument, row.sourceType) !== "Dante / Tracks" && groupForInstrument(row.instrument, row.sourceType) !== "Wireless");
    const danteRows = sorted.filter((row) => groupForInstrument(row.instrument, row.sourceType) === "Dante / Tracks");
    const wirelessRows = includeWirelessInExport ? sorted.filter((row) => groupForInstrument(row.instrument, row.sourceType) === "Wireless") : [];

    const headers = exportHeaders(activeSheet.showInputNumbers);
    function ExportRow({ row }) {
      return <tr>{exportValues(row, activeSheet.showInputNumbers).map((value, index) => <td key={headers[index]}>{value}</td>)}</tr>;
    }

    return (
      <div className="exportScreen">
        <div className="exportActions">
          <button onClick={() => setIsExportView(false)}>Back to Editor</button>
          <button className="primary" onClick={() => savePatchSheetPdf(activeSheet, { includeWireless: includeWirelessInExport })}>Save PDF</button>
          <button onClick={() => printPatchSheetPdf(activeSheet, { includeWireless: includeWirelessInExport })}>Print PDF</button>
        </div>
        <div className="exportPage">
          <h1>{activeSheet.title}</h1>
          {activeSheet.name && <p className="exportSubtitle">{activeSheet.name}</p>}
          <table className="exportTable">
            <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
            <tbody>
              {standardRows.map((row) => <ExportRow key={row.id} row={row} />)}
              {danteRows.length > 0 && <><tr className="sectionRow"><td colSpan={headers.length}>DANTE</td></tr>{danteRows.map((row) => <ExportRow key={row.id} row={row} />)}</>}
              {wirelessRows.length > 0 && <><tr className="sectionRow"><td colSpan={headers.length}>WIRELESS</td></tr>{wirelessRows.map((row) => <ExportRow key={row.id} row={row} />)}</>}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <div><div className="eyebrow">Waymaker AVL</div><h1>Patch Sheet App</h1></div>
        <div className="actions">
          <div className="addInputAnchor">
            <button className="primary" onClick={() => {
              setIsAddPopoverOpen(false);
              setDuplicateDate(nextSunday());
            }}>Duplicate This Sheet</button>
            {duplicateDate !== null && (
              <form className="addInputPopover" onSubmit={duplicateSheet}>
                <h2>Duplicate This Sheet</h2>
                <label>New sheet date <input autoFocus required type="date" value={duplicateDate} onChange={(e) => setDuplicateDate(e.target.value)} /></label>
                <div className="modalActions">
                  <button type="button" onClick={() => setDuplicateDate(null)}>Cancel</button>
                  <button className="primary" type="submit">Create Draft</button>
                </div>
              </form>
            )}
          </div>
          <div className="addInputAnchor">
            <button disabled={isFinal} onClick={openAddInputPopover}>Add Input</button>
            {isAddPopoverOpen && (
              <div className="addInputPopover">
                <h2>Add Input</h2>
                <div className="modalGrid">
                  <label><span>Instrument</span><select value={newInput.instrument} onChange={(e) => { const instrument = e.target.value; setNewInput((current) => ({ ...current, instrument, sourceType: danteInstruments.includes(instrument) ? "Dante" : current.sourceType, addStereoMate: isLeftStereoInstrument(instrument) ? current.addStereoMate : false })); }}><option value="">Select Instrument</option><option value={customInstrumentOption}>Custom instrument…</option>{instrumentGroups.map((group) => <optgroup key={group.label} label={group.label}>{group.instruments.map((instrument) => <option key={instrument} value={instrument}>{instrument}</option>)}</optgroup>)}</select></label>
                  {isCustomInstrument && (
                    <label><span>Instrument name</span><input
                      autoFocus
                      value={newInput.customInstrumentName}
                      onChange={(event) => {
                        const customInstrumentName = event.target.value;
                        setNewInput((current) => ({ ...current, customInstrumentName }));
                      }}
                    /></label>
                  )}
                  <label><span>Source</span><select className={popupConflict ? "inputConflict" : ""} value={newInput.sourceType} onChange={(e) => setNewInput((current) => ({ ...current, sourceType: e.target.value, input: 1 }))}>{sourceTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
                  <label><span>Channel</span><select className={popupConflict ? "inputConflict" : ""} value={newInput.input} onChange={(e) => setNewInput((current) => ({ ...current, input: Number(e.target.value) }))}>{inputOptions.map((input) => <option key={input} value={input}>ch{input}</option>)}</select></label>
                </div>
                {popupConflict && <p className="modalConflict">Already assigned to {popupConflict.instrument || "Unnamed input"} on {formatPhysicalPatch(popupConflict)}.</p>}
                {lastAddedInput && <p className="lastAdded">Last added: {lastAddedInput.instrument} on {lastAddedInput.sourceType} ch{lastAddedInput.input}</p>}
                {canAddStereoMate && <label className="checkboxRow"><input type="checkbox" checked={newInput.addStereoMate} onChange={(e) => setNewInput((current) => ({ ...current, addStereoMate: e.target.checked }))} /> Add stereo mate: {modalStereoMate} on ch{Number(newInput.input) + 1}</label>}
                {canAddStereoMate && Number(newInput.input) % 2 === 0 && <p className="modalWarning">This stereo pair starts on an even input. Consider starting on an odd channel.</p>}
                <div className="modalActions"><button onClick={() => setIsAddPopoverOpen(false)}>Cancel</button><button disabled={!newInstrumentName} onClick={() => addInput({ keepOpen: true })}>Add Another</button><button className="primary" disabled={!newInstrumentName} onClick={() => addInput()}>Add Input</button></div>
              </div>
            )}
          </div>
          <button disabled={isFinal} onClick={sortActiveSheet}>Sort Sheet</button>
          <button onClick={() => setHideWireless((current) => !current)}>{hideWireless ? "Show Wireless" : "Hide Wireless"}</button>
          <button onClick={exportPdf}>Export PDF</button>
        </div>
      </header>

      <div className="layout">
        <aside className="archive"><h2>Archive</h2>{archivedSheets.map((sheet) => <button key={sheet.id} className={sheet.id === activeSheet.id ? "active" : ""} onClick={() => { setDuplicateDate(null); setIsAddPopoverOpen(false); setActiveSheetId(sheet.id); }}><strong>{sheet.title}</strong>{sheet.name && <em>{sheet.name}</em>}<span>{sheet.date}</span></button>)}</aside>

        <main>
          {conflicts.length > 0 && <section className="warning"><strong>Patch conflicts found:</strong>{conflicts.map((conflict) => <div key={conflict.key}>{conflict.input}: {conflict.instruments.join(", ")}</div>)}</section>}
          {stereoWarnings.length > 0 && <section className="warning"><strong>Stereo pair alerts:</strong>{stereoWarnings.map((warning) => <div key={warning}>{warning}</div>)}</section>}

          <section className="card">
            <input disabled={isFinal} className="titleInput" value={activeSheet.title} onChange={(e) => updateActiveSheet((sheet) => ({ ...sheet, title: e.target.value }))} />
            <div className="sheetMetaGrid">
              <label><span>Status</span><select value={isFinal ? "final" : "draft"} onChange={(e) => changeStatus(e.target.value)}>
                <option value="draft">Draft</option>
                <option value="final">Final (locked)</option>
              </select></label>
              <label><span>Date</span><input disabled={isFinal} className="dateInput" type="date" value={activeSheet.date} onChange={(e) => updateSheetDate(e.target.value)} /></label>
              <label><span>Sheet Name</span><input disabled={isFinal} value={activeSheet.name || ""} placeholder="Optional name, e.g. Baptism Sunday" onChange={(e) => updateActiveSheet((sheet) => ({ ...sheet, name: e.target.value }))} /></label>
            </div>
            <label className="checkboxRow">
              <input type="checkbox" disabled={isFinal} checked={Boolean(activeSheet.showInputNumbers)} onChange={(event) => {
                const showInputNumbers = event.target.checked;
                updateActiveSheet((sheet) => ({ ...sheet, showInputNumbers }));
              }} />
              Show console IP numbers and ME1 Patch
            </label>
            <div className="tableWrap"><table><thead><tr><th>Instrument</th><th>Source</th><th>Physical Input</th><th>FOH Patch</th><th>Broadcast Patch</th>{activeSheet.showInputNumbers && optionalPatchColumns.map(({ field, label }) => <th key={field}>{label}</th>)}<th></th></tr></thead><tbody>
              {visibleRows.map((row) => {
                const translated = translatePatch(row.sourceType, row.input);
                const hasConflict = conflicts.some((conflict) => conflict.input === formatPhysicalPatch(row));
                return <tr key={row.id} className={hasConflict ? "conflictRow" : ""}>
                  <td>
                    {row.instrument && !instrumentOptions.includes(row.instrument) ? (
                      <input aria-label="Instrument name" key={row.instrument} defaultValue={row.instrument} disabled={isFinal}
                        onBlur={(event) => {
                          const instrument = event.target.value.trim() || row.instrument;
                          event.target.value = instrument;
                          updateRow(row.id, "instrument", instrument, { autoRoute: false });
                        }} />
                    ) : (
                      <select disabled={isFinal} value={row.instrument} onChange={(e) => updateRow(row.id, "instrument", e.target.value)}><option value="">Select Instrument</option>{instrumentGroups.map((group) => <optgroup key={group.label} label={group.label}>{group.instruments.map((instrument) => <option key={instrument} value={instrument}>{instrument}</option>)}</optgroup>)}</select>
                    )}
                  </td>
                  <td><select disabled={isFinal} value={row.sourceType} onChange={(e) => updateRow(row.id, "sourceType", e.target.value)}>{sourceTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></td>
                  <td><select disabled={isFinal} value={row.input} onChange={(e) => updateRow(row.id, "input", Number(e.target.value))}>{inputOptions.map((input) => <option key={input} value={input}>ch{input}</option>)}</select></td>
                  <td className="patch">{translated.foh}</td><td className="patch">{translated.broadcast}</td>
                  {activeSheet.showInputNumbers && optionalPatchColumns.map(({ field, label }) => (
                    <td key={field}>
                      <input aria-label={label + " for " + row.instrument} style={{ width: "6ch" }} type="text" inputMode="numeric" disabled={isFinal}
                        value={row[field] ?? ""} onChange={(event) => {
                          const value = event.target.value;
                          if (/^(?:[1-9]\d*)?$/.test(value)) updateRow(row.id, field, value);
                        }} />
                    </td>
                  ))}
                  <td><button disabled={isFinal} onClick={() => deleteRow(row.id)}>Delete</button></td>
                </tr>
              })}
            </tbody></table></div>
          </section>

          <section className="card"><h2>Change Review</h2>{!previousSheet && <p className="muted">No previous sheet selected for comparison yet.</p>}{previousSheet && changes.length === 0 && <p className="muted">No patch changes from the previous archived sheet.</p>}{changes.length > 0 && <table><thead><tr><th>Type</th><th>Instrument</th><th>Previous</th><th>Current</th></tr></thead><tbody>{changes.map((change, index) => <tr key={`${change.instrument}-${index}`}><td className="patch">{change.type}</td><td>{change.instrument}</td><td className="muted">{change.before}</td><td>{change.after}</td></tr>)}</tbody></table>}</section>
        </main>
      </div>
    </div>
  );
}
