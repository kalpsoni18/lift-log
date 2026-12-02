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
  ,nutrition: {
    name: "Trainer diet + tiffin + 2 whey shakes",
    note: "Trainer's plan (tiffin + extra meal split through the day) with 2 whey shakes, chia and kiwis for fiber.",
    rules: [
      "Water 3–3.5 L a day",
      "No caffeine after 2 pm. Pre-workout: ½ scoop, by 6 pm",
      "Last meal finished by about 9 pm",
      "Waist up more than 0.5\" in a month: drop shake 2 first"
    ],
    weekday: [
      { id: "breakfast", time: "7:00", name: "Breakfast", items: "2 eggs on 2 slices toast with butter · 2 tbsp chia (soaked)", kcal: 460, protein: 22 },
      { id: "tiffin-am", time: "10:30", name: "Tiffin breakfast", tiffin: "am", items: "Tiffin oats", kcal: 395, protein: 24 },
      { id: "lunch", time: "13:00", name: "Lunch", tiffin: "lunch", items: "Tiffin lunch + 250 g potatoes", kcal: 750, protein: 41 },
      { id: "snack", time: "15:30", name: "Snack", items: "200 g Greek yogurt · 1 apple · 2 boiled eggs · 2 kiwis", kcal: 475, protein: 35 },
      { id: "pregym", time: "17:45", name: "Pre-gym", trainingOnly: true, items: "1 banana · 2 slices toast with 20 g peanut butter · ½ scoop pre-workout", kcal: 420, protein: 12 },
      { id: "shake1", time: "19:45", name: "Shake 1 · post-gym", items: "1 scoop whey + 300 ml milk + creatine", kcal: 305, protein: 34 },
      { id: "dinner", time: "20:15", name: "Dinner", tiffin: "dinner", items: "Tiffin dinner + 250 g potatoes", kcal: 665, protein: 25 },
      { id: "shake2", time: "22:15", name: "Shake 2 · before bed", items: "1 scoop whey in water", kcal: 120, protein: 24 }
    ],
    weekend: [
      { id: "breakfast", time: "8:00", name: "Breakfast", items: "2 eggs on 2 slices toast with butter · 2 tbsp chia (soaked)", kcal: 460, protein: 22 },
      { id: "oats", time: "10:30", name: "Oats", items: "80 g oats + 250 ml milk + 100 g Greek yogurt + berries", kcal: 520, protein: 30 },
      { id: "lunch", time: "13:00", name: "Lunch", items: "Paneer bhurji (100 g paneer) + 2 roti + cucumber salad + 250 g potatoes", kcal: 750, protein: 33 },
      { id: "snack", time: "15:30", name: "Snack", items: "200 g Greek yogurt · 1 apple · 2 boiled eggs · 2 kiwis", kcal: 475, protein: 35 },
      { id: "pregym", time: "17:45", name: "Pre-gym", trainingOnly: true, items: "1 banana · 2 slices toast with 20 g peanut butter · ½ scoop pre-workout", kcal: 420, protein: 12 },
      { id: "shake1", time: "19:45", name: "Shake 1", items: "1 scoop whey + 300 ml milk + creatine", kcal: 305, protein: 34 },
      { id: "dinner", time: "20:15", name: "Dinner", items: "Soya chunk sabzi (50 g dry) + 150 g rice + veg + 250 g potatoes", kcal: 690, protein: 37 },
      { id: "shake2", time: "22:15", name: "Shake 2 · before bed", items: "1 scoop whey in water", kcal: 120, protein: 24 }
    ],
    supplements: [
      { id: "creatine", name: "Creatine", dose: "5 g", when: "In shake 1 (any time on rest days)" },
      { id: "d3k2", name: "Vitamin D3 + K2", dose: "1 serving", when: "Breakfast, with the eggs" },
      { id: "omega3", name: "Omega-3", dose: "1 serving", when: "Breakfast" },
      { id: "probiotic", name: "Probiotic + prebiotic", dose: "as labelled", when: "Morning" },
      { id: "zinc", name: "Zinc", dose: "as labelled", when: "Lunch, away from milk" },
      { id: "magnesium", name: "Magnesium", dose: "as labelled", when: "About 1 h before bed" }
    ],
    waterTarget: 3.5,
    tiffinMenu: {
      "2026-11-30": { am: "Mix Berries Oats", lunch: "Paneer Shawarma Bowl", dinner: "Broccoli Couscous Chickpea Salad" },
      "2026-12-01": { am: "Coffee Tiramisu Oats", lunch: "Tandoori Paneer Bowl", dinner: "Red Sauce Pasta + Tex Mex Soya" },
      "2026-12-02": { am: "Choco PB Oats", lunch: "Honey Pepper Paneer + Fried Rice", dinner: "Masala Kala Chana Salad" },
      "2026-12-03": { am: "Apple Banana Oats", lunch: "Paneer Burrito Bowl", dinner: "Pan Asian Noodle + Chilli Soya" },
      "2026-12-04": { am: "Mango Cheesecake Oats", lunch: "Palak Paneer + Roti", dinner: "Sprout Moong Salad" }
    }
  }
};
