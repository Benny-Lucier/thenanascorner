# Booking requests to Google Sheets and email

When someone sends the form on `booking.html`, this script:

1. adds the request as a row in a Google Sheet (your list of bookings),
2. emails the details to your business inbox (Reply goes straight to the customer),
3. emails the customer a "we got your request" confirmation (replies come to your business inbox).

It runs free in your Google account. Nothing secret goes into the website.

## Setup (about 10 minutes)

### 1. Make the Sheet
1. Sign in to the Google account you want to own the bookings, and go to <https://sheets.new>.
2. Name the spreadsheet **Nana's Corner Bookings**.

### 2. Add the script
1. In the Sheet, open **Extensions → Apps Script**.
2. Delete what's in `Code.gs`, then paste in everything from [`Code.gs`](Code.gs).
3. At the top, in `CONFIG`, replace both `CHANGE-ME@thenanascorner.com` with your GoDaddy email address.
   Change `REPLY_TIME` if you like.
4. Click the project title ("Untitled project") and rename it **Booking handler**, then click **Save** (the disk icon).

### 3. Test it and approve permissions
1. In the function menu next to **Run**, choose **testBooking**, then click **Run**.
2. Google asks for permission. Click **Review permissions**, choose your account.
   If you see "Google hasn't verified this app", click **Advanced → Go to Booking handler (unsafe)**.
   That warning appears because it's your own script, not a published app.
3. Click **Allow**. The script asks to manage your spreadsheets and send email as you.
4. Check that a **Bookings** tab appeared in the Sheet with a test row, and that two emails reached your
   GoDaddy inbox (the notification and the customer confirmation). Delete the test row afterwards.

### 4. Put it online
1. Click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy**, and copy the **Web app URL** (it ends in `/exec`).
5. Optional check: open that URL in a browser. It should say "Nana's Corner booking endpoint is running."

### 5. Connect the website
Send the `/exec` URL to Claude, or paste it into `booking.html` yourself:

```js
const BOOKING_ENDPOINT = 'https://script.google.com/macros/s/.../exec';
const BOOKING_EMAIL = 'your GoDaddy address';
```

## Good to know

- **"Anyone" access** only means anyone can *submit* a booking, like any web form.
  It gives no one access to your Sheet or email.
- **Changing the script later:** after saving, go to **Deploy → Manage deployments**, click the pencil,
  set **Version** to **New version**, then **Deploy**. This keeps the same URL.
  Making a *new deployment* instead gives a new URL that the website doesn't know about.
- **Email limit:** about 100 recipients a day on a free Google account. Each booking uses 2.
- **Errors:** the booking is saved even if an email fails. Check **Executions** (left sidebar in
  Apps Script) to see what went wrong.
- **Status column:** the script fills in "New". Change it to Confirmed, Declined and so on as you go.
- **Privacy:** the Sheet holds customers' names, emails and phone numbers. Keep it private in Drive.

## Sending *from* your GoDaddy address (optional)

Out of the box, emails are sent through your Google account under the name "Nana's Corner",
with replies going to your GoDaddy address. To make the **From** address your GoDaddy one too:

1. In Gmail, go to **Settings → See all settings → Accounts → Send mail as → Add another email address**,
   and add your GoDaddy address using GoDaddy's SMTP settings
   (Microsoft 365 from GoDaddy: `smtp.office365.com`, port 587, TLS;
   GoDaddy Professional Email: `smtpout.secureserver.net`, port 465, SSL).
2. Confirm the verification email Gmail sends to your GoDaddy inbox.
3. Ask Claude to switch the script to send from that address. It needs a small change,
   and Google will ask for a broader Gmail permission.

With Microsoft 365, SMTP sign-in may be switched off by default and need turning on in the admin settings.
