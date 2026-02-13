# Pickleball Stats Tracker

Comprehensive real-time stat tracking system for pickleball matches. Track every shot, rally, and metric with a professional-grade data entry interface.

## Features

- **Complete Match Tracking**: Matches, games, rallies, and individual shots
- **22 Shot Types**: From serves to ernes to ATPs, track every shot variation
- **Real-time Scorekeeping**: Live score updates with serving team indicators
- **Detailed Shot Metrics**: Hand (forehand/backhand), shot result, quality ratings
- **Rally Analytics**: Duration, shot count, rally phase classification
- **Player Stats Dashboard**: Automatically generated analytics per player

## Setup

### 1. Supabase Database

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. In the SQL Editor, run the schema from `../supabase-schema.sql`
3. Copy your project URL and anon key

### 2. Environment Variables

```bash
cd webapp
cp .env.local.example .env.local
```

Edit `.env.local` and add your Supabase credentials:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 4. Deploy to Vercel

```bash
npm install -g vercel
vercel
```

Add your environment variables in the Vercel dashboard under Settings → Environment Variables.

## Usage

1. **Start Match**: Click "Start New Match" to begin tracking
2. **Start Rally**: Begin each rally with the "Start Rally" button
3. **Record Shots**:
   - Select the player who hit the shot
   - Choose forehand, backhand, or two-handed
   - Pick the shot type (serve, dink, speedup, etc.)
   - Mark the shot result (in, winner, error, out, net)
4. **Rally Auto-Complete**: Rally ends automatically when a terminal shot is recorded
5. **Score Updates**: Score and serving team update automatically

## Database Schema

### Tables

- **matches**: Match metadata (players, DUPRs, venue, format)
- **games**: Individual games within a match
- **rallies**: Per-rally tracking (score, serve, outcome)
- **shots**: Individual shot details (type, hand, result, placement)

### Views

- **player_stats**: Automatically aggregated player statistics

## Shot Types Reference

| Category | Shot Types |
|----------|------------|
| Starting | Serve, Return |
| Third Shot | 3rd Shot Drop, 3rd Shot Drive |
| Kitchen | Dink |
| Attack | Speed-Up, Volley, Overhead, Roll, Flick, Punch, Counter, Poach, Drive, Topspin Drive |
| Defense | Reset, Block, Slice, Lob, Backhand Roll |
| Specialty | Erne, ATP (Around the Post) |

## Analytics

The `player_stats` view provides:
- Rally win percentage
- Winners, forced/unforced errors
- Impact score (winners - unforced errors)
- Shot type breakdown (serves, returns, dinks, speedups, resets)
- Reset success percentage
- Forehand/backhand distribution

## Future Enhancements

- Court zone placement grid (9-zone system)
- Video timestamp linking
- Computer vision integration
- Live match streaming
- Player profile pages
- Tournament bracket integration

## License

MIT
