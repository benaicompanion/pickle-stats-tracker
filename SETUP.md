# Pickleball Stats Tracker - Setup Complete! 🎾

## What's Been Built

A complete pickleball match tracking system with:
- ✅ **PostgreSQL database schema** (Supabase)
- ✅ **Next.js web app** for data entry
- ✅ **Deployed to Vercel** (live production site)
- ✅ **Comprehensive metrics guide**

---

## 🚀 Live Links

**Production App:** https://webapp-sepia-one.vercel.app
**Metrics Guide (Google Doc):** https://docs.google.com/document/d/1GdgzjFaqQk8VGoBseOf1ijfgBAlS0YdXVSz2di3JE2k/edit
**Metrics Guide (HTML):** https://drive.google.com/file/d/1jCNQ2c_iMbjepWeAIfp01bupNAuoCmJR/view
**GitHub Repo:** https://github.com/benaicompanion/pickle-stats-tracker

---

## ⚠️ Important: Run Database Schema First

The app is deployed but **won't work yet** because the database tables haven't been created.

### How to Set Up the Database:

1. Go to **Supabase Dashboard**: https://supabase.com/dashboard/project/oyoneqmbhnginwaetnfd
2. Click **SQL Editor** in the left sidebar
3. Click **New Query**
4. Open `supabase-schema.sql` in this folder
5. Copy the entire contents
6. Paste into the Supabase SQL Editor
7. Click **Run**

This creates all tables, views, and functions needed for the app.

---

## 📊 What the System Tracks

### Per Match:
- Players, DUPR ratings, venue, tournament context
- Match format (singles/doubles, best of 3/5)
- Video URL for reference

### Per Rally:
- Score at start
- Serving team & position
- Total shots, duration
- Outcome (ace, winner, error, fault)

### Per Shot (22 shot types!):
- **Starting:** Serve, Return
- **Third Shot:** Drop, Drive
- **Kitchen:** Dink
- **Attack:** Speed-up, Volley, Overhead, Roll, Flick, Punch, Counter, Poach, Drive, Topspin Drive
- **Defense:** Reset, Block, Slice, Lob, Backhand Roll
- **Specialty:** Erne, ATP

### Shot Attributes:
- Hand (forehand/backhand/two-handed)
- Placement (9-zone court grid)
- Speed, spin, height
- Quality rating (1-5)
- Context flags (attackable, transition, kitchen)

### Derived Analytics:
- Rally win %
- Winners, forced/unforced errors
- Impact score (winners - unforced errors)
- Reset success %
- Aggression index
- Clutch factor (performance on game/match point)
- Shot type breakdown

---

## 🎯 How to Use It

### Recording Your Own Matches:

1. Go to https://webapp-sepia-one.vercel.app
2. Click **Start New Match**
3. For each rally:
   - Click **Start Rally**
   - For each shot, select:
     - Player who hit it
     - Forehand/backhand
     - Shot type
     - Result (in/winner/error/out/net)
   - Rally auto-ends when a terminal shot is recorded
4. Score and serve tracking happen automatically

### Recording from YouTube:

Same process, but you can pause/rewind to capture more detail:
- Add placement zones
- Rate shot quality
- Mark context flags

---

## 📝 Files in This Repo

```
pickle-stats-tracker/
├── supabase-schema.sql       # Database schema (run this in Supabase!)
├── metrics-guide.html         # Complete reference guide
├── webapp/                    # Next.js app
│   ├── app/page.tsx          # Main stat-tracking UI
│   ├── lib/supabase.ts       # Database client
│   └── lib/database.types.ts # TypeScript types
└── README.md                  # Documentation
```

---

## 🔧 Supabase Credentials

Stored in `/Users/benaicompanion/clawd/credentials/supabase/`:
- Project URL: `https://oyoneqmbhnginwaetnfd.supabase.co`
- Anon Key: Already configured in Vercel env vars
- DB Password: `muxvyj-bupdi3-xYxbyc`

---

## 🎥 Next Steps

1. **Run the schema** (see instructions above)
2. **Test the app** with a YouTube match
3. **Refine the UI** based on your workflow
4. **Add features** as needed:
   - Player profiles
   - Match history
   - Comparison views
   - Export to CSV/PDF

---

## 💡 Ideas for Future

- **Scout Recruiting**: Hire gig workers to track local tournaments
- **Computer Vision**: Auto-track from camera feeds (like SwingVision)
- **API**: Sell data access to coaches, media, sponsors
- **Youth Academy Integration**: Use this at your pickleball academy for player development tracking

---

**Questions?** Everything is in GitHub and ready to iterate on. Test it with a match, see what works, and we'll refine from there.
