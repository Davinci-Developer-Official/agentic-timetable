const xlsx = require("xlsx");

const DAY_MAP = {
  MON: "Monday",
  MONDAY: "Monday",
  TUE: "Tuesday",
  TUES: "Tuesday",
  TUESDAY: "Tuesday",
  WED: "Wednesday",
  WEDNESDAY: "Wednesday",
  THU: "Thursday",
  THUR: "Thursday",
  THURS: "Thursday",
  THURSDAY: "Thursday",
  FRI: "Friday",
  FRIDAY: "Friday",
  SAT: "Saturday",
  SATURDAY: "Saturday",
  SUN: "Sunday",
  SUNDAY: "Sunday"
};

const DAY_REGEX = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i;
const FLEX_DAY_REGEX = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tues?|Wed|Thurs?|Fri|Sat|Sun)\b/i;
const COURSE_HEADER_REGEX = /\bY\d+\s*S\d+\b/i;
const YEAR_SEM_REGEX = /\bYEAR\s*(\d+)\s*(?:SEMESTER|SEM)\s*(\d+)\b/i;
const UNIT_CODE_REGEX = /\b([A-Z]{2,6}\s*-?\s*\d{3,4}[A-Z]?)\b/;
const PAGE_NOISE_REGEX = /^(?:page\s+\d+(?:\s+of\s+\d+)?|\d+\s*\/\s*\d+)$/i;

/**
 * Clean raw spreadsheet text while preserving meaningful word boundaries.
 */
function cleanText(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/[\u00A0\u200B\u202F]/g, " ")
    .replace(/\r?\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse a course title such as "BBAM Y3S1 ACCOUNTING" or "BSE Y1S1 GROUP 2".
 */
function parseCourseMeta(courseName) {
  const cleaned = cleanText(courseName).toUpperCase();
  const match = cleaned.match(/^(.+?)\s+Y(\d+)\s*S(\d+)(?:\s+(.*))?$/i);
  if (!match) {
    return {
      program: cleaned.split(/\s+/)[0] || cleaned,
      year: null,
      semester: null,
      specialization: ""
    };
  }
  return {
    program: match[1].trim(),
    year: `Y${match[2]}`,
    semester: `S${match[3]}`,
    specialization: (match[4] || "").trim()
  };
}

/**
 * Extract structured fields (lecturer, unitCode, unitName, venue, mode)
 * from a raw timetable cell string.
 */
function parseCellValue(rawValue) {
  const raw = rawValue === null || rawValue === undefined ? "" : String(rawValue);
  const cleaned = cleanText(raw);
  if (!cleaned) {
    return {
      value: "",
      lecturer: "",
      unitCode: "",
      unitName: "",
      venue: "",
      mode: "in-person"
    };
  }

  let working = cleaned;
  let venue = "";
  let mode = "in-person";

  // Detect delivery mode or venue at the end of the cell
  const specialVenuePatterns = [
    /\b(SELF[\s-]+PACED(?:\s+LEARNING)?)\b$/i,
    /\b(ONLINE(?:\s+CLASS)?)\b$/i,
    /\b(VIRTUAL(?:\s+CLASS)?)\b$/i,
    /\b(BLENDED)\b$/i
  ];

  for (const pattern of specialVenuePatterns) {
    const m = working.match(pattern);
    if (m) {
      venue = m[1].toUpperCase();
      working = working.slice(0, m.index).trim();
      if (/ONLINE|VIRTUAL/i.test(venue)) mode = "online";
      else if (/SELF/i.test(venue)) mode = "self-paced";
      break;
    }
  }

  if (!venue) {
    // Match physical room/lab codes such as L209, L211B, A401, L005, LAB 2, ICT LAB 1, AUDITORIUM
    const roomMatch = working.match(
      /\b((?:ICT\s+)?LAB\s*\d*[A-Z]?|AUDITORIUM|HALL\s*\d*[A-Z]?|[A-Z]{1,3}\s?\d{2,4}[A-Z]?)$/i
    );
    if (roomMatch) {
      venue = roomMatch[1].toUpperCase().replace(/\s+/g, " ").trim();
      working = working.slice(0, roomMatch.index).trim();
    }
  }

  let lecturer = "";
  let unitCode = "";
  let unitName = working;

  const unitMatch = working.match(UNIT_CODE_REGEX);
  if (unitMatch) {
    unitCode = unitMatch[1].replace(/\s+/g, " ").trim().toUpperCase();
    lecturer = working.slice(0, unitMatch.index).trim();
    unitName = working.slice(unitMatch.index + unitMatch[0].length).trim();
  }

  return {
    value: cleaned,
    lecturer,
    unitCode,
    unitName: unitName || cleaned,
    venue,
    mode
  };
}

/**
 * Parse a 2D array of spreadsheet rows into clean course timetable objects,
 * omitting trailing empty columns.
 */
function parseRows(rows) {
  const courses = [];
  let currentCourse = null;
  let currentTimes = [];

  for (let i = 0; i < rows.length; i++) {
    const row = Array.isArray(rows[i]) ? rows[i] : [];
    const firstCell = cleanText(row[0]);

    if (firstCell && COURSE_HEADER_REGEX.test(firstCell)) {
      currentCourse = {
        course: firstCell,
        ...parseCourseMeta(firstCell),
        timetable: []
      };
      courses.push(currentCourse);

      // Look ahead for the nearest non-empty time header row
      currentTimes = [];
      for (let k = i + 1; k < Math.min(i + 4, rows.length); k++) {
        const candidate = Array.isArray(rows[k]) ? rows[k] : [];
        const hasTimes = candidate.slice(1).some((c) => cleanText(c) !== "");
        if (hasTimes && !DAY_REGEX.test(cleanText(candidate[0]))) {
          currentTimes = candidate.map((c) => cleanText(c));
          break;
        }
      }
      continue;
    }

    if (firstCell && DAY_REGEX.test(firstCell) && currentCourse) {
      const dayName = firstCell.match(DAY_REGEX)[1];
      const normalizedDay =
        dayName.charAt(0).toUpperCase() + dayName.slice(1).toLowerCase();

      const slots = [];
      const maxCols = Math.max(row.length, currentTimes.length);
      for (let j = 1; j < maxCols; j++) {
        const time = currentTimes[j] || "";
        const rawVal = row[j];
        const parsed = parseCellValue(rawVal);

        // Skip completely empty trailing cells without time headers or values
        if (!time && !parsed.value) continue;

        slots.push({
          time,
          ...parsed
        });
      }

      currentCourse.timetable.push({
        day: normalizedDay,
        slots
      });
    }
  }

  return courses;
}

function parseLoadedWorkbook(wb) {
  const allCourses = [];
  const seen = new Map();

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    const parsed = parseRows(rows);
    for (const course of parsed) {
      const key = course.course.toUpperCase();
      if (!seen.has(key)) {
        seen.set(key, course);
        allCourses.push(course);
      } else {
        // Merge any additional days if the same course appears across sheets
        const existing = seen.get(key);
        existing.timetable.push(...course.timetable);
      }
    }
  }

  return allCourses;
}

/**
 * Parse an Excel (.xlsx / .xls) file across all sheets and return structured courses.
 */
function parseWorkbook(filePath) {
  return parseLoadedWorkbook(xlsx.readFile(filePath));
}

/**
 * Parse an in-memory Excel buffer across all sheets and return structured courses.
 */
function parseWorkbookBuffer(buffer) {
  return parseLoadedWorkbook(xlsx.read(buffer, { type: "buffer" }));
}

/**
 * Parse a time window token like "0800-1100", "8:00 - 11:00", or "2:00-5:00 PM"
 * into normalized "HHMM-HHMM". Returns null if unlikely to be a clock range.
 */
function normalizePdfTimeRange(raw) {
  const m = cleanText(raw).match(
    /^(\d{1,2})([:.])?(\d{2})\s*[-–—]\s*(\d{1,2})([:.])?(\d{2})(?:\s*(AM|PM))?$/i
  );
  if (!m) return null;

  let h1 = Number(m[1]);
  const sep1 = m[2];
  const min1 = Number(m[3]);
  let h2 = Number(m[4]);
  const sep2 = m[5];
  const min2 = Number(m[6]);
  const meridiem = (m[7] || "").toUpperCase();

  if (min1 > 59 || min2 > 59) return null;
  if (meridiem === "PM") {
    if (h1 < 12) h1 += 12;
    if (h2 < 12) h2 += 12;
  } else if (meridiem === "AM" && h1 === 12) {
    h1 = 0;
  }

  if (h1 < 6 || h1 > 22 || h2 < 6 || h2 > 23) return null;
  const hasExplicitSeparator = Boolean(sep1 || sep2 || meridiem);
  if (!hasExplicitSeparator && min1 % 5 !== 0 && min2 % 5 !== 0) return null;
  if (h2 < h1 || (h2 === h1 && min2 <= min1)) {
    if (h2 >= 1 && h2 <= 8 && !meridiem) {
      h2 += 12;
    } else {
      return null;
    }
  }

  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(h1)}${pad(min1)}-${pad(h2)}${pad(min2)}`;
}

function extractLineTimeSegments(segments) {
  const found = [];
  const timePattern = /\b\d{1,2}(?:[:.]?\d{2})\s*[-–—]\s*\d{1,2}(?:[:.]?\d{2})(?:\s*(?:AM|PM))?\b/gi;
  for (const seg of segments) {
    const matches = [...seg.text.matchAll(timePattern)];
    for (const m of matches) {
      const normalized = normalizePdfTimeRange(m[0]);
      if (!normalized) continue;
      const ratio = seg.text.length ? m.index / seg.text.length : 0;
      const matchRatioEnd = seg.text.length ? (m.index + m[0].length) / seg.text.length : 1;
      const width = Math.max(10, seg.xEnd - seg.x);
      const x = seg.x + width * ratio;
      const xEnd = seg.x + width * matchRatioEnd;
      found.push({
        time: normalized,
        x,
        xEnd,
        xMid: (x + xEnd) / 2
      });
    }
  }
  return found.sort((a, b) => a.x - b.x);
}

function normalizeDayToken(text) {
  const m = cleanText(text).match(
    /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tues?|Wed|Thurs?|Fri|Sat|Sun)\b/i
  );
  if (!m) return "";
  return DAY_MAP[m[1].toUpperCase()] || "";
}

function extractCourseHeader(text) {
  const cleaned = cleanText(text);
  if (!cleaned) return "";
  if (COURSE_HEADER_REGEX.test(cleaned)) {
    return cleaned.replace(/\bY(\d+)\s+S(\d+)\b/i, "Y$1S$2");
  }
  if (YEAR_SEM_REGEX.test(cleaned)) {
    return cleaned.replace(YEAR_SEM_REGEX, "Y$1S$2");
  }
  return "";
}

function groupPdfPageLines(items) {
  const valid = (items || [])
    .filter((it) => it && cleanText(it.str) !== "")
    .map((it) => ({
      str: cleanText(it.str),
      x: Number(it.x) || 0,
      y: Number(it.y) || 0,
      width: Number(it.width) || Math.max(6, cleanText(it.str).length * 4.5),
      fontSize: Number(it.fontSize) || 10
    }))
    .sort((a, b) => (Math.abs(b.y - a.y) > 3.5 ? b.y - a.y : a.x - b.x));

  const lines = [];
  for (const item of valid) {
    let target = null;
    for (let i = lines.length - 1; i >= Math.max(0, lines.length - 4); i--) {
      if (Math.abs(lines[i].y - item.y) <= 4) {
        target = lines[i];
        break;
      }
    }
    if (!target) {
      target = { y: item.y, items: [] };
      lines.push(target);
    }
    target.items.push(item);
  }

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    const segments = [];
    for (const it of line.items) {
      const prev = segments[segments.length - 1];
      const gap = prev ? it.x - prev.xEnd : Infinity;
      const mergeThreshold = Math.max(10, (it.fontSize || 10) * 1.1);
      if (prev && gap <= mergeThreshold) {
        prev.text = `${prev.text} ${it.str}`.replace(/\s+/g, " ").trim();
        prev.xEnd = Math.max(prev.xEnd, it.x + it.width);
        prev.items.push(it);
      } else {
        segments.push({
          text: it.str,
          x: it.x,
          xEnd: it.x + it.width,
          items: [it]
        });
      }
    }
    line.segments = segments;
    line.fullText = segments.map((s) => s.text).join(" ").trim();
  }

  return lines;
}

function computeColumnBounds(timeCols, dayLabelMaxX = 0) {
  return timeCols.map((col, idx) => {
    const prevMid = idx > 0 ? (timeCols[idx - 1].xMid + col.xMid) / 2 : null;
    const nextMid = idx < timeCols.length - 1 ? (col.xMid + timeCols[idx + 1].xMid) / 2 : Infinity;
    const fallbackLeft =
      timeCols.length > 1
        ? col.x - Math.max(28, (timeCols[1].xMid - timeCols[0].xMid) * 0.45)
        : col.x - 40;
    const left =
      idx === 0
        ? dayLabelMaxX > 0 && dayLabelMaxX < col.x
          ? dayLabelMaxX + 4
          : fallbackLeft
        : prevMid;
    return {
      time: col.time,
      left,
      right: nextMid,
      xMid: col.xMid
    };
  });
}

function parseGridRowsFromBlocks(pagesLines, fallbackCourseName) {
  const rows = [];
  let activeCourse = "";
  let activeTimeCols = [];

  for (const lines of pagesLines) {
    let idx = 0;
    while (idx < lines.length) {
      const line = lines[idx];
      if (PAGE_NOISE_REGEX.test(line.fullText)) {
        idx++;
        continue;
      }

      const courseHeader = extractCourseHeader(line.fullText);
      const lineTimes = extractLineTimeSegments(line.segments);

      if (courseHeader && lineTimes.length < 2) {
        activeCourse = courseHeader;
        rows.push([activeCourse]);
        idx++;
        continue;
      }

      if (lineTimes.length >= 2) {
        if (!activeCourse) {
          activeCourse = fallbackCourseName;
          rows.push([activeCourse]);
        }
        activeTimeCols = lineTimes;
        rows.push(["", ...activeTimeCols.map((c) => c.time)]);
        idx++;
        continue;
      }

      // Collect lines until the next course header or time header
      if (activeTimeCols.length >= 2) {
        const blockLines = [];
        while (idx < lines.length) {
          const cur = lines[idx];
          if (PAGE_NOISE_REGEX.test(cur.fullText)) {
            idx++;
            continue;
          }
          if (extractCourseHeader(cur.fullText) || extractLineTimeSegments(cur.segments).length >= 2) {
            break;
          }
          blockLines.push(cur);
          idx++;
        }

        const dayAnchors = [];
        for (const bl of blockLines) {
          const leftSeg = bl.segments[0];
          if (!leftSeg) continue;
          const day = normalizeDayToken(leftSeg.text);
          if (day && leftSeg.x < activeTimeCols[0].x - 2) {
            dayAnchors.push({ day, y: bl.y, xEnd: leftSeg.xEnd, line: bl });
          }
        }

        if (dayAnchors.length > 0) {
          if (!activeCourse) {
            activeCourse = fallbackCourseName;
            rows.push([activeCourse]);
          }
          const maxDayXEnd = Math.max(...dayAnchors.map((d) => d.xEnd));
          const colBounds = computeColumnBounds(activeTimeCols, maxDayXEnd);

          const hasContentAboveFirst = blockLines.some(
            (bl) =>
              bl.y > dayAnchors[0].y + 5 &&
              bl.segments.some((s) => s.x >= colBounds[0].left - 10)
          );
          const hasContentBelowLast = blockLines.some(
            (bl) =>
              bl.y < dayAnchors[dayAnchors.length - 1].y - 5 &&
              bl.segments.some((s) => s.x >= colBounds[0].left - 10)
          );

          const alignment = !hasContentAboveFirst
            ? "top"
            : !hasContentBelowLast
              ? "bottom"
              : "center";

          const rowBuckets = dayAnchors.map((anchor) => ({
            day: anchor.day,
            cells: colBounds.map(() => [])
          }));

          for (const bl of blockLines) {
            let rowIdx = -1;
            if (alignment === "top") {
              for (let k = 0; k < dayAnchors.length; k++) {
                const top = dayAnchors[k].y + 5;
                const bottom = k + 1 < dayAnchors.length ? dayAnchors[k + 1].y + 5 : -Infinity;
                if (bl.y <= top && bl.y > bottom) {
                  rowIdx = k;
                  break;
                }
              }
            } else if (alignment === "bottom") {
              for (let k = 0; k < dayAnchors.length; k++) {
                const top = k > 0 ? dayAnchors[k - 1].y - 5 : Infinity;
                const bottom = dayAnchors[k].y - 5;
                if (bl.y <= top && bl.y >= bottom) {
                  rowIdx = k;
                  break;
                }
              }
            } else {
              let bestDist = Infinity;
              for (let k = 0; k < dayAnchors.length; k++) {
                const dist = Math.abs(bl.y - dayAnchors[k].y);
                if (dist < bestDist) {
                  bestDist = dist;
                  rowIdx = k;
                }
              }
            }
            if (rowIdx < 0) continue;

            for (const seg of bl.segments) {
              if (
                bl === dayAnchors[rowIdx].line &&
                seg === bl.segments[0] &&
                normalizeDayToken(seg.text)
              ) {
                continue;
              }
              const segCenter = (seg.x + seg.xEnd) / 2;
              let colIdx = colBounds.findIndex(
                (b) => seg.x >= b.left - 8 && seg.x < b.right
              );
              if (colIdx < 0) {
                colIdx = colBounds.findIndex(
                  (b) => segCenter >= b.left - 8 && segCenter < b.right
                );
              }
              if (colIdx < 0) continue;
              rowBuckets[rowIdx].cells[colIdx].push({
                y: bl.y,
                x: seg.x,
                text: seg.text
              });
            }
          }

          for (const bucket of rowBuckets) {
            const cellTexts = bucket.cells.map((parts) =>
              parts
                .sort((a, b) => (Math.abs(b.y - a.y) > 2 ? b.y - a.y : a.x - b.x))
                .map((p) => p.text)
                .join(" ")
                .trim()
            );
            rows.push([bucket.day, ...cellTexts]);
          }
          continue;
        }
      }

      idx++;
    }
  }

  return parseRows(rows);
}

function parseLineFallbackFromPdf(pagesLines, fallbackCourseName) {
  const byCourse = new Map();
  let activeCourse = fallbackCourseName;

  const ensureCourse = (name) => {
    const key = name.toUpperCase();
    if (!byCourse.has(key)) {
      byCourse.set(key, {
        course: name,
        ...parseCourseMeta(name),
        timetableMap: new Map()
      });
    }
    return byCourse.get(key);
  };

  for (const lines of pagesLines) {
    for (const line of lines) {
      const full = cleanText(line.fullText);
      if (!full || PAGE_NOISE_REGEX.test(full)) continue;

      const header = extractCourseHeader(full);
      const dayMatch = full.match(FLEX_DAY_REGEX);
      const timeSegs = extractLineTimeSegments(line.segments);

      if (header && !dayMatch && timeSegs.length === 0) {
        activeCourse = header;
        ensureCourse(activeCourse);
        continue;
      }

      if (dayMatch && timeSegs.length >= 1) {
        const day = DAY_MAP[dayMatch[1].toUpperCase()];
        const time = timeSegs[0].time;
        if (!day || !time) continue;

        let remainder = full
          .replace(FLEX_DAY_REGEX, " ")
          .replace(
            /\b\d{1,2}(?:[:.]?\d{2})\s*[-–—]\s*\d{1,2}(?:[:.]?\d{2})(?:\s*(?:AM|PM))?\b/i,
            " "
          );
        if (header) {
          activeCourse = header;
          remainder = remainder.replace(COURSE_HEADER_REGEX, " ");
        }
        remainder = cleanText(remainder);
        if (!remainder) continue;

        const targetCourse = ensureCourse(activeCourse);
        if (!targetCourse.timetableMap.has(day)) {
          targetCourse.timetableMap.set(day, []);
        }
        targetCourse.timetableMap.get(day).push({
          time,
          ...parseCellValue(remainder)
        });
      }
    }
  }

  const courses = [];
  for (const entry of byCourse.values()) {
    const timetable = [];
    for (const [day, slots] of entry.timetableMap.entries()) {
      if (slots.length) timetable.push({ day, slots });
    }
    if (timetable.length) {
      courses.push({
        course: entry.course,
        program: entry.program,
        year: entry.year,
        semester: entry.semester,
        specialization: entry.specialization,
        timetable
      });
    }
  }
  return courses;
}

function mergeParsedCourses(courseList) {
  const merged = [];
  const seen = new Map();
  for (const course of courseList) {
    const key = course.course.toUpperCase();
    if (!seen.has(key)) {
      seen.set(key, course);
      merged.push(course);
    } else {
      seen.get(key).timetable.push(...course.timetable);
    }
  }
  return merged;
}

/**
 * Parse positioned PDF text items (from unpdf `extractTextItems`) into structured courses.
 */
function parsePdfTextItems(pageItems, options = {}) {
  const baseName = cleanText(
    String(options.filename || "TIMETABLE PDF")
      .replace(/\.pdf$/i, "")
      .replace(/[_-]+/g, " ")
  ).toUpperCase();
  const fallbackCourseName = COURSE_HEADER_REGEX.test(baseName)
    ? baseName
    : `${baseName || "TIMETABLE"} Y1S1`;

  const pagesLines = (pageItems || []).map((items) => groupPdfPageLines(items));
  const gridCourses = mergeParsedCourses(parseGridRowsFromBlocks(pagesLines, fallbackCourseName));
  const gridClassCount = gridCourses.reduce(
    (sum, c) =>
      sum + c.timetable.reduce((dSum, d) => dSum + d.slots.filter((s) => s.value).length, 0),
    0
  );

  if (gridClassCount > 0) {
    return gridCourses;
  }

  return mergeParsedCourses(parseLineFallbackFromPdf(pagesLines, fallbackCourseName));
}

/**
 * Parse an in-memory PDF buffer across all pages into structured courses.
 */
async function parsePdfBuffer(buffer, options = {}) {
  const { extractTextItems } = await import("unpdf");
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const { items } = await extractTextItems(bytes);
  return parsePdfTextItems(items, options);
}

/**
 * Normalize already-parsed structured JSON (e.g., legacy structured.json)
 * to ensure every course and slot has clean parsed metadata and no empty filler slots.
 */
function normalizeStructuredData(rawCourses) {
  if (!Array.isArray(rawCourses)) return [];
  return rawCourses
    .filter((c) => c && c.course)
    .map((c) => {
      const meta = parseCourseMeta(c.course);
      const timetable = Array.isArray(c.timetable)
        ? c.timetable.map((d) => ({
            day: cleanText(d.day),
            slots: Array.isArray(d.slots)
              ? d.slots
                  .map((s) => {
                    const time = cleanText(s.time);
                    const value = cleanText(s.value);
                    if (!time && !value) return null;
                    const parsed =
                      s.unitCode !== undefined && s.venue !== undefined && s.lecturer !== undefined
                        ? {
                            value,
                            lecturer: cleanText(s.lecturer),
                            unitCode: cleanText(s.unitCode),
                            unitName: cleanText(s.unitName),
                            venue: cleanText(s.venue),
                            mode: s.mode || "in-person"
                          }
                        : parseCellValue(s.value);
                    return { time, ...parsed };
                  })
                  .filter(Boolean)
              : []
          }))
        : [];

      return {
        course: cleanText(c.course),
        program: c.program || meta.program,
        year: c.year ?? meta.year,
        semester: c.semester ?? meta.semester,
        specialization: c.specialization ?? meta.specialization,
        timetable
      };
    });
}

module.exports = {
  cleanText,
  parseCourseMeta,
  parseCellValue,
  parseRows,
  parseWorkbook,
  parseWorkbookBuffer,
  parsePdfTextItems,
  parsePdfBuffer,
  normalizeStructuredData
};
