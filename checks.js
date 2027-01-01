// What testers should try in each version. Every version in version.js needs a list here.
// Each line: a short id that never changes, what to do, and what should happen. Words in <b> are names on the screen, exactly as shown.
// This file is public: never put names, numbers or amounts in it.
APP.tests = {
  '4.9.0': [
    ['reading', 'Add a stub and check photo. While they\u2019re read, try tapping the screen behind the message.', 'A message says which photo is being read, and only <b>Stop and type it in</b> responds.'],
    ['stopread', 'Read the photos again and tap <b>Stop and type it in</b>.', 'The boxes open, ready to type.'],
    ['photoshide', 'Add both photos.', '<b>Add your photos</b> goes away. You can still retake either one.'],
    ['dashdate', 'Scan a stub that writes the date with a dash, such as 12/17-2026.', '<b>Service date</b> is filled in.'],
    ['cents', 'In an amount box, type 19222.', 'It shows 192.22.']
  ],
  '4.8.1': [
    ['onesession', 'Open a paid session and tap <b>Show private details</b>. Close it, then open a different session.', 'The second session is covered.'],
    ['names', 'Look at Claim for and Pay to in a paid session, before you tap <b>Show private details</b>.', 'Both say Hidden.']
  ],
  '4.8.0': [
    ['back', 'Tap <b>Sessions</b>, then a session. Press your phone\u2019s Back button twice.', 'The session closes, then you\u2019re on Home.'],
    ['typed', 'Open a past session that is waiting for payment. Type a follow-up note, then press Back.', 'It asks whether to keep going or leave without saving. <b>Keep going</b> still has your note.'],
    ['pay', 'Start a payment with <b>Type it in instead</b> and fill in a few boxes. Press Back, then tap <b>Type it in instead</b> again.', 'What you entered is still there.'],
    ['leave', 'On Home, press Back once and read the message. Then press it again.', 'The first press says to press again. The second leaves the app.'],
    ['cover', 'Open a paid session. Tap <b>Show private details</b>, then switch to another app and come back.', 'The claim and amounts show when you tap, and are covered again when you come back.'],
    ['order', 'Open <b>Sessions</b> and look at the first few.', 'Today and upcoming sessions come first.'],
    ['month', 'In the search box, type January. Then choose a year.', 'Only that January shows.']
  ],
  '4.7.0': [
    ['comment', 'Tap the speech bubble at the top. Choose <b>Comment</b>, write a few words and tap <b>Send</b>.', 'It says it was sent, and it’s kept as a Comment.']
  ],
  '4.6.1': [
    ['envelope', 'Tap <b>Prepare an envelope</b>, then <b>Envelope ready</b>.', 'It says the envelope is ready, and Home no longer asks.'],
    ['mail', 'Tap <b>Mail the envelope</b>, mark the checks as mailed, then undo it from <b>Past mailings</b>.', 'Both save, and the checks are waiting again.'],
    ['visited', 'Tap a past session that is waiting for payment, then tap <b>Visited</b>.', 'It shows Visited, waiting for payment. <b>Take back Visited</b> undoes it.']
  ],
  '4.6.0': [
    ['more', 'Tap <b>More</b>. If you’re an admin, open <b>Records</b>.', 'Admins see <b>Setup and go live</b>, <b>Backups</b> and <b>Rows to check</b>. Everyone else has no Records.'],
    ['compare', 'Admins: open <b>Setup and go live</b>. The primary admin can tap <b>Compare now</b>.', 'It lists payments that only the test copy has. Backup admins are told who can do this.'],
    ['stop', 'Primary admin: go to step 2 and tap <b>Back up and go live</b> without ticking the boxes. Don’t tick them until everyone is ready.', 'It asks you to tick both boxes, and nothing changes.'],
    ['backup', 'Admins: open <b>Backups</b> and tap <b>Back up now</b>.', 'It’s added to the list. The links open for the primary admin only.'],
    ['typed', 'Admins: type a new row in the test copy of the register, with a child, a date and a therapist. In the app, tap <b>More</b>, then <b>Refresh</b>.', 'Home says a row needs an ID. After you confirm it, the session shows on the calendar.']
  ],
  '4.5.0': [
    ['home', 'On Home, look at the number of checks waiting to be mailed.', 'It matches the checks you have.'],
    ['ready', 'If you see <b>Prepare an envelope</b>, tap it and follow the steps. Then tap <b>Envelope ready</b>.', 'The picture and steps match how you do it, and Home no longer asks.'],
    ['count', 'Tap <b>Mail the envelope</b>. Untick one check, then tick it again.', 'The count and total change each time.'],
    ['weigh', 'In step 2, type 0.9, then 1.4, then 3.5.', 'It says one stamp, then a second stamp, then the post office counter.'],
    ['kept', 'Go to step 3, then tap <b>Not mailed yet</b>. Close the app and open it again.', 'Home asks whether it’s in the mailbox, and <b>Finish mailing</b> takes you back to step 3.'],
    ['mark', 'On the test copy, mark the checks as mailed.', 'It says how many were marked. Home shows none of them waiting.'],
    ['next', 'Tap <b>Later</b>, then <b>Enter a payment</b>.', 'It asks whether an envelope is ready.'],
    ['undo', 'On Home, tap <b>Past mailings</b>. Open the newest one, then tap <b>Undo this mailing</b>.', 'The checks are waiting to be mailed again.']
  ],
  '4.4.0': [
    ['stub', 'Tap <b>Enter a payment</b>, then <b>Take both photos</b>. Use a real stub and check.', 'Most of the 12 stub boxes fill in.'],
    ['compare', 'Compare every box with the paper, even the green ones.', 'The amounts are right and in the right boxes. A wrong amount in a green box is an issue to report.'],
    ['again', 'Retake the stub, holding the phone a little higher or lower.', 'It still fills in most boxes.'],
    ['blur', 'Retake it once more, and move the phone as you take the picture.', 'The app warns you that it’s blurry, or no box is green.'],
    ['list', 'Tap <b>More</b>, then <b>Tester checklist</b>. Mark something <b>Looks good</b>, close the app and open it again.', 'Your mark is still there.']
  ],
  '4.3.0': [
    ['saving', 'Save anything, such as a follow-up note on a session.', 'A message covers the screen until it’s saved. It ends with a tick and what happened.'],
    ['taps', 'While it’s saving, tap the screen a few times.', 'Nothing else happens, and it saves once.']
  ],
  '4.2.2': [
    ['apps', 'Tap <b>More</b>, then <b>More of our apps</b>.', 'It opens the list of our apps.'],
    ['about', 'Tap <b>More</b>, then <b>About this app</b>.', 'It shows who made the app.']
  ],
  '4.2.1': [
    ['aloud', 'Tap the letter A with sound waves beside a title.', 'Your phone reads the page to you. Tap it again to stop.']
  ],
  '4.2.0': [
    ['stars', 'Tap the speech bubble at the top. Choose stars, write a comment and tap <b>Send</b>.', 'It says it was sent.'],
    ['themes', 'Tap <b>More</b>, then <b>Appearance</b>. Try <b>Fantastic</b>, <b>Dark</b> and <b>High contrast</b>.', 'Everything is easy to read, and the calendar’s status colors stay the same.'],
    ['size', 'In <b>Appearance</b>, set the text size to <b>Largest</b>. Look at Home, the calendar and a payment.', 'Nothing is cut off.'],
    ['help', 'Tap the question mark at the top and search for “camera”.', 'You see the version at the top, and the camera topic.'],
    ['tour', 'In Help, tap <b>Enter a payment</b> under Walk me through.', 'The walkthrough makes sense and matches the screens.']
  ],
  '4.1.0': [
    ['score', 'Look at the boxes after your photos are read.', 'Each box shows a score. Green is 85% or more, yellow is 60 to 84%, and red is lower or not found.'],
    ['kept', 'Halfway through a payment, close the app and open it again.', 'Your photos and typing are still there.'],
    ['typo', 'Before you approve, change one amount so it doesn’t add up.', 'The Audit marks the boxes to look at. Put the right amount back and the mark goes away.'],
    ['review', 'On the test copy, leave a wrong amount in and tap <b>Submit for review</b>.', 'It tells you to set the stub and check aside, and an admin sees it on Home.'],
    ['rescan', 'Scan a stub and check that are already saved, with one amount different.', 'The app offers to correct the saved payment, and lists what will change first.']
  ]
};
