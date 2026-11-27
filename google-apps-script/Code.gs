/**
 * Nana's Corner booking handler (Google Apps Script).
 *
 * Receives booking requests from booking.html, adds each one as a row in this
 * Google Sheet, emails the business, and (optionally) emails the customer a
 * confirmation. Setup steps are in google-apps-script/README.md.
 *
 * After changing this code: Deploy > Manage deployments > edit (pencil) >
 * Version: "New version" > Deploy. That keeps the same web app URL.
 */

const CONFIG = {
  // Where new booking notifications are sent (your GoDaddy address).
  NOTIFY_EMAIL: 'CHANGE-ME@thenanascorner.com',

  // Customers who reply to their confirmation email reach this address.
  REPLY_TO: 'CHANGE-ME@thenanascorner.com',

  // Sender name shown in both emails.
  BUSINESS_NAME: "Nana's Corner",

  // Email the customer a "we got your request" message.
  SEND_CONFIRMATION: true,

  // How soon you usually reply, used in the confirmation email.
  REPLY_TIME: 'within 1-2 days',

  // Tab in this spreadsheet where bookings are stored (created if missing).
  SHEET_NAME: 'Bookings',
};

const COLUMNS = [
  ['Received', 'received'],
  ['Status', 'status'],
  ['Offering', 'offering'],
  ['Preferred date', 'date'],
  ['Backup date', 'alt_date'],
  ['Time of day', 'time'],
  ['People', 'guests'],
  ['Name', 'name'],
  ['Email', 'email'],
  ['Phone', 'phone'],
  ['Notes', 'notes'],
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const p = (e && e.parameter) || {};

    // Spam trap field: real visitors never fill it. Pretend success.
    if (p._gotcha) return json_({ ok: true });

    const v = {};
    COLUMNS.forEach(([, key]) => {
      v[key] = String(p[key] || '').trim().slice(0, key === 'notes' ? 2000 : 200);
    });

    const missing = ['offering', 'date', 'name', 'email'].filter((k) => !v[k]);
    if (missing.length) return json_({ ok: false, error: 'Missing: ' + missing.join(', ') });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return json_({ ok: false, error: 'Invalid email' });

    v.received = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    v.status = 'New';

    saveRow_(v);

    // The booking is saved even if an email fails; failures show in Executions.
    try { notifyBusiness_(v); } catch (err) { console.error('Notify failed: ' + err); }
    if (CONFIG.SEND_CONFIRMATION) {
      try { confirmCustomer_(v); } catch (err) { console.error('Confirmation failed: ' + err); }
    }

    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Server error' });
  } finally {
    lock.releaseLock();
  }
}

// Visiting the web app URL in a browser shows this, so you can check it's live.
function doGet() {
  return ContentService.createTextOutput("Nana's Corner booking endpoint is running.");
}

function saveRow_(v) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS.map(([label]) => label));
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  // A leading ' stops Sheets treating text like "=..." as a formula.
  sheet.appendRow(COLUMNS.map(([, key]) => (/^[=+\-@]/.test(v[key]) ? "'" : '') + v[key]));
}

function notifyBusiness_(v) {
  const subject = 'New booking request: ' + v.offering + ' on ' + v.date + ' (' + v.name + ')';
  const lines = COLUMNS.filter(([, k]) => k !== 'status').map(([label, k]) => [label, v[k] || '-']);
  MailApp.sendEmail({
    to: CONFIG.NOTIFY_EMAIL,
    replyTo: v.email, // hit Reply to answer the customer directly
    name: CONFIG.BUSINESS_NAME + ' Bookings',
    subject: subject,
    body: lines.map(([l, x]) => l + ': ' + x).join('\n') +
      '\n\nReply to this email to answer ' + v.name + ' directly.\n' +
      'All bookings: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    htmlBody:
      '<h2 style="font-family:Georgia,serif;color:#3d4f60">New booking request</h2>' +
      '<table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">' +
      lines.map(([l, x]) =>
        '<tr><td style="color:#6b7c8b;vertical-align:top"><b>' + esc_(l) + '</b></td>' +
        '<td style="white-space:pre-wrap">' + esc_(x) + '</td></tr>').join('') +
      '</table>' +
      '<p style="font-family:Arial,sans-serif;font-size:14px">Reply to this email to answer ' + esc_(v.name) +
      ' directly. <a href="' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '">Open all bookings</a></p>',
  });
}

function confirmCustomer_(v) {
  const first = v.name.split(/\s+/)[0];
  const details = [
    ['What', v.offering],
    ['Preferred date', v.date + (v.alt_date ? ' (backup: ' + v.alt_date + ')' : '')],
    ['Time of day', v.time || '-'],
    ['People', v.guests || '-'],
  ];
  MailApp.sendEmail({
    to: v.email,
    replyTo: CONFIG.REPLY_TO,
    name: CONFIG.BUSINESS_NAME,
    subject: 'We got your booking request - ' + CONFIG.BUSINESS_NAME,
    body:
      'Hi ' + first + ',\n\n' +
      "Thanks for your booking request! This isn't confirmed yet: we'll check availability and get back to you " +
      CONFIG.REPLY_TIME + '.\n\n' +
      details.map(([l, x]) => l + ': ' + x).join('\n') +
      '\n\nQuestions or changes? Just reply to this email.\n\n' + CONFIG.BUSINESS_NAME,
    htmlBody:
      '<div style="font-family:Arial,sans-serif;font-size:15px;color:#3d4f60;line-height:1.6">' +
      '<p>Hi ' + esc_(first) + ',</p>' +
      "<p>Thanks for your booking request! This isn't confirmed yet: we'll check availability and get back to you " +
      esc_(CONFIG.REPLY_TIME) + '.</p>' +
      '<table cellpadding="4">' +
      details.map(([l, x]) => '<tr><td style="color:#6b7c8b"><b>' + esc_(l) + '</b></td><td>' + esc_(x) + '</td></tr>').join('') +
      '</table>' +
      '<p>Questions or changes? Just reply to this email.</p>' +
      '<p>' + esc_(CONFIG.BUSINESS_NAME) + '</p></div>',
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function esc_(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * Run this once from the editor (select testBooking, click Run) to approve
 * permissions and check everything works before connecting the website.
 * It adds a test row and sends both emails to NOTIFY_EMAIL.
 */
function testBooking() {
  const res = doPost({ parameter: {
    offering: 'Test booking', date: '2026-12-12', time: 'Morning', guests: '2',
    name: 'Test Person', email: CONFIG.NOTIFY_EMAIL, phone: '', notes: 'Delete this row.',
  } });
  console.log(res.getContent());
}
