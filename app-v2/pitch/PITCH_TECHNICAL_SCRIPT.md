# Lift Log v2 pitch + technical deep dive: speaker script (English + Hinglish)

18 slides, about 12–15 minutes. Slides 1–6 and 17–18 are the pitch; slides 7–16 are the technical deep dive (skip them for a 5-minute version). Built from `app-v2/PITCH_BRIEF.md` (app 1.6.0) and `app-v2/SYSTEM_DESIGN.md`, cross-checked against the code. The same text is in each slide's speaker notes.

## Slide 1: LIFT LOG

**English:** Hi, I'm Kalp. This is Lift Log, a workout app for people who train with a personal trainer. In five minutes: the problem, the app, early numbers from real data, how it's built, and what's next.

**Hinglish:** Hi, main Kalp hoon. Ye Lift Log hai, un logon ke liye workout app jo personal trainer ke saath train karte hain. Paanch minute mein: problem, app, real data ke early numbers, ye kaise bana hai, aur aage kya hai.

## Slide 2: Trainer plans live in PDFs, and progress lives nowhere

**English:** People who train with a personal trainer get the plan as a PDF or a WhatsApp message. They log in a notes app, they can't see their own progress, and the trainer only hears what the client remembers.

**Hinglish:** Jo log trainer ke saath train karte hain unko plan PDF ya WhatsApp message pe milta hai. Wo notes app mein log karte hain, apna progress dikhta nahi, aur trainer ko sirf utna pata chalta hai jitna client ko yaad rehta hai.

## Slide 3: The plan stays the trainer's; the app coaches inside it

**English:** The difference: the plan stays the trainer's. The app only coaches inside it. Each exercise shows the target, what I lifted last time and what to lift today. Tick a set and the rest timer starts. When I'm done, one tap sends it to my trainer.

**Hinglish:** Farak ye hai: plan trainer ka hi rehta hai. App sirf uske andar coach karta hai. Har exercise pe target, pichli baar kitna uthaya, aur aaj kitna uthana hai dikhta hai. Set tick karo, rest timer chalu. Khatam hone pe ek tap mein trainer ko chala jaata hai.

## Slide 4: Insights, history and a trainer view in one app

**English:** Beyond logging: an Insights tab with a weekly AI summary, readiness from WHOOP and strength trends. History with PR trophies. A trainer view where the trainer sees linked athletes and sends a new plan. Plus food, cardio, body, Apple Health workout import through a Shortcut, streaks, dark mode and a widget.

**Hinglish:** Logging ke alawa: Insights tab mein weekly AI summary, WHOOP se readiness aur strength trends. History mein PR trophies. Trainer view jahan trainer linked athletes dekhta hai aur naya plan bhejta hai. Saath mein food, cardio, body, Shortcut se Apple Health workout import, streak, dark mode aur widget.

## Slide 5: Early personal data: big strength gains in two weeks

**English:** These are early numbers from my own data, checked against the database today. Hamstring curl up 55 percent, leg press up 35, using the same formula the app shows. Eight workouts in fourteen days. It's one person over two weeks, so treat it as early personal data, not a study.

**Hinglish:** Ye mere apne data ke early numbers hain, aaj database se check kiye. Hamstring curl 55 percent upar, leg press 35 percent, same formula jo app dikhata hai. Chaudah din mein aath workouts. Ek insaan, do hafte, toh ise early personal data samjho, study nahi.

## Slide 6: Sleep 7.5 hours or more and recovery is 15 points higher

**English:** Because WHOOP recovery sits next to training, the app can link habits to results. Nights under six and a half hours averaged 55 percent recovery; seven and a half hours or more, 70. That's a 15-point gap, and it drives the daily readiness card.

**Hinglish:** WHOOP recovery training ke saath hai, toh app habits ko results se jod sakta hai. Saadhe chhe ghante se kam neend wali raaton mein recovery 55 percent, saadhe saat ya zyada mein 70 percent. 15 point ka gap, aur isi se roz ka readiness card banta hai.

## Slide 7: Under the hood

**English:** Now the technical side: how version 1.6.0 is actually built and how the pieces talk to each other. About two thousand lines of TypeScript, 42 unit tests, three server functions, and a Postgres database with row-level security on every table.

**Hinglish:** Ab technical side: version 1.6.0 actually kaise bana hai aur pieces aapas mein kaise baat karte hain. Lagbhag do hazaar lines TypeScript, 42 unit tests, teen server functions, aur Postgres database jismein har table pe row-level security hai.

## Slide 8: Architecture: working copy on phone, shared copy in cloud

**English:** The phone holds the working copy in AsyncStorage, the login session lives in the Keychain, and the widget reads a shared app group. Supabase is the shared copy: Auth, Postgres with row-level security, and three Deno edge functions. Only the weekly-summary function talks to Claude. The old v1 app writes the same tables, so both apps stay in sync.

**Hinglish:** Phone pe working copy AsyncStorage mein rehti hai, login session Keychain mein, aur widget shared app group se padhta hai. Supabase shared copy hai: Auth, row-level security wala Postgres, aur teen Deno edge functions. Sirf weekly-summary function Claude se baat karta hai. Purana v1 app bhi same tables mein likhta hai, toh dono sync mein rehte hain.

## Slide 9: Pure logic sits outside the UI, so it's testable without a phone

**English:** The code is split so all the logic that matters is pure functions: the recommendation engine, session merging, sync batching, insights, the MFA gate, Apple Health mapping. That's what the 42 tests cover. The screens themselves aren't unit-tested yet.

**Hinglish:** Code aise split kiya hai ki jo logic important hai wo sab pure functions hain: recommendation engine, session merge, sync batching, insights, MFA gate, Apple Health mapping. 42 tests yahi cover karte hain. Screens ke unit tests abhi nahi hain.

## Slide 10: One flexible records table, locked per user by row-level security

**English:** Data model. One flexible records table: the kind says what it is, the payload is JSON, and a client timestamp decides which edit wins. Plans are versioned. Every table has row-level security, so a user only ever reads their own rows, and a trainer only through a link. One honest open item: the database rule that requires two-step login for trainer reads is written but not applied yet; today the app and the trainer function enforce it.

**Hinglish:** Data model. Ek flexible records table: kind batata hai ye kya hai, payload JSON hai, aur client timestamp decide karta hai kaunsa edit jeetega. Plans versioned hain. Har table pe row-level security hai, toh user sirf apni rows padhta hai, aur trainer sirf link ke through. Ek honest open item: trainer reads ke liye two-step wala database rule likha hai par apply nahi hua; abhi app aur trainer function enforce karte hain.

## Slide 11: Offline-first sync: write locally, pull before push, newest edit wins

**English:** Sync is designed for a gym with no signal. Every write lands on the phone first. Sync pulls before it pushes, the newest edit wins, and it only clears the dirty flag if the row didn't change while it was being sent. Plans only apply if their version is higher. There's one known gap with simultaneous v1 edits, which needs a server-side check.

**Hinglish:** Sync aise design kiya hai ki gym mein signal na ho tab bhi chale. Har write pehle phone pe. Sync pehle pull karta hai phir push, newest edit jeetta hai, aur dirty flag tabhi clear hota hai jab bhejte waqt row change na hui ho. Plan tabhi apply hota hai jab version bada ho. Ek known gap hai v1 ke saath-saath edits ka, uske liye server-side check chahiye.

## Slide 12: Double progression: the engine that picks the next weight

**English:** The recommendation engine is a pure function with four rules. If you hit the top of the range on every set, it adds weight. If you missed the bottom, it drops ten percent. Otherwise it asks for one more rep. On the right: last Friday's lat pulldown gives today's target of 100 pounds for 14. It never touches the trainer's exercises or ranges.

**Hinglish:** Recommendation engine ek pure function hai, chaar rules ke saath. Har set mein range ka top hit kiya toh weight badhata hai. Range ka bottom miss kiya toh dus percent kam. Warna ek rep zyada. Right side: pichle Friday ke lat pulldown se aaj ka target 100 pound pe 14 reps. Trainer ke exercises ya range ko kabhi touch nahi karta.

## Slide 13: Login and two-step verification: the gate fails closed

**English:** Login. If there's a session in the Keychain, the app asks a gate function what to do. It's cached per user so offline athletes still get in, and it fails closed: if it can't verify, you don't get in. Trainers must set up two-step verification. Signing out syncs first and wipes the phone, and switching accounts wipes too, so data never leaks between people.

**Hinglish:** Login. Keychain mein session hai toh app ek gate function se poochta hai kya karna hai. Ye per user cache hota hai taaki offline athletes bhi andar aa sakein, aur fail closed hai: verify nahi hua toh entry nahi. Trainers ko two-step setup karna zaroori hai. Sign out pehle sync karta hai phir phone wipe, aur account switch pe bhi wipe, taaki data kabhi ek insaan se doosre tak na jaaye.

## Slide 14: Three server functions do the work the phone must not

**English:** Three edge functions handle anything the phone shouldn't do with its own key. The trainer function handles linking and plan pushes and requires a trainer with a two-step session. The weekly summary aggregates the week and sends only totals to Claude, cached once per week. Delete account removes only Lift Log data, and only removes the login if there's no NoBS Money data on the same account.

**Hinglish:** Teen edge functions wo kaam karte hain jo phone apni key se nahi karna chahiye. Trainer function linking aur plan push handle karta hai, aur trainer ke liye two-step session chahiye. Weekly summary hafte ka total nikaal ke sirf totals Claude ko bhejta hai, hafte mein ek baar cache. Delete account sirf Lift Log data hataata hai, aur login tabhi hataata hai jab us account pe NoBS Money ka data na ho.

## Slide 15: From commit to phone with no paid Apple account

**English:** Delivery costs nothing. A commit triggers an Expo prebuild and an unsigned Xcode build on a macOS runner, which is zipped into an IPA, attached to a GitHub release and listed in an AltStore source. AltStore signs it on the phone. v2 has its own bundle id so it installs next to v1. The free Apple ID limits are why Apple Health comes in through a Shortcut.

**Hinglish:** Delivery ka kharcha zero hai. Commit pe Expo prebuild aur unsigned Xcode build macOS runner pe chalta hai, IPA banta hai, GitHub release pe lagta hai aur AltStore source mein list hota hai. AltStore phone pe sign karta hai. v2 ka alag bundle id hai toh v1 ke saath install hota hai. Free Apple ID ki limits ki wajah se Apple Health Shortcut se aata hai.

## Slide 16: What's tested, what isn't, and the main risks

**English:** Being upfront: 42 unit tests cover the logic. What isn't tested yet is end-to-end against the real database, the two-account security test, the UI, and the newest pieces live. The biggest risk is that the database project is shared with another app of mine, so changes there need care. Each of these is on the plan.

**Hinglish:** Seedhi baat: 42 unit tests logic cover karte hain. Abhi test nahi hua: real database ke saath end-to-end, two-account security test, UI, aur naye pieces live. Sabse bada risk ye hai ki database project mere ek aur app ke saath shared hai, toh wahan changes dhyan se karne padte hain. Ye sab plan mein hai.

## Slide 17: Built today in v1.6.0, and what comes next

**English:** What's real today in version 1.6.0, and what's next. The core app, insights, two-step login and Apple Health workout import through a Shortcut are built. Trainer view and the widget are built and in final testing; the AI summary needs its server key set. Next: Google, Apple and company SSO, a live Apple Health connection and WHOOP import, trainer dashboard polish, Android, a live WHOOP connection, AI form tips and TestFlight.

**Hinglish:** Version 1.6.0 mein aaj kya real hai aur aage kya. Core app, insights, two-step login aur Shortcut se Apple Health workout import bane hue hain. Trainer view aur widget bane hain aur final testing mein hain; AI summary ke liye server key set karni hai. Aage: Google, Apple aur company SSO, live Apple Health connection aur WHOOP import, trainer dashboard polish, Android, live WHOOP connection, AI form tips aur TestFlight.

## Slide 18: Your trainer's plan, with a coach in your pocket

**English:** That's Lift Log: a working app today, early numbers that show it helps, and a clear next step. Your trainer's plan, with a coach in your pocket. Happy to take questions or show it live.

**Hinglish:** Toh ye hai Lift Log: aaj ek working app, early numbers jo dikhate hain ki ye kaam karta hai, aur next step clear hai. Your trainer's plan, with a coach in your pocket. Questions poochiye, ya main live dikha sakta hoon.

## If asked: "Is it HIPAA compliant?"

**Don't claim HIPAA compliance or "HIPAA ready".**

**English:** "It's built with encryption in transit and at rest and per-user access rules. A HIPAA-ready setup, meaning a signed agreement with the database provider, a dedicated project and audit logging, is a roadmap step if we serve clinics."

**Hinglish:** "Ye encryption, transit mein aur stored dono, aur per-user access rules ke saath bana hai. HIPAA-ready setup, matlab database provider ke saath signed agreement, alag project aur audit logging, ye roadmap step hai agar hum clinics ko serve karte hain."

## Before presenting

- Decide: "personal project" or "early product".
- If demoing live: confirm the AI summary key is set and the trainer link works with two accounts.
- Don't demo the Apple Health Shortcut live unless you've tried it.
- Don't claim database-enforced two-step verification for trainer reads (written, not applied).
