// What testers should try in each version. Every version in version.js needs a list here.
// Each line: a short id that never changes, what to do, and what should happen. Words in <b> are names on the screen, exactly as shown.
// This file is public: never put names, numbers or amounts in it.
APP.tests = {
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
