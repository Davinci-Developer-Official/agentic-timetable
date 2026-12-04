const { NextResponse } = require("next/server");
const { getRuntime } = require("./runtime");

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

async function handleUploadRequest(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const filename = file.name || "timetable";
    const isPdf = /\.pdf$/i.test(filename) || file.type === "application/pdf";
    const isExcel = /\.(xlsx|xls)$/i.test(filename);

    if (!isPdf && !isExcel) {
      return NextResponse.json(
        { error: "Only .pdf, .xlsx, and .xls timetable files are supported" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Uploaded file exceeds 15 MB limit" },
        { status: 400 }
      );
    }

    const { store, isVercel } = getRuntime();
    const buffer = Buffer.from(arrayBuffer);
    const courses = isPdf
      ? await store.replaceFromPdfBuffer(buffer, filename)
      : store.replaceFromWorkbookBuffer(buffer, filename);

    return NextResponse.json({
      success: true,
      filename,
      format: isPdf ? "pdf" : "excel",
      courseCount: courses.length,
      ephemeral: isVercel,
      stats: store.getStats(),
      structured: courses
    });
  } catch (error) {
    console.error("Timetable upload error:", error);
    const status = /No timetable rows/i.test(error?.message || "") ? 422 : 500;
    return NextResponse.json(
      { error: error?.message || "Failed to parse timetable file" },
      { status }
    );
  }
}

module.exports = { handleUploadRequest };
