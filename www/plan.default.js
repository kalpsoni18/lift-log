/* Bundled starting plan. The live plan comes from Supabase (liftlog_plans) once you sign in,
   and replaces this whenever its version number is higher. weekday: 0 = Sunday ... 6 = Saturday. */
window.LIFTLOG_DEFAULT_PLAN = {
  name: "Trainer 5-day split",
  version: 1,
  note: "Personal trainer plan, Nov 2026",
  days: [
    { key: "LEGS", name: "Legs", weekday: 1, exercises: [
      { name: "Leg extension", sets: 3, target: "2–3 × 15–25" },
      { name: "Hack squat / leg press", sets: 4, target: "4 × 10–15" },
      { name: "Seated / lying hamstring curl", sets: 3, target: "3 × 15–20" },
      { name: "Calf raise", sets: 3, target: "3 × 15–20" }
    ]},
    { key: "CHEST", name: "Chest & Shoulders", weekday: 2, exercises: [
      { name: "Pec deck", sets: 3, target: "2–3 × 12–15" },
      { name: "Incline DB press", sets: 3, target: "3 × 10–12" },
      { name: "Machine chest press", sets: 2, target: "2 × 12–15" },
      { name: "Rear-delt fly / reverse pec deck", sets: 3, target: "3 × 15–20" },
      { name: "DB / machine lateral raise", sets: 4, target: "3–4 × 15–20" }
    ]},
    { key: "ARMS", name: "Arms + Forearms", weekday: 3, exercises: [
      { name: "Triceps pushdown (bar/rope)", sets: 2, target: "2 × 8–15" },
      { name: "EZ-bar curl", sets: 2, target: "2 × 10–12" },
      { name: "Overhead cable triceps ext.", sets: 2, target: "2 × 12–15" },
      { name: "Hammer curl", sets: 2, target: "2 × 10–15" },
      { name: "Wrist curl", sets: 2, target: "2 × 12–20" },
      { name: "Reverse wrist curl", sets: 2, target: "2 × 12–20" }
    ]},
    { key: "BACK", name: "Back + Forearms", weekday: 5, exercises: [
      { name: "Lat pulldown", sets: 4, target: "4 × 10–15" },
      { name: "Cable pullover", sets: 2, target: "2 × 12–15" },
      { name: "T-bar row", sets: 4, target: "4 × 8–12" },
      { name: "Machine row", sets: 3, target: "3 × 15–20" },
      { name: "Wrist curl", sets: 2, target: "2 × 12–20" },
      { name: "Reverse wrist curl", sets: 2, target: "2 × 12–20" }
    ]},
    { key: "SHARMS", name: "Shoulders & Arms", weekday: 6, exercises: [
      { name: "Straight-bar front raise", sets: 3, target: "2–3 × 12–15" },
      { name: "DB lateral raise", sets: 4, target: "4 × 12–15" },
      { name: "Triceps pushdown", sets: 3, target: "3 × 10–15" },
      { name: "Cable curl", sets: 3, target: "3 × 10–15" },
      { name: "DB skull crusher", sets: 2, target: "2 × 12–15" },
      { name: "Alternating DB curl", sets: 2, target: "2 × 10/arm" }
    ]}
  ]
};
