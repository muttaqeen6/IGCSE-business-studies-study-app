# Business HQ
<img width="1900" height="866" alt="image" src="https://github.com/user-attachments/assets/07da1c97-d5db-4d8a-8e4e-df70ff12bd90" />

A private study app for Cambridge IGCSE Business 0264, May/June 2027. It runs on
your own computer. There is no account and no server, and it needs no internet
once installed.

## Commands

Needs Node.js 22.12 or newer.

```powershell
npm install       # once
npm run dev       # start the app, then open http://localhost:5264
npm test          # run the unit tests
npm run build     # type check and build into dist/
npm run preview   # serve the built app at http://localhost:5264
```

Stop the app with Ctrl+C. The port is fixed at 5264 because the browser ties your
saved data to the exact address. If the port is busy, the app is probably already
running in another window.

If the app opens as plain unstyled text, npm skipped a Windows component during
install. Run `npm install` again and restart the app.

## Build phases

- [x] 1. Data model, syllabus, design system, navigation
- [x] 2. Scheduler, Today screen, progress
- [x] 3. Session mode, reviews, mistake log
- [ ] 4. Practice tools and formulas
- [ ] 5. Weekly review, export and import, mobile polish

## Your data

Everything is in this browser's LocalStorage under `business-hq`. Clearing site
data deletes it, and there is no export until phase 5.

If saved data is damaged, the app keeps every entry it can read and stores the
original for download under Settings. If the data came from a newer version of the
app, it is left untouched and saving is turned off.

## Where things are

| Path | Contents |
| --- | --- |
| `src/data/syllabus.ts` | All 61 subtopics and their checklist points |
| `src/data/examSkills.ts` | Command words and answer structures |
| `src/lib/state.ts` | Shape of saved data and safe loading |
| `src/lib/progress.ts` | Content status, accuracy and mastery |
| `src/lib/tasks.ts` | Every study task, generated from the syllabus |
| `src/lib/scheduler.ts` | Lays tasks and reviews onto days |
| `src/lib/reviews.ts` | Review dates |
| `src/lib/session.ts` | Study timer and session steps |
| `src/lib/mistakes.ts` | Mistake quiz rules |
| `src/lib/recommend.ts` | Which topics to work on, and why |
| `src/screens/` | The five screens |

You can reword syllabus text, but never change an ID. Progress is saved against it.

## Decisions made where the brief was open

- **Rest day.** Settings has one row of study days. Any day left off is a rest day,
  so there is no separate rest day setting to contradict it.
- **Mastery.** The percentage pools the marks from your latest three attempts.
  Secure also needs two different days that each reached 75% on 10 or more marks.
  If later results drop below 75%, the topic stops being Secure.
- **Content status.** Ticking the first point of a new topic moves it to Learning.
  After that only you change the status. Unticking never moves it back.
- **The plan is calculated, not stored.** It is worked out again from the syllabus,
  your settings and what you have finished. Finished work is saved by task, so moving
  a date cannot duplicate or lose anything.
- **Phases.** Diagnostic, content, mixed and timed work get about 5%, 58%, 16% and 21%
  of the days before Paper 1. The days between the papers are for Paper 2.
- **Task lengths** are estimates written for this app: 15 to 45 minutes, 90 for a full
  paper and 10 for a review.
- **When work does not fit,** tasks are first shortened to 75%, then 60%. After that
  whole kinds are dropped in this order: cumulative reviews, diagnostics, weak topic
  sessions, extra papers, exam skills, mixed revision, calculations, topic practice.
  Full papers are never shortened. The app lists everything left out.
- **Daily minutes** start at 45, the longest normal task. A full paper needs 90, so a
  lower limit leaves papers out and says so.
- **Finishing tasks moves the topic.** All learning tasks done means Notes done. Adding
  the practice task means Content done, which starts the reviews. Setting a status by
  hand also removes the matching tasks, and moving it back restores them.
- **Reviews.** If several are overdue for one topic, one review settles them all. If
  you finish a topic after Paper 1, its reviews aim at Paper 2.
- **Timer.** A finished focus block runs into its break. After the break the timer
  waits for you, so a forgotten session logs one focus block at most. Breaks and
  pauses are never logged. There is no sound; the browser tab title shows the time.
- **Session steps.** Learning and revision tasks use all five steps. Practice, reviews,
  diagnostics and papers start at Recall, because reading first would spoil the test.
- **Session time.** A task finished in a session counts its timed minutes for that day.
  With under a minute on the timer, or with Mark done, it counts the planned minutes.
- **Mistakes.** Two right answers on different days resolve a mistake. A wrong answer
  sends it back to Needs review. You can also set the status yourself.
- **Recommended topics** score one point for each percent of accuracy below 75, 10 for
  each open mistake (up to 5) and one for each day since the last review after a week
  (up to 30). Pinned topics always come first. Pins do not change the plan.
- **Busy days** are whole days off.
- **Streak** counts days with a finished task. Rest and busy days do not break it. A
  timed session of a minute or more also counts.
- **Two tabs.** A change in one tab appears in the other.
- **Exam skills.** The guidance and examples were written for this app. They are
  not Cambridge wording.
- **Syllabus.** The content comes from the project brief and has not been checked
  against the official Cambridge document.
