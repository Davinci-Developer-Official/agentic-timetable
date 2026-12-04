const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");

const {
  parseCellValue,
  parseRows,
  parseWorkbook,
  parseWorkbookBuffer,
  parsePdfBuffer
} = require("../lib/parser");
const { TimetableStore } = require("../lib/store");
const { TimetableAgent } = require("../lib/agent");
const { getRuntime } = require("../lib/runtime");

const ROOT_DIR = path.join(__dirname, "..");
const SAMPLE_EXCEL = path.join(
  ROOT_DIR,
  "src",
  "1759071164828-RUIRU CAMPUS DRAFT SEPTEMBER - DECEMBER 2025 TEACHING TIMETABLE (1).xlsx"
);

test("parseCellValue extracts lecturer, unitCode, unitName, venue, and mode", () => {
  const inPerson = parseCellValue("SAMUEL MBUGUA\r\nBAC 111 financial accounting 1\r\nL209");
  assert.equal(inPerson.lecturer, "SAMUEL MBUGUA");
  assert.equal(inPerson.unitCode, "BAC 111");
  assert.equal(inPerson.unitName, "financial accounting 1");
  assert.equal(inPerson.venue, "L209");
  assert.equal(inPerson.mode, "in-person");

  const online = parseCellValue("FLORA MWANJA\r\nBCU 111 Communication Skills\r\nONLINE");
  assert.equal(online.lecturer, "FLORA MWANJA");
  assert.equal(online.unitCode, "BCU 111");
  assert.equal(online.venue, "ONLINE");
  assert.equal(online.mode, "online");

  const selfPaced = parseCellValue("BCU 113 Health and Wellness\r\nManagement SELF PACED LEARNING");
  assert.equal(selfPaced.lecturer, "");
  assert.equal(selfPaced.unitCode, "BCU 113");
  assert.equal(selfPaced.unitName, "Health and Wellness Management");
  assert.equal(selfPaced.mode, "self-paced");
});

test("parseRows omits trailing empty columns", () => {
  const rows = [
    ["BBAM Y1S1", "", "", ""],
    ["", "0800-1100", "1100-1400", ""],
    ["Monday", "SAMUEL MBUGUA BAC 111 Accounting L209", "", ""]
  ];
  const parsed = parseRows(rows);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].program, "BBAM");
  assert.equal(parsed[0].year, "Y1");
  assert.equal(parsed[0].semester, "S1");
  assert.equal(parsed[0].timetable[0].slots.length, 2);
});

test("parseWorkbook and parseWorkbookBuffer parse the real Excel timetable", () => {
  assert.ok(fs.existsSync(SAMPLE_EXCEL), "Sample Excel file must exist");
  const fromPath = parseWorkbook(SAMPLE_EXCEL);
  const fromBuffer = parseWorkbookBuffer(fs.readFileSync(SAMPLE_EXCEL));
  assert.ok(fromPath.length > 50, `Expected >50 courses, got ${fromPath.length}`);
  assert.equal(fromBuffer.length, fromPath.length);
  const bbam = fromBuffer.find((c) => c.course === "BBAM Y1S1");
  assert.ok(bbam, "Expected BBAM Y1S1 in parsed workbook");
  assert.ok(bbam.timetable.length >= 5);
});

test("TimetableStore search, free rooms, clash detection, and ICS export", () => {
  const store = new TimetableStore(path.join(ROOT_DIR, "structured.json"));
  assert.ok(store.courses.length > 100);

  const bbamSlots = store.getCourseSlots("BBAM Y1S1");
  assert.ok(bbamSlots.length > 0);
  assert.ok(bbamSlots.some((s) => s.unitCode === "BAC 111"));

  const mbugua = store.searchSlots({ lecturer: "SAMUEL MBUGUA" });
  assert.ok(mbugua.length > 0);

  const freeTue = store.findFreeVenues({ day: "Tuesday", time: "0800-1100" });
  assert.equal(freeTue.length, 1);
  assert.ok(!freeTue[0].freeVenues.includes("L209"), "L209 is occupied on Tuesday 0800-1100");
  assert.ok(!freeTue[0].freeVenues.includes("ONLINE"), "ONLINE must not be listed as a physical room");

  const clashRes = store.detectClashes([
    { day: "Monday", time: "0800-1100", unitCode: "BAC 111", venue: "L209", value: "BAC 111" },
    { day: "Monday", time: "0800-1100", unitCode: "BEC 111", venue: "A401", value: "BEC 111" }
  ]);
  assert.equal(clashRes.clashCount, 1);

  const noClash = store.detectClashes([
    { day: "Monday", time: "0800-1100", unitCode: "BAC 111", venue: "L209", value: "BAC 111" },
    { day: "Tuesday", time: "0800-1100", unitCode: "BEC 111", venue: "A401", value: "BEC 111" }
  ]);
  assert.equal(noClash.clashCount, 0);

  const ics = store.buildIcsCalendar(bbamSlots.slice(0, 2), "BBAM Y1S1");
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("BEGIN:VEVENT"));
  assert.ok(ics.includes("RRULE:FREQ=WEEKLY"));
});

test("TimetableAgent handles natural-language queries with tool traces", async () => {
  const store = new TimetableStore(path.join(ROOT_DIR, "structured.json"));
  const agent = new TimetableAgent(store);

  const courseRes = await agent.chat({ message: "Show BBAM Y1S1 timetable" });
  assert.equal(courseRes.steps[0].tool, "get_course_timetable");
  assert.ok(courseRes.slots.length > 0);

  const roomRes = await agent.chat({ message: "Find free rooms on Tuesday 0800-1100" });
  assert.equal(roomRes.steps[0].tool, "find_free_rooms");
  assert.ok(roomRes.reply.includes("Tuesday 0800-1100"));

  const lecRes = await agent.chat({ message: "Show classes taught by Samuel Mbugua" });
  assert.equal(lecRes.steps[0].tool, "search_classes");
  assert.ok(lecRes.slots.length > 0);
});

function buildMinimalPdfBuffer(entries) {
  const escapePdfText = (str) =>
    String(str).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = [
    "BT",
    "/F1 10 Tf",
    ...entries.map(([x, y, text]) => `1 0 0 1 ${x} ${y} Tm (${escapePdfText(text)}) Tj`),
    "ET"
  ].join("\n");

  const objs = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${Buffer.byteLength(stream)} >> stream\n${stream}\nendstream endobj`
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${obj}\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}

test("parsePdfBuffer extracts grid timetable PDFs and updates TimetableStore", async () => {
  const pdfBuf = buildMinimalPdfBuffer([
    [40, 740, "BSCIT Y2S1"],
    [140, 710, "0800-1100"],
    [320, 710, "1100-1400"],
    [40, 680, "Monday"],
    [140, 680, "SAMUEL MBUGUA"],
    [140, 668, "BAC 111 Financial Accounting L209"],
    [320, 680, "FLORA MWANJA BCU 111 Communication Skills ONLINE"],
    [40, 630, "Tuesday"],
    [320, 630, "DR JANE DOE BCT 211 Data Structures LAB 2"]
  ]);

  const parsed = await parsePdfBuffer(pdfBuf, { filename: "zetech.pdf" });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].course, "BSCIT Y2S1");
  assert.equal(parsed[0].timetable.length, 2);

  const mondaySlots = parsed[0].timetable[0].slots.filter((s) => s.value);
  assert.equal(mondaySlots.length, 2);
  assert.equal(mondaySlots[0].time, "0800-1100");
  assert.equal(mondaySlots[0].unitCode, "BAC 111");
  assert.equal(mondaySlots[0].venue, "L209");
  assert.equal(mondaySlots[1].mode, "online");

  const tmpPersist = path.join(os.tmpdir(), `agentic-tt-pdf-${Date.now()}.json`);
  try {
    const rt = getRuntime({
      fresh: true,
      isVercel: true,
      dataFile: path.join(ROOT_DIR, "structured.json"),
      persistFile: tmpPersist
    });
    const uploaded = await rt.store.replaceFromPdfBuffer(pdfBuf, "zetech.pdf");
    assert.equal(uploaded.length, 1);
    assert.ok(fs.existsSync(tmpPersist));
  } finally {
    if (fs.existsSync(tmpPersist)) fs.rmSync(tmpPersist, { force: true });
  }
});

test("parsePdfBuffer falls back to line-based timetable PDFs", async () => {
  const pdfBuf = buildMinimalPdfBuffer([
    [40, 740, "BBIT Y1S1"],
    [40, 700, "Wednesday 0800-1100 SAMUEL MBUGUA BIT 111 Intro to IT L102"],
    [40, 680, "Friday 14:00-17:00 MARY WAMBUI BCU 112 Ethics ONLINE"]
  ]);

  const parsed = await parsePdfBuffer(pdfBuf, { filename: "bbit.pdf" });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].course, "BBIT Y1S1");
  const allSlots = parsed[0].timetable.flatMap((d) => d.slots);
  assert.equal(allSlots.length, 2);
  assert.equal(allSlots[0].unitCode, "BIT 111");
  assert.equal(allSlots[0].venue, "L102");
  assert.equal(allSlots[1].time, "1400-1700");
  assert.equal(allSlots[1].mode, "online");
});

test("getRuntime supports Vercel tmp persistence from in-memory workbook buffer", () => {
  const tmpPersist = path.join(os.tmpdir(), `agentic-tt-next-${Date.now()}.json`);
  try {
    const rt = getRuntime({
      fresh: true,
      isVercel: true,
      dataFile: path.join(ROOT_DIR, "structured.json"),
      persistFile: tmpPersist
    });
    assert.equal(rt.isVercel, true);
    assert.ok(rt.store.courses.length > 100);

    const courses = rt.store.replaceFromWorkbookBuffer(
      fs.readFileSync(SAMPLE_EXCEL),
      "uploaded.xlsx"
    );
    assert.ok(courses.length > 50);
    assert.ok(fs.existsSync(tmpPersist));
  } finally {
    if (fs.existsSync(tmpPersist)) fs.rmSync(tmpPersist, { force: true });
  }
});
