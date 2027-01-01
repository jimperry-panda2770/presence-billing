// The ONE file to change for every update: raise "version" and add a note at the TOP of the list.
// "main" is the one line people see when an update is ready. The whole list is under More, in What's new.
// A note can be plain text for everyone, or { admin: '...' } for admins only. This file is public: never put names, numbers or amounts in it.
// Phones still on version 4.1 look at version.json, so raise that too until everyone has updated.
self.APP = {
  id: 'presence-billing',
  name: 'Presence Billing',
  version: '4.9.0',
  // Shows the Tester checklist. It turns off by itself once the app uses the real sheets.
  testing: true,
  url: 'https://jimperry-panda2770.github.io/presence-billing/',
  // The address that receives feedback. It can only add feedback, never show it.
  inbox: 'https://script.google.com/macros/s/AKfycbxWFeZYZ_jLXmRfDBljal0DpfrA0Yle0DkfC4VlBH9cVe7kCep90bylw1IdiAhgvQhCvg/exec',
  // The page that lists our public apps. The menu and About this app link to it.
  more: 'https://jimperry-panda2770.github.io/app-list/',
  thanks: 'With thanks to Tesseract, which reads the photos right on your phone. Read aloud icon by Microsoft, from Fluent System Icons.',
  // Things an update needs an admin to do in Google. Admins see them when the app opens.
  tasks: [],
  notes: [
    { version: '4.9.0', date: 'January 1, 2027', main: 'A message shows while photos are read, and money boxes add the decimal point.', items: [
      'While your stub and check are read, a message covers the screen so nothing else gets tapped. Stop and type it in is there if you don\u2019t want to wait.',
      'Add your photos is hidden once both photos are in. You can still retake either one.',
      'Dates written with dashes or spaces, such as 12/17-2026, are now read.',
      'Money boxes fill from the cents: type 19222 to get 192.22. For 192 dollars, type 19200.'
    ] },
    { version: '4.8.1', date: 'December 29, 2026', main: 'Show private details now covers one session at a time.', items: [
      'Show private details shows only the session you\u2019re looking at. It\u2019s covered again when you close it or open another.',
      'Claim for and Pay to are covered too, because they\u2019re names.'
    ] },
    { version: '4.8.0', date: 'December 29, 2026', main: 'Your phone\u2019s Back button works inside the app.', items: [
      'Back goes to the screen before this one, closes pop-ups, and goes back a step when you\u2019re entering a payment or mailing. It asks first if something you typed isn\u2019t saved. On Home, press it twice to leave.',
      'Claim numbers, subscriber IDs, dates of birth and amounts are covered until you tap Show private details. More, then Private details, can keep them shown on this phone.',
      'Sessions starts with today and what\u2019s coming up. Choose another order, or show one month.',
      'Type a month in the search, such as January or January 2027.'
    ] },
    { version: '4.7.0', date: 'December 29, 2026', main: 'Feedback has a plain Comment choice.', items: [
      'Under Feedback, choose Comment when it isn’t an idea, a problem or a question.'
    ] },
    { version: '4.6.1', date: 'December 29, 2026', main: 'Fixes marking an envelope ready.', items: [
      'Envelope ready and Undo this mailing save again. The sheet was refusing a word the app used.',
      'The app knows the Visited status. Tap a past session, then Visited, to confirm that it took place.',
      'If the sheet refuses something, the message now says so.'
    ] },
    { version: '4.6.0', date: 'December 26, 2026', main: 'Everything needed to start using the real sheets.', items: [
      'If a row typed into the register can\u2019t be mailed yet, Mail the envelope says so.',
      'The menu is easier to read at the largest text sizes.',
      { admin: 'Setup, under More and Records, compares the test copies with the real sheets, backs them up and goes live. Only the primary admin can switch.' },
      { admin: 'After going live, Home lists payments you entered while testing, with the details to type from. Nothing is copied for you.' },
      { admin: 'Backups has a Back up now button. The app also makes one before going live and after a major update.' },
      { admin: 'Rows typed or copied straight into the register show on Home, so you can give each one an ID.' }
    ] },
    { version: '4.5.0', date: 'December 26, 2026', main: 'Mail the envelope and mark its checks Mailed, all in the app.', items: [
      'Mail the envelope, on Home, walks you through three steps: count the checks, weigh it, then seal and mail it.',
      'The app says how many stamps it needs, and keeps your place while you go to the mailbox.',
      'Every check in the envelope is marked Mailed with the date, in one tap. Past mailings lists each one, and can undo it.',
      'After a mailing, the app helps you prepare the next envelope. It asks again when you enter the next payment if none is ready.',
      { admin: 'Once a few envelopes have been weighed, Past mailings can suggest how many checks one stamp covers.' }
    ] },
    { version: '4.4.0', date: 'December 26, 2026', main: 'The stub\u2019s amounts should fill in much more often.', items: [
      'The stub reader now finds the amount columns from the table itself. Before, it could miss them if the paper\u2019s edges looked a little different.',
      'Amounts that don\u2019t add up can\u2019t score above 70%, and a blurry photo can\u2019t show green boxes. Compare every box with the paper, whatever its color.',
      'More has a Tester checklist. It lists what to try in each version, and you can mark each one good or report an issue.',
      { admin: 'The photo problem report now shows how the table was found, and the version of both the app and the Google side.' }
    ] },
    { version: '4.3.0', date: 'December 26, 2026', main: 'A clear message shows until everything is finished.', items: [
      'Saving now ends with a message that stays long enough to read.',
      'Feedback and checking for updates show the same message.'
    ] },
    { version: '4.2.2', date: 'December 26, 2026', main: 'Our other apps are easier to find.', items: [
      'More of our apps is now its own choice in the menu. It opens the list of all our apps.',
      'Credits is now called About this app. It still shows who made it.'
    ] },
    { version: '4.2.1', date: 'December 26, 2026', main: 'A clearer read aloud button.', items: [
      'The read aloud button is now a letter A with sound waves, so it doesn\u2019t look like a volume switch.'
    ] },
    { version: '4.2.0', date: 'December 26, 2026', main: 'Star ratings, color themes and read aloud.', items: [
      'Give the app 1 to 5 stars and send ideas from the speech bubble at the top.',
      'Six color themes, including Fantastic, in light and dark. Four text sizes and high contrast.',
      'The speaker button reads the page aloud.',
      'More has Appearance, What\u2019s new, Credits and Sign out.',
      'Updates now ask first. You see your version, the new one and the main change, and a payment you\u2019re entering is kept.',
      'The photo reader now comes from the app itself, not another website.',
      { admin: 'Records is under More. If something needs you, a card on Home shows the steps.' }
    ] },
    { version: '4.1.0', date: 'December 25, 2026', main: 'Clearer photos, and correcting a payment by scan.', items: [
      'Photos are taken at your phone\u2019s full quality, and the app warns you right away if one looks blurry.',
      'Slightly blurry print is sharpened before reading, so far more boxes fill in.',
      'Each box shows a confidence score: green is 85% or more, yellow is 60 to 84%, and red is lower or not found.',
      'If fewer than 3 stub boxes can be read, the app suggests a retake.',
      'Scan a stub and check again to correct a payment that is already saved. You see what will change before you approve.'
    ] }
  ]
};
