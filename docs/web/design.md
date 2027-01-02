# Sanket website design

This is the design for the Sanket website (issue #142). It covers Home, Learn,
Practice, Progress, the info pages, the maintainer area and the empty, loading,
offline and error states, on mobile (390 px) and desktop (1440 px), in light and dark.

- **Interactive design (all 106 screens):** https://claude.ai/artifact/QFXM6M6t5vXR2S8cLWri8K
  Some screens can be tried: the avatar controls, the 4 exercises, the camera
  flow in Practice and the daily goal on Progress.
- **PNG exports:** [`screens/`](screens/) (one file per screen, listed in
  [Screen index](#screen-index)).

The avatar in every screen is a grey placeholder with clear hands, labelled with
the sign word, as agreed in the issue. "Video" in the issue is read as "avatar
clip" for Learn. In Practice, "video" means the learner's own camera.

## Contents

1. [Brand](#brand)
2. [Colour, type and spacing](#colour-type-and-spacing)
3. [Motion](#motion), and [Sound and vibration](#sound-and-vibration)
4. [Navigation and layout](#navigation-and-layout)
5. [Learn](#learn)
6. [The avatar and its view choices](#the-avatar-and-its-view-choices)
7. [Practice](#practice)
8. [All Practice texts](#all-practice-texts)
9. [XP rules](#xp-rules)
10. [Daily goal and streak rule](#daily-goal-and-streak-rule)
11. [Badges (achievements)](#badges-achievements)
12. [Your data: save, load, delete](#your-data-save-load-delete)
13. [Info pages](#info-pages)
14. [Maintainer area](#maintainer-area)
15. [Empty, loading, offline, error and 404](#empty-loading-offline-error-and-404)
16. [Accessibility](#accessibility)
17. [How we write](#how-we-write)
18. [Open questions for review](#open-questions-for-review)
19. [Screen index](#screen-index)

## Brand

- **Name:** Sanket (संकेत, "sign" or "signal").
- **Word mark:** "sanket" in drawn round letters.
- **Mascot:** Mor, a blue peacock. Mor's tail is like an open hand. Mor welcomes
  and encourages the learner. Mor never shows a sign: only the avatar does that.
- **Main idea:** one feather for each sign. When you learn a sign, its feather
  lights up.
- **Feel:** bright, warm and confident. The colours are the same as in the README
  banner and the community avatars: deep blue, feather blue, teal and yellow.
- **Yellow is the main action and Mor's colour.** The main button is yellow in both themes.
  Dark blue is for Mor's tail and special moments. Normal pages are white.
- **Do not use too much blue.** Use one deep blue panel on a page, for the most
  important part. Use yellow and teal for the other panels.
- **Home is one story that moves with the scroll,** with one colour for each scene: Mor in the night
  and the sun that grows behind him, "Hello" as a word, as a sign and as dots, one question to try,
  the 40 feathers that become his tail, the five signers, questions and answers, and the name.
  The header, the tabs and the footer take the colours of the story. It is the same in both themes.
- **Mor is always shown whole,** and his feathers never touch a background of their own teal.
- **Mor follows the learner** through the story of Home with "Start learning", while the header is
  away. His face goes with the scene.
- **When Mor appears:** with his tail on Home, on Learn and when a lesson is complete, in the
  feedback after an answer, and on empty or error screens. He never signs.
- **When a feather lights:** at the first right answer for its sign in an exercise, with a ring of
  light. At the end of a lesson the new feathers light one after the other. A Practice result
  lights nothing.
- **A feather that is not lit** is a quiet shape with a clear edge (at least 3:1), on white, on
  dark blue and on the yellow panel.
- **Signers:** no box around the box of a signer. Skin stands out from the background at least 3:1,
  also in the shadow. `web/lib/avatar/address.test.ts` checks this.
- **Feathers:** each unit has one feather. Greetings is yellow, Family is teal,
  Colours is mint and Days is blue.
- **What we do not copy:** no green-owl palette, no hearts or lives, no
  leaderboards, no pushy notifications.
- **Little text:** each fact once. Home says what is ready and what a signer reviewed from the
  course itself (`web/lib/home-answers.ts`).
- Sanket never says it "translates" signs (see [Limits](#info-pages)).

## Colour, type and spacing

All colours are CSS variables on `.t-light` and `.t-dark`. Every text colour
passes WCAG 2.2 AA (4.5:1 for body text, 3:1 for large text and controls) on the
surfaces it is used on. `web/app/globals.test.ts` checks this.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--surface` | `#ffffff` | `#10131c` | Page background |
| `--surface-raised` | `#ffffff` | `#1a1e2b` | Cards |
| `--surface-sunken` | `#f3f5f9` | `#0a0c13` | Wells, tracks |
| `--stage` | `#e8ecf5` | `#232838` | Behind the avatar |
| `--night` | `#11216b` | `#11216b` | Panel behind Mor's tail, text on yellow or teal |
| `--teal` | `#00b8a6` | `#00b8a6` | Bars and days with XP |
| `--panel-sun` | `#ffd23f` | `#3a300f` | Large yellow panels |
| `--panel-teal` | `#00b8a6` | `#0e3a3c` | First visit to Progress |
| `--panel-ink` / `--panel-on-ink` | `#11216b` / `#ffffff` | `#f3f5fc` / `#11216b` | Text and buttons on these panels |
| `--feather-off` / `--feather-off-line` | `#e3e8f3` / `#7f8aac` | `#2b3145` / `#6f7a9b` | A feather that is not lit, and its edge |
| `--ink` | `#101a3c` | `#f3f5fc` | Main text |
| `--ink-muted` | `#4c5878` | `#b4bace` | Secondary text |
| `--line` | `#d9deea` | `#2f3547` | Card borders |
| `--line-strong` | `#6b7797` | `#7a839f` | Control borders |
| `--brand` | `#1f3fb8` | `#a9b8ff` | Links, the current page, the chosen answer |
| `--brand-soft` | `#e1e8fb` | `#28335f` | Selected items |
| `--accent` | `#ffd23f` | `#ffd23f` | Main buttons, streak, daily goal, "current" |
| `--accent-ink` | `#7a5200` | `#ffd86b` | Accent as text |
| `--match` / `--match-soft` | `#006b61` / `#ddf5f2` | `#5fdccf` / `#0e3a3c` | "Looks like" result, correct |
| `--nomatch` / `--nomatch-soft` | `#a23c0b` / `#ffebe1` | `#ffab85` / `#45241a` | "Does not look like" result |
| `--unsure-soft` | `#ebedf3` | `#2a2f3e` | "I'm not sure" result |
| `--danger` / `--danger-soft` | `#b3261e` / `#fbe3e1` | `#ff9a91` / `#451c24` | Delete, errors, recording |
| `--focus` | `#101a3c` | `#ffd23f` | Focus ring (3 px) |
| `--avatar-body` / `--avatar-hands` | `#b5b7c1` / `#363947` | `#5a5e6e` / `#eceef4` | Placeholder avatar |

Results never use red and green as their only signal. "Looks like" is teal
with a tick, "Does not look like" is orange with a cross, "I'm not sure" is grey
with a question mark, and each says its result in words.

**Type**

- **Display:** Anek Latin (headings, numbers, sign words).
- **Body:** Atkinson Hyperlegible Next (made by the Braille Institute for
  readability). Body text is 16 px with 24 px line height; nothing a learner
  must read is smaller than 13 px.
- Both fonts are under the SIL Open Font License.

**Spacing:** 4, 8, 12, 16, 24, 32, 48, 64 px. **Corners:** 8, 14, 24 px and
pill. **Touch targets:** at least 44 × 44 px.

## Motion

- The page is complete without motion. An animation only shows how the page got there.
- Mor moves once, when a page opens or when the learner does something. Nothing moves for ever,
  except the grey cards while a page loads.
- Home: the scroll moves the story, and when the learner stops, it stops. The pictures in the heading
  change once around, in 5 seconds.
- Home loads the avatar of a scene only when that scene is near, and lets go of it after. If it does
  not load, the scene has a picture.
- A tap on Mor in his tail sends a wave through the feathers.
- The new theme spreads out from the button that changes it.
- Progress: the ring, the feathers and the bars fill in once when the page opens. The ring moves
  again when the learner picks a new goal.
- With `prefers-reduced-motion`, nothing moves. Each scene of Home is its end picture, and the texts
  come and go.

## Sound and vibration

- **Off by default.** The speaker button in the header turns sound on. The gear, the footer and
  `/settings` have the same switch. The browser remembers the choice.
- **Always there.** The speaker and the gear stay on the screen when the header slides away, and
  they are at the top of a lesson.
- **One symbol for each state,** everywhere: off (crossed out), on, and "starts after your first
  tap" (one wave), because a browser keeps sound back after a reload. If the device cannot play
  sound, the symbol is crossed out and the words say why.
- **One question.** A new visitor sees a card "Turn on sound?" under the header, once. It covers
  nothing. It does not show in a lesson, in Practice with a sign, or in the maintainer area.
- **Never the only signal.** Every sound goes with something that the learner can see.
- **Vibration is a separate switch,** also off by default. It shows only on phones and tablets
  that can vibrate. A Deaf learner can use vibration without sound.
- There are no sound files. `web/lib/sound.ts` makes the notes, all from one five-note scale.
- Each feather on Home has its own note. A wrong answer is two soft notes, never a buzzer.
- `/dev/components` plays every sound. `/dev/lesson` runs a lesson with the
  feedback and "Lesson complete" screens. It saves nothing.

## Navigation and layout

- **Mobile (390 px):** the word mark, streak and XP at the top, and a bottom bar
  with Home, Learn, Practice, Progress. The current tab has a filled background
  and bold label (not colour alone).
- **Desktop (1440 px):** a top bar with the word mark, the same four items plus
  About, and the streak and XP on the right. Content is at most 1120 px wide;
  lessons at most 640 px for the reading column.
- The footer (mobile and desktop) links to About, Privacy, Limits and Credits and repeats
  "Sanket helps you practise. It can be wrong." It has a link to Settings and the sound, vibration
  and theme switches.
- **The header and the bottom bar slide off the screen** when the learner scrolls down, and come
  back on a scroll up, at the top and the end of the page, and with the keyboard focus. With
  reduced motion they always stay.
- **The gear** opens a small panel with sound, vibration and theme. It is on top of the page, so a
  lesson keeps its answers. In a lesson it has no link to `/settings`, because that would end it.
- **Settings** (`/settings`): sound, vibration, theme, the state of the camera, and a link to the
  maintainer area. A website cannot change the camera permission, so the page says how to do it.

## Learn

- **Course map:** a small dark blue panel at the top: the goal of the next lesson ("Say hello"), a
  "Start" button and Mor's tail. A feather is lit when the learner got its sign right at least
  once. The tail is only a picture here. On a phone the first lessons are on the first screen.
- **Lessons:** one card for each lesson, with a picture of a signer, a goal, the title, the signs, and
  "Done", "2 of 5 signs", "Next" or the number of signs. The goals and pictures are in
  `web/lib/lesson/cards.ts`. A lesson with no picture shows its feathers. A lesson is done when the
  learner finished it once (`lessons` in the progress), as for the badges.
- **Lessons that are not ready:** a lock and "Coming soon", and no link. A lesson is ready when every
  sign has its clip (`lessonReady` in `web/lib/course-outline.ts`), so it opens by itself. The next
  lesson is always a ready one. After the last ready lesson, Learn offers Practice.
- Under the lessons is a "Today" card (daily goal, days in a row).
  "Signs to look at again" (spaced review) is on Progress.
  While no lesson is reviewed, the review chip shows once under the lessons. When a signer
  approved every sign of a lesson, each lesson shows its own chip.
  If the course comes from the site and not from the server, the page says: "These lessons came
  with the site. Newer changes can be missing."
- **Lesson screen:** it fills the window, without the header, the tabs and the footer. At the top: a
  close button, the progress, the sound button and the gear. Then the review chip, the question, a large
  avatar with Replay, Repeat (loop), 0.5× and the view button, and the answers.
- **A lesson on a phone:** on 375 × 667 or larger, the sign, up to 4 answers and "Check" are on the
  screen without scrolling. The avatar takes the height that is left. "Check" is at the bottom,
  under the answers and never over them. The feedback, with "Continue", is at the bottom too. On a
  smaller window, a phone on its side or at 200% zoom, the page scrolls.
- **To leave a lesson:** the close button and the Back button ask "Leave the lesson?" when there are
  answers to lose. Progress is saved only at the end. After a yes, the close button goes to
  Learn, and Back goes to the page before the lesson. Back does not open the lesson again.
- **Review chip:** "Reviewed by a signer" (teal, person-with-tick icon) or
  "Not yet reviewed by a fluent signer" (grey, outlined). The chip shows on the
  course map, the lesson and the Practice camera screen.
- **The 4 exercise types**

  | # | Type | What the learner does |
  |---|---|---|
  | 1 | Which sign is this? | Watch one avatar clip, choose the word from 4. |
  | 2 | Which clip shows the word? | Read a word, watch 4 avatars, choose one. |
  | 3 | Match the pairs | Tap an avatar, then tap its word (3 pairs). |
  | 4 | Sign it yourself | Copy the avatar to the camera (3 seconds). "Skip: I have no camera now" is always there. |

- **Avatars in the answers:** in types 2 and 3, each answer has its own avatar, which repeats its
  sign. A tap on the avatar chooses the answer. "Pause" and "0.5×" work for all of them. With
  reduced motion, each avatar waits for its Play button. "Check" waits until all have loaded.
- **Feedback:** "Correct!" (teal, tick, +2 XP) or "Not this time" (orange, shows
  the right answer and what was chosen, "Watch again" button). The wrong-answer
  text says: "That's OK. You will see this sign again later in this lesson."
  Nothing is lost for a wrong answer. If the sign does not come again, the text
  stops after "That's OK." "Continue" is always there. The feather of a sign
  lights at its first right answer. "I'm not sure" (grey) is the third feedback,
  only for "Sign it yourself". The focus moves to the heading, so a screen
  reader reads the result.
- **Lesson complete:** XP earned, signs learned, days in a row, daily goal ring,
  the list of signs, "Next lesson" and "Practise these signs". The new feathers
  light one after the other in Mor's tail. A new badge also shows here. "Next
  lesson" is the next one that is not done, and "See all lessons" takes its
  place when all are done. "Practise these signs" opens Practice with only the
  signs of the lesson. It is not there when the camera can check none of them.
- **Who signs:** Noor signs the first lesson. After each of the first four lessons, one more
  signer joins: Maya, Dev, Kiran, then Ayaan. "Lesson complete" shows the new signer, who signs
  "Hello". This signer signs the next lesson. When all five have joined, they take turns. One
  signer signs the whole lesson. A repeated lesson brings nobody: its place in the course decides
  who signs it, so repeats also take turns. The card of a new signer has the review chip of
  "Hello". A learner who finished lessons before this feature does not see the earlier signers
  join, because this is not saved. The rule is in
  `web/lib/avatar/cast.ts` and needs no saved data: it follows from the finished lessons.

## The avatar and its view choices

The avatar is a placeholder until real clips exist: a grey figure with darker
hands (light theme) or lighter hands (dark theme), labelled with the sign word.

| Control | What it does | Notes |
|---|---|---|
| Replay | Plays the clip again from the start | Icon button with label "Replay" for screen readers |
| Repeat | Loops the clip until turned off | Toggle; shows pressed state (`aria-pressed`) |
| 0.5× | Plays at half speed | Toggle; most useful for hand shape |
| View | Cycles **Front view → Side view → Signer view** | Shows the view that is on. For screen readers: "Front view. Change to side view" |

When the clip has ended, a press on Repeat, 0.5× or View also plays it again. The choices stay for the
next sign on the same screen.

**View choices**

1. **Front:** the default, as if the signer is facing you.
2. **Side:** turned 90°, to see how far the hands move forward and the hand
   shape from the edge.
3. **Signer view:** from above and behind the signer, so the learner sees the
   hands the way they will see their own. This helps with left and right. The head
   is not shown, because it would hide the hands.

Clips have no audio. They never autoplay with motion for people who
chose reduced motion; they show the first frame and a play button instead.

## Practice

1. **Sign picker:** search, "From my lessons" filter, and each sign with its
   last result ("Last time: looks like", "Last time: does not look like",
   "Last time: not sure", "Not practised yet"). The privacy line is always on
   this screen.
2. **Camera screen:** the avatar card at the top ("Copy the avatar"; on a phone only the
   avatar). "Turn on camera" is on the first screen of a phone, before the details. Then the
   camera preview with a dotted outline for face and both hands, and the badge
   "Your video stays on your device".
3. **3-2-1 countdown**, then **3 seconds of recording** with a progress bar and a
   "Recording" badge, then **Checking your sign…**.
4. **One of 3 results**, always followed by the disclaimer, "Try again" and
   "Next sign".
5. **Errors:** asking for the camera, camera blocked, no camera, too dark, hands
   not visible, checker loading, checker failed.

Practice checks **one chosen sign**. It does not turn signs into text, and the
screens never use the word "translate".

## All Practice texts

These are the exact words on the screens. `{sign}` is the chosen sign word.

**Picker**

- Title: "Practice"
- "Sanket checks your sign on this device. Your video is not sent anywhere or saved."
- Desktop intro: "Pick a sign. Sign it to your camera for 3 seconds. Sanket tells you if it looks right."
- Search label: "Search signs"
- Filters: "From my lessons", and the name of the lesson after "Practise these
  signs"
- Status lines: "Last time: looks like" · "Last time: does not look like" · "Last time: not sure" · "Not practised yet"
- Button: "Practise"

**Camera**

- Title: "Practise a sign"
- Avatar card: "Copy the avatar", `{sign}`, "Watch again"
- Hint on the preview: "Keep your face and both hands inside the dotted line"
- Badge: "Your video stays on your device"
- Main button: "Record 3 seconds"
- While busy, the button says: "Get ready…" (countdown) · "Recording…" · "Checking…" · "Getting ready…" (checker loading)
- Countdown: "Get ready", then "3", "2", "1"
- Recording badge: "Recording 3 s", "2 s", "1 s"
- Checking: "Checking your sign…"

**Results**

| Result | Heading | Text | XP |
|---|---|---|---|
| Looks like | "Looks like “{sign}”" | "Your hand shape and movement look like the avatar's." | **+5 XP** |
| Does not look like | "Does not look like “{sign}” yet" | "Watch the avatar at half speed (0.5×) and try again. Look at where the hand starts and which way it moves." | **+1 XP** for practising |
| I'm not sure | "I'm not sure" | "Sanket could not tell this time. Try again in good light, with your face and both hands inside the dotted line." | **+1 XP** for practising |

While a sign has no avatar clip, the texts do not speak of the avatar:

- Avatar card: "The avatar clip of “{sign}” is not ready yet. If you know this sign, you
  can practise it now."
- Looks like: "Your hand shape and movement look right."
- Does not look like: "Try again. Think about where the hand starts and which way it moves."

From the 4th practice of a sign on one day there is no XP. The XP line then says "You have
the most XP for this sign today."

Under every result: "Sanket can be wrong. It helps you practise. It is not a
test. Only a fluent signer can tell you for sure."

Buttons: "Try again" · "Next sign".

**Errors**

| State | Heading | Text | Buttons |
|---|---|---|---|
| Asking for the camera | "Sanket needs your camera" | "To check your sign, Sanket looks at your hands through the camera for 3 seconds." "Next, your browser will ask if Sanket can use the camera. Choose **Allow**." "You can turn it off at any time." "The first time, Sanket also downloads the sign checker (about 24 MB)." | "Turn on camera" · "Not now: keep learning" |
| Camera blocked | "Camera is blocked" | "Sanket can't use your camera because it is turned off for this website." Steps: "1. Click the lock icon next to the web address. 2. Find **Camera** and choose **Allow**. 3. Reload this page." | "Try again" · "Learn without a camera" |
| No camera | "No camera found" | "We could not find a camera on this device. Connect one, or open Sanket on a phone or laptop that has a camera." "Learning with the avatar works without a camera." | "Try again" · "Go to Learn" |
| Too dark (on the preview) | "It is too dark" | "Turn on a light or face a window. Sanket needs to see your hands clearly." | (recording waits) |
| Hands not visible (on the preview) | "We can't see both hands" | "Step back a little so your face and both hands fit inside the dotted line." | (a hint under the picture; the learner can record) |
| Checker loading | "Getting Sanket ready… 64%" | "Downloading the sign checker (about 24 MB). This happens only the first time." | (button disabled: "Getting ready…") |
| Checker failed | "The sign checker did not start" | "The download may have stopped, or this browser may not work with it. Your progress is safe." "Tip: an up-to-date Chrome, Edge, Firefox or Safari works best." | "Try again" · "Learn instead" |

In the lesson exercise "Sign it yourself", the same camera rules apply, with
"Now you sign it" as the heading and "Skip: I have no camera now" as an extra
button.

## XP rules

XP are points for learning. They only go up. There are no hearts or lives and
nothing is taken away for a wrong answer.

| Action | XP |
|---|---|
| Lesson exercise answered right first time | +2 |
| Finishing a lesson (8 exercises) | +4 bonus, so up to **+20** a lesson |
| Reviewing a sign ("Signs to look at again") | +1 a sign |
| Practice result "Looks like" | +5 |
| Practice result "Does not look like" or "I'm not sure" | +1 (for practising) |

**Limit:** practising the same sign counts for XP at most **3 times a day**, so
XP stays a sign of learning, not of repeating one sign.

The limit counts every Practice result for the sign ("Looks like", "Does not look like" and
"I'm not sure"). After the 3rd practice of a sign on one day, more practice of that sign gives 0 XP
until the next day.

**"Signs to look at again"** is a card on Progress. It lists the signs that `dueSigns` says are
due, the most overdue first. "Review 3 signs" asks up to 5 of them, each as a "Which sign is this?"
with 4 words from the course. Every reviewed sign gives +1 XP, also a wrong one, and goes through
`applyAnswer`: a right sign moves up a box, and a wrong one goes back to box 1 and comes back
tomorrow. The learner can stop at any time and keeps the answers so far. A new learner does not
see the card. A due sign without its avatar clip is not asked, because its written steps would give
the word away. The card says that it is due but its animation is not ready yet, and it stays on the
list. If a clip does not load during the review, the learner can skip that sign: it saves
nothing, gives no XP, and stays on the list.

## Daily goal and streak rule

- **Daily goal:** 10, 20, **30** (default) or 50 XP a day, chosen on Progress
  ("Pick your daily goal"). The ring shows today's XP as a share of the goal,
  with the percentage in words next to it.
- **Streak rule (shown as "days in a row"):** "Do a lesson, a review or a
  practice on any day to keep your streak. If you miss a day, it starts again
  from 1. You never lose your XP or signs."
- **How days in a row are counted:** if you earned XP today, the count is the days in a row that
  end today. If you have not earned XP yet today, it is the days in a row that end yesterday, so you
  can still keep it. If yesterday had no XP either, it shows 0. Your next XP makes it 1.
- **"This week"** starts on Monday.
- A day is the learner's local calendar day. There are no notifications or
  reminders about streaks.
- "This week" shows each day: a tick for a day with XP, a dashed circle for a
  day without, and a ring for today, each with a text label for screen readers.

## Badges (achievements)

The screens say "Badges" because it is the simpler word. 10 in total:

| # | Badge | How to get it |
|---|---|---|
| 1 | First lesson | Finish your first lesson |
| 2 | Greetings done | Finish every lesson in Unit 1 |
| 3 | 10 signs | Learn 10 signs |
| 4 | 25 signs | Learn 25 signs |
| 5 | First practice | Practise a sign for the first time |
| 6 | Looks like it | Get your first "Looks like" result |
| 7 | Slow and steady | Watch signs at half speed 10 times |
| 8 | Every angle | See one sign from all 3 sides |
| 9 | 7-day streak | Earn XP on 7 days in a row |
| 10 | 30-day streak | Earn XP on 30 days in a row |

Earned badges are filled with "Earned {date}". Locked badges have a dashed
border, a lock icon and a progress bar with words ("7 of 10 times").

**How badges are counted**

- **A lesson is done** when the learner finishes it. The progress keeps the first day.
- **A sign is learned** after at least one right answer in an exercise. Each sign counts
  once. A Practice result does not count.
- **Unit 1** is the first unit of the course.
- **One watch** is one full play of the clip, from its start to its end. With Repeat, each repeat
  is a watch.
- **Half speed** counts the watches of all signs together. All of the play must be at 0.5×.
- **All 3 sides** means Front, Side and Signer view of the same sign, with one watch in each. A
  change of view during a play does not count for that play.
- A badge is never taken away. It keeps the day it was first earned.

## Your data: save, load, delete

There is no account. Progress is kept only on this device (browser storage).

- **Save a copy:** downloads a small file with XP, days in a row, signs and badges.
- **Load a copy:** reads that file on another device. First a dialog shows what is in the copy and
  what is on this device. The copy replaces the progress only after "Yes, use the copy".
- **Unreadable progress:** Sanket saves nothing over it. The learner can save the text, load a copy
  or start again.
- **No saving in this browser:** the page says that the progress is lost when it closes.
- **Delete progress:** opens a dialog: "Delete all your progress?" "This deletes
  your 340 XP, your 12-day streak, 26 signs and 5 badges from this device. You
  cannot get it back." "Want to keep a copy? Save it first." Buttons:
  "Yes, delete everything" · "Save a copy first" · "Cancel". Focus starts on
  "Cancel".

## Info pages

About, Privacy, Limits and Credits. Tabs on mobile, a side menu on desktop.
The text is in `web/app/(site)/`. The numbers follow [curriculum.md](curriculum.md): 4 units,
8 lessons and 40 signs, and Practice offers 33 of them.

- **About:** what Learn and Practice do, who makes Sanket, and "Learn from people
  too" (join a class or a Deaf community event).
- **Privacy:** the camera video never leaves the device; MediaPipe tries
  to send usage and speed data to Google, and the site blocks it; no account for learners; progress is only in
  the browser; the server holds the course, the team accounts and the review log.
  On the Progress page the learner can save a copy, load it in another browser or on
  another device, and delete everything. The copy is a file on the learner's device; we
  do not get it.
- **Limits:** Sanket can be wrong; single signs only; 40 signs for now; no check of
  facial expressions; signs differ by place; the avatar can be wrong; what "Reviewed
  by a signer" means; tips for best results.
- **Credits:** sign data, avatars, MediaPipe, fonts, open-source licence. The reviewer
  names (#194) are a placeholder in [square brackets].

## Maintainer area

For the Sanket team only (desktop and mobile). A list of all signs with a
status:

1. **Draft:** the clip is new or changed.
2. **In review:** waiting for a signer.
3. **Approved by signer:** a person on the signer list approved it.

Rules:

- Learners see "Reviewed by a signer" only when a sign is **Approved by signer**.
- Only people on the signer list can approve a sign ("Approve as signer").
- If the avatar clip changes, the sign goes back to **Draft**.
- Tabs with counts (All, Draft, In review, Approved by signer), a table (sign,
  lesson, clip version, status, reviewer, updated), and a detail panel with the
  avatar, a 3-step status, a note for the signer, and "Approve as signer" /
  "Back to draft".

## Empty, loading, offline, error and 404

| State | Heading | Main action |
|---|---|---|
| No progress yet | "Your progress starts here" | "Start lesson 1", "Load progress from a file" |
| No search results | "No signs match “thnk”" + "Did you mean" | "Show all 48 signs" |
| Loading | "Loading your course…" with grey placeholder cards | (none) |
| Offline | "You are offline" + what still works | "Try again", "Open a saved lesson" |
| Error | "Something went wrong" / "This page did not load. Your progress is safe." | "Try again", "Go to Home" |
| 404 | "We could not find that page" (avatar with "?") | "Go to Home", "Browse lessons" |

Only a page that waits for something shows the loading screen. Today no page does: the server
puts the course into the page (#209).

The error screen shows a short code (for example `LESSON_LOAD_FAILED`) to share
on GitHub.

## Accessibility

Target: **WCAG 2.2 AA**.

- **Contrast:** all text and control colours meet AA in both themes (see tokens).
- **Targets:** every button, chip and tab is at least 44 × 44 px.
- **Focus:** a 3 px focus ring (`--focus`) on everything you can tab to, never hidden.
- **No colour-only meaning:** results, feedback, review chips, the week row and
  badges each have an icon and words.
- **Reduced motion:** with `prefers-reduced-motion`, the avatar does not
  autoplay, the countdown shows numbers without animation and progress rings do
  not animate.
- **Mor's tail on Home:** the Previous and Next buttons show every sign in order, so nobody needs a
  mouse to use the feathers.
- **Sound is never needed:** it is off until the learner turns it on, and every sound goes
  with something on the screen (see [Sound and vibration](#sound-and-vibration)).
- **Screen readers:** the avatar has a text description of the sign; toggles use
  `aria-pressed`; results and errors use `role="alert"`; the delete dialog is a
  `role="alertdialog"` with focus kept inside.
- **Text size:** layouts hold up to 200% zoom; body text 16 px.
- **Camera:** Practice always has a way out without a camera ("Learn without a
  camera", "Skip: I have no camera now").

## How we write

Many learners are Deaf and read English as a second language, so:

- Short sentences, one idea each. Everyday words ("save a copy", not "export").
- Say what happened and what to do next. Never blame the learner.
- Say "Sanket can be wrong" wherever a result is shown.
- Never say "translate". Say "learn", "practise", "looks like".

## Open questions for review

For aashoday, Harish and Sanskar:

1. Are the XP numbers, the daily limit and the 30 XP default goal right?
2. Are the 10 badges right? Should "Greetings done" follow the real Unit 1 name?
3. The Credits placeholder needs the reviewer names (#194).
4. Who is on the signer list for the maintainer area?

For the Deaf reviewer or fluent signer (please review **Learn** and
**Practice**):

1. Is the "How to sign it" text for each sign correct and clear?
   (Example: "Thank you": "Touch your chin with the fingertips of a flat hand.
   Move the hand forward and down, towards the person.")
2. Are the 3 avatar views (Front, Side, Signer view) the right ones?
3. Are the Practice result words fair and respectful? Is "Does not look like
   … yet" OK?
4. Is anything in Limits wrong about ISL (face and body, regional signs)?

## Screen index

All PNGs are at 1× in [`screens/`](screens/). Mobile is 390 px wide, desktop 1440 px.

| Area | Files |
|---|---|
| Home | `home-mobile-light`, `home-mobile-dark`, `home-desktop-light`, `home-desktop-dark` |
| Course map | `course-map-mobile-light`, `course-map-mobile-dark`, `course-map-desktop-light`, `course-map-desktop-dark` |
| Lesson | `lesson-mobile-light`, `lesson-mobile-dark`, `lesson-desktop-light`, `lesson-desktop-dark` |
| Exercises | `exercise-1-which-sign-is-this`, `exercise-2-which-clip-shows-the-word`, `exercise-3-match-the-pairs`, `exercise-4-sign-it-yourself`, and `exercise-1-dark` … `exercise-4-dark` |
| Feedback | `feedback-correct`, `feedback-not-this-time`, `feedback-correct-dark`, `feedback-not-this-time-dark` |
| Lesson complete | `lesson-complete-mobile-light`, `lesson-complete-mobile-dark`, `lesson-complete-desktop-light`, `lesson-complete-desktop-dark` |
| Sign picker | `sign-picker-mobile-light`, `sign-picker-mobile-dark`, `sign-picker-desktop-light`, `sign-picker-desktop-dark` |
| Camera flow | `camera-ready`, `countdown-3-2-1`, `recording-3-seconds`, `checking-your-sign`, `camera-ready-dark`, `countdown-dark`, `recording-dark`, `checking-dark`, `camera-desktop-light`, `camera-desktop-dark` |
| Results | `result-looks-like`, `result-does-not-look-like`, `result-i-m-not-sure`, `looks-like-dark`, `does-not-look-like-dark`, `not-sure-dark`, `result-desktop-light`, `result-desktop-dark` |
| Practice errors | `ask-for-camera`, `camera-blocked`, `no-camera`, `too-dark`, `hands-not-visible`, `checker-loading`, `checker-failed`, each also `-dark` |
| Progress | `progress-mobile-light`, `progress-mobile-dark`, `progress-desktop-light`, `progress-desktop-dark`, `reset-dialog-mobile`, `reset-dialog-dark`, `reset-dialog-desktop` |
| Info pages | `about-`, `privacy-`, `limits-`, `credits-` each as `mobile-light`, `mobile-dark`, `desktop-light`, `desktop-dark` |
| Maintainer | `maintainer-desktop-light`, `maintainer-desktop-dark`, `maintainer-mobile-light`, `maintainer-mobile-dark` |
| States | `empty-progress`, `empty-no-search-results`, `loading-course`, `offline`, `error`, `404-mobile`, `404-desktop`, each also `-dark` |
| Parts | `avatar-clip` |
