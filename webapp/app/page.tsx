'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'

// ─── Types matching actual DB schema ─────────────────────────────
type Format = 'singles' | 'doubles' | 'mixed_doubles'
type ShotType = 'serve' | 'return' | 'third_shot_drop' | 'third_shot_drive' | 'third_shot_lob' |
  'dink' | 'speed_up' | 'counter_attack' | 'reset' | 'block' | 'volley' | 'overhead' |
  'lob' | 'erne' | 'atp' | 'drop' | 'drive' | 'flick' | 'punch_volley' | 'roll_volley' |
  'tweener' | 'other'
type HandSide = 'forehand' | 'backhand' | 'overhead' | 'unknown'
type ShotResult = 'in' | 'out' | 'net' | 'winner' | 'forced_error' | 'unforced_error' | 'returned' | 'let' | 'fault'
type RallyOutcome = 'winner' | 'unforced_error' | 'forced_error' | 'ace' | 'service_fault' |
  'foot_fault' | 'let' | 'out_of_bounds' | 'net' | 'kitchen_violation' | 'double_bounce'
type View = 'home' | 'setup' | 'tracking' | 'match_detail'

interface PlayerRow {
  id: string
  name: string
  dupr_rating: number | null
}

interface MatchRow {
  id: string
  title: string | null
  format: Format
  date: string
  venue: string | null
  video_url: string | null
  winner_team: number | null
  team1_player1_id: string | null
  team1_player2_id: string | null
  team2_player1_id: string | null
  team2_player2_id: string | null
  // Joined player names
  t1p1_name?: string
  t1p2_name?: string
  t2p1_name?: string
  t2p2_name?: string
}

interface ShotEntry {
  id?: string
  rally_id: string
  shot_number: number
  player_id: string | null
  team: number
  shot_type: ShotType
  hand_side: HandSide
  result: ShotResult
  is_rally_ending: boolean
  is_winner: boolean
  is_error: boolean
  is_reset_attempt: boolean
}

interface RallyEntry {
  id: string
  rally_number: number
  point_won_by: number | null
  outcome: RallyOutcome
  total_shots: number
  ending_player_id: string | null
}

interface GameEntry {
  id: string
  game_number: number
  team1_score: number
  team2_score: number
  winning_team: number | null
}

// ─── Shot type definitions ───────────────────────────────────────
const SHOT_TYPES: { value: ShotType; label: string; cat: string }[] = [
  { value: 'serve', label: 'Serve', cat: 'Start' },
  { value: 'return', label: 'Return', cat: 'Start' },
  { value: 'third_shot_drop', label: '3rd Drop', cat: '3rd' },
  { value: 'third_shot_drive', label: '3rd Drive', cat: '3rd' },
  { value: 'third_shot_lob', label: '3rd Lob', cat: '3rd' },
  { value: 'dink', label: 'Dink', cat: 'Kitchen' },
  { value: 'speed_up', label: 'Speed-Up', cat: 'Attack' },
  { value: 'volley', label: 'Volley', cat: 'Attack' },
  { value: 'overhead', label: 'Overhead', cat: 'Attack' },
  { value: 'drive', label: 'Drive', cat: 'Attack' },
  { value: 'roll_volley', label: 'Roll', cat: 'Attack' },
  { value: 'flick', label: 'Flick', cat: 'Attack' },
  { value: 'punch_volley', label: 'Punch', cat: 'Attack' },
  { value: 'counter_attack', label: 'Counter', cat: 'Attack' },
  { value: 'drop', label: 'Drop', cat: 'Attack' },
  { value: 'reset', label: 'Reset', cat: 'Defense' },
  { value: 'block', label: 'Block', cat: 'Defense' },
  { value: 'lob', label: 'Lob', cat: 'Defense' },
  { value: 'erne', label: 'Erne', cat: 'Special' },
  { value: 'atp', label: 'ATP', cat: 'Special' },
  { value: 'tweener', label: 'Tweener', cat: 'Special' },
  { value: 'other', label: 'Other', cat: 'Special' },
]

const FORMATS: { value: Format; label: string }[] = [
  { value: 'singles', label: 'Singles' },
  { value: 'doubles', label: 'Doubles' },
  { value: 'mixed_doubles', label: 'Mixed Doubles' },
]

// ─── Helpers ─────────────────────────────────────────────────────
function isDoublesFormat(format: Format) {
  return format === 'doubles' || format === 'mixed_doubles'
}

function isGameOver(s1: number, s2: number, target = 11) {
  const max = Math.max(s1, s2)
  return max >= target && Math.abs(s1 - s2) >= 2
}

// Find or create a player by name
async function findOrCreatePlayer(name: string): Promise<string | null> {
  const trimmed = name.trim()
  if (!trimmed) return null

  // Try to find existing player
  const { data: existing } = await supabase
    .from('players')
    .select('id')
    .eq('name', trimmed)
    .limit(1) as any

  if (existing && existing.length > 0) return existing[0].id

  // Create new player
  const { data: created, error } = await supabase
    .from('players')
    .insert({ name: trimmed } as any)
    .select('id')
    .single() as any

  if (error || !created) return null
  return created.id
}

// ─── Main Component ──────────────────────────────────────────────
export default function Home() {
  const [view, setView] = useState<View>('home')
  const [matches, setMatches] = useState<MatchRow[]>([])
  const [loading, setLoading] = useState(false)

  // ─── Match Setup State ──────────────────────────────────────────
  const [format, setFormat] = useState<Format>('doubles')
  const [team1p1, setTeam1p1] = useState('')
  const [team1p2, setTeam1p2] = useState('')
  const [team2p1, setTeam2p1] = useState('')
  const [team2p2, setTeam2p2] = useState('')
  const [venue, setVenue] = useState('')
  const [videoUrl, setVideoUrl] = useState('')

  // ─── Active Match State ─────────────────────────────────────────
  const [matchId, setMatchId] = useState<string | null>(null)
  const [matchFormat, setMatchFormat] = useState<Format>('doubles')
  const [gameId, setGameId] = useState<string | null>(null)
  const [rallyId, setRallyId] = useState<string | null>(null)

  // Player IDs + names for active match
  const [playerIds, setPlayerIds] = useState<{ t1p1: string; t1p2: string | null; t2p1: string; t2p2: string | null }>({
    t1p1: '', t1p2: null, t2p1: '', t2p2: null
  })
  const [playerNames, setPlayerNames] = useState<{ t1p1: string; t1p2: string; t2p1: string; t2p2: string }>({
    t1p1: '', t1p2: '', t2p1: '', t2p2: ''
  })

  // Score
  const [team1Score, setTeam1Score] = useState(0)
  const [team2Score, setTeam2Score] = useState(0)
  const [gameNumber, setGameNumber] = useState(1)
  const [rallyNumber, setRallyNumber] = useState(1)
  const [servingTeam, setServingTeam] = useState<1 | 2>(1)

  // Game scores across match
  const [gameScores, setGameScores] = useState<{ t1: number; t2: number; winner: number }[]>([])

  // Shot entry - now uses player slot (t1p1, t1p2, t2p1, t2p2)
  const [currentPlayerSlot, setCurrentPlayerSlot] = useState<'t1p1' | 't1p2' | 't2p1' | 't2p2' | null>(null)
  const [currentShotType, setCurrentShotType] = useState<ShotType | null>(null)
  const [currentHand, setCurrentHand] = useState<HandSide | null>(null)
  const [shotNumber, setShotNumber] = useState(1)

  // Rally tracking
  const [rallyShots, setRallyShots] = useState<ShotEntry[]>([])
  const [rallyStartTime, setRallyStartTime] = useState<number | null>(null)
  const [rallyActive, setRallyActive] = useState(false)

  // Toast
  const [toast, setToast] = useState<string | null>(null)

  // Match detail view
  const [detailMatch, setDetailMatch] = useState<MatchRow | null>(null)
  const [detailGames, setDetailGames] = useState<GameEntry[]>([])
  const [detailRallies, setDetailRallies] = useState<RallyEntry[]>([])
  const [detailStats, setDetailStats] = useState<any[]>([])

  // ─── Toast helper ───────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }, [])

  // ─── Load matches with player names ─────────────────────────────
  const loadMatches = useCallback(async () => {
    const { data, error } = await supabase
      .from('matches')
      .select(`
        *,
        t1p1:players!matches_team1_player1_id_fkey(name),
        t1p2:players!matches_team1_player2_id_fkey(name),
        t2p1:players!matches_team2_player1_id_fkey(name),
        t2p2:players!matches_team2_player2_id_fkey(name)
      `)
      .order('date', { ascending: false })
      .limit(50) as any

    if (data) {
      const mapped = data.map((m: any) => ({
        ...m,
        t1p1_name: m.t1p1?.name || '',
        t1p2_name: m.t1p2?.name || '',
        t2p1_name: m.t2p1?.name || '',
        t2p2_name: m.t2p2?.name || '',
      }))
      setMatches(mapped)
    }
    if (error) console.error('Error loading matches:', error)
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
    if (isDoublesFormat(format) && (!team1p2.trim() || !team2p2.trim())) {
      showToast('Enter both player names for doubles')
      return
    }

    setLoading(true)

    try {
      // Create/find players
      const t1p1Id = await findOrCreatePlayer(team1p1)
      const t2p1Id = await findOrCreatePlayer(team2p1)
      if (!t1p1Id || !t2p1Id) {
        showToast('Error creating players')
        setLoading(false)
        return
      }

      let t1p2Id: string | null = null
      let t2p2Id: string | null = null
      if (isDoublesFormat(format)) {
        t1p2Id = await findOrCreatePlayer(team1p2)
        t2p2Id = await findOrCreatePlayer(team2p2)
        if (!t1p2Id || !t2p2Id) {
          showToast('Error creating players')
          setLoading(false)
          return
        }
      }

      // Create match
      const matchTitle = isDoublesFormat(format)
        ? `${team1p1.trim()} / ${team1p2.trim()} vs ${team2p1.trim()} / ${team2p2.trim()}`
        : `${team1p1.trim()} vs ${team2p1.trim()}`

      const { data: mData, error: mErr } = await supabase
        .from('matches')
        .insert({
          title: matchTitle,
          format,
          date: new Date().toISOString().split('T')[0],
          venue: venue.trim() || null,
          video_url: videoUrl.trim() || null,
          team1_player1_id: t1p1Id,
          team1_player2_id: t1p2Id,
          team2_player1_id: t2p1Id,
          team2_player2_id: t2p2Id,
        } as any)
        .select()
        .single()

      if (mErr) {
        console.error('Error creating match:', mErr)
        showToast(`Error creating match: ${mErr.message}`)
        setLoading(false)
        return
      }

      const m = mData as any
      setMatchId(m.id)
      setMatchFormat(format)
      setPlayerIds({ t1p1: t1p1Id, t1p2: t1p2Id, t2p1: t2p1Id, t2p2: t2p2Id })
      setPlayerNames({ t1p1: team1p1.trim(), t1p2: team1p2.trim(), t2p1: team2p1.trim(), t2p2: team2p2.trim() })

      // Create first game
      const { data: gData, error: gErr } = await supabase
        .from('games')
        .insert({
          match_id: m.id,
          game_number: 1,
          first_server_team: 1,
        } as any)
        .select()
        .single()

      if (gErr) {
        console.error('Error creating game:', gErr)
        showToast(`Error creating game: ${gErr.message}`)
        setLoading(false)
        return
      }

      setGameId((gData as any).id)
      setGameNumber(1)
      setTeam1Score(0)
      setTeam2Score(0)
      setServingTeam(1)
      setRallyNumber(1)
      setGameScores([])
      setLoading(false)
      setView('tracking')
    } catch (err: any) {
      console.error('Unexpected error:', err)
      showToast(`Unexpected error: ${err.message}`)
      setLoading(false)
    }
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
        server_number: 1,
        outcome: 'winner', // placeholder, updated when rally ends
        point_won_by: 1, // placeholder
      } as any)
      .select()
      .single()

    if (error) {
      console.error('Error starting rally:', error)
      showToast(`Error starting rally: ${error.message}`)
      return
    }

    setRallyId((data as any).id)
    setRallyStartTime(Date.now())
    setShotNumber(1)
    setRallyShots([])
    setRallyActive(true)
    setCurrentPlayerSlot(null)
    setCurrentShotType(null)
    setCurrentHand(null)
  }

  // ─── Get player info for current slot ──────────────────────────
  const getPlayerId = (slot: 't1p1' | 't1p2' | 't2p1' | 't2p2'): string | null => {
    return playerIds[slot] || null
  }
  const getPlayerTeam = (slot: 't1p1' | 't1p2' | 't2p1' | 't2p2'): number => {
    return slot.startsWith('t1') ? 1 : 2
  }
  const getPlayerName = (slot: 't1p1' | 't1p2' | 't2p1' | 't2p2'): string => {
    return playerNames[slot] || ''
  }

  // ─── Record Shot ────────────────────────────────────────────────
  const recordShot = async (result: ShotResult) => {
    if (!rallyId || !currentPlayerSlot || !currentShotType || !currentHand) {
      showToast('Select player, shot type, and hand first')
      return
    }

    const isEnding = result !== 'in' && result !== 'returned'
    const shot: ShotEntry = {
      rally_id: rallyId,
      shot_number: shotNumber,
      player_id: getPlayerId(currentPlayerSlot),
      team: getPlayerTeam(currentPlayerSlot),
      shot_type: currentShotType,
      hand_side: currentHand,
      result,
      is_rally_ending: isEnding,
      is_winner: result === 'winner',
      is_error: result === 'forced_error' || result === 'unforced_error',
      is_reset_attempt: currentShotType === 'reset',
    }

    const { data, error } = await supabase
      .from('shots')
      .insert(shot as any)
      .select()
      .single()

    if (error) {
      console.error('Error recording shot:', error)
      showToast(`Error recording shot: ${error.message}`)
      return
    }

    const savedShot = { ...shot, id: (data as any).id }
    const updatedShots = [...rallyShots, savedShot]
    setRallyShots(updatedShots)
    setShotNumber(shotNumber + 1)

    // Reset selection for next shot (keep hand selected as convenience)
    setCurrentPlayerSlot(null)
    setCurrentShotType(null)

    if (isEnding) {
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
    const lastTeam = lastShot.team

    let rallyWinner: 1 | 2
    let rallyOutcome: RallyOutcome

    if (lastShotResult === 'winner') {
      rallyWinner = lastTeam as 1 | 2
      rallyOutcome = 'winner'
    } else if (lastShotResult === 'fault') {
      rallyWinner = (lastTeam === 1 ? 2 : 1) as 1 | 2
      rallyOutcome = 'service_fault'
    } else if (lastShotResult === 'out') {
      rallyWinner = (lastTeam === 1 ? 2 : 1) as 1 | 2
      rallyOutcome = 'out_of_bounds'
    } else if (lastShotResult === 'net') {
      rallyWinner = (lastTeam === 1 ? 2 : 1) as 1 | 2
      rallyOutcome = 'net'
    } else if (lastShotResult === 'forced_error') {
      // The other team forced this error, so the OTHER team's perspective matters
      // The player who made the error loses, the team that forced it wins
      rallyWinner = (lastTeam === 1 ? 2 : 1) as 1 | 2
      rallyOutcome = 'forced_error'
    } else {
      // unforced_error
      rallyWinner = (lastTeam === 1 ? 2 : 1) as 1 | 2
      rallyOutcome = 'unforced_error'
    }

    // Determine rally phase
    let endingPhase = 'dink_rally'
    if (allShots.length <= 1) endingPhase = 'serve'
    else if (allShots.length === 2) endingPhase = 'return'
    else if (allShots.length === 3) endingPhase = 'third_shot'
    else if (allShots.length <= 5) endingPhase = 'transition'

    // Update rally in DB
    await supabase
      .from('rallies')
      .update({
        point_won_by: rallyWinner,
        outcome: rallyOutcome,
        total_shots: allShots.length,
        duration_seconds: Math.round(duration * 100) / 100,
        ending_player_id: lastShot.player_id,
        ending_phase: endingPhase,
        dink_count: allShots.filter(s => s.shot_type === 'dink').length,
        speed_up_count: allShots.filter(s => s.shot_type === 'speed_up').length,
        reset_count: allShots.filter(s => s.shot_type === 'reset').length,
      } as any)
      .eq('id', rallyId)

    // Rally scoring — both teams can score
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
    setCurrentPlayerSlot(null)
    setCurrentShotType(null)
    setCurrentHand(null)
    setShotNumber(1)
  }

  // ─── Handle Game Over ───────────────────────────────────────────
  const handleGameOver = async (t1: number, t2: number, winner: 1 | 2) => {
    await supabase
      .from('games')
      .update({
        team1_score: t1,
        team2_score: t2,
        winning_team: winner,
      } as any)
      .eq('id', gameId)

    const newScores = [...gameScores, { t1, t2, winner }]
    setGameScores(newScores)

    const t1Wins = newScores.filter(g => g.winner === 1).length
    const t2Wins = newScores.filter(g => g.winner === 2).length

    if (t1Wins >= 2 || t2Wins >= 2) {
      const matchWinner = t1Wins >= 2 ? 1 : 2
      await supabase
        .from('matches')
        .update({ winner_team: matchWinner } as any)
        .eq('id', matchId)

      showToast(`Match Over! ${matchWinner === 1 ? playerNames.t1p1 : playerNames.t2p1}'s team wins!`)
      return
    }

    // Start next game
    const nextGameNum = gameNumber + 1
    const { data: gData, error: gErr } = await supabase
      .from('games')
      .insert({
        match_id: matchId,
        game_number: nextGameNum,
        first_server_team: winner,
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
    setRallyShots(rallyShots.slice(0, -1))
    setShotNumber(shotNumber - 1)
    showToast('Shot undone')
  }

  // ─── Cancel Rally ───────────────────────────────────────────────
  const cancelRally = async () => {
    if (!rallyId) return
    await supabase.from('shots').delete().eq('rally_id', rallyId)
    await supabase.from('rallies').delete().eq('id', rallyId)

    setRallyId(null)
    setRallyActive(false)
    setRallyShots([])
    setRallyStartTime(null)
    setCurrentPlayerSlot(null)
    setCurrentShotType(null)
    setCurrentHand(null)
    setShotNumber(1)
    showToast('Rally cancelled')
  }

  // ─── View Match Detail ─────────────────────────────────────────
  const viewMatchDetail = async (match: MatchRow) => {
    setDetailMatch(match)
    setLoading(true)

    const { data: games } = await supabase
      .from('games')
      .select('*')
      .eq('match_id', match.id)
      .order('game_number') as any

    setDetailGames(games || [])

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

    // Load player stats from the view
    const { data: stats } = await supabase
      .from('player_match_stats')
      .select('*')
      .eq('match_id', match.id) as any
    setDetailStats(stats || [])

    setLoading(false)
    setView('match_detail')
  }

  // ─── End Match Early ────────────────────────────────────────────
  const endMatchEarly = async () => {
    if (!matchId) return
    // Determine winner based on games won
    const t1Wins = gameScores.filter(g => g.winner === 1).length
    const t2Wins = gameScores.filter(g => g.winner === 2).length
    const winnerTeam = t1Wins > t2Wins ? 1 : t2Wins > t1Wins ? 2 : null
    await supabase
      .from('matches')
      .update({ winner_team: winnerTeam } as any)
      .eq('id', matchId)

    showToast('Match ended')
    await loadMatches()
    resetAll()
    setView('home')
  }

  // ─── Reset All State ───────────────────────────────────────────
  const resetAll = () => {
    setMatchId(null)
    setMatchFormat('doubles')
    setGameId(null)
    setRallyId(null)
    setTeam1Score(0)
    setTeam2Score(0)
    setGameNumber(1)
    setRallyNumber(1)
    setServingTeam(1)
    setGameScores([])
    setRallyActive(false)
    setRallyShots([])
    setRallyStartTime(null)
    setCurrentPlayerSlot(null)
    setCurrentShotType(null)
    setCurrentHand(null)
    setShotNumber(1)
    setFormat('doubles')
    setTeam1p1('')
    setTeam1p2('')
    setTeam2p1('')
    setTeam2p2('')
    setVenue('')
    setVideoUrl('')
    setPlayerIds({ t1p1: '', t1p2: null, t2p1: '', t2p2: null })
    setPlayerNames({ t1p1: '', t1p2: '', t2p1: '', t2p2: '' })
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

  const ToastOverlay = toast ? (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium">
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
                        {m.t1p1_name}{m.t1p2_name ? ` / ${m.t1p2_name}` : ''}
                        <span className="text-gray-400 mx-2">vs</span>
                        {m.t2p1_name}{m.t2p2_name ? ` / ${m.t2p2_name}` : ''}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        {new Date(m.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        {m.venue && ` · ${m.venue}`}
                      </div>
                    </div>
                    <div className="text-right">
                      {m.winner_team ? (
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${m.winner_team === 1 ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {m.winner_team === 1 ? m.t1p1_name : m.t2p1_name} wins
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
    const doubles = isDoublesFormat(format)
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        {ToastOverlay}
        <div className="max-w-lg mx-auto">
          <div className="flex items-center mb-6">
            <button onClick={() => setView('home')} className="text-gray-500 hover:text-gray-700 mr-3 text-lg">&larr;</button>
            <h1 className="text-xl font-bold text-gray-900">New Match</h1>
          </div>

          <div className="space-y-4">
            {/* Format */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Format</label>
              <div className="grid grid-cols-3 gap-2">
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
              {doubles && (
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
              {doubles && (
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
    const doubles = isDoublesFormat(matchFormat)
    const matchOver = gameScores.length > 0 && (() => {
      const t1W = gameScores.filter(g => g.winner === 1).length
      const t2W = gameScores.filter(g => g.winner === 2).length
      return t1W >= 2 || t2W >= 2
    })()

    const playerSlots: ('t1p1' | 't1p2' | 't2p1' | 't2p2')[] = doubles
      ? ['t1p1', 't1p2', 't2p1', 't2p2']
      : ['t1p1', 't2p1']

    return (
      <div className="min-h-screen bg-gray-900 text-white p-2 pb-24">
        {ToastOverlay}

        {/* Header */}
        <div className="flex items-center justify-between px-2 py-1 mb-2">
          <button
            onClick={() => { resetAll(); loadMatches(); setView('home') }}
            className="text-gray-400 text-sm"
          >
            &larr; Exit
          </button>
          <span className="text-xs text-gray-500">Game {gameNumber} · Rally {rallyNumber}</span>
          <button onClick={endMatchEarly} className="text-red-400 text-sm">End Match</button>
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
            <div className="text-xs text-blue-400 font-medium truncate">{playerNames.t1p1}{doubles && playerNames.t1p2 ? ` / ${playerNames.t1p2}` : ''}</div>
            <div className="text-5xl font-black text-blue-400">{team1Score}</div>
            {servingTeam === 1 && <div className="text-[10px] text-yellow-400 mt-0.5">SERVING</div>}
          </div>
          <div className="text-center text-gray-600 text-2xl font-bold">vs</div>
          <div className="text-center">
            <div className="text-xs text-emerald-400 font-medium truncate">{playerNames.t2p1}{doubles && playerNames.t2p2 ? ` / ${playerNames.t2p2}` : ''}</div>
            <div className="text-5xl font-black text-emerald-400">{team2Score}</div>
            {servingTeam === 2 && <div className="text-[10px] text-yellow-400 mt-0.5">SERVING</div>}
          </div>
        </div>

        {matchOver ? (
          <div className="text-center py-8">
            <div className="text-2xl font-bold mb-4">Match Complete!</div>
            <button
              onClick={async () => {
                // Reload match data with player names for detail view
                const { data } = await supabase
                  .from('matches')
                  .select(`*, t1p1:players!matches_team1_player1_id_fkey(name), t1p2:players!matches_team1_player2_id_fkey(name), t2p1:players!matches_team2_player1_id_fkey(name), t2p2:players!matches_team2_player2_id_fkey(name)`)
                  .eq('id', matchId)
                  .single() as any
                if (data) {
                  const m = { ...data, t1p1_name: data.t1p1?.name, t1p2_name: data.t1p2?.name, t2p1_name: data.t2p1?.name, t2p2_name: data.t2p2?.name }
                  viewMatchDetail(m)
                }
                resetAll()
              }}
              className="bg-green-600 text-white px-6 py-3 rounded-xl font-semibold"
            >
              View Stats
            </button>
          </div>
        ) : !rallyActive ? (
          <button
            onClick={startRally}
            className="w-full bg-green-600 text-white py-4 rounded-xl font-bold text-xl hover:bg-green-700 active:bg-green-800 transition mb-3"
          >
            Start Rally
          </button>
        ) : (
          /* Active Rally UI */
          <div className="space-y-2">
            {/* Status bar */}
            <div className="flex items-center justify-between bg-gray-800 rounded-lg px-3 py-2 text-xs">
              <span className="text-gray-400">Shot #{shotNumber}</span>
              <div className="flex items-center gap-2">
                {currentPlayerSlot && <span className={currentPlayerSlot.startsWith('t1') ? 'text-blue-400' : 'text-emerald-400'}>{getPlayerName(currentPlayerSlot)}</span>}
                {currentHand && <span className="text-purple-400">{currentHand}</span>}
                {currentShotType && <span className="text-orange-400">{SHOT_TYPES.find(s => s.value === currentShotType)?.label}</span>}
              </div>
              <div className="flex gap-2">
                {rallyShots.length > 0 && (
                  <button onClick={undoLastShot} className="text-yellow-400 hover:text-yellow-300">Undo</button>
                )}
                <button onClick={cancelRally} className="text-red-400 hover:text-red-300">Cancel</button>
              </div>
            </div>

            {/* Player Selection */}
            <div className={`grid ${doubles ? 'grid-cols-2' : 'grid-cols-2'} gap-1.5`}>
              {playerSlots.filter(s => s.startsWith('t1')).map(slot => (
                <button
                  key={slot}
                  onClick={() => setCurrentPlayerSlot(slot)}
                  className={`py-2.5 rounded-lg text-sm font-medium transition ${
                    currentPlayerSlot === slot ? 'bg-blue-600 text-white' : 'bg-gray-800 text-blue-300 hover:bg-gray-700'
                  }`}
                >
                  {getPlayerName(slot)}
                </button>
              ))}
              {playerSlots.filter(s => s.startsWith('t2')).map(slot => (
                <button
                  key={slot}
                  onClick={() => setCurrentPlayerSlot(slot)}
                  className={`py-2.5 rounded-lg text-sm font-medium transition ${
                    currentPlayerSlot === slot ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-emerald-300 hover:bg-gray-700'
                  }`}
                >
                  {getPlayerName(slot)}
                </button>
              ))}
            </div>

            {/* Hand Selection */}
            <div className="grid grid-cols-3 gap-1.5">
              {(['forehand', 'backhand', 'overhead'] as HandSide[]).map(h => (
                <button
                  key={h}
                  onClick={() => setCurrentHand(h)}
                  className={`py-2 rounded-lg text-xs font-medium transition ${
                    currentHand === h ? 'bg-purple-600 text-white' : 'bg-gray-800 text-purple-300 hover:bg-gray-700'
                  }`}
                >
                  {h.charAt(0).toUpperCase() + h.slice(1)}
                </button>
              ))}
            </div>

            {/* Shot Types */}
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

            {/* Shot Result */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button onClick={() => recordShot('in')} className="py-3 bg-gray-700 text-green-300 rounded-lg font-bold text-sm hover:bg-gray-600 transition">In Play</button>
              <button onClick={() => recordShot('winner')} className="py-3 bg-green-700 text-white rounded-lg font-bold text-sm hover:bg-green-600 transition">Winner</button>
              <button onClick={() => recordShot('forced_error')} className="py-3 bg-yellow-700 text-white rounded-lg font-bold text-sm hover:bg-yellow-600 transition">Forced Err</button>
              <button onClick={() => recordShot('unforced_error')} className="py-3 bg-red-800 text-white rounded-lg font-bold text-sm hover:bg-red-700 transition">Unforced Err</button>
              <button onClick={() => recordShot('out')} className="py-3 bg-red-600 text-white rounded-lg font-bold text-sm hover:bg-red-500 transition">Out</button>
              <button onClick={() => recordShot('net')} className="py-3 bg-red-600 text-white rounded-lg font-bold text-sm hover:bg-red-500 transition">Net</button>
            </div>

            {/* Rally Log */}
            {rallyShots.length > 0 && (
              <div className="bg-gray-800 rounded-lg p-2 text-xs text-gray-400">
                <div className="font-medium text-gray-300 mb-1">Rally Log</div>
                {rallyShots.map((s, i) => {
                  // Figure out which slot this shot belongs to by matching player_id
                  let name = ''
                  if (s.player_id === playerIds.t1p1) name = playerNames.t1p1
                  else if (s.player_id === playerIds.t1p2) name = playerNames.t1p2
                  else if (s.player_id === playerIds.t2p1) name = playerNames.t2p1
                  else if (s.player_id === playerIds.t2p2) name = playerNames.t2p2
                  return (
                    <div key={i} className="flex justify-between py-0.5">
                      <span>#{s.shot_number} {name}</span>
                      <span>{SHOT_TYPES.find(t => t.value === s.shot_type)?.label} · {s.hand_side} · {s.result}</span>
                    </div>
                  )
                })}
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
            <button onClick={() => { setView('home'); loadMatches() }} className="text-gray-500 hover:text-gray-700 mr-3 text-lg">&larr;</button>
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
                    {detailMatch?.t1p1_name}{detailMatch?.t1p2_name ? ` / ${detailMatch.t1p2_name}` : ''}
                  </div>
                  <div className="text-gray-400 text-sm my-1">vs</div>
                  <div className="font-bold text-lg text-gray-900">
                    {detailMatch?.t2p1_name}{detailMatch?.t2p2_name ? ` / ${detailMatch.t2p2_name}` : ''}
                  </div>
                  <div className="text-sm text-gray-500 mt-2">
                    {detailMatch && new Date(detailMatch.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                    {detailMatch?.venue && ` · ${detailMatch.venue}`}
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
                    <div className="text-sm font-medium text-blue-600">{detailMatch?.t1p1_name}</div>
                    <div className="text-sm font-medium text-emerald-600">{detailMatch?.t2p1_name}</div>
                    {detailGames.map(g => (
                      <React.Fragment key={g.id}>
                        <div className="text-sm text-gray-600">Game {g.game_number}</div>
                        <div className={`text-lg font-bold ${g.winning_team === 1 ? 'text-blue-600' : 'text-gray-400'}`}>{g.team1_score}</div>
                        <div className={`text-lg font-bold ${g.winning_team === 2 ? 'text-emerald-600' : 'text-gray-400'}`}>{g.team2_score}</div>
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
                      <div className="font-semibold text-sm mb-2 text-gray-800">{s.player_name}</div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <StatBox label="Winners" value={s.winners || 0} color="text-green-600" />
                        <StatBox label="UE" value={s.unforced_errors || 0} color="text-red-600" />
                        <StatBox label="FE" value={s.forced_errors || 0} color="text-yellow-600" />
                        <StatBox label="Impact" value={s.impact_score || 0} color={(s.impact_score || 0) >= 0 ? 'text-green-600' : 'text-red-600'} />
                        <StatBox label="Total Shots" value={s.total_shots || 0} />
                        <StatBox label="Dinks" value={s.total_dinks || 0} />
                        <StatBox label="Speed-Ups" value={s.speed_ups || 0} />
                        <StatBox label="Resets" value={s.reset_attempts || 0} sub={`${s.reset_successes || 0} in`} />
                        <StatBox label="3rd Shots" value={s.third_shots || 0} />
                        <StatBox label="Aces" value={s.aces || 0} />
                        <StatBox label="FH / BH" value={`${s.forehand_shots || 0}/${s.backhand_shots || 0}`} />
                        <StatBox label="Avg Quality" value={s.avg_shot_quality ? Number(s.avg_shot_quality).toFixed(1) : '-'} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Rally log */}
              {detailRallies.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Rally Log</h2>
                  <div className="space-y-1 text-xs">
                    {detailRallies.map((r: any) => (
                      <div key={r.id} className="flex items-center justify-between py-1.5 border-b border-gray-50">
                        <span className="text-gray-400 w-8">#{r.rally_number}</span>
                        <span className={`font-medium ${r.point_won_by === 1 ? 'text-blue-600' : 'text-emerald-600'}`}>
                          Team {r.point_won_by}
                        </span>
                        <span className="text-gray-500">{r.total_shots} shots</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          r.outcome === 'winner' ? 'bg-green-100 text-green-700' :
                          r.outcome === 'unforced_error' ? 'bg-red-100 text-red-700' :
                          r.outcome === 'forced_error' ? 'bg-yellow-100 text-yellow-700' :
                          r.outcome === 'ace' ? 'bg-purple-100 text-purple-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {r.outcome?.replace(/_/g, ' ')}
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
