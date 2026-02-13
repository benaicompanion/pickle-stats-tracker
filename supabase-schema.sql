-- Pickleball Stats Tracker Database Schema
-- Version 1.0 - 2026-02-13

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- MATCHES TABLE
-- =============================================
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Match metadata
  match_date TIMESTAMP WITH TIME ZONE NOT NULL,
  venue_name TEXT,
  venue_location TEXT,
  surface_type TEXT, -- indoor/outdoor
  court_type TEXT, -- permanent/temporary

  -- Match format
  format TEXT NOT NULL, -- singles_m, singles_f, doubles_m, doubles_f, doubles_mixed
  games_to_win INTEGER DEFAULT 2, -- best of 3, best of 5, etc
  points_per_game INTEGER DEFAULT 11,
  win_by_two BOOLEAN DEFAULT true,

  -- Tournament context (optional)
  tournament_name TEXT,
  tournament_level TEXT, -- pro/semi-pro/amateur/recreational
  round TEXT, -- pool_play/quarterfinal/semifinal/final
  bracket_position TEXT,

  -- Players (Team 1)
  team1_player1_name TEXT NOT NULL,
  team1_player1_dupr DECIMAL(3,3),
  team1_player2_name TEXT, -- NULL for singles
  team1_player2_dupr DECIMAL(3,3),

  -- Players (Team 2)
  team2_player1_name TEXT NOT NULL,
  team2_player1_dupr DECIMAL(3,3),
  team2_player2_name TEXT, -- NULL for singles
  team2_player2_dupr DECIMAL(3,3),

  -- Match outcome
  winner INTEGER, -- 1 or 2
  completed BOOLEAN DEFAULT false,
  retired BOOLEAN DEFAULT false, -- injury/withdrawal

  -- Notes
  notes TEXT,
  video_url TEXT,

  -- Indexes for queries
  CONSTRAINT valid_winner CHECK (winner IS NULL OR winner IN (1, 2)),
  CONSTRAINT valid_format CHECK (format IN ('singles_m', 'singles_f', 'doubles_m', 'doubles_f', 'doubles_mixed'))
);

CREATE INDEX idx_matches_date ON matches(match_date DESC);
CREATE INDEX idx_matches_tournament ON matches(tournament_name);
CREATE INDEX idx_matches_players ON matches(team1_player1_name, team2_player1_name);

-- =============================================
-- GAMES TABLE
-- =============================================
CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  game_number INTEGER NOT NULL, -- 1, 2, 3, etc

  -- Game state
  team1_score INTEGER DEFAULT 0,
  team2_score INTEGER DEFAULT 0,
  winner INTEGER, -- 1 or 2
  completed BOOLEAN DEFAULT false,

  -- Starting conditions
  starting_server INTEGER, -- 1 or 2
  starting_side TEXT, -- 'deuce' or 'ad'

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  CONSTRAINT valid_game_winner CHECK (winner IS NULL OR winner IN (1, 2)),
  UNIQUE(match_id, game_number)
);

CREATE INDEX idx_games_match ON games(match_id);

-- =============================================
-- RALLIES TABLE
-- =============================================
CREATE TABLE rallies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  rally_number INTEGER NOT NULL, -- sequential within game

  -- Game state at start of rally
  team1_score INTEGER NOT NULL,
  team2_score INTEGER NOT NULL,
  serving_team INTEGER NOT NULL, -- 1 or 2
  server_position TEXT NOT NULL, -- 'deuce' or 'ad' (right/left side)
  is_second_server BOOLEAN DEFAULT false, -- for doubles

  -- Rally context
  is_game_point BOOLEAN DEFAULT false,
  is_match_point BOOLEAN DEFAULT false,
  team1_stacking BOOLEAN DEFAULT false,
  team2_stacking BOOLEAN DEFAULT false,

  -- Rally outcome
  rally_winner INTEGER NOT NULL, -- 1 or 2
  rally_outcome TEXT NOT NULL, -- ace, winner, unforced_error, forced_error, fault
  ending_shot_type TEXT, -- what shot ended the rally
  ending_player TEXT, -- which player ended it (team1_p1, team1_p2, team2_p1, team2_p2)

  -- Rally metrics
  total_shots INTEGER DEFAULT 0, -- including serve
  rally_duration_seconds DECIMAL(5,2),
  rally_phase TEXT, -- serve_return, third_shot, transition, kitchen_battle, firefight

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  CONSTRAINT valid_serving_team CHECK (serving_team IN (1, 2)),
  CONSTRAINT valid_rally_winner CHECK (rally_winner IN (1, 2)),
  CONSTRAINT valid_server_position CHECK (server_position IN ('deuce', 'ad')),
  CONSTRAINT valid_rally_outcome CHECK (rally_outcome IN ('ace', 'winner', 'unforced_error', 'forced_error', 'fault', 'let')),
  UNIQUE(game_id, rally_number)
);

CREATE INDEX idx_rallies_game ON rallies(game_id);
CREATE INDEX idx_rallies_outcome ON rallies(rally_outcome);

-- =============================================
-- SHOTS TABLE
-- =============================================
CREATE TABLE shots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rally_id UUID NOT NULL REFERENCES rallies(id) ON DELETE CASCADE,
  shot_number INTEGER NOT NULL, -- 1 = serve, 2 = return, 3+

  -- Shot execution
  player TEXT NOT NULL, -- team1_p1, team1_p2, team2_p1, team2_p2
  shot_type TEXT NOT NULL,
  hand TEXT NOT NULL, -- forehand, backhand, two_handed

  -- Shot placement
  contact_zone INTEGER, -- 1-9 grid where ball was hit from
  landing_zone INTEGER, -- 1-9 grid where ball landed

  -- Shot characteristics
  shot_speed_mph DECIMAL(5,2), -- if available
  shot_spin TEXT, -- topspin, backspin, slice, flat
  shot_height TEXT, -- low, medium, high (over net)

  -- Shot outcome
  shot_result TEXT NOT NULL, -- in, out, net, winner, forced_error, unforced_error
  shot_quality INTEGER, -- 1-5 rating (optional)

  -- Shot context
  is_attackable BOOLEAN DEFAULT false, -- was this shot attackable by opponent?
  is_transition_shot BOOLEAN DEFAULT false, -- hit while moving forward
  is_kitchen_shot BOOLEAN DEFAULT false, -- hit from NVZ line

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  CONSTRAINT valid_hand CHECK (hand IN ('forehand', 'backhand', 'two_handed')),
  CONSTRAINT valid_shot_result CHECK (shot_result IN ('in', 'out', 'net', 'winner', 'forced_error', 'unforced_error')),
  CONSTRAINT valid_shot_quality CHECK (shot_quality IS NULL OR (shot_quality >= 1 AND shot_quality <= 5)),
  CONSTRAINT valid_zone CHECK (
    (contact_zone IS NULL OR (contact_zone >= 1 AND contact_zone <= 9)) AND
    (landing_zone IS NULL OR (landing_zone >= 1 AND landing_zone <= 9))
  ),
  UNIQUE(rally_id, shot_number)
);

-- Shot type enum (22 types)
COMMENT ON COLUMN shots.shot_type IS 'serve, return, third_drop, third_drive, dink, speedup, reset, volley, overhead, lob, erne, atp, roll, flick, punch, block, counter, poach, drive, slice, topspin_drive, backhand_roll';

CREATE INDEX idx_shots_rally ON shots(rally_id);
CREATE INDEX idx_shots_type ON shots(shot_type);
CREATE INDEX idx_shots_player ON shots(player);
CREATE INDEX idx_shots_result ON shots(shot_result);

-- =============================================
-- ANALYTICS VIEW - Player Stats
-- =============================================
CREATE OR REPLACE VIEW player_stats AS
SELECT
  m.id as match_id,
  m.match_date,
  player_name,
  team,

  -- Rally stats
  COUNT(DISTINCT r.id) as total_rallies,
  COUNT(DISTINCT CASE WHEN r.rally_winner = team THEN r.id END) as rallies_won,
  ROUND(100.0 * COUNT(DISTINCT CASE WHEN r.rally_winner = team THEN r.id END) / NULLIF(COUNT(DISTINCT r.id), 0), 2) as rally_win_pct,

  -- Shot stats
  COUNT(s.id) as total_shots,
  COUNT(CASE WHEN s.shot_result = 'winner' THEN 1 END) as winners,
  COUNT(CASE WHEN s.shot_result = 'unforced_error' THEN 1 END) as unforced_errors,
  COUNT(CASE WHEN s.shot_result = 'forced_error' THEN 1 END) as forced_errors,

  -- Impact score (winners - unforced errors)
  COUNT(CASE WHEN s.shot_result = 'winner' THEN 1 END) - COUNT(CASE WHEN s.shot_result = 'unforced_error' THEN 1 END) as impact_score,

  -- Shot type breakdown
  COUNT(CASE WHEN s.shot_type = 'serve' THEN 1 END) as serves,
  COUNT(CASE WHEN s.shot_type = 'return' THEN 1 END) as returns,
  COUNT(CASE WHEN s.shot_type = 'dink' THEN 1 END) as dinks,
  COUNT(CASE WHEN s.shot_type = 'speedup' THEN 1 END) as speedups,
  COUNT(CASE WHEN s.shot_type = 'reset' THEN 1 END) as resets,
  COUNT(CASE WHEN s.shot_type IN ('erne', 'atp') THEN 1 END) as specialty_shots,

  -- Reset success rate
  ROUND(100.0 * COUNT(CASE WHEN s.shot_type = 'reset' AND s.shot_result = 'in' THEN 1 END) / NULLIF(COUNT(CASE WHEN s.shot_type = 'reset' THEN 1 END), 0), 2) as reset_success_pct,

  -- Hand preference
  ROUND(100.0 * COUNT(CASE WHEN s.hand = 'forehand' THEN 1 END) / NULLIF(COUNT(s.id), 0), 2) as forehand_pct,
  ROUND(100.0 * COUNT(CASE WHEN s.hand = 'backhand' THEN 1 END) / NULLIF(COUNT(s.id), 0), 2) as backhand_pct

FROM matches m
CROSS JOIN LATERAL (
  VALUES
    (m.team1_player1_name, 1),
    (m.team1_player2_name, 1),
    (m.team2_player1_name, 2),
    (m.team2_player2_name, 2)
) AS players(player_name, team)
LEFT JOIN games g ON g.match_id = m.id
LEFT JOIN rallies r ON r.game_id = g.id
LEFT JOIN shots s ON s.rally_id = r.id
  AND (
    (team = 1 AND s.player IN ('team1_p1', 'team1_p2')) OR
    (team = 2 AND s.player IN ('team2_p1', 'team2_p2'))
  )
WHERE player_name IS NOT NULL
GROUP BY m.id, m.match_date, player_name, team;

-- =============================================
-- FUNCTIONS - Auto-update timestamps
-- =============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_matches_updated_at BEFORE UPDATE ON matches
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_games_updated_at BEFORE UPDATE ON games
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- SAMPLE DATA (for testing)
-- =============================================
-- Uncomment to insert sample match
/*
INSERT INTO matches (
  match_date, venue_name, format,
  team1_player1_name, team1_player1_dupr,
  team2_player1_name, team2_player1_dupr,
  tournament_name, tournament_level
) VALUES (
  NOW(), 'Mile High Pickle Academy', 'singles_m',
  'Bryan Linton', 4.850,
  'John Doe', 4.200,
  'Denver Metro Open', 'amateur'
);
*/
