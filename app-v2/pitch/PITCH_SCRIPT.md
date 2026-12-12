# Lift Log v2 pitch: speaker script (English + Hinglish)

5 minutes, 9 slides. Built from `app-v2/PITCH_BRIEF.md` (status 2026-12-12, app 1.6.0). The same text is in each slide's speaker notes.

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

## Slide 7: Offline-first app on Supabase, with Claude for weekly summaries

**English:** How it works. The app is Expo with TypeScript and saves every set on the phone first, because gyms have bad signal. It syncs to Supabase, where row-level security means a user's rows are readable only by them or a trainer they linked. For the weekly summary, a server function sends only the week's numbers to Claude, never raw logs, and the key stays on the server. Data is encrypted in transit and at rest, and Apple Health access is read-only.

**Hinglish:** Ye kaise kaam karta hai. App Expo aur TypeScript mein hai, har set pehle phone pe save hota hai kyunki gym mein signal kharab hota hai. Phir Supabase pe sync, jahan row-level security ki wajah se user ka data sirf wo khud ya uska linked trainer padh sakta hai. Weekly summary ke liye server function sirf hafte ke numbers Claude ko bhejta hai, raw logs kabhi nahi, aur key server pe hi rehti hai. Data transit mein aur stored dono jagah encrypted hai, aur Apple Health sirf read-only hai.

## Slide 8: Built today in v1.6.0, and what comes next

**English:** What's real today in version 1.6.0, and what's next. The core app, insights, two-step login and Apple Health workout import through a Shortcut are built. Trainer view and the widget are built and in final testing; the AI summary needs its server key set. Next: Google, Apple and company SSO, a live Apple Health connection and WHOOP import, trainer dashboard polish, Android, a live WHOOP connection, AI form tips and TestFlight.

**Hinglish:** Version 1.6.0 mein aaj kya real hai aur aage kya. Core app, insights, two-step login aur Shortcut se Apple Health workout import bane hue hain. Trainer view aur widget bane hain aur final testing mein hain; AI summary ke liye server key set karni hai. Aage: Google, Apple aur company SSO, live Apple Health connection aur WHOOP import, trainer dashboard polish, Android, live WHOOP connection, AI form tips aur TestFlight.

## Slide 9: Your trainer's plan, with a coach in your pocket

**English:** That's Lift Log: a working app today, early numbers that show it helps, and a clear next step. Your trainer's plan, with a coach in your pocket. Happy to take questions or show it live.

**Hinglish:** Toh ye hai Lift Log: aaj ek working app, early numbers jo dikhate hain ki ye kaam karta hai, aur next step clear hai. Your trainer's plan, with a coach in your pocket. Questions poochiye, ya main live dikha sakta hoon.

## If asked: "Is it HIPAA compliant?"

**Don't claim HIPAA compliance or "HIPAA ready".**

**English:** "It's built with encryption in transit and at rest and per-user access rules. A HIPAA-ready setup, meaning a signed agreement with the database provider, a dedicated project and audit logging, is a roadmap step if we serve clinics."

**Hinglish:** "Ye encryption, transit mein aur stored dono, aur per-user access rules ke saath bana hai. HIPAA-ready setup, matlab database provider ke saath signed agreement, alag project aur audit logging, ye roadmap step hai agar hum clinics ko serve karte hain."

## Before presenting

- Decide: "personal project" or "early product".
- If demoing live: confirm the AI summary key is set and the trainer link works with two accounts.
- The Apple Health Shortcut import hasn't been tested with a real Shortcut yet; don't demo it live unless you've tried it.
- Don't claim database-enforced two-step verification for trainer reads (written, not applied).
