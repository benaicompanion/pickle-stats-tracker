'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'

// ─── Types ───────────────────────────────────────────────────────
type Player = 'team1_p1' | 'team1_p2' | 'team2_p1' | 'team2_p2'
type Format = 'singles_m' | 'singles_f' | 'doubles_m' | 'doubles_f' | 'doubles_mixed'
type ShotType = 'serve' | 'return' | 'third_drop' | 'third_drive' | 'dink' | 'speedup' | 'reset' |
  'volley' | 'overhead' | 'lob' | 'erne' | 'atp' | 'roll' | 'flick' | 'punch' | 'block' |
  'counter' | 'poach' | 'drive' | 'slice' | 'topspin_drive' | 'backhand_roll'
type Hand = 'forehand' | 'backhand' | 'two_handed'
type ShotResult = 'in' | 'out' | 'net' | 'winner' | 'forced_error' | 'unforced_error'
type View = 'home' | 'setup' | 'tracking' | 'match_detail'

interface MatchRow {
  id: string
  match_date: string
  format: string
  team1_player1_name: string
  team1_player2_name: string | null
  team2_player1_name: string
  team2_player2_name: string | null
  venue_name: string | null
  completed: boolean
  winner: number | null
  video_url: string | null
}

interface ShotEntry {
  id?: string
  rally_id: string
  shot_number: number
  player: Player
  shot_type: ShotType
  hand: Hand
  shot_result: ShotResult
}

interface RallyEntry {
  id: string
  rally_number: number
  rally_winner: number
  rally_outcome: string
  total_shots: number
  ending_shot_type: string | null
  ending_player: string | null
  shots?: ShotEntry[]
}

interface GameEntry {
  id: string
  game_number: number
  team1_score: number
  team2_score: number
  winner: number | null
  completed: boolean
}

// ─── Shot type definitions ───────────────────────────────────────
const SHOT_TYPES: { value: ShotType; label: string; cat: string }[] = [
  { value: 'serve', label: 'Serve', cat: 'Start' },
  { value: 'return', label: 'Return', cat: 'Start' },
  { value: 'third_drop', label: '3rd Drop', cat: '3rd' },
  { value: 'third_drive', label: '3rd Drive', cat: '3rd' },
  { value: 'dink', label: 'Dink', cat: 'Kitchen' },
  { value: 'speedup', label: 'Speed-Up', cat: 'Attack' },
  { value: 'volley', label: 'Volley', cat: 'Attack' },
  { value: 'overhead', label: 'Overhead', cat: 'Attack' },
  { value: 'drive', label: 'Drive', cat: 'Attack' },
  { value: 'roll', label: 'Roll', cat: 'Attack' },
  { value: 'flick', label: 'Flick', cat: 'Attack' },
  { value: 'punch', label: 'Punch', cat: 'Attack' },
  { value: 'counter', label: 'Counter', cat: 'Attack' },
  { value: 'poach', label: 'Poach', cat: 'Attack' },
  { value: 'topspin_drive', label: 'Topspin', cat: 'Attack' },
  { value: 'backhand_roll', label: 'BH Roll', cat: 'Attack' },
  { value: 'reset', label: 'Reset', cat: 'Defense' },
  { value: 'block', label: 'Block', cat: 'Defense' },
  { value: 'slice', label: 'Slice', cat: 'Defense' },
  { value: 'lob', label: 'Lob', cat: 'Defense' },
  { value: 'erne', label: 'Erne', cat: 'Special' },
  { value: 'atp', label: 'ATP', cat: 'Special' },
]

const FORMATS: { value: Format; label: string }[] = [
  { value: 'singles_m', label: "Men's Singles" },
  { value: 'singles_f', label: "Women's Singles" },
  { value: 'doubles_m', label: "Men's Doubles" },
  { value: 'doubles_f', label: "Women's Doubles" },
  { value: 'doubles_mixed', label: 'Mixed Doubles' },
]

// ─── Helper: Check if format is doubles ──────────────────────────
function isDoubles(format: string) {
  return format.startsWith('doubles')
}

// ─── Helper: Check game over (11 win by 2) ───────────────────────
function isGameOver(s1: number, s2: number, target = 11) {
  const max = Math.max(s1, s2)
  return max >= target && Math.abs(s1 - s2) >= 2
}

// ─── Main Component ──────────────────────────────────────────────
export default function Home() {
  const [view, setView] = useState<View>('home')
  const [matches, setMatches] = useState<MatchRow[]>([])
  const [loading, setLoading] = useState(false)

  // ─── Match Setup State ──────────────────────────────────────────
  const [format, setFormat] = useState<Format>('singles_m')
  const [team1p1, setTeam1p1] = useState('')
  const [team1p2, setTeam1p2] = useState('')
  const [team2p1, setTeam2p1] = useState('')
  const [team2p2, setTeam2p2] = useState('')
  const [venue, setVenue] = useState('')
  const [videoUrl, setVideoUrl] = useState('')

  // ─── Active Match State ─────────────────────────────────────────
  const [matchId, setMatchId] = useState<string | null>(null)
  const [matchData, setMatchData] = useState<MatchRow | null>(null)
  const [gameId, setGameId] = useState<string | null>(null)
  const [rallyId, setRallyId] = useState<string | null>(null)

  // Score
  const [team1Score, setTeam1Score] = useState(0)
  const [team2Score, setTeam2Score] = useState(0)
  const [gameNumber, setGameNumber] = useState(1)
  const [rallyNumber, setRallyNumber] = useState(1)
  const [servingTeam, setServingTeam] = useState<1 | 2>(1)
  const [isSecondServer, setIsSecondServer] = useState(false)

  // Game scores across match
  const [gameScores, setGameScores] = useState<{ t1: number; t2: number; winner: number }[]>([])

  // Shot entry
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null)
  const [currentShotType, setCurrentShotType] = useState<ShotType | null>(null)
  const [currentHand, setCurrentHand] = useState<Hand | null>(null)
  const [shotNumber, setShotNumber] = useState(1)

  // Rally tracking
  const [rallyShots, setRallyShots] = useState<ShotEntry[]>([])
  const [rallyStartTime, setRallyStartTime] = useState<number | null>(null)
  const [rallyActive, setRallyActive] = useState(false)

  // Toast/notification
  const [toast, setToast] = useState<string | null>(null)

  // Match detail view
  const [detailMatch, setDetailMatch] = useState<MatchRow | null>(null)
  const [detailGames, setDetailGames] = useState<GameEntry[]>([])
  const [detailRallies, setDetailRallies] = useState<RallyEntry[]>([])
  const [detailStats, setDetailStats] = useState<any[]>([])

  // ─── Toast helper ───────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }, [])

  // ─── Load matches ───────────────────────────────────────────────
  const loadMatches = useCallback(async () => {
    const { data } = await supabase
      .from('matches')
      .select('*')
      .order('match_date', { ascending: false })
      .limit(50) as any
    if (data) setMatches(data)
  }, [])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  // ─── Create Match ───────────────────────────────────────────────
  const createMatch = async () => {
    if (!team1p1.trim() || !team2p1.trim()) {
      showToast('Enter at least one player name per team')
      return
    }
    if (isDoubles(format) && (!team1p2.trim() || !team2p2.trim())) {
      showToast('Enter both player names for doubles')
      return
    }

    setLoading(true)
    const { data, error } = await supabase
      .from('matches')
      .insert({
        match_date: new Date().toISOString(),
        format,
        team1_player1_name: team1p1.trim(),
        team1_player2_name: isDoubles(format) ? team1p2.trim() : null,
        team2_player1_name: team2p1.trim(),
        team2_player2_name: isDoubles(format) ? team2p2.trim() : null,
        venue_name: venue.trim() || null,
        video_url: videoUrl.trim() || null,
      } as any)
      .select()
      .single()

    if (error) {
      showToast('Error creating match')
      setLoading(false)
      return
    }

    const m = data as any as MatchRow
    setMatchId(m.id)
    setMatchData(m)

    // Create first game
    const { data: gData, error: gErr } = await supabase
      .from('games')
      .insert({
        match_id: m.id,
        game_number: 1,
        starting_server: 1,
        starting_side: 'deuce',
      } as any)
      .select()
      .single()

    if (gErr) {
      showToast('Error creating game')
      setLoading(false)
      return
    }

    setGameId((gData as any).id)
    setGameNumber(1)
    setTeam1Score(0)
    setTeam2Score(0)
    setServingTeam(1)
    setIsSecondServer(false)
    setRallyNumber(1)
    setGameScores([])
    setLoading(false)
    setView('tracking')
  }

  // ─── Start Rally ────────────────────────────────────────────────
  const startRally = async () => {
    if (!gameId) return

    const { data, error } = await supabase
      .from('rallies')
      .insert({
        game_id: gameId,
        rally_number: rallyNumber,
        team1_score: team1Score,
        team2_score: team2Score,
        serving_team: servingTeam,
        server_position: team1Score % 2 === 0 ? 'deuce' : 'ad',
        is_second_server: isSecondServer,
        rally_winner: 1,
        rally_outcome: 'winner',
      } as any)
      .select()
      .single()

    if (error) {
      showToast('Error starting rally')
      return
    }

    setRallyId((data as any).id)
    setRallyStartTime(Date.now())
    setShotNumber(1)
    setRallyShots([])
    setRallyActive(true)
    setCurrentPlayer(null)
    setCurrentShotType(null)
    setCurrentHand(null)
  }

  // ─── Record Shot ────────────────────────────────────────────────
  const recordShot = async (result: ShotResult) => {
    if (!rallyId || !currentPlayer || !currentShotType || !currentHand) {
      showToast('Select player, shot type, and hand first')
      return
    }

    const shot: ShotEntry = {
      rally_id: rallyId,
      shot_number: shotNumber,
      player: currentPlayer,
      shot_type: currentShotType,
      hand: currentHand,
      shot_result: result,
    }

    const { data, error } = await supabase
      .from('shots')
      .insert(shot as any)
      .select()
      .single()

    if (error) {
      showToast('Error recording shot')
      return
    }

    const savedShot = { ...shot, id: (data as any).id }
    const updatedShots = [...rallyShots, savedShot]
    setRallyShots(updatedShots)
    setShotNumber(shotNumber + 1)

    // If shot ends the rally
    if (result !== 'in') {
      await endRally(result, savedShot, updatedShots)
    }
  }

  // ─── End Rally ──────────────────────────────────────────────────
  const endRally = async (
    lastShotResult: ShotResult,
    lastShot: ShotEntry,
    allShots: ShotEntry[]
  ) => {
    if (!rallyId || !rallyStartTime) return

    const duration = (Date.now() - rallyStartTime) / 1000
    const lastTeam = lastShot.player.startsWith('team1') ? 1 : 2

    let rallyWinner: 1 | 2
    let rallyOutcome: string

    if (lastShotResult === 'winner') {
      rallyWinner = lastTeam as 1 | 2
      rallyOutcome = 'winner'
    } else {
      // Error shots — other team wins
      rallyWinner = (lastTeam === 1 ? 2 : 1) as 1 | 2
      if (lastShotResult === 'forced_error') rallyOutcome = 'forced_error'
      else rallyOutcome = 'unforced_error'
    }

    // Update rally in DB
    await supabase
      .from('rallies')
      .update({
        rally_winner: rallyWinner,
        rally_outcome: rallyOutcome,
        total_shots: allShots.length,
        rally_duration_seconds: duration,
        ending_shot_type: lastShot.shot_type,
        ending_player: lastShot.player,
      } as any)
      .eq('id', rallyId)

    // ─── Scoring: rally scoring (not side-out) ────────────────────
    // Modern pickleball uses rally scoring in MLP, but traditional uses
    // side-out. We'll use rally scoring (any team can score) since Bryan
    // is tracking from video and this is simpler.
    let newT1 = team1Score
    let newT2 = team2Score

    if (rallyWinner === 1) newT1++
    else newT2++

    setTeam1Score(newT1)
    setTeam2Score(newT2)

    // Update game scores in DB
    await supabase
      .from('games')
      .update({
        team1_score: newT1,
        team2_score: newT2,
      } as any)
      .eq('id', gameId)

    // Serve changes to rally winner
    setServingTeam(rallyWinner)
    if (isDoubles(matchData?.format || '')) {
      if (rallyWinner !== servingTeam) {
        setIsSecondServer(false)
      }
    }

    // Check game over
    if (isGameOver(newT1, newT2)) {
      await handleGameOver(newT1, newT2, rallyWinner)
    } else {
      setRallyNumber(rallyNumber + 1)
    }

    // Reset rally state
    setRallyId(null)
    setRallyActive(false)
    setRallyShots([])
    setRallyStartTime(null)
    setCurrentPlayer(null)
    setCurrentShotType(null)
    setCurrentHand(null)
    setShotNumber(1)
  }

  // ─── Handle Game Over ───────────────────────────────────────────
  const handleGameOver = async (t1: number, t2: number, winner: 1 | 2) => {
    // Update game as completed
    await supabase
      .from('games')
      .update({
        team1_score: t1,
        team2_score: t2,
        winner,
        completed: true,
      } as any)
      .eq('id', gameId)

    const newScores = [...gameScores, { t1, t2, winner }]
    setGameScores(newScores)

    // Check match over (best of 3)
    const t1Wins = newScores.filter(g => g.winner === 1).length
    const t2Wins = newScores.filter(g => g.winner === 2).length
    const gamesToWin = 2

    if (t1Wins >= gamesToWin || t2Wins >= gamesToWin) {
      // Match over
      const matchWinner = t1Wins >= gamesToWin ? 1 : 2
      await supabase
        .from('matches')
        .update({
          winner: matchWinner,
          completed: true,
        } as any)
        .eq('id', matchId)

      showToast(`Game Over! ${matchWinner === 1 ? matchData?.team1_player1_name : matchData?.team2_player1_name}'s team wins!`)
      // Stay on tracking view so they can see final state
      return
    }

    // Start next game
    const nextGameNum = gameNumber + 1
    const { data: gData, error: gErr } = await supabase
      .from('games')
      .insert({
        match_id: matchId,
        game_number: nextGameNum,
        starting_server: winner,
        starting_side: 'deuce',
      } as any)
      .select()
      .single()

    if (gErr) {
      showToast('Error creating next game')
      return
    }

    setGameId((gData as any).id)
    setGameNumber(nextGameNum)
    setTeam1Score(0)
    setTeam2Score(0)
    setServingTeam(winner)
    setIsSecondServer(false)
    setRallyNumber(1)
    showToast(`Game ${gameNumber} over! Starting Game ${nextGameNum}`)
  }

  // ─── Undo Last Shot ─────────────────────────────────────────────
  const undoLastShot = async () => {
    if (rallyShots.length === 0) return

    const lastShot = rallyShots[rallyShots.length - 1]
    if (lastShot.id) {
      await supabase.from('shots').delete().eq('id', lastShot.id)
    }

    const newShots = rallyShots.slice(0, -1)
    setRallyShots(newShots)
    setShotNumber(shotNumber - 1)
    showToast('Shot undone')
  }

  // ─── Cancel Rally ───────────────────────────────────────────────
  const cancelRally = async () => {
    if (!rallyId) return

    // Delete all shots for this rally
    await supabase.from('shots').delete().eq('rally_id', rallyId)
    // Delete the rally
    await supabase.from('rallies').delete().eq('id', rallyId)

    setRallyId(null)
    setRallyActive(false)
    setRallyShots([])
    setRallyStartTime(null)
    setCurrentPlayer(null)
    setCurrentShotType(null)
    setCurrentHand(null)
    setShotNumber(1)
    showToast('Rally cancelled')
  }

  // ─── View Match Detail ─────────────────────────────────────────
  const viewMatchDetail = async (match: MatchRow) => {
    setDetailMatch(match)
    setLoading(true)

    // Load games
    const { data: games } = await supabase
      .from('games')
      .select('*')
      .eq('match_id', match.id)
      .order('game_number') as any

    setDetailGames(games || [])

    // Load rallies for all games
    if (games?.length) {
      const gameIds = games.map((g: any) => g.id)
      const { data: rallies } = await supabase
        .from('rallies')
        .select('*')
        .in('game_id', gameIds)
        .order('rally_number') as any

      setDetailRallies(rallies || [])
    } else {
      setDetailRallies([])
    }

    // Load player stats
    const { data: stats } = await supabase
      .from('player_stats')
      .select('*')
      .eq('match_id', match.id) as any

    setDetailStats(stats || [])

    setLoading(false)
    setView('match_detail')
  }

  // ─── End Match Early ────────────────────────────────────────────
  const endMatchEarly = async () => {
    if (!matchId) return
    await supabase
      .from('matches')
      .update({ completed: true } as any)
      .eq('id', matchId)

    showToast('Match ended')
    await loadMatches()
    resetAll()
    setView('home')
  }

  // ─── Reset All State ───────────────────────────────────────────
  const resetAll = () => {
    setMatchId(null)
    setMatchData(null)
    setGameId(null)
    setRallyId(null)
    setTeam1Score(0)
    setTeam2Score(0)
    setGameNumber(1)
    setRallyNumber(1)
    setServingTeam(1)
    setIsSecondServer(false)
    setGameScores([])
    setRallyActive(false)
    setRallyShots([])
    setRallyStartTime(null)
    setCurrentPlayer(null)
    setCurrentShotType(null)
    setCurrentHand(null)
    setShotNumber(1)
    setFormat('singles_m')
    setTeam1p1('')
    setTeam1p2('')
    setTeam2p1('')
    setTeam2p2('')
    setVenue('')
    setVideoUrl('')
  }

  // ─── Player label helper ────────────────────────────────────────
  const playerLabel = (p: Player): string => {
    if (!matchData) return p
    switch (p) {
      case 'team1_p1': return matchData.team1_player1_name
      case 'team1_p2': return matchData.team1_player2_name || ''
      case 'team2_p1': return matchData.team2_player1_name
      case 'team2_p2': return matchData.team2_player2_name || ''
    }
  }

  // ─── Group shot types by category ──────────────────────────────
  const grouped = SHOT_TYPES.reduce((acc, s) => {
    if (!acc[s.cat]) acc[s.cat] = []
    acc[s.cat].push(s)
    return acc
  }, {} as Record<string, typeof SHOT_TYPES>)

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════

  // Toast overlay
  const ToastOverlay = toast ? (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium animate-fade-in">
      {toast}
    </div>
  ) : null

  // ─── HOME VIEW ──────────────────────────────────────────────────
  if (view === 'home') {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        {ToastOverlay}
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Pickleball Stats</h1>
          </div>

          <button
            onClick={() => setView('setup')}
            className="w-full bg-green-600 text-white px-5 py-3.5 rounded-xl font-semibold text-lg hover:bg-green-700 active:bg-green-800 transition mb-6"
          >
            + New Match
          </button>

          {matches.length === 0 ? (
            <p className="text-gray-500 text-center mt-12">No matches recorded yet</p>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Match History</h2>
              {matches.map(m => (
                <button
                  key={m.id}
                  onClick={() => viewMatchDetail(m)}
                  className="w-full text-left bg-white rounded-xl shadow-sm border border-gray-100 p-4 hover:shadow-md transition"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-gray-900">
                        {m.team1_player1_name}{m.team1_player2_name ? ` / ${m.team1_player2_name}` : ''}
                        <span className="text-gray-400 mx-2">vs</span>
                        {m.team2_player1_name}{m.team2_player2_name ? ` / ${m.team2_player2_name}` : ''}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        {new Date(m.match_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        {m.venue_name && ` · ${m.venue_name}`}
                      </div>
                    </div>
                    <div className="text-right">
                      {m.completed ? (
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${m.winner === 1 ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {m.winner === 1 ? m.team1_player1_name : m.team2_player1_name} wins
                        </span>
                      ) : (
                        <span className="text-xs font-medium px-2 py-1 rounded-full bg-yellow-100 text-yellow-700">In Progress</span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // ─── SETUP VIEW ─────────────────────────────────────────────────
  if (view === 'setup') {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        {ToastOverlay}
        <div className="max-w-lg mx-auto">
          <div className="flex items-center mb-6">
            <button onClick={() => setView('home')} className="text-gray-500 hover:text-gray-700 mr-3 text-lg">
              &larr;
            </button>
            <h1 className="text-xl font-bold text-gray-900">New Match</h1>
          </div>

          <div className="space-y-4">
            {/* Format */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Format</label>
              <div className="grid grid-cols-2 gap-2">
                {FORMATS.map(f => (
                  <button
                    key={f.value}
                    onClick={() => setFormat(f.value)}
                    className={`px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                      format === f.value
                        ? 'bg-green-600 text-white'
                        : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Team 1 */}
            <div className="bg-blue-50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-blue-800 mb-2">Team 1</h3>
              <input
                value={team1p1}
                onChange={e => setTeam1p1(e.target.value)}
                placeholder="Player 1 name *"
                className="w-full px-3 py-2.5 rounded-lg border border-blue-200 bg-white text-gray-900 text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
              {isDoubles(format) && (
                <input
                  value={team1p2}
                  onChange={e => setTeam1p2(e.target.value)}
                  placeholder="Player 2 name *"
                  className="w-full px-3 py-2.5 rounded-lg border border-blue-200 bg-white text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              )}
            </div>

            {/* Team 2 */}
            <div className="bg-emerald-50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-emerald-800 mb-2">Team 2</h3>
              <input
                value={team2p1}
                onChange={e => setTeam2p1(e.target.value)}
                placeholder="Player 1 name *"
                className="w-full px-3 py-2.5 rounded-lg border border-emerald-200 bg-white text-gray-900 text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              {isDoubles(format) && (
                <input
                  value={team2p2}
                  onChange={e => setTeam2p2(e.target.value)}
                  placeholder="Player 2 name *"
                  className="w-full px-3 py-2.5 rounded-lg border border-emerald-200 bg-white text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              )}
            </div>

            {/* Optional */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Venue (optional)</label>
              <input
                value={venue}
                onChange={e => setVenue(e.target.value)}
                placeholder="e.g. Wheat Ridge Rec Center"
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Video URL (optional)</label>
              <input
                value={videoUrl}
                onChange={e => setVideoUrl(e.target.value)}
                placeholder="YouTube or video link"
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              />
            </div>

            <button
              onClick={createMatch}
              disabled={loading}
              className="w-full bg-green-600 text-white px-5 py-3.5 rounded-xl font-semibold text-lg hover:bg-green-700 active:bg-green-800 transition disabled:opacity-50 mt-2"
            >
              {loading ? 'Creating...' : 'Start Match'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ─── TRACKING VIEW ──────────────────────────────────────────────
  if (view === 'tracking') {
    const doubles = isDoubles(matchData?.format || '')
    const matchOver = gameScores.some(() => {
      const t1W = gameScores.filter(g => g.winner === 1).length
      const t2W = gameScores.filter(g => g.winner === 2).length
      return t1W >= 2 || t2W >= 2
    })

    return (
      <div className="min-h-screen bg-gray-900 text-white p-2 pb-24">
        {ToastOverlay}

        {/* Compact Header */}
        <div className="flex items-center justify-between px-2 py-1 mb-2">
          <button
            onClick={() => { resetAll(); loadMatches(); setView('home') }}
            className="text-gray-400 text-sm"
          >
            &larr; Exit
          </button>
          <span className="text-xs text-gray-500">Game {gameNumber} · Rally {rallyNumber}</span>
          <button onClick={endMatchEarly} className="text-red-400 text-sm">
            End Match
          </button>
        </div>

        {/* Game scores bar */}
        {gameScores.length > 0 && (
          <div className="flex justify-center gap-3 mb-2 text-xs text-gray-400">
            {gameScores.map((g, i) => (
              <span key={i} className={g.winner === 1 ? 'text-blue-400' : 'text-emerald-400'}>
                G{i + 1}: {g.t1}-{g.t2}
              </span>
            ))}
          </div>
        )}

        {/* Scoreboard */}
        <div className="grid grid-cols-3 items-center mb-3 px-2">
          <div className="text-center">
            <div className="text-xs text-blue-400 font-medium truncate">{matchData?.team1_player1_name}</div>
            <div className="text-5xl font-black text-blue-400">{team1Score}</div>
            {servingTeam === 1 && <div className="text-[10px] text-yellow-400 mt-0.5">SERVING</div>}
          </div>
          <div className="text-center text-gray-600 text-2xl font-bold">vs</div>
          <div className="text-center">
            <div className="text-xs text-emerald-400 font-medium truncate">{matchData?.team2_player1_name}</div>
            <div className="text-5xl font-black text-emerald-400">{team2Score}</div>
            {servingTeam === 2 && <div className="text-[10px] text-yellow-400 mt-0.5">SERVING</div>}
          </div>
        </div>

        {matchOver ? (
          <div className="text-center py-8">
            <div className="text-2xl font-bold mb-4">Match Complete!</div>
            <button
              onClick={() => { viewMatchDetail(matchData!); resetAll(); }}
              className="bg-green-600 text-white px-6 py-3 rounded-xl font-semibold"
            >
              View Stats
            </button>
          </div>
        ) : !rallyActive ? (
          /* Start Rally Button */
          <button
            onClick={startRally}
            className="w-full bg-green-600 text-white py-4 rounded-xl font-bold text-xl hover:bg-green-700 active:bg-green-800 transition mb-3"
          >
            Start Rally
          </button>
        ) : (
          /* Active Rally UI */
          <div className="space-y-2">
            {/* Current state indicator */}
            <div className="flex items-center justify-between bg-gray-800 rounded-lg px-3 py-2 text-xs">
              <span className="text-gray-400">Shot #{shotNumber}</span>
              <div className="flex items-center gap-2">
                {currentPlayer && <span className={currentPlayer.startsWith('team1') ? 'text-blue-400' : 'text-emerald-400'}>{playerLabel(currentPlayer)}</span>}
                {currentHand && <span className="text-purple-400">{currentHand}</span>}
                {currentShotType && <span className="text-orange-400">{SHOT_TYPES.find(s => s.value === currentShotType)?.label}</span>}
              </div>
              <div className="flex gap-2">
                {rallyShots.length > 0 && (
                  <button onClick={undoLastShot} className="text-yellow-400 hover:text-yellow-300">
                    Undo
                  </button>
                )}
                <button onClick={cancelRally} className="text-red-400 hover:text-red-300">
                  Cancel
                </button>
              </div>
            </div>

            {/* Player Selection */}
            <div className="grid grid-cols-2 gap-1.5">
              {(['team1_p1', ...(doubles ? ['team1_p2'] : [])] as Player[]).map(p => (
                <button
                  key={p}
                  onClick={() => setCurrentPlayer(p)}
                  className={`py-2.5 rounded-lg text-sm font-medium transition ${
                    currentPlayer === p ? 'bg-blue-600 text-white' : 'bg-gray-800 text-blue-300 hover:bg-gray-700'
                  }`}
                >
                  {playerLabel(p)}
                </button>
              ))}
              {(['team2_p1', ...(doubles ? ['team2_p2'] : [])] as Player[]).map(p => (
                <button
                  key={p}
                  onClick={() => setCurrentPlayer(p)}
                  className={`py-2.5 rounded-lg text-sm font-medium transition ${
                    currentPlayer === p ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-emerald-300 hover:bg-gray-700'
                  }`}
                >
                  {playerLabel(p)}
                </button>
              ))}
            </div>

            {/* Hand Selection */}
            <div className="grid grid-cols-3 gap-1.5">
              {(['forehand', 'backhand', 'two_handed'] as Hand[]).map(h => (
                <button
                  key={h}
                  onClick={() => setCurrentHand(h)}
                  className={`py-2 rounded-lg text-xs font-medium transition ${
                    currentHand === h ? 'bg-purple-600 text-white' : 'bg-gray-800 text-purple-300 hover:bg-gray-700'
                  }`}
                >
                  {h === 'two_handed' ? '2-Hand' : h.charAt(0).toUpperCase() + h.slice(1)}
                </button>
              ))}
            </div>

            {/* Shot Type - Compact grid by category */}
            <div className="space-y-1.5">
              {Object.entries(grouped).map(([cat, shots]) => (
                <div key={cat}>
                  <div className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider mb-1 px-1">{cat}</div>
                  <div className="flex flex-wrap gap-1">
                    {shots.map(s => (
                      <button
                        key={s.value}
                        onClick={() => setCurrentShotType(s.value)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                          currentShotType === s.value
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Shot Result - Big buttons */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button onClick={() => recordShot('in')} className="py-3 bg-gray-700 text-green-300 rounded-lg font-bold text-sm hover:bg-gray-600 active:bg-gray-500 transition">
                In Play
              </button>
              <button onClick={() => recordShot('winner')} className="py-3 bg-green-700 text-white rounded-lg font-bold text-sm hover:bg-green-600 active:bg-green-500 transition">
                Winner
              </button>
              <button onClick={() => recordShot('forced_error')} className="py-3 bg-yellow-700 text-white rounded-lg font-bold text-sm hover:bg-yellow-600 active:bg-yellow-500 transition">
                Forced Err
              </button>
              <button onClick={() => recordShot('unforced_error')} className="py-3 bg-red-800 text-white rounded-lg font-bold text-sm hover:bg-red-700 active:bg-red-600 transition">
                Unforced Err
              </button>
              <button onClick={() => recordShot('out')} className="py-3 bg-red-600 text-white rounded-lg font-bold text-sm hover:bg-red-500 active:bg-red-400 transition">
                Out
              </button>
              <button onClick={() => recordShot('net')} className="py-3 bg-red-600 text-white rounded-lg font-bold text-sm hover:bg-red-500 active:bg-red-400 transition">
                Net
              </button>
            </div>

            {/* Rally shot log */}
            {rallyShots.length > 0 && (
              <div className="bg-gray-800 rounded-lg p-2 text-xs text-gray-400">
                <div className="font-medium text-gray-300 mb-1">Rally Log</div>
                {rallyShots.map((s, i) => (
                  <div key={i} className="flex justify-between py-0.5">
                    <span>#{s.shot_number} {playerLabel(s.player)}</span>
                    <span>{SHOT_TYPES.find(t => t.value === s.shot_type)?.label} · {s.hand} · {s.shot_result}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  // ─── MATCH DETAIL VIEW ─────────────────────────────────────────
  if (view === 'match_detail') {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        {ToastOverlay}
        <div className="max-w-lg mx-auto">
          <div className="flex items-center mb-4">
            <button onClick={() => { setView('home'); loadMatches() }} className="text-gray-500 hover:text-gray-700 mr-3 text-lg">
              &larr;
            </button>
            <h1 className="text-xl font-bold text-gray-900">Match Details</h1>
          </div>

          {loading ? (
            <p className="text-center text-gray-500 py-12">Loading...</p>
          ) : (
            <div className="space-y-4">
              {/* Match header */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                <div className="text-center">
                  <div className="font-bold text-lg text-gray-900">
                    {detailMatch?.team1_player1_name}{detailMatch?.team1_player2_name ? ` / ${detailMatch.team1_player2_name}` : ''}
                  </div>
                  <div className="text-gray-400 text-sm my-1">vs</div>
                  <div className="font-bold text-lg text-gray-900">
                    {detailMatch?.team2_player1_name}{detailMatch?.team2_player2_name ? ` / ${detailMatch.team2_player2_name}` : ''}
                  </div>
                  <div className="text-sm text-gray-500 mt-2">
                    {detailMatch && new Date(detailMatch.match_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                    {detailMatch?.venue_name && ` · ${detailMatch.venue_name}`}
                  </div>
                  {detailMatch?.video_url && (
                    <a href={detailMatch.video_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline mt-1 block">
                      Watch Video
                    </a>
                  )}
                </div>
              </div>

              {/* Game scores */}
              {detailGames.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Game Scores</h2>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="text-sm font-medium text-gray-500">Game</div>
                    <div className="text-sm font-medium text-blue-600">{detailMatch?.team1_player1_name}</div>
                    <div className="text-sm font-medium text-emerald-600">{detailMatch?.team2_player1_name}</div>
                    {detailGames.map(g => (
                      <React.Fragment key={g.id}>
                        <div className="text-sm text-gray-600">Game {g.game_number}</div>
                        <div className={`text-lg font-bold ${g.winner === 1 ? 'text-blue-600' : 'text-gray-400'}`}>{g.team1_score}</div>
                        <div className={`text-lg font-bold ${g.winner === 2 ? 'text-emerald-600' : 'text-gray-400'}`}>{g.team2_score}</div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* Player Stats */}
              {detailStats.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Player Stats</h2>
                  {detailStats.map((s: any, i: number) => (
                    <div key={i} className="mb-4 last:mb-0">
                      <div className={`font-semibold text-sm mb-2 ${s.team === 1 ? 'text-blue-700' : 'text-emerald-700'}`}>
                        {s.player_name}
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <StatBox label="Rallies Won" value={`${s.rallies_won || 0}/${s.total_rallies || 0}`} sub={`${s.rally_win_pct || 0}%`} />
                        <StatBox label="Winners" value={s.winners || 0} color="text-green-600" />
                        <StatBox label="UE" value={s.unforced_errors || 0} color="text-red-600" />
                        <StatBox label="FE" value={s.forced_errors || 0} color="text-yellow-600" />
                        <StatBox label="Impact" value={s.impact_score || 0} color={s.impact_score >= 0 ? 'text-green-600' : 'text-red-600'} />
                        <StatBox label="Total Shots" value={s.total_shots || 0} />
                        <StatBox label="Serves" value={s.serves || 0} />
                        <StatBox label="Dinks" value={s.dinks || 0} />
                        <StatBox label="Speed-Ups" value={s.speedups || 0} />
                        <StatBox label="Resets" value={s.resets || 0} />
                        <StatBox label="Reset %" value={`${s.reset_success_pct || 0}%`} />
                        <StatBox label="Specialty" value={s.specialty_shots || 0} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Rally-by-rally breakdown */}
              {detailRallies.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Rally Log</h2>
                  <div className="space-y-1 text-xs">
                    {detailRallies.map(r => (
                      <div key={r.id} className="flex items-center justify-between py-1.5 border-b border-gray-50">
                        <span className="text-gray-400 w-8">#{r.rally_number}</span>
                        <span className={`font-medium ${r.rally_winner === 1 ? 'text-blue-600' : 'text-emerald-600'}`}>
                          Team {r.rally_winner}
                        </span>
                        <span className="text-gray-500">{r.total_shots} shots</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          r.rally_outcome === 'winner' ? 'bg-green-100 text-green-700' :
                          r.rally_outcome === 'unforced_error' ? 'bg-red-100 text-red-700' :
                          r.rally_outcome === 'forced_error' ? 'bg-yellow-100 text-yellow-700' :
                          r.rally_outcome === 'ace' ? 'bg-purple-100 text-purple-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {r.rally_outcome?.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailGames.length === 0 && detailStats.length === 0 && (
                <p className="text-center text-gray-500 py-8">No data recorded for this match yet</p>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  return null
}

// ─── Stat Box Component ──────────────────────────────────────────
function StatBox({ label, value, sub, color }: { label: string; value: any; sub?: string; color?: string }) {
  return (
    <div className="bg-gray-50 rounded-lg p-2 text-center">
      <div className={`text-lg font-bold ${color || 'text-gray-900'}`}>{value}</div>
      {sub && <div className="text-[10px] text-gray-500">{sub}</div>}
      <div className="text-[10px] text-gray-500 mt-0.5">{label}</div>
    </div>
  )
}
