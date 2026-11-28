# Harbourline University · School Campus Days

A live mockup (Vue 3 + Vite + TypeScript) of the School Campus Days tool for **Harbourline University** (a fictional Australian university). Partner high schools register their Year 11 and Year 12 students and choose preferred dates; the Future Students team manages students, dates and schools, then **places** each school on campus days within a daily quota. All data is mock data in memory (`src/data/mock.ts`), so a refresh resets it.

```bash
npm install
npm run dev
```

## Placement

`src/lib/placement.ts` runs a greedy algorithm. It repeatedly opens the date that can take the most unplaced students within that day's quota. On regular days it may go a little over the quota (the **allowed overage**, 10% by default) only to keep a school's year group together. A school and year group with no other date left is filled first, and a school may be split across dates. Schools that haven't finished registering are left out of the placement. Students left with no date go on the **waitlist**: their school picked no dates, picked only blocked days, or there was no room.

The results screen shows 8 key figures and three views: by school (compact or table), by date, and students, each with filters.

The Excel export (`src/lib/exportExcel.ts`) follows what's on screen and has three sheets: **Chosen dates**, **Student lists** and **Summary by date**. Students, dates and schools can be exported too.
