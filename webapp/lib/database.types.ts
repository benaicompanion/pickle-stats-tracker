export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      matches: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          match_date: string
          venue_name: string | null
          venue_location: string | null
          surface_type: string | null
          court_type: string | null
          format: string
          games_to_win: number
          points_per_game: number
          win_by_two: boolean
          tournament_name: string | null
          tournament_level: string | null
          round: string | null
          bracket_position: string | null
          team1_player1_name: string
          team1_player1_dupr: number | null
          team1_player2_name: string | null
          team1_player2_dupr: number | null
          team2_player1_name: string
          team2_player1_dupr: number | null
          team2_player2_name: string | null
          team2_player2_dupr: number | null
          winner: number | null
          completed: boolean
          retired: boolean
          notes: string | null
          video_url: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          match_date: string
          venue_name?: string | null
          venue_location?: string | null
          surface_type?: string | null
          court_type?: string | null
          format: string
          games_to_win?: number
          points_per_game?: number
          win_by_two?: boolean
          tournament_name?: string | null
          tournament_level?: string | null
          round?: string | null
          bracket_position?: string | null
          team1_player1_name: string
          team1_player1_dupr?: number | null
          team1_player2_name?: string | null
          team1_player2_dupr?: number | null
          team2_player1_name: string
          team2_player1_dupr?: number | null
          team2_player2_name?: string | null
          team2_player2_dupr?: number | null
          winner?: number | null
          completed?: boolean
          retired?: boolean
          notes?: string | null
          video_url?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          match_date?: string
          venue_name?: string | null
          venue_location?: string | null
          surface_type?: string | null
          court_type?: string | null
          format?: string
          games_to_win?: number
          points_per_game?: number
          win_by_two?: boolean
          tournament_name?: string | null
          tournament_level?: string | null
          round?: string | null
          bracket_position?: string | null
          team1_player1_name?: string
          team1_player1_dupr?: number | null
          team1_player2_name?: string | null
          team1_player2_dupr?: number | null
          team2_player1_name?: string
          team2_player1_dupr?: number | null
          team2_player2_name?: string | null
          team2_player2_dupr?: number | null
          winner?: number | null
          completed?: boolean
          retired?: boolean
          notes?: string | null
          video_url?: string | null
        }
      }
      games: {
        Row: {
          id: string
          match_id: string
          game_number: number
          team1_score: number
          team2_score: number
          winner: number | null
          completed: boolean
          starting_server: number | null
          starting_side: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          match_id: string
          game_number: number
          team1_score?: number
          team2_score?: number
          winner?: number | null
          completed?: boolean
          starting_server?: number | null
          starting_side?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          match_id?: string
          game_number?: number
          team1_score?: number
          team2_score?: number
          winner?: number | null
          completed?: boolean
          starting_server?: number | null
          starting_side?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      rallies: {
        Row: {
          id: string
          game_id: string
          rally_number: number
          team1_score: number
          team2_score: number
          serving_team: number
          server_position: string
          is_second_server: boolean
          is_game_point: boolean
          is_match_point: boolean
          team1_stacking: boolean
          team2_stacking: boolean
          rally_winner: number
          rally_outcome: string
          ending_shot_type: string | null
          ending_player: string | null
          total_shots: number
          rally_duration_seconds: number | null
          rally_phase: string | null
          created_at: string
        }
        Insert: {
          id?: string
          game_id: string
          rally_number: number
          team1_score: number
          team2_score: number
          serving_team: number
          server_position: string
          is_second_server?: boolean
          is_game_point?: boolean
          is_match_point?: boolean
          team1_stacking?: boolean
          team2_stacking?: boolean
          rally_winner: number
          rally_outcome: string
          ending_shot_type?: string | null
          ending_player?: string | null
          total_shots?: number
          rally_duration_seconds?: number | null
          rally_phase?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          game_id?: string
          rally_number?: number
          team1_score?: number
          team2_score?: number
          serving_team?: number
          server_position?: string
          is_second_server?: boolean
          is_game_point?: boolean
          is_match_point?: boolean
          team1_stacking?: boolean
          team2_stacking?: boolean
          rally_winner?: number
          rally_outcome?: string
          ending_shot_type?: string | null
          ending_player?: string | null
          total_shots?: number
          rally_duration_seconds?: number | null
          rally_phase?: string | null
          created_at?: string
        }
      }
      shots: {
        Row: {
          id: string
          rally_id: string
          shot_number: number
          player: string
          shot_type: string
          hand: string
          contact_zone: number | null
          landing_zone: number | null
          shot_speed_mph: number | null
          shot_spin: string | null
          shot_height: string | null
          shot_result: string
          shot_quality: number | null
          is_attackable: boolean
          is_transition_shot: boolean
          is_kitchen_shot: boolean
          created_at: string
        }
        Insert: {
          id?: string
          rally_id: string
          shot_number: number
          player: string
          shot_type: string
          hand: string
          contact_zone?: number | null
          landing_zone?: number | null
          shot_speed_mph?: number | null
          shot_spin?: string | null
          shot_height?: string | null
          shot_result: string
          shot_quality?: number | null
          is_attackable?: boolean
          is_transition_shot?: boolean
          is_kitchen_shot?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          rally_id?: string
          shot_number?: number
          player?: string
          shot_type?: string
          hand?: string
          contact_zone?: number | null
          landing_zone?: number | null
          shot_speed_mph?: number | null
          shot_spin?: string | null
          shot_height?: string | null
          shot_result?: string
          shot_quality?: number | null
          is_attackable?: boolean
          is_transition_shot?: boolean
          is_kitchen_shot?: boolean
          created_at?: string
        }
      }
    }
    Views: {
      player_stats: {
        Row: {
          match_id: string | null
          match_date: string | null
          player_name: string | null
          team: number | null
          total_rallies: number | null
          rallies_won: number | null
          rally_win_pct: number | null
          total_shots: number | null
          winners: number | null
          unforced_errors: number | null
          forced_errors: number | null
          impact_score: number | null
          serves: number | null
          returns: number | null
          dinks: number | null
          speedups: number | null
          resets: number | null
          specialty_shots: number | null
          reset_success_pct: number | null
          forehand_pct: number | null
          backhand_pct: number | null
        }
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
