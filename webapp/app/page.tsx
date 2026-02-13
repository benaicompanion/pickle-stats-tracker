'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'

type Player = 'team1_p1' | 'team1_p2' | 'team2_p1' | 'team2_p2'
type ShotType = 'serve' | 'return' | 'third_drop' | 'third_drive' | 'dink' | 'speedup' | 'reset' |
  'volley' | 'overhead' | 'lob' | 'erne' | 'atp' | 'roll' | 'flick' | 'punch' | 'block' |
  'counter' | 'poach' | 'drive' | 'slice' | 'topspin_drive' | 'backhand_roll'
type Hand = 'forehand' | 'backhand' | 'two_handed'
type ShotResult = 'in' | 'out' | 'net' | 'winner' | 'forced_error' | 'unforced_error'
type RallyOutcome = 'ace' | 'winner' | 'unforced_error' | 'forced_error' | 'fault' | 'let'

export default function Home() {
  // Match state
  const [matchId, setMatchId] = useState<string | null>(null)
  const [gameId, setGameId] = useState<string | null>(null)
  const [rallyId, setRallyId] = useState<string | null>(null)

  // Score tracking
  const [team1Score, setTeam1Score] = useState(0)
  const [team2Score, setTeam2Score] = useState(0)
  const [gameNumber, setGameNumber] = useState(1)
  const [rallyNumber, setRallyNumber] = useState(1)
  const [servingTeam, setServingTeam] = useState<1 | 2>(1)
  const [serverPosition, setServerPosition] = useState<'deuce' | 'ad'>('deuce')

  // Current shot tracking
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null)
  const [currentShotType, setCurrentShotType] = useState<ShotType | null>(null)
  const [currentHand, setCurrentHand] = useState<Hand | null>(null)
  const [shotNumber, setShotNumber] = useState(1)

  // Rally tracking
  const [rallyShots, setRallyShots] = useState<any[]>([])
  const [rallyStartTime, setRallyStartTime] = useState<number | null>(null)

  const shotTypes: { value: ShotType; label: string; category: string }[] = [
    { value: 'serve', label: 'Serve', category: 'Starting' },
    { value: 'return', label: 'Return', category: 'Starting' },
    { value: 'third_drop', label: '3rd Shot Drop', category: 'Third Shot' },
    { value: 'third_drive', label: '3rd Shot Drive', category: 'Third Shot' },
    { value: 'dink', label: 'Dink', category: 'Kitchen' },
    { value: 'speedup', label: 'Speed-Up', category: 'Attack' },
    { value: 'reset', label: 'Reset', category: 'Defense' },
    { value: 'volley', label: 'Volley', category: 'Attack' },
    { value: 'overhead', label: 'Overhead', category: 'Attack' },
    { value: 'lob', label: 'Lob', category: 'Defense' },
    { value: 'erne', label: 'Erne', category: 'Specialty' },
    { value: 'atp', label: 'ATP (Around the Post)', category: 'Specialty' },
    { value: 'roll', label: 'Roll', category: 'Attack' },
    { value: 'flick', label: 'Flick', category: 'Attack' },
    { value: 'punch', label: 'Punch Volley', category: 'Attack' },
    { value: 'block', label: 'Block', category: 'Defense' },
    { value: 'counter', label: 'Counter', category: 'Attack' },
    { value: 'poach', label: 'Poach', category: 'Attack' },
    { value: 'drive', label: 'Drive', category: 'Attack' },
    { value: 'slice', label: 'Slice', category: 'Defense' },
    { value: 'topspin_drive', label: 'Topspin Drive', category: 'Attack' },
    { value: 'backhand_roll', label: 'Backhand Roll', category: 'Attack' },
  ]

  const createMatch = async () => {
    const { data, error } = await supabase
      .from('matches')
      .insert({
        match_date: new Date().toISOString(),
        format: 'singles_m',
        team1_player1_name: 'Player 1',
        team2_player1_name: 'Player 2',
      } as any)
      .select()
      .single()

    if (error) {
      console.error('Error creating match:', error)
      return
    }

    setMatchId((data as any).id)
    await createGame((data as any).id)
  }

  const createGame = async (mId: string) => {
    const { data, error } = await supabase
      .from('games')
      .insert({
        match_id: mId,
        game_number: gameNumber,
        starting_server: 1,
        starting_side: 'deuce',
      } as any)
      .select()
      .single()

    if (error) {
      console.error('Error creating game:', error)
      return
    }

    setGameId((data as any).id)
  }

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
        server_position: serverPosition,
        rally_winner: 1, // Will update when rally ends
        rally_outcome: 'winner', // Will update when rally ends
      } as any)
      .select()
      .single()

    if (error) {
      console.error('Error creating rally:', error)
      return
    }

    setRallyId((data as any).id)
    setRallyStartTime(Date.now())
    setShotNumber(1)
    setRallyShots([])
  }

  const recordShot = async (result: ShotResult) => {
    if (!rallyId || !currentPlayer || !currentShotType || !currentHand) {
      alert('Please select player, shot type, and hand')
      return
    }

    const shot = {
      rally_id: rallyId,
      shot_number: shotNumber,
      player: currentPlayer,
      shot_type: currentShotType,
      hand: currentHand,
      shot_result: result,
    }

    const { error } = await supabase.from('shots').insert(shot as any)

    if (error) {
      console.error('Error recording shot:', error)
      return
    }

    setRallyShots([...rallyShots, shot])
    setShotNumber(shotNumber + 1)

    // Check if rally ended
    if (['out', 'net', 'winner', 'forced_error', 'unforced_error'].includes(result)) {
      await endRally(result)
    }
  }

  const endRally = async (lastShotResult: ShotResult) => {
    if (!rallyId || !rallyStartTime) return

    const rallyDuration = (Date.now() - rallyStartTime) / 1000

    // Determine rally outcome and winner
    let rallyOutcome: RallyOutcome = 'winner'
    let rallyWinner: 1 | 2

    if (lastShotResult === 'winner') rallyOutcome = 'winner'
    else if (lastShotResult === 'unforced_error') rallyOutcome = 'unforced_error'
    else if (lastShotResult === 'forced_error') rallyOutcome = 'forced_error'
    else if (lastShotResult === 'out' || lastShotResult === 'net') rallyOutcome = 'unforced_error'

    // Determine which team won the rally based on who hit the last shot
    const lastShot = rallyShots[rallyShots.length - 1]
    const lastShotTeam = lastShot.player.startsWith('team1') ? 1 : 2

    // If last shot was an error, the other team wins
    if (['out', 'net', 'unforced_error', 'forced_error'].includes(lastShotResult)) {
      rallyWinner = lastShotTeam === 1 ? 2 : 1
    } else {
      rallyWinner = lastShotTeam
    }

    // Update rally with final data
    await supabase
      .from('rallies')
      .update({
        rally_winner: rallyWinner,
        rally_outcome: rallyOutcome,
        total_shots: shotNumber,
        rally_duration_seconds: rallyDuration,
        ending_shot_type: currentShotType,
        ending_player: currentPlayer,
      } as any)
      .eq('id', rallyId)

    // Update score
    if (rallyWinner === 1) {
      setTeam1Score(team1Score + 1)
    } else {
      setTeam2Score(team2Score + 1)
    }

    // Switch serve if serving team lost
    if (rallyWinner !== servingTeam) {
      setServingTeam(rallyWinner)
    }

    // Reset for next rally
    setRallyNumber(rallyNumber + 1)
    setRallyId(null)
    setCurrentPlayer(null)
    setCurrentShotType(null)
    setCurrentHand(null)
    setShotNumber(1)
    setRallyShots([])
    setRallyStartTime(null)
  }

  const groupedShotTypes = shotTypes.reduce((acc, shot) => {
    if (!acc[shot.category]) acc[shot.category] = []
    acc[shot.category].push(shot)
    return acc
  }, {} as Record<string, typeof shotTypes>)

  if (!matchId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Pickleball Stats Tracker</h1>
          <p className="text-gray-600 mb-6">Track comprehensive match statistics in real-time</p>
          <button
            onClick={createMatch}
            className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
          >
            Start New Match
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Scoreboard */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="grid grid-cols-3 gap-4 items-center">
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">Team 1</h2>
              <div className="text-5xl font-bold text-blue-600">{team1Score}</div>
              {servingTeam === 1 && <div className="mt-2 text-sm text-gray-600">Serving</div>}
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-600">Game {gameNumber}</div>
              <div className="text-sm text-gray-600">Rally {rallyNumber}</div>
            </div>
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">Team 2</h2>
              <div className="text-5xl font-bold text-green-600">{team2Score}</div>
              {servingTeam === 2 && <div className="mt-2 text-sm text-gray-600">Serving</div>}
            </div>
          </div>
        </div>

        {/* Rally Controls */}
        {!rallyId ? (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <button
              onClick={startRally}
              className="w-full bg-green-600 text-white px-6 py-4 rounded-lg font-semibold text-lg hover:bg-green-700 transition"
            >
              Start Rally
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Player Selection */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Select Player</h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setCurrentPlayer('team1_p1')}
                  className={`px-4 py-3 rounded-lg font-medium transition ${
                    currentPlayer === 'team1_p1'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Team 1 Player 1
                </button>
                <button
                  onClick={() => setCurrentPlayer('team1_p2')}
                  className={`px-4 py-3 rounded-lg font-medium transition ${
                    currentPlayer === 'team1_p2'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Team 1 Player 2
                </button>
                <button
                  onClick={() => setCurrentPlayer('team2_p1')}
                  className={`px-4 py-3 rounded-lg font-medium transition ${
                    currentPlayer === 'team2_p1'
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Team 2 Player 1
                </button>
                <button
                  onClick={() => setCurrentPlayer('team2_p2')}
                  className={`px-4 py-3 rounded-lg font-medium transition ${
                    currentPlayer === 'team2_p2'
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Team 2 Player 2
                </button>
              </div>
            </div>

            {/* Hand Selection */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Hand</h3>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => setCurrentHand('forehand')}
                  className={`px-4 py-3 rounded-lg font-medium transition ${
                    currentHand === 'forehand'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Forehand
                </button>
                <button
                  onClick={() => setCurrentHand('backhand')}
                  className={`px-4 py-3 rounded-lg font-medium transition ${
                    currentHand === 'backhand'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Backhand
                </button>
                <button
                  onClick={() => setCurrentHand('two_handed')}
                  className={`px-4 py-3 rounded-lg font-medium transition ${
                    currentHand === 'two_handed'
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Two-Handed
                </button>
              </div>
            </div>

            {/* Shot Type Selection */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Shot Type</h3>
              <div className="space-y-4">
                {Object.entries(groupedShotTypes).map(([category, shots]) => (
                  <div key={category}>
                    <h4 className="text-sm font-medium text-gray-600 mb-2">{category}</h4>
                    <div className="grid grid-cols-3 gap-2">
                      {shots.map((shot) => (
                        <button
                          key={shot.value}
                          onClick={() => setCurrentShotType(shot.value)}
                          className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                            currentShotType === shot.value
                              ? 'bg-orange-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {shot.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Shot Result */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Shot Result</h3>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => recordShot('in')}
                  className="px-4 py-3 bg-green-100 text-green-800 rounded-lg font-medium hover:bg-green-200 transition"
                >
                  In Play
                </button>
                <button
                  onClick={() => recordShot('winner')}
                  className="px-4 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition"
                >
                  Winner
                </button>
                <button
                  onClick={() => recordShot('forced_error')}
                  className="px-4 py-3 bg-yellow-100 text-yellow-800 rounded-lg font-medium hover:bg-yellow-200 transition"
                >
                  Forced Error
                </button>
                <button
                  onClick={() => recordShot('unforced_error')}
                  className="px-4 py-3 bg-red-100 text-red-800 rounded-lg font-medium hover:bg-red-200 transition"
                >
                  Unforced Error
                </button>
                <button
                  onClick={() => recordShot('out')}
                  className="px-4 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition"
                >
                  Out
                </button>
                <button
                  onClick={() => recordShot('net')}
                  className="px-4 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition"
                >
                  Net
                </button>
              </div>
            </div>

            {/* Current Rally Info */}
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="text-sm text-blue-900">
                <div className="font-semibold mb-2">Current Rally - Shot #{shotNumber}</div>
                <div className="text-xs space-y-1">
                  <div>Player: {currentPlayer || 'Not selected'}</div>
                  <div>Hand: {currentHand || 'Not selected'}</div>
                  <div>Shot Type: {currentShotType || 'Not selected'}</div>
                  <div>Shots in Rally: {rallyShots.length}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
