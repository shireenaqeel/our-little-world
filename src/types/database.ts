export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      calendar_events: {
        Row: {
          all_day: boolean;
          couple_id: string;
          cover_path: string | null;
          created_at: string;
          created_by: string | null;
          description: string;
          ends_at: string;
          id: string;
          kind: Database['public']['Enums']['event_kind_t'];
          location_name: string | null;
          repeat: Database['public']['Enums']['repeat_t'];
          repeat_until: string | null;
          starts_at: string;
          timezone: string;
          title: string;
          updated_at: string;
          visibility: Database['public']['Enums']['visibility_t'];
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          couple_id: string;
          cover_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          ends_at: string;
          id?: string;
          kind?: Database['public']['Enums']['event_kind_t'];
          location_name?: string | null;
          repeat?: Database['public']['Enums']['repeat_t'];
          repeat_until?: string | null;
          starts_at: string;
          timezone: string;
          title: string;
          updated_at?: string;
          visibility?: Database['public']['Enums']['visibility_t'];
        };
        Update: {
          all_day?: boolean;
          couple_id?: string;
          cover_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          ends_at?: string;
          id?: string;
          kind?: Database['public']['Enums']['event_kind_t'];
          location_name?: string | null;
          repeat?: Database['public']['Enums']['repeat_t'];
          repeat_until?: string | null;
          starts_at?: string;
          timezone?: string;
          title?: string;
          updated_at?: string;
          visibility?: Database['public']['Enums']['visibility_t'];
        };
        Relationships: [
          {
            foreignKeyName: 'calendar_events_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendar_events_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      check_in_log: {
        Row: {
          activity: string | null;
          couple_id: string;
          created_at: string;
          energy: number | null;
          id: number;
          mood: Database['public']['Enums']['mood_weather_t'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          activity?: string | null;
          couple_id: string;
          created_at?: string;
          energy?: number | null;
          id?: never;
          mood: Database['public']['Enums']['mood_weather_t'];
          user_id: string;
        };
        Update: {
          activity?: string | null;
          couple_id?: string;
          created_at?: string;
          energy?: number | null;
          id?: never;
          mood?: Database['public']['Enums']['mood_weather_t'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'check_in_log_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'check_in_log_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      countdowns: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          event_id: string | null;
          id: string;
          is_pinned: boolean;
          kind: Database['public']['Enums']['countdown_kind_t'];
          repeats_yearly: boolean;
          target_on: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          event_id?: string | null;
          id?: string;
          is_pinned?: boolean;
          kind?: Database['public']['Enums']['countdown_kind_t'];
          repeats_yearly?: boolean;
          target_on: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          event_id?: string | null;
          id?: string;
          is_pinned?: boolean;
          kind?: Database['public']['Enums']['countdown_kind_t'];
          repeats_yearly?: boolean;
          target_on?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'countdowns_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'countdowns_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'countdowns_event_id_couple_id_fkey';
            columns: ['event_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'calendar_events';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      couple_links: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          label: string;
          updated_at: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          label?: string;
          updated_at?: string;
          url: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          label?: string;
          updated_at?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'couple_links_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'couple_links_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      couple_members: {
        Row: {
          couple_id: string;
          id: string;
          joined_at: string;
          left_at: string | null;
          role: Database['public']['Enums']['member_role_t'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          id?: string;
          joined_at?: string;
          left_at?: string | null;
          role?: Database['public']['Enums']['member_role_t'];
          user_id: string;
        };
        Update: {
          couple_id?: string;
          id?: string;
          joined_at?: string;
          left_at?: string | null;
          role?: Database['public']['Enums']['member_role_t'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'couple_members_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'couple_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      couples: {
        Row: {
          anniversary_date: string | null;
          created_at: string;
          created_by: string | null;
          distance_mode: boolean;
          home_timezone: string;
          id: string;
          name: string;
          next_meet_on: string | null;
          room_theme: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          anniversary_date?: string | null;
          created_at?: string;
          created_by?: string | null;
          distance_mode?: boolean;
          home_timezone?: string;
          id?: string;
          name: string;
          next_meet_on?: string | null;
          room_theme?: string;
          updated_at?: string;
        };
        Update: {
          anniversary_date?: string | null;
          created_at?: string;
          created_by?: string | null;
          distance_mode?: boolean;
          home_timezone?: string;
          id?: string;
          name?: string;
          next_meet_on?: string | null;
          room_theme?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'couples_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_answers: {
        Row: {
          answer: string;
          couple_id: string;
          created_at: string;
          day: string;
          question_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer: string;
          couple_id: string;
          created_at?: string;
          day: string;
          question_id: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          answer?: string;
          couple_id?: string;
          created_at?: string;
          day?: string;
          question_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_answers_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_answers_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      date_votes: {
        Row: {
          couple_id: string;
          created_at: string;
          idea_id: string;
          updated_at: string;
          user_id: string;
          yes: boolean;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          idea_id: string;
          updated_at?: string;
          user_id?: string;
          yes: boolean;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          idea_id?: string;
          updated_at?: string;
          user_id?: string;
          yes?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'date_votes_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'date_votes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_participants: {
        Row: {
          couple_id: string;
          created_at: string;
          event_id: string;
          responded_at: string | null;
          rsvp: Database['public']['Enums']['rsvp_t'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          event_id: string;
          responded_at?: string | null;
          rsvp?: Database['public']['Enums']['rsvp_t'];
          user_id: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          event_id?: string;
          responded_at?: string | null;
          rsvp?: Database['public']['Enums']['rsvp_t'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_participants_event_id_couple_id_fkey';
            columns: ['event_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'calendar_events';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'event_participants_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_reflections: {
        Row: {
          body: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          event_id: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          event_id: string;
          id?: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          event_id?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_reflections_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_reflections_event_id_couple_id_fkey';
            columns: ['event_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'calendar_events';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      event_reminders: {
        Row: {
          created_at: string;
          event_id: string;
          id: string;
          minutes_before: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id: string;
          id?: string;
          minutes_before: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          id?: string;
          minutes_before?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_reminders_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'calendar_events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_reminders_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      gratitude_entries: {
        Row: {
          author_id: string;
          body: string;
          couple_id: string;
          created_at: string;
          id: string;
          round_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string;
          body: string;
          couple_id: string;
          created_at?: string;
          id?: string;
          round_id: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          couple_id?: string;
          created_at?: string;
          id?: string;
          round_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'gratitude_entries_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'gratitude_entries_round_id_couple_id_fkey';
            columns: ['round_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gratitude_rounds';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      gratitude_rounds: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          reveal_at: string | null;
          reveal_mode: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          reveal_at?: string | null;
          reveal_mode?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          reveal_at?: string | null;
          reveal_mode?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'gratitude_rounds_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'gratitude_rounds_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      growth_checks: {
        Row: {
          couple_id: string;
          created_at: string;
          day: string;
          goal_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          day: string;
          goal_id: string;
          user_id?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          day?: string;
          goal_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'growth_checks_goal_id_couple_id_fkey';
            columns: ['goal_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'growth_goals';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'growth_checks_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      growth_goals: {
        Row: {
          archived_at: string | null;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          emoji: string;
          id: string;
          per_week: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          emoji?: string;
          id?: string;
          per_week?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          emoji?: string;
          id?: string;
          per_week?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'growth_goals_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'growth_goals_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      gym_exercises: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_archived: boolean;
          kind: string;
          muscle_group: string;
          name: string;
          rep_max: number | null;
          rep_min: number | null;
          setting_note: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_archived?: boolean;
          kind?: string;
          muscle_group?: string;
          name: string;
          rep_max?: number | null;
          rep_min?: number | null;
          setting_note?: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_archived?: boolean;
          kind?: string;
          muscle_group?: string;
          name?: string;
          rep_max?: number | null;
          rep_min?: number | null;
          setting_note?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'gym_exercises_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'gym_exercises_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      gym_routine_exercises: {
        Row: {
          couple_id: string;
          exercise_id: string;
          id: string;
          position: number;
          routine_id: string;
          target_sets: number;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          exercise_id: string;
          id?: string;
          position?: number;
          routine_id: string;
          target_sets?: number;
        };
        Update: {
          couple_id?: string;
          exercise_id?: string;
          id?: string;
          position?: number;
          routine_id?: string;
          target_sets?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'gym_routine_exercises_exercise_id_couple_id_fkey';
            columns: ['exercise_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gym_exercises';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'gym_routine_exercises_routine_id_couple_id_fkey';
            columns: ['routine_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gym_routines';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      gym_routines: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'gym_routines_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'gym_routines_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      gym_sets: {
        Row: {
          couple_id: string;
          created_at: string;
          distance_m: number | null;
          duration_seconds: number | null;
          exercise_id: string;
          id: string;
          position: number;
          reps: number | null;
          weight_kg: number | null;
          workout_id: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          distance_m?: number | null;
          duration_seconds?: number | null;
          exercise_id: string;
          id?: string;
          position?: number;
          reps?: number | null;
          weight_kg?: number | null;
          workout_id: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          distance_m?: number | null;
          duration_seconds?: number | null;
          exercise_id?: string;
          id?: string;
          position?: number;
          reps?: number | null;
          weight_kg?: number | null;
          workout_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'gym_sets_exercise_id_couple_id_fkey';
            columns: ['exercise_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gym_exercises';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'gym_sets_workout_id_couple_id_fkey';
            columns: ['workout_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gym_workouts';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      gym_workouts: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          notes: string;
          performed_on: string;
          person_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string;
          performed_on?: string;
          person_id: string;
          title?: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string;
          performed_on?: string;
          person_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'gym_workouts_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'gym_workouts_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'gym_workouts_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      inspiration_collections: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'inspiration_collections_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'inspiration_collections_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      inspiration_items: {
        Row: {
          category: string | null;
          collection_id: string | null;
          converted_event_id: string | null;
          converted_list_item_id: string | null;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          personal_note: string;
          photo_path: string | null;
          preview_id: string | null;
          provider: Database['public']['Enums']['link_provider_t'];
          status: Database['public']['Enums']['inspiration_status_t'];
          tags: string[];
          title: string;
          updated_at: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          category?: string | null;
          collection_id?: string | null;
          converted_event_id?: string | null;
          converted_list_item_id?: string | null;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          personal_note?: string;
          photo_path?: string | null;
          preview_id?: string | null;
          provider?: Database['public']['Enums']['link_provider_t'];
          status?: Database['public']['Enums']['inspiration_status_t'];
          tags?: string[];
          title: string;
          updated_at?: string;
          url?: string | null;
        };
        Update: {
          category?: string | null;
          collection_id?: string | null;
          converted_event_id?: string | null;
          converted_list_item_id?: string | null;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          personal_note?: string;
          photo_path?: string | null;
          preview_id?: string | null;
          provider?: Database['public']['Enums']['link_provider_t'];
          status?: Database['public']['Enums']['inspiration_status_t'];
          tags?: string[];
          title?: string;
          updated_at?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'inspiration_items_collection_id_couple_id_fkey';
            columns: ['collection_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'inspiration_collections';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'inspiration_items_converted_event_id_couple_id_fkey';
            columns: ['converted_event_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'calendar_events';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'inspiration_items_converted_list_item_id_couple_id_fkey';
            columns: ['converted_list_item_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'list_items';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'inspiration_items_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'inspiration_items_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'inspiration_items_preview_id_couple_id_fkey';
            columns: ['preview_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'link_previews';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          expires_at: string;
          id: string;
          revoked_at: string | null;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          revoked_at?: string | null;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          revoked_at?: string | null;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invitations_accepted_by_fkey';
            columns: ['accepted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invitations_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invitations_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      jar_notes: {
        Row: {
          body: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          drawn_at: string | null;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          drawn_at?: string | null;
          id?: string;
        };
        Update: {
          body?: string;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          drawn_at?: string | null;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'jar_notes_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'jar_notes_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      letter_contents: {
        Row: {
          body: string;
          letter_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          letter_id: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          letter_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'letter_contents_letter_id_fkey';
            columns: ['letter_id'];
            isOneToOne: true;
            referencedRelation: 'letters';
            referencedColumns: ['id'];
          },
        ];
      };
      letters: {
        Row: {
          couple_id: string;
          created_at: string;
          envelope: string;
          id: string;
          kind: Database['public']['Enums']['letter_kind_t'];
          open_when: string | null;
          opened_at: string | null;
          recipient_id: string | null;
          sender_id: string | null;
          title: string;
          unlock_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          envelope?: string;
          id?: string;
          kind?: Database['public']['Enums']['letter_kind_t'];
          open_when?: string | null;
          opened_at?: string | null;
          recipient_id?: string | null;
          sender_id?: string | null;
          title: string;
          unlock_at?: string | null;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          envelope?: string;
          id?: string;
          kind?: Database['public']['Enums']['letter_kind_t'];
          open_when?: string | null;
          opened_at?: string | null;
          recipient_id?: string | null;
          sender_id?: string | null;
          title?: string;
          unlock_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'letters_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'letters_recipient_id_fkey';
            columns: ['recipient_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'letters_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      link_previews: {
        Row: {
          author_name: string | null;
          couple_id: string;
          description: string | null;
          fetched_at: string;
          id: string;
          provider: Database['public']['Enums']['link_provider_t'];
          site_name: string | null;
          status: string;
          thumbnail_path: string | null;
          title: string | null;
          url: string;
          url_hash: string;
        };
        ComputedFields: never;
        Insert: {
          author_name?: string | null;
          couple_id: string;
          description?: string | null;
          fetched_at?: string;
          id?: string;
          provider?: Database['public']['Enums']['link_provider_t'];
          site_name?: string | null;
          status?: string;
          thumbnail_path?: string | null;
          title?: string | null;
          url: string;
          url_hash: string;
        };
        Update: {
          author_name?: string | null;
          couple_id?: string;
          description?: string | null;
          fetched_at?: string;
          id?: string;
          provider?: Database['public']['Enums']['link_provider_t'];
          site_name?: string | null;
          status?: string;
          thumbnail_path?: string | null;
          title?: string | null;
          url?: string;
          url_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'link_previews_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
        ];
      };
      list_items: {
        Row: {
          completed_at: string | null;
          completed_by: string | null;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          due_on: string | null;
          id: string;
          list_id: string;
          notes: string;
          owner_id: string | null;
          photo_path: string | null;
          priority: number;
          sort_order: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          completed_by?: string | null;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          due_on?: string | null;
          id?: string;
          list_id: string;
          notes?: string;
          owner_id?: string | null;
          photo_path?: string | null;
          priority?: number;
          sort_order?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          completed_at?: string | null;
          completed_by?: string | null;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          due_on?: string | null;
          id?: string;
          list_id?: string;
          notes?: string;
          owner_id?: string | null;
          photo_path?: string | null;
          priority?: number;
          sort_order?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'list_items_completed_by_fkey';
            columns: ['completed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'list_items_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'list_items_list_id_couple_id_fkey';
            columns: ['list_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'shared_lists';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'list_items_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      little_notes: {
        Row: {
          body: string;
          couple_id: string;
          created_at: string;
          deliver_at: string;
          id: string;
          reaction: string | null;
          read_at: string | null;
          recipient_id: string;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          couple_id: string;
          created_at?: string;
          deliver_at?: string;
          id?: string;
          reaction?: string | null;
          read_at?: string | null;
          recipient_id: string;
          sender_id?: string;
        };
        Update: {
          body?: string;
          couple_id?: string;
          created_at?: string;
          deliver_at?: string;
          id?: string;
          reaction?: string | null;
          read_at?: string | null;
          recipient_id?: string;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'little_notes_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'little_notes_recipient_id_fkey';
            columns: ['recipient_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'little_notes_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      memories: {
        Row: {
          album_id: string | null;
          caption: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          happened_on: string;
          id: string;
          kind: Database['public']['Enums']['memory_kind_t'];
          location_name: string | null;
          search: unknown;
          title: string;
          updated_at: string;
          visibility: Database['public']['Enums']['visibility_t'];
        };
        ComputedFields: never;
        Insert: {
          album_id?: string | null;
          caption?: string;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          happened_on?: string;
          id?: string;
          kind?: Database['public']['Enums']['memory_kind_t'];
          location_name?: string | null;
          search?: never;
          title?: string;
          updated_at?: string;
          visibility?: Database['public']['Enums']['visibility_t'];
        };
        Update: {
          album_id?: string | null;
          caption?: string;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          happened_on?: string;
          id?: string;
          kind?: Database['public']['Enums']['memory_kind_t'];
          location_name?: string | null;
          search?: never;
          title?: string;
          updated_at?: string;
          visibility?: Database['public']['Enums']['visibility_t'];
        };
        Relationships: [
          {
            foreignKeyName: 'memories_album_id_couple_id_fkey';
            columns: ['album_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'memory_albums';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'memories_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memories_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      memory_albums: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memory_albums_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memory_albums_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      memory_favourites: {
        Row: {
          created_at: string;
          memory_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          memory_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          memory_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memory_favourites_memory_id_fkey';
            columns: ['memory_id'];
            isOneToOne: false;
            referencedRelation: 'memories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memory_favourites_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      memory_media: {
        Row: {
          byte_size: number | null;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          duration_ms: number | null;
          height: number | null;
          id: string;
          kind: Database['public']['Enums']['media_kind_t'];
          memory_id: string;
          sort_order: number;
          storage_path: string;
          thumb_path: string | null;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          byte_size?: number | null;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          duration_ms?: number | null;
          height?: number | null;
          id?: string;
          kind: Database['public']['Enums']['media_kind_t'];
          memory_id: string;
          sort_order?: number;
          storage_path: string;
          thumb_path?: string | null;
          width?: number | null;
        };
        Update: {
          byte_size?: number | null;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          duration_ms?: number | null;
          height?: number | null;
          id?: string;
          kind?: Database['public']['Enums']['media_kind_t'];
          memory_id?: string;
          sort_order?: number;
          storage_path?: string;
          thumb_path?: string | null;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'memory_media_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memory_media_memory_id_couple_id_fkey';
            columns: ['memory_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'memories';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      memory_tag_links: {
        Row: {
          couple_id: string;
          memory_id: string;
          tag_id: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          memory_id: string;
          tag_id: string;
        };
        Update: {
          couple_id?: string;
          memory_id?: string;
          tag_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memory_tag_links_memory_id_couple_id_fkey';
            columns: ['memory_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'memories';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'memory_tag_links_tag_id_couple_id_fkey';
            columns: ['tag_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'memory_tags';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      memory_tags: {
        Row: {
          couple_id: string;
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memory_tags_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
        ];
      };
      milestones: {
        Row: {
          couple_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          kind: Database['public']['Enums']['milestone_kind_t'];
          memory_id: string | null;
          occurred_on: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          kind?: Database['public']['Enums']['milestone_kind_t'];
          memory_id?: string | null;
          occurred_on: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          kind?: Database['public']['Enums']['milestone_kind_t'];
          memory_id?: string | null;
          occurred_on?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'milestones_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'milestones_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'milestones_memory_id_couple_id_fkey';
            columns: ['memory_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'memories';
            referencedColumns: ['id', 'couple_id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          enabled: boolean;
          muted_kinds: Database['public']['Enums']['notification_kind_t'][];
          quiet_end: string | null;
          quiet_start: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          enabled?: boolean;
          muted_kinds?: Database['public']['Enums']['notification_kind_t'][];
          quiet_end?: string | null;
          quiet_start?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          enabled?: boolean;
          muted_kinds?: Database['public']['Enums']['notification_kind_t'][];
          quiet_end?: string | null;
          quiet_start?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          attempts: number;
          body: string;
          couple_id: string;
          created_at: string;
          id: string;
          kind: Database['public']['Enums']['notification_kind_t'];
          last_error: string | null;
          read_at: string | null;
          route: string;
          scheduled_for: string;
          sent_at: string | null;
          source_id: string;
          status: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          body?: string;
          couple_id: string;
          created_at?: string;
          id?: string;
          kind: Database['public']['Enums']['notification_kind_t'];
          last_error?: string | null;
          read_at?: string | null;
          route: string;
          scheduled_for?: string;
          sent_at?: string | null;
          source_id: string;
          status?: string;
          title: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          body?: string;
          couple_id?: string;
          created_at?: string;
          id?: string;
          kind?: Database['public']['Enums']['notification_kind_t'];
          last_error?: string | null;
          read_at?: string | null;
          route?: string;
          scheduled_for?: string;
          sent_at?: string | null;
          source_id?: string;
          status?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      personal_theme_preferences: {
        Row: {
          haptics_enabled: boolean;
          mode: Database['public']['Enums']['theme_mode_t'] | null;
          override_theme_id: string | null;
          reduce_motion: boolean;
          text_scale: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          haptics_enabled?: boolean;
          mode?: Database['public']['Enums']['theme_mode_t'] | null;
          override_theme_id?: string | null;
          reduce_motion?: boolean;
          text_scale?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          haptics_enabled?: boolean;
          mode?: Database['public']['Enums']['theme_mode_t'] | null;
          override_theme_id?: string | null;
          reduce_motion?: boolean;
          text_scale?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'personal_theme_preferences_override_theme_id_fkey';
            columns: ['override_theme_id'];
            isOneToOne: false;
            referencedRelation: 'themes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'personal_theme_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          activity: string | null;
          avatar_look: Json | null;
          avatar_path: string | null;
          birthday: string | null;
          city: string | null;
          city_lat: number | null;
          city_lng: number | null;
          created_at: string;
          display_name: string;
          energy: number | null;
          energy_set_at: string | null;
          id: string;
          mood: Database['public']['Enums']['mood_weather_t'] | null;
          mood_set_at: string | null;
          onboarded_at: string | null;
          pronouns: string | null;
          status_set_at: string | null;
          status_text: string | null;
          timezone: string;
          updated_at: string;
          weight_unit: string;
        };
        ComputedFields: never;
        Insert: {
          activity?: string | null;
          avatar_look?: Json | null;
          avatar_path?: string | null;
          birthday?: string | null;
          city?: string | null;
          city_lat?: number | null;
          city_lng?: number | null;
          created_at?: string;
          display_name?: string;
          energy?: number | null;
          energy_set_at?: string | null;
          id: string;
          mood?: Database['public']['Enums']['mood_weather_t'] | null;
          mood_set_at?: string | null;
          onboarded_at?: string | null;
          pronouns?: string | null;
          status_set_at?: string | null;
          status_text?: string | null;
          timezone?: string;
          updated_at?: string;
          weight_unit?: string;
        };
        Update: {
          activity?: string | null;
          avatar_look?: Json | null;
          avatar_path?: string | null;
          birthday?: string | null;
          city?: string | null;
          city_lat?: number | null;
          city_lng?: number | null;
          created_at?: string;
          display_name?: string;
          energy?: number | null;
          energy_set_at?: string | null;
          id?: string;
          mood?: Database['public']['Enums']['mood_weather_t'] | null;
          mood_set_at?: string | null;
          onboarded_at?: string | null;
          pronouns?: string | null;
          status_set_at?: string | null;
          status_text?: string | null;
          timezone?: string;
          updated_at?: string;
          weight_unit?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth_secret: string | null;
          created_at: string;
          endpoint: string | null;
          expo_token: string | null;
          id: string;
          label: string | null;
          last_used_at: string | null;
          p256dh: string | null;
          platform: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth_secret?: string | null;
          created_at?: string;
          endpoint?: string | null;
          expo_token?: string | null;
          id?: string;
          label?: string | null;
          last_used_at?: string | null;
          p256dh?: string | null;
          platform: string;
          user_id?: string;
        };
        Update: {
          auth_secret?: string | null;
          created_at?: string;
          endpoint?: string | null;
          expo_token?: string | null;
          id?: string;
          label?: string | null;
          last_used_at?: string | null;
          p256dh?: string | null;
          platform?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_subscriptions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      shared_lists: {
        Row: {
          category: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_archived: boolean;
          sort_order: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          couple_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_archived?: boolean;
          sort_order?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          category?: string;
          couple_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_archived?: boolean;
          sort_order?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'shared_lists_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: false;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'shared_lists_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      theme_favourites: {
        Row: {
          created_at: string;
          theme_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          theme_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          theme_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'theme_favourites_theme_id_fkey';
            columns: ['theme_id'];
            isOneToOne: false;
            referencedRelation: 'themes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'theme_favourites_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      themes: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          is_bundled: boolean;
          is_premium: boolean;
          min_app_version: string | null;
          name: string;
          preview_path: string | null;
          slug: string;
          sort_order: number;
          tokens: Json | null;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          is_bundled?: boolean;
          is_premium?: boolean;
          min_app_version?: string | null;
          name: string;
          preview_path?: string | null;
          slug: string;
          sort_order?: number;
          tokens?: Json | null;
          updated_at?: string;
          version?: number;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          is_bundled?: boolean;
          is_premium?: boolean;
          min_app_version?: string | null;
          name?: string;
          preview_path?: string | null;
          slug?: string;
          sort_order?: number;
          tokens?: Json | null;
          updated_at?: string;
          version?: number;
        };
        Relationships: [];
      };
      workspace_theme_preferences: {
        Row: {
          couple_id: string;
          custom_tokens: Json | null;
          mode: Database['public']['Enums']['theme_mode_t'];
          theme_id: string;
          updated_at: string;
          updated_by: string | null;
          variant: string | null;
        };
        ComputedFields: never;
        Insert: {
          couple_id: string;
          custom_tokens?: Json | null;
          mode?: Database['public']['Enums']['theme_mode_t'];
          theme_id: string;
          updated_at?: string;
          updated_by?: string | null;
          variant?: string | null;
        };
        Update: {
          couple_id?: string;
          custom_tokens?: Json | null;
          mode?: Database['public']['Enums']['theme_mode_t'];
          theme_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          variant?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'workspace_theme_preferences_couple_id_fkey';
            columns: ['couple_id'];
            isOneToOne: true;
            referencedRelation: 'couples';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'workspace_theme_preferences_theme_id_fkey';
            columns: ['theme_id'];
            isOneToOne: false;
            referencedRelation: 'themes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'workspace_theme_preferences_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      gym_exercise_bests: {
        Row: {
          best_distance_m: number | null;
          best_reps: number | null;
          best_weight_kg: number | null;
          couple_id: string;
          exercise_id: string;
          last_performed_on: string | null;
          person_id: string;
          sessions: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'gym_sets_exercise_id_couple_id_fkey';
            columns: ['exercise_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gym_exercises';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'gym_workouts_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      gym_set_history: {
        Row: {
          couple_id: string;
          distance_m: number | null;
          duration_seconds: number | null;
          exercise_id: string;
          id: string;
          performed_on: string;
          person_id: string;
          position: number;
          reps: number | null;
          weight_kg: number | null;
          workout_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'gym_sets_exercise_id_couple_id_fkey';
            columns: ['exercise_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gym_exercises';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'gym_sets_workout_id_couple_id_fkey';
            columns: ['workout_id', 'couple_id'];
            isOneToOne: false;
            referencedRelation: 'gym_workouts';
            referencedColumns: ['id', 'couple_id'];
          },
          {
            foreignKeyName: 'gym_workouts_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: Json };
      check_in: {
        Args: {
          p_activity?: string;
          p_energy?: number;
          p_mood: Database['public']['Enums']['mood_weather_t'];
          p_text?: string;
        };
        Returns: undefined;
      };
      claim_notifications: {
        Args: { p_limit?: number };
        Returns: {
          attempts: number;
          body: string;
          couple_id: string;
          created_at: string;
          id: string;
          kind: Database['public']['Enums']['notification_kind_t'];
          last_error: string | null;
          read_at: string | null;
          route: string;
          scheduled_for: string;
          sent_at: string | null;
          source_id: string;
          status: string;
          title: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'notifications';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      create_invitation: {
        Args: Record<PropertyKey, never>;
        Returns: {
          expires_at: string;
          token: string;
        }[];
      };
      create_recovery_code: { Args: { p_current_password: string }; Returns: Json };
      create_workspace: { Args: { p_home_timezone: string; p_name: string }; Returns: string };
      date_matches: {
        Args: Record<PropertyKey, never>;
        Returns: {
          idea_id: string;
          matched_at: string;
        }[];
      };
      draw_jar_note: {
        Args: Record<PropertyKey, never>;
        Returns: {
          body: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          drawn_at: string | null;
          id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'jar_notes';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      gratitude_progress: {
        Args: { p_round: string };
        Returns: {
          entries: number;
          revealed: boolean;
        }[];
      };
      jar_waiting: { Args: Record<PropertyKey, never>; Returns: number };
      leave_workspace: { Args: Record<PropertyKey, never>; Returns: undefined };
      mark_letter_opened: { Args: { p_letter: string }; Returns: string };
      memory_of_the_day: {
        Args: Record<PropertyKey, never>;
        Returns: {
          album_id: string | null;
          caption: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          happened_on: string;
          id: string;
          kind: Database['public']['Enums']['memory_kind_t'];
          location_name: string | null;
          search: unknown;
          title: string;
          updated_at: string;
          visibility: Database['public']['Enums']['visibility_t'];
        }[];
        SetofOptions: {
          from: '*';
          to: 'memories';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      memory_years: { Args: Record<PropertyKey, never>; Returns: number[] };
      on_this_day: {
        Args: Record<PropertyKey, never>;
        Returns: {
          album_id: string | null;
          caption: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          happened_on: string;
          id: string;
          kind: Database['public']['Enums']['memory_kind_t'];
          location_name: string | null;
          search: unknown;
          title: string;
          updated_at: string;
          visibility: Database['public']['Enums']['visibility_t'];
        }[];
        SetofOptions: {
          from: '*';
          to: 'memories';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      partner_answered: { Args: { p_day: string }; Returns: boolean };
      random_memory: {
        Args: Record<PropertyKey, never>;
        Returns: {
          album_id: string | null;
          caption: string;
          couple_id: string;
          created_at: string;
          created_by: string | null;
          happened_on: string;
          id: string;
          kind: Database['public']['Enums']['memory_kind_t'];
          location_name: string | null;
          search: unknown;
          title: string;
          updated_at: string;
          visibility: Database['public']['Enums']['visibility_t'];
        }[];
        SetofOptions: {
          from: '*';
          to: 'memories';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      recovery_code_created_at: { Args: Record<PropertyKey, never>; Returns: string };
      reset_password_with_recovery_code: {
        Args: { p_code: string; p_email: string; p_new_password: string };
        Returns: Json;
      };
      revoke_invitation: { Args: Record<PropertyKey, never>; Returns: undefined };
      weekly_recap: { Args: { p_week: string }; Returns: Json };
    };
    Enums: {
      countdown_kind_t: 'next_meet' | 'date' | 'anniversary' | 'birthday' | 'holiday' | 'custom';
      event_kind_t:
        'general' | 'date_night' | 'together_time' | 'anniversary' | 'birthday' | 'trip' | 'ritual';
      inspiration_status_t: 'saved' | 'want_to_try' | 'planned' | 'in_progress' | 'completed';
      letter_kind_t: 'letter' | 'open_when' | 'scheduled' | 'appreciation';
      link_provider_t: 'instagram' | 'pinterest' | 'youtube' | 'spotify' | 'web';
      media_kind_t: 'image' | 'video';
      member_role_t: 'owner' | 'member';
      memory_kind_t: 'moment' | 'keepsake';
      milestone_kind_t: 'first' | 'anniversary' | 'achievement' | 'other';
      mood_weather_t: 'sun' | 'part' | 'rain' | 'storm' | 'rainbow' | 'sleepy';
      notification_kind_t:
        | 'letter'
        | 'letter_unlocked'
        | 'event_invite'
        | 'event_reminder'
        | 'countdown'
        | 'memory'
        | 'list_item'
        | 'gratitude'
        | 'note'
        | 'check_in'
        | 'date_match'
        | 'daily_question'
        | 'weekly_recap';
      repeat_t: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
      rsvp_t: 'pending' | 'accepted' | 'declined';
      theme_mode_t: 'light' | 'dark' | 'system';
      visibility_t: 'private' | 'shared';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      countdown_kind_t: ['next_meet', 'date', 'anniversary', 'birthday', 'holiday', 'custom'],
      event_kind_t: [
        'general',
        'date_night',
        'together_time',
        'anniversary',
        'birthday',
        'trip',
        'ritual',
      ],
      inspiration_status_t: ['saved', 'want_to_try', 'planned', 'in_progress', 'completed'],
      letter_kind_t: ['letter', 'open_when', 'scheduled', 'appreciation'],
      link_provider_t: ['instagram', 'pinterest', 'youtube', 'spotify', 'web'],
      media_kind_t: ['image', 'video'],
      member_role_t: ['owner', 'member'],
      memory_kind_t: ['moment', 'keepsake'],
      milestone_kind_t: ['first', 'anniversary', 'achievement', 'other'],
      mood_weather_t: ['sun', 'part', 'rain', 'storm', 'rainbow', 'sleepy'],
      notification_kind_t: [
        'letter',
        'letter_unlocked',
        'event_invite',
        'event_reminder',
        'countdown',
        'memory',
        'list_item',
        'gratitude',
        'note',
        'check_in',
        'date_match',
        'daily_question',
        'weekly_recap',
      ],
      repeat_t: ['none', 'daily', 'weekly', 'monthly', 'yearly'],
      rsvp_t: ['pending', 'accepted', 'declined'],
      theme_mode_t: ['light', 'dark', 'system'],
      visibility_t: ['private', 'shared'],
    },
  },
} as const;
