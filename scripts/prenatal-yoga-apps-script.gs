const SPREADSHEET_ID = "1FBsiQb-bcLjpya5C8pQdIWdVQixluPZttSQCCOasgmI";
const SHEET_NAME = "Prenatal Enquiries";

// Set this value in Apps Script > Project Settings > Script Properties:
//   WEBHOOK_SECRET = the same secret configured as BIRTHWAVE_SHEET_WEBHOOK_SECRET
// Do not hard-code the secret in a source file.
const SECRET_PROPERTY = "WEBHOOK_SECRET";

const HEADERS = [
  "timestamp",
  "fullName",
  "mobile",
  "email",
  "pregnancyWeeks",
  "question",
  "contactConsent",
  "source",
  "campaign",
  "creative",
  "channel",
  "landing_page",
  "referrer",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "gclid",
  "fbclid",
  "consent_version",
  "enquiry_type",
  "source_key",
  "submission_id",
];

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "Missing request body" });
    }

    const payload = JSON.parse(e.postData.contents);
    const attribution = payload.attribution && typeof payload.attribution === "object" ? payload.attribution : {};
    const secret = PropertiesService.getScriptProperties().getProperty(SECRET_PROPERTY);
    if (!secret || (payload.apiKey !== secret && payload.secret !== secret)) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }

    const fullName = String(payload.fullName || payload.name || "").trim();
    const mobile = String(payload.mobile || payload.phone || "").trim();
    const consent = payload.contactConsent === true || payload.consent === true;
    if (!fullName || !mobile || !consent) {
      return jsonResponse({ ok: false, error: "Missing required fields" });
    }

    const sheet = getSheet();
    ensureHeaders(sheet);
    sheet.appendRow(HEADERS.map(function (header) {
      if (header === "fullName") return fullName;
      if (header === "mobile") return mobile;
      if (header === "contactConsent") return consent;
      const value = payload[header] === undefined ? attribution[header] : payload[header];
      return value === undefined || value === null ? "" : value;
    }));

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: "Unable to save enquiry" });
  }
}

function doGet() {
  return jsonResponse({ ok: true, service: "birthwave-prenatal-yoga-enquiry" });
}

function getSheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  return spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
}

function ensureHeaders(sheet) {
  if (sheet.getMaxColumns() < HEADERS.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), HEADERS.length - sheet.getMaxColumns());
  }

  const lastColumn = Math.max(sheet.getLastColumn(), HEADERS.length);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
    return;
  }

  const existing = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const currentHeaders = existing.slice(0, HEADERS.length);
  const originalHeaders = HEADERS.slice(0, 7);
  if (currentHeaders.slice(0, 7).join("|") !== originalHeaders.join("|")) {
    throw new Error("Existing sheet headers do not match the expected Prenatal Enquiries fields");
  }

  // Keep the existing seven columns and any existing rows; add only missing columns.
  const missingHeaders = HEADERS.slice(7).filter(function (header) {
    return existing.indexOf(header) === -1;
  });
  if (missingHeaders.length) {
    const startColumn = sheet.getLastColumn() + 1;
    sheet.getRange(1, startColumn, 1, missingHeaders.length).setValues([missingHeaders]);
  }
  sheet.setFrozenRows(1);
}

function jsonResponse(body) {
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}
