export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '12.2.3 (519615d)';
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  pgmq_public: {
    Tables: {
      whatsapp_invite_logs: {
        Row: {
          bot_phone: string;
          class_id: string;
          error_message: string | null;
          group_id: string;
          id: string;
          phone: string;
          school_udise: string;
          sent_at: string | null;
          status: string;
        };
        Insert: {
          bot_phone: string;
          class_id: string;
          error_message?: string | null;
          group_id: string;
          id?: string;
          phone: string;
          school_udise: string;
          sent_at?: string | null;
          status: string;
        };
        Update: {
          bot_phone?: string;
          class_id?: string;
          error_message?: string | null;
          group_id?: string;
          id?: string;
          phone?: string;
          school_udise?: string;
          sent_at?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      whatsapp_invite_school_status: {
        Row: {
          completed_at: string | null;
          created_at: string | null;
          id: string;
          school_udise: string;
          status: string;
          updated_at: string | null;
        };
        Insert: {
          completed_at?: string | null;
          created_at?: string | null;
          id?: string;
          school_udise: string;
          status: string;
          updated_at?: string | null;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string | null;
          id?: string;
          school_udise?: string;
          status?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      archive: {
        Args: { message_id: number; queue_name: string };
        Returns: boolean;
      };
      delete: {
        Args: { message_id: number; queue_name: string };
        Returns: boolean;
      };
      pop: {
        Args: { queue_name: string };
        Returns: unknown[];
        SetofOptions: {
          from: '*';
          to: 'message_record';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      read: {
        Args: { n: number; queue_name: string; sleep_seconds: number };
        Returns: unknown[];
        SetofOptions: {
          from: '*';
          to: 'message_record';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      send: {
        Args: { message: Json; queue_name: string; sleep_seconds?: number };
        Returns: number[];
      };
      send_batch: {
        Args: { messages: Json[]; queue_name: string; sleep_seconds?: number };
        Returns: number[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      announcement: {
        Row: {
          created_at: string;
          custom_icon: string | null;
          id: string;
          image_url: string | null;
          message: string | null;
          send_at: string | null;
          target_ids: string[] | null;
          title: string | null;
          type: string | null;
        };
        Insert: {
          created_at?: string;
          custom_icon?: string | null;
          id?: string;
          image_url?: string | null;
          message?: string | null;
          send_at?: string | null;
          target_ids?: string[] | null;
          title?: string | null;
          type?: string | null;
        };
        Update: {
          created_at?: string;
          custom_icon?: string | null;
          id?: string;
          image_url?: string | null;
          message?: string | null;
          send_at?: string | null;
          target_ids?: string[] | null;
          title?: string | null;
          type?: string | null;
        };
        Relationships: [];
      };
      assignment: {
        Row: {
          batch_id: string | null;
          campaign_id: string | null;
          chapter_id: string | null;
          class_id: string;
          course_id: string | null;
          created_at: string;
          created_by: string | null;
          ends_at: string | null;
          firebase_id: string | null;
          id: string;
          is_class_wise: boolean;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lesson_id: string;
          school_id: string;
          set_number: number | null;
          source: string | null;
          starts_at: string;
          type: string | null;
          updated_at: string | null;
        };
        Insert: {
          batch_id?: string | null;
          campaign_id?: string | null;
          chapter_id?: string | null;
          class_id: string;
          course_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          firebase_id?: string | null;
          id?: string;
          is_class_wise?: boolean;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lesson_id: string;
          school_id: string;
          set_number?: number | null;
          source?: string | null;
          starts_at?: string;
          type?: string | null;
          updated_at?: string | null;
        };
        Update: {
          batch_id?: string | null;
          campaign_id?: string | null;
          chapter_id?: string | null;
          class_id?: string;
          course_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          firebase_id?: string | null;
          id?: string;
          is_class_wise?: boolean;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lesson_id?: string;
          school_id?: string;
          set_number?: number | null;
          source?: string | null;
          starts_at?: string;
          type?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'assignment_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaign';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assignment_chapter_id_fkey';
            columns: ['chapter_id'];
            isOneToOne: false;
            referencedRelation: 'chapter';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assignment_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_assignment_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_assignment_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_assignment_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_assignment_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'public_assignment_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_assignment_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'public_assignment_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_assignment_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_assignment_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      assignment_cart: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lessons: string | null;
          source: Database['public']['Enums']['assignment_source'] | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lessons?: string | null;
          source?: Database['public']['Enums']['assignment_source'] | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lessons?: string | null;
          source?: Database['public']['Enums']['assignment_source'] | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'assignment_cart_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'assignment_cart_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'assignment_cart_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'assignment_cart_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'assignment_cart_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'assignment_cart_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      assignment_user: {
        Row: {
          assignment_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          assignment_id: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          assignment_id?: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'public_assignment_user_assignment_id_fkey';
            columns: ['assignment_id'];
            isOneToOne: false;
            referencedRelation: 'assignment';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_assignment_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'public_assignment_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_assignment_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      auto_chatbot: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          school_id: string;
          task_data: Json | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          school_id: string;
          task_data?: Json | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          school_id?: string;
          task_data?: Json | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_auto_chatbot_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      badge: {
        Row: {
          created_at: string | null;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      campaign: {
        Row: {
          campaign_status:
            | Database['public']['Enums']['campaign_status']
            | null;
          cancelled_by: string | null;
          comments: string | null;
          title_translations: Json | null;
          created_at: string | null;
          end_date: string;
          frequency: 'daily' | 'alternate_days' | 'alternate_week';
          id: string;
          is_deleted: boolean | null;
          manager_id: string | null;
          name: string;
          objective: string;
          program_id: string | null;
          rewards: string | null;
          start_date: string;
          target_audience_id: string | null;
          target_type: Database['public']['Enums']['target_type'] | null;
          target_value: number | null;
          updated_at: string | null;
        };
        Insert: {
          campaign_status?:
            | Database['public']['Enums']['campaign_status']
            | null;
          cancelled_by?: string | null;
          comments?: string | null;
          title_translations?: Json | null;
          created_at?: string | null;
          end_date: string;
          frequency?: 'daily' | 'alternate_days' | 'alternate_week';
          id?: string;
          is_deleted?: boolean | null;
          manager_id?: string | null;
          name: string;
          objective: string;
          program_id?: string | null;
          rewards?: string | null;
          start_date: string;
          target_audience_id?: string | null;
          target_type?: Database['public']['Enums']['target_type'] | null;
          target_value?: number | null;
          updated_at?: string | null;
        };
        Update: {
          campaign_status?:
            | Database['public']['Enums']['campaign_status']
            | null;
          cancelled_by?: string | null;
          comments?: string | null;
          title_translations?: Json | null;
          created_at?: string | null;
          end_date?: string;
          frequency?: 'daily' | 'alternate_days' | 'alternate_week';
          id?: string;
          is_deleted?: boolean | null;
          manager_id?: string | null;
          name?: string;
          objective?: string;
          program_id?: string | null;
          rewards?: string | null;
          start_date?: string;
          target_audience_id?: string | null;
          target_type?: Database['public']['Enums']['target_type'] | null;
          target_value?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_manager_id_fkey';
            columns: ['manager_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_manager_id_fkey';
            columns: ['manager_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_manager_id_fkey';
            columns: ['manager_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'campaign_manager_id_fkey';
            columns: ['manager_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_manager_id_fkey';
            columns: ['manager_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_manager_id_fkey';
            columns: ['manager_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_id_fkey';
            columns: ['target_audience_id'];
            isOneToOne: false;
            referencedRelation: 'campaign_target_audience';
            referencedColumns: ['id'];
          },
        ];
      };
      campaign_messaging: {
        Row: {
          campaign_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          media_link: string | null;
          message: string | null;
          message_status: string | null;
          message_time: string | null;
          poll: Json | null;
          poll_status: string | null;
          poll_time: string | null;
          updated_at: string | null;
        };
        Insert: {
          campaign_id: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          media_link?: string | null;
          message?: string | null;
          message_status?: string | null;
          message_time?: string | null;
          poll?: Json | null;
          poll_status?: string | null;
          poll_time?: string | null;
          updated_at?: string | null;
        };
        Update: {
          campaign_id?: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          media_link?: string | null;
          message?: string | null;
          message_status?: string | null;
          message_time?: string | null;
          poll?: Json | null;
          poll_status?: string | null;
          poll_time?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_messaging_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaign';
            referencedColumns: ['id'];
          },
        ];
      };
      campaign_notification: {
        Row: {
          created_at: string;
          created_by: string | null;
          end_date: string | null;
          id: string;
          image_url: string | null;
          is_deleted: boolean;
          label: string;
          message: string;
          program_id: string;
          recurring_days: number[] | null;
          send_date: string | null;
          send_time: string | null;
          status: string;
          target_type: Database['public']['Enums']['notification_target_type'];
          target_audience: string;
          user_type: Database['public']['Enums']['role'] | null;
          title: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          end_date?: string | null;
          id?: string;
          image_url?: string | null;
          is_deleted?: boolean;
          label: string;
          message: string;
          program_id: string;
          recurring_days?: number[] | null;
          send_date?: string | null;
          send_time?: string | null;
          status?: string;
          target_type?:
            | Database['public']['Enums']['notification_target_type']
            | null;
          target_audience: string;
          user_type?: Database['public']['Enums']['role'] | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          end_date?: string | null;
          id?: string;
          image_url?: string | null;
          is_deleted?: boolean;
          label?: string;
          message?: string;
          program_id?: string;
          recurring_days?: number[] | null;
          send_date?: string | null;
          send_time?: string | null;
          status?: string;
          target_type?:
            | Database['public']['Enums']['notification_target_type']
            | null;
          target_audience?: string;
          user_type?: Database['public']['Enums']['role'] | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_notification_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_notification_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_notification_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'campaign_notification_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_notification_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_notification_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_notification_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_notification_target_audience_fkey';
            columns: ['target_audience'];
            isOneToOne: false;
            referencedRelation: 'campaign_target_audience';
            referencedColumns: ['id'];
          },
        ];
      };
      campaign_student_performance: {
        Row: {
          calculated_at: string | null;
          campaign_id: string;
          class_id: string;
          class_name: string | null;
          completion_percentage: number | null;
          created_at: string;
          id: string;
          is_deleted: boolean;
          program_id: string;
          rank: number | null;
          school_id: string | null;
          school_name: string | null;
          student_id: string;
          student_name: string | null;
          updated_at: string;
        };
        Insert: {
          calculated_at?: string | null;
          campaign_id: string;
          class_id: string;
          class_name?: string | null;
          completion_percentage?: number | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          program_id: string;
          rank?: number | null;
          school_id?: string | null;
          school_name?: string | null;
          student_id: string;
          student_name?: string | null;
          updated_at?: string;
        };
        Update: {
          calculated_at?: string | null;
          campaign_id?: string;
          class_id?: string;
          class_name?: string | null;
          completion_percentage?: number | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          program_id?: string;
          rank?: number | null;
          school_id?: string | null;
          school_name?: string | null;
          student_id?: string;
          student_name?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_student_performance_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_student_performance_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fk_campaign_student_performance_campaign';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaign';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fk_campaign_student_performance_class';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fk_campaign_student_performance_student';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      // Cached Supabase outcome for each student/campaign pair.
      user_campaign_rewards: {
        Row: {
          id: string;
          campaign_id: string;
          student_id: string;
          rank_achieved: number | null;
          status: Database['public']['Enums']['campaign_reward_status'];
          evaluated_at: string;
          created_at: string;
          updated_at: string;
          is_deleted: boolean;
          is_certificate_popup_seen: boolean;
        };
        Insert: {
          id?: string;
          campaign_id: string;
          student_id: string;
          rank_achieved?: number | null;
          status: Database['public']['Enums']['campaign_reward_status'];
          evaluated_at?: string;
          created_at?: string;
          updated_at?: string;
          is_deleted?: boolean;
          is_certificate_popup_seen?: boolean;
        };
        Update: {
          id?: string;
          campaign_id?: string;
          student_id?: string;
          rank_achieved?: number | null;
          status?: Database['public']['Enums']['campaign_reward_status'];
          evaluated_at?: string;
          created_at?: string;
          updated_at?: string;
          is_deleted?: boolean;
          is_certificate_popup_seen?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_student_rewards_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaign';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_student_rewards_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      campaign_target_audience: {
        Row: {
          created_at: string | null;
          created_by: string | null;
          id: string;
          is_all_grades: boolean | null;
          is_all_schools: boolean | null;
          is_deleted: boolean | null;
          is_saved: boolean | null;
          name: string | null;
          program_id: string | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_all_grades?: boolean | null;
          is_all_schools?: boolean | null;
          is_deleted?: boolean | null;
          is_saved?: boolean | null;
          name?: string | null;
          program_id?: string | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_all_grades?: boolean | null;
          is_all_schools?: boolean | null;
          is_deleted?: boolean | null;
          is_saved?: boolean | null;
          name?: string | null;
          program_id?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_target_audience_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'campaign_target_audience_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
        ];
      };
      campaign_target_audience_grade: {
        Row: {
          grade_id: string | null;
          id: string;
          is_deleted: boolean | null;
          target_audience_id: string | null;
        };
        Insert: {
          grade_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          target_audience_id?: string | null;
        };
        Update: {
          grade_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          target_audience_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_target_audience_grade_grade_id_fkey';
            columns: ['grade_id'];
            isOneToOne: false;
            referencedRelation: 'grade';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_grade_target_audience_id_fkey';
            columns: ['target_audience_id'];
            isOneToOne: false;
            referencedRelation: 'campaign_target_audience';
            referencedColumns: ['id'];
          },
        ];
      };
      campaign_target_audience_school: {
        Row: {
          id: string;
          is_deleted: boolean | null;
          school_id: string | null;
          target_audience_id: string | null;
        };
        Insert: {
          id?: string;
          is_deleted?: boolean | null;
          school_id?: string | null;
          target_audience_id?: string | null;
        };
        Update: {
          id?: string;
          is_deleted?: boolean | null;
          school_id?: string | null;
          target_audience_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_target_audience_school_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_target_audience_school_target_audience_id_fkey';
            columns: ['target_audience_id'];
            isOneToOne: false;
            referencedRelation: 'campaign_target_audience';
            referencedColumns: ['id'];
          },
        ];
      };
      chapter: {
        Row: {
          course_id: string | null;
          created_at: string;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string | null;
          sort_index: number | null;
          sub_topics: string | null;
          updated_at: string | null;
        };
        Insert: {
          course_id?: string | null;
          created_at?: string;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string | null;
          sort_index?: number | null;
          sub_topics?: string | null;
          updated_at?: string | null;
        };
        Update: {
          course_id?: string | null;
          created_at?: string;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string | null;
          sort_index?: number | null;
          sub_topics?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_chapter_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
        ];
      };
      chapter_lesson: {
        Row: {
          chapter_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          language_id: string | null;
          lesson_id: string;
          locale_id: string | null;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          chapter_id: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lesson_id: string;
          locale_id?: string | null;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          chapter_id?: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lesson_id?: string;
          locale_id?: string | null;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'chapter_lesson_language_id_fkey';
            columns: ['language_id'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chapter_lesson_language_id_fkey1';
            columns: ['language_id'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chapter_lesson_locale_id_fkey';
            columns: ['locale_id'];
            isOneToOne: false;
            referencedRelation: 'locale';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_chapter_lesson_chapter_id_fkey';
            columns: ['chapter_id'];
            isOneToOne: false;
            referencedRelation: 'chapter';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_chapter_lesson_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
        ];
      };
      chapter_links: {
        Row: {
          chapter_id: string | null;
          course_id: string | null;
          created_at: string;
          curriculum_id: string | null;
          grade_id: string | null;
          id: string;
          is_deleted: boolean | null;
          link: string | null;
          updated_at: string | null;
        };
        Insert: {
          chapter_id?: string | null;
          course_id?: string | null;
          created_at?: string;
          curriculum_id?: string | null;
          grade_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          link?: string | null;
          updated_at?: string | null;
        };
        Update: {
          chapter_id?: string | null;
          course_id?: string | null;
          created_at?: string;
          curriculum_id?: string | null;
          grade_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          link?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'chapter_links_chapter_id_fkey';
            columns: ['chapter_id'];
            isOneToOne: false;
            referencedRelation: 'chapter';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chapter_links_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chapter_links_curriculum_id_fkey';
            columns: ['curriculum_id'];
            isOneToOne: false;
            referencedRelation: 'curriculum';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chapter_links_grade_id_fkey';
            columns: ['grade_id'];
            isOneToOne: false;
            referencedRelation: 'grade';
            referencedColumns: ['id'];
          },
        ];
      };
      chatbot: {
        Row: {
          chatbot_doc: Json | null;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          phonenumber: string;
          updated_at: string | null;
        };
        Insert: {
          chatbot_doc?: Json | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          phonenumber: string;
          updated_at?: string | null;
        };
        Update: {
          chatbot_doc?: Json | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          phonenumber?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      class: {
        Row: {
          academic_year: string | null;
          created_at: string;
          firebase_id: string | null;
          grade_id: string | null;
          group_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          migrated_count: number | null;
          name: string;
          ops_created_by: string | null;
          school_id: string;
          standard: string | null;
          status: string | null;
          updated_at: string | null;
          whatsapp_invite_link: string | null;
        };
        Insert: {
          academic_year?: string | null;
          created_at?: string;
          firebase_id?: string | null;
          grade_id?: string | null;
          group_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          migrated_count?: number | null;
          name: string;
          ops_created_by?: string | null;
          school_id: string;
          standard?: string | null;
          status?: string | null;
          updated_at?: string | null;
          whatsapp_invite_link?: string | null;
        };
        Update: {
          academic_year?: string | null;
          created_at?: string;
          firebase_id?: string | null;
          grade_id?: string | null;
          group_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          migrated_count?: number | null;
          name?: string;
          ops_created_by?: string | null;
          school_id?: string;
          standard?: string | null;
          status?: string | null;
          updated_at?: string | null;
          whatsapp_invite_link?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'class_grade_id_fkey';
            columns: ['grade_id'];
            isOneToOne: false;
            referencedRelation: 'grade';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'class_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_class_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      class_course: {
        Row: {
          class_id: string;
          course_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          updated_at: string | null;
        };
        Insert: {
          class_id: string;
          course_id: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          updated_at?: string | null;
        };
        Update: {
          class_id?: string;
          course_id?: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'class_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'class_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_class_course_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_class_course_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_class_course_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_class_course_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'public_class_course_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_class_course_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
        ];
      };
      class_invite_code: {
        Row: {
          class_id: string;
          code: number;
          created_at: string;
          expires_at: string;
          id: string;
          is_class_code: boolean | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          updated_at: string | null;
        };
        Insert: {
          class_id: string;
          code: number;
          created_at?: string;
          expires_at: string;
          id?: string;
          is_class_code?: boolean | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          updated_at?: string | null;
        };
        Update: {
          class_id?: string;
          code?: number;
          created_at?: string;
          expires_at?: string;
          id?: string;
          is_class_code?: boolean | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_class_invite_code_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_class_invite_code_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_class_invite_code_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'public_class_invite_code_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'public_class_invite_code_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
        ];
      };
      class_user: {
        Row: {
          class_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          role: Database['public']['Enums']['role'];
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          class_id: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          role: Database['public']['Enums']['role'];
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          class_id?: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          role?: Database['public']['Enums']['role'];
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'class_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      competency: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          domain_id: string;
          id: string;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          domain_id: string;
          id?: string;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          domain_id?: string;
          id?: string;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_competency_domain_id_fkey';
            columns: ['domain_id'];
            isOneToOne: false;
            referencedRelation: 'domain';
            referencedColumns: ['id'];
          },
        ];
      };
      connector_users: {
        Row: {
          created_at: string | null;
          email: string;
          id: string;
        };
        Insert: {
          created_at?: string | null;
          email: string;
          id?: string;
        };
        Update: {
          created_at?: string | null;
          email?: string;
          id?: string;
        };
        Relationships: [];
      };
      course: {
        Row: {
          code: string | null;
          color: string | null;
          created_at: string;
          curriculum_id: string | null;
          description: string | null;
          firebase_id: string | null;
          framework_id: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          subject_id: string | null;
          updated_at: string | null;
        };
        Insert: {
          code?: string | null;
          color?: string | null;
          created_at?: string;
          curriculum_id?: string | null;
          description?: string | null;
          firebase_id?: string | null;
          framework_id?: string | null;
          grade_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          subject_id?: string | null;
          updated_at?: string | null;
        };
        Update: {
          code?: string | null;
          color?: string | null;
          created_at?: string;
          curriculum_id?: string | null;
          description?: string | null;
          firebase_id?: string | null;
          framework_id?: string | null;
          grade_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          subject_id?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'course_framework_id_fkey';
            columns: ['framework_id'];
            isOneToOne: false;
            referencedRelation: 'framework';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_course_curriculum_id_fkey';
            columns: ['curriculum_id'];
            isOneToOne: false;
            referencedRelation: 'curriculum';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_course_grade_id_fkey';
            columns: ['grade_id'];
            isOneToOne: false;
            referencedRelation: 'grade';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_course_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subject';
            referencedColumns: ['id'];
          },
        ];
      };
      course_backup: {
        Row: {
          backup_data: Json | null;
          backup_taken_at: string | null;
          id: number;
          original_course_id: string | null;
        };
        Insert: {
          backup_data?: Json | null;
          backup_taken_at?: string | null;
          id?: number;
          original_course_id?: string | null;
        };
        Update: {
          backup_data?: Json | null;
          backup_taken_at?: string | null;
          id?: number;
          original_course_id?: string | null;
        };
        Relationships: [];
      };
      curriculum: {
        Row: {
          created_at: string;
          description: string | null;
          firebase_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          firebase_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          firebase_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      domain: {
        Row: {
          created_at: string;
          description: string | null;
          framework_id: string;
          id: string;
          is_deleted: boolean | null;
          name: string;
          subject_id: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          framework_id: string;
          id?: string;
          is_deleted?: boolean | null;
          name: string;
          subject_id: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          framework_id?: string;
          id?: string;
          is_deleted?: boolean | null;
          name?: string;
          subject_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'domain_framework_id_fkey';
            columns: ['framework_id'];
            isOneToOne: false;
            referencedRelation: 'framework';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'domain_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subject';
            referencedColumns: ['id'];
          },
        ];
      };
      error_logs: {
        Row: {
          created_at: string;
          id: number;
          message: string | null;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          id?: number;
          message?: string | null;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: number;
          message?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'error_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'error_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'error_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'error_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'error_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'error_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      favorite_lesson: {
        Row: {
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lesson_id: string;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lesson_id: string;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lesson_id?: string;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'favorite_lesson_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'favorite_lesson_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'favorite_lesson_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'favorite_lesson_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'favorite_lesson_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'favorite_lesson_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'favorite_lesson_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      fc_question: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean;
          question_text: string;
          sort_order: number;
          status: Database['public']['Enums']['fc_questions_status'];
          target_type: Database['public']['Enums']['fc_engagement_target'];
          type: Database['public']['Enums']['fc_support_level'] | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          question_text: string;
          sort_order?: number;
          status?: Database['public']['Enums']['fc_questions_status'];
          target_type: Database['public']['Enums']['fc_engagement_target'];
          type?: Database['public']['Enums']['fc_support_level'] | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          question_text?: string;
          sort_order?: number;
          status?: Database['public']['Enums']['fc_questions_status'];
          target_type?: Database['public']['Enums']['fc_engagement_target'];
          type?: Database['public']['Enums']['fc_support_level'] | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      fc_school_visit: {
        Row: {
          check_in_at: string;
          check_in_lat: number | null;
          check_in_lng: number | null;
          check_out_at: string | null;
          check_out_lat: number | null;
          check_out_lng: number | null;
          created_at: string;
          distance_check_out: string | null;
          distance_from_school: string | null;
          id: string;
          is_deleted: boolean;
          notes: string | null;
          number_of_parents: number | null;
          school_id: string;
          type: Database['public']['Enums']['school_visit_type'] | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          check_in_at: string;
          check_in_lat?: number | null;
          check_in_lng?: number | null;
          check_out_at?: string | null;
          check_out_lat?: number | null;
          check_out_lng?: number | null;
          created_at?: string;
          distance_check_out?: string | null;
          distance_from_school?: string | null;
          id?: string;
          is_deleted?: boolean;
          notes?: string | null;
          number_of_parents?: number | null;
          school_id: string;
          type?: Database['public']['Enums']['school_visit_type'] | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          check_in_at?: string;
          check_in_lat?: number | null;
          check_in_lng?: number | null;
          check_out_at?: string | null;
          check_out_lat?: number | null;
          check_out_lng?: number | null;
          created_at?: string;
          distance_check_out?: string | null;
          distance_from_school?: string | null;
          id?: string;
          is_deleted?: boolean;
          notes?: string | null;
          number_of_parents?: number | null;
          school_id?: string;
          type?: Database['public']['Enums']['school_visit_type'] | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fc_visit_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fc_visit_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_visit_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_visit_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'fc_visit_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_visit_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_visit_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      fc_user_forms: {
        Row: {
          call_status: Database['public']['Enums']['fc_call_result'] | null;
          class_id: string | null;
          comment: string | null;
          contact_method: Database['public']['Enums']['fc_contact_method'];
          contact_target: Database['public']['Enums']['fc_engagement_target'];
          contact_user_id: string | null;
          created_at: string;
          id: string;
          is_deleted: boolean;
          media_links: string | null;
          question_response: string | null;
          school_id: string;
          support_level: Database['public']['Enums']['fc_support_level'] | null;
          tech_issue_comment: string | null;
          tech_issues_reported: boolean;
          updated_at: string;
          user_id: string;
          visit_id: string | null;
        };
        Insert: {
          call_status?: Database['public']['Enums']['fc_call_result'] | null;
          class_id?: string | null;
          comment?: string | null;
          contact_method: Database['public']['Enums']['fc_contact_method'];
          contact_target: Database['public']['Enums']['fc_engagement_target'];
          contact_user_id?: string | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          media_links?: string | null;
          question_response?: string | null;
          school_id: string;
          support_level?:
            | Database['public']['Enums']['fc_support_level']
            | null;
          tech_issue_comment?: string | null;
          tech_issues_reported?: boolean;
          updated_at?: string;
          user_id: string;
          visit_id?: string | null;
        };
        Update: {
          call_status?: Database['public']['Enums']['fc_call_result'] | null;
          class_id?: string | null;
          comment?: string | null;
          contact_method?: Database['public']['Enums']['fc_contact_method'];
          contact_target?: Database['public']['Enums']['fc_engagement_target'];
          contact_user_id?: string | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          media_links?: string | null;
          question_response?: string | null;
          school_id?: string;
          support_level?:
            | Database['public']['Enums']['fc_support_level']
            | null;
          tech_issue_comment?: string | null;
          tech_issues_reported?: boolean;
          updated_at?: string;
          user_id?: string;
          visit_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'fc_user_forms_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fc_user_forms_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'fc_user_forms_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_contact_user_id_fkey';
            columns: ['contact_user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_contact_user_id_fkey';
            columns: ['contact_user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_contact_user_id_fkey';
            columns: ['contact_user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'fc_user_forms_contact_user_id_fkey';
            columns: ['contact_user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_contact_user_id_fkey';
            columns: ['contact_user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_contact_user_id_fkey';
            columns: ['contact_user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fc_user_forms_fc_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_fc_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_fc_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'fc_user_forms_fc_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_fc_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_fc_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fc_user_forms_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fc_user_forms_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'fc_user_forms_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'fc_user_forms_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'fc_user_forms_visit_id_fkey';
            columns: ['visit_id'];
            isOneToOne: false;
            referencedRelation: 'fc_school_visit';
            referencedColumns: ['id'];
          },
        ];
      };
      framework: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      gb_response: {
        Row: {
          content: Json | null;
        };
        Insert: {
          content?: Json | null;
        };
        Update: {
          content?: Json | null;
        };
        Relationships: [];
      };
      geo_locations: {
        Row: {
          block: string | null;
          country: string;
          created_at: string;
          district: string | null;
          id: string;
          is_deleted: boolean | null;
          state: string | null;
          updated_at: string | null;
        };
        Insert: {
          block?: string | null;
          country: string;
          created_at?: string;
          district?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          state?: string | null;
          updated_at?: string | null;
        };
        Update: {
          block?: string | null;
          country?: string;
          created_at?: string;
          district?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          state?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      grade: {
        Row: {
          created_at: string;
          description: string | null;
          firebase_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          test: string | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          firebase_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          test?: string | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          firebase_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          test?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      issue_debug: {
        Row: {
          created_at: string;
          firebase_id: string | null;
          id: string;
          is_firebase: boolean | null;
          result_id: string | null;
          student_id: string | null;
        };
        Insert: {
          created_at?: string;
          firebase_id?: string | null;
          id?: string;
          is_firebase?: boolean | null;
          result_id?: string | null;
          student_id?: string | null;
        };
        Update: {
          created_at?: string;
          firebase_id?: string | null;
          id?: string;
          is_firebase?: boolean | null;
          result_id?: string | null;
          student_id?: string | null;
        };
        Relationships: [];
      };
      language: {
        Row: {
          code: string | null;
          created_at: string;
          description: string | null;
          firebase_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          code?: string | null;
          created_at?: string;
          description?: string | null;
          firebase_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          code?: string | null;
          created_at?: string;
          description?: string | null;
          firebase_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      language_locale: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          language_id: string;
          lido_common_audio_url: string | null;
          locale_id: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          language_id: string;
          lido_common_audio_url?: string | null;
          locale_id: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          language_id?: string;
          lido_common_audio_url?: string | null;
          locale_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_language_locale_language_id_fkey';
            columns: ['language_id'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_language_locale_locale_id_fkey';
            columns: ['locale_id'];
            isOneToOne: false;
            referencedRelation: 'locale';
            referencedColumns: ['id'];
          },
        ];
      };
      lesson: {
        Row: {
          cocos_chapter_code: string | null;
          cocos_lesson_id: string | null;
          cocos_subject_code: string | null;
          color: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          language_id: string | null;
          lido_lesson_id: string | null;
          previous_cocos_lesson_id: string | null;
          previous_lido_lesson_id: string | null;
          metadata: string | null;
          name: string | null;
          outcome: string | null;
          plugin_type: string | null;
          status: string | null;
          subject_id: string | null;
          target_age_from: number | null;
          target_age_to: number | null;
          updated_at: string | null;
          version: number | null;
        };
        Insert: {
          cocos_chapter_code?: string | null;
          cocos_lesson_id?: string | null;
          cocos_subject_code?: string | null;
          color?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lido_lesson_id?: string | null;
          previous_cocos_lesson_id?: string | null;
          previous_lido_lesson_id?: string | null;
          metadata?: string | null;
          name?: string | null;
          outcome?: string | null;
          plugin_type?: string | null;
          status?: string | null;
          subject_id?: string | null;
          target_age_from?: number | null;
          target_age_to?: number | null;
          updated_at?: string | null;
          version?: number | null;
        };
        Update: {
          cocos_chapter_code?: string | null;
          cocos_lesson_id?: string | null;
          cocos_subject_code?: string | null;
          color?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lido_lesson_id?: string | null;
          previous_cocos_lesson_id?: string | null;
          previous_lido_lesson_id?: string | null;
          metadata?: string | null;
          name?: string | null;
          outcome?: string | null;
          plugin_type?: string | null;
          status?: string | null;
          subject_id?: string | null;
          target_age_from?: number | null;
          target_age_to?: number | null;
          updated_at?: string | null;
          version?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_lesson_language_id_fkey';
            columns: ['language_id'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_lesson_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subject';
            referencedColumns: ['id'];
          },
        ];
      };
      live_quiz_room: {
        Row: {
          assignment_id: string;
          class_id: string;
          course_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          lesson_id: string;
          participants: string[] | null;
          results: Json | null;
          school_id: string;
          starts_at: string;
          updated_at: string | null;
        };
        Insert: {
          assignment_id: string;
          class_id: string;
          course_id: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          lesson_id: string;
          participants?: string[] | null;
          results?: Json | null;
          school_id: string;
          starts_at: string;
          updated_at?: string | null;
        };
        Update: {
          assignment_id?: string;
          class_id?: string;
          course_id?: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          lesson_id?: string;
          participants?: string[] | null;
          results?: Json | null;
          school_id?: string;
          starts_at?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'assignment_id_fkey';
            columns: ['assignment_id'];
            isOneToOne: false;
            referencedRelation: 'assignment';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      locale: {
        Row: {
          code: string | null;
          created_at: string;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          code?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          code?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      ops_requests: {
        Row: {
          class_id: string | null;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          rejected_reason_description: string | null;
          rejected_reason_type: string | null;
          request_ends_at: string | null;
          request_id: string | null;
          request_status:
            | Database['public']['Enums']['ops_request_status']
            | null;
          request_type: Database['public']['Enums']['ops_request_type'] | null;
          requested_by: string | null;
          requested_to: string | null;
          responded_by: string | null;
          school_id: string | null;
          updated_at: string;
        };
        Insert: {
          class_id?: string | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          rejected_reason_description?: string | null;
          rejected_reason_type?: string | null;
          request_ends_at?: string | null;
          request_id?: string | null;
          request_status?:
            | Database['public']['Enums']['ops_request_status']
            | null;
          request_type?: Database['public']['Enums']['ops_request_type'] | null;
          requested_by?: string | null;
          requested_to?: string | null;
          responded_by?: string | null;
          school_id?: string | null;
          updated_at?: string;
        };
        Update: {
          class_id?: string | null;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          rejected_reason_description?: string | null;
          rejected_reason_type?: string | null;
          request_ends_at?: string | null;
          request_id?: string | null;
          request_status?:
            | Database['public']['Enums']['ops_request_status']
            | null;
          request_type?: Database['public']['Enums']['ops_request_type'] | null;
          requested_by?: string | null;
          requested_to?: string | null;
          responded_by?: string | null;
          school_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'opps_requests_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'opps_requests_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'opps_requests_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'opps_requests_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'opps_requests_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'opps_requests_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_to_fkey';
            columns: ['requested_to'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_to_fkey';
            columns: ['requested_to'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_to_fkey';
            columns: ['requested_to'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'opps_requests_requested_to_fkey';
            columns: ['requested_to'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_to_fkey';
            columns: ['requested_to'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_requested_to_fkey';
            columns: ['requested_to'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'opps_requests_responded_by_fkey';
            columns: ['responded_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_responded_by_fkey';
            columns: ['responded_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_responded_by_fkey';
            columns: ['responded_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'opps_requests_responded_by_fkey';
            columns: ['responded_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_responded_by_fkey';
            columns: ['responded_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'opps_requests_responded_by_fkey';
            columns: ['responded_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'opps_requests_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      outcome: {
        Row: {
          code: string;
          competency_id: string;
          created_at: string;
          description: string | null;
          grade_id: string;
          id: string;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          code: string;
          competency_id: string;
          created_at?: string;
          description?: string | null;
          grade_id: string;
          id?: string;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          code?: string;
          competency_id?: string;
          created_at?: string;
          description?: string | null;
          grade_id?: string;
          id?: string;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'outcome_competency_id_fkey';
            columns: ['competency_id'];
            isOneToOne: false;
            referencedRelation: 'competency';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'outcome_grade_id_fkey';
            columns: ['grade_id'];
            isOneToOne: false;
            referencedRelation: 'grade';
            referencedColumns: ['id'];
          },
        ];
      };
      parent_user: {
        Row: {
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          parent_id: string;
          student_id: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          parent_id: string;
          student_id: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          parent_id?: string;
          student_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'parent_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'parent_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'parent_user_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'parent_user_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      program: {
        Row: {
          block: string | null;
          cluster: string | null;
          country: string | null;
          created_at: string;
          devices_count: string | null;
          district: string | null;
          end_date: string | null;
          funding_partner: string | null;
          handle_classes: string | null;
          id: string;
          implementation_partner: string | null;
          institute_partner: string | null;
          institutes_count: string | null;
          is_deleted: boolean | null;
          is_ops: boolean | null;
          model: string | null;
          name: string;
          program_type: Database['public']['Enums']['program_type'] | null;
          start_date: string | null;
          state: string | null;
          students_count: string | null;
          updated_at: string;
          village: string | null;
        };
        Insert: {
          block?: string | null;
          cluster?: string | null;
          country?: string | null;
          created_at?: string;
          devices_count?: string | null;
          district?: string | null;
          end_date?: string | null;
          funding_partner?: string | null;
          handle_classes?: string | null;
          id?: string;
          implementation_partner?: string | null;
          institute_partner?: string | null;
          institutes_count?: string | null;
          is_deleted?: boolean | null;
          is_ops?: boolean | null;
          model?: string | null;
          name: string;
          program_type?: Database['public']['Enums']['program_type'] | null;
          start_date?: string | null;
          state?: string | null;
          students_count?: string | null;
          updated_at?: string;
          village?: string | null;
        };
        Update: {
          block?: string | null;
          cluster?: string | null;
          country?: string | null;
          created_at?: string;
          devices_count?: string | null;
          district?: string | null;
          end_date?: string | null;
          funding_partner?: string | null;
          handle_classes?: string | null;
          id?: string;
          implementation_partner?: string | null;
          institute_partner?: string | null;
          institutes_count?: string | null;
          is_deleted?: boolean | null;
          is_ops?: boolean | null;
          model?: string | null;
          name?: string;
          program_type?: Database['public']['Enums']['program_type'] | null;
          start_date?: string | null;
          state?: string | null;
          students_count?: string | null;
          updated_at?: string;
          village?: string | null;
        };
        Relationships: [];
      };
      program_user: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean;
          is_ops: boolean | null;
          program_id: string;
          role: Database['public']['Enums']['role'] | null;
          updated_at: string;
          user: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          is_ops?: boolean | null;
          program_id: string;
          role?: Database['public']['Enums']['role'] | null;
          updated_at?: string;
          user?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean;
          is_ops?: boolean | null;
          program_id?: string;
          role?: Database['public']['Enums']['role'] | null;
          updated_at?: string;
          user?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'program_user_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'program_user_user_fkey';
            columns: ['user'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'program_user_user_fkey';
            columns: ['user'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'program_user_user_fkey';
            columns: ['user'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'program_user_user_fkey';
            columns: ['user'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'program_user_user_fkey';
            columns: ['user'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'program_user_user_fkey';
            columns: ['user'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      qa_test: {
        Row: {
          created_at: string | null;
          id: number;
          name: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          id?: number;
          name: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: number;
          name?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      req_new_school: {
        Row: {
          city: string | null;
          created_at: string | null;
          district: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_resolved: boolean | null;
          name: string | null;
          state: string | null;
          udise_id: string | null;
          updated_at: string | null;
          user_id: string | null;
        };
        Insert: {
          city?: string | null;
          created_at?: string | null;
          district?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_resolved?: boolean | null;
          name?: string | null;
          state?: string | null;
          udise_id?: string | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          city?: string | null;
          created_at?: string | null;
          district?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_resolved?: boolean | null;
          name?: string | null;
          state?: string | null;
          udise_id?: string | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'req_new_school_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'req_new_school_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'req_new_school_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'req_new_school_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'req_new_school_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'req_new_school_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      result: {
        Row: {
          activities_scores: string | null;
          assignment_id: string | null;
          chapter_id: string | null;
          class_id: string | null;
          competency_ability: number | null;
          competency_id: string | null;
          correct_moves: number | null;
          course_id: string | null;
          created_at: string;
          domain_ability: number | null;
          domain_id: string | null;
          firebase_id: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lesson_id: string | null;
          outcome_ability: number | null;
          outcome_id: string | null;
          source: Database['public']['Enums']['source'] | null;
          school_id: string | null;
          score: number | null;
          skill_ability: number | null;
          skill_id: string | null;
          status: Database['public']['Enums']['result_status'] | null;
          student_id: string;
          subject_ability: number | null;
          subject_id: string | null;
          time_spent: number | null;
          updated_at: string | null;
          user_id: string | null;
          wrong_moves: number | null;
        };
        Insert: {
          activities_scores?: string | null;
          assignment_id?: string | null;
          chapter_id?: string | null;
          class_id?: string | null;
          competency_ability?: number | null;
          competency_id?: string | null;
          correct_moves?: number | null;
          course_id?: string | null;
          created_at?: string;
          domain_ability?: number | null;
          domain_id?: string | null;
          firebase_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lesson_id?: string | null;
          outcome_ability?: number | null;
          outcome_id?: string | null;
          source?: Database['public']['Enums']['source'] | null;
          school_id?: string | null;
          score?: number | null;
          skill_ability?: number | null;
          skill_id?: string | null;
          status?: Database['public']['Enums']['result_status'] | null;
          student_id: string;
          subject_ability?: number | null;
          subject_id?: string | null;
          time_spent?: number | null;
          updated_at?: string | null;
          user_id?: string | null;
          wrong_moves?: number | null;
        };
        Update: {
          activities_scores?: string | null;
          assignment_id?: string | null;
          chapter_id?: string | null;
          class_id?: string | null;
          competency_ability?: number | null;
          competency_id?: string | null;
          correct_moves?: number | null;
          course_id?: string | null;
          created_at?: string;
          domain_ability?: number | null;
          domain_id?: string | null;
          firebase_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          lesson_id?: string | null;
          outcome_ability?: number | null;
          outcome_id?: string | null;
          source?: Database['public']['Enums']['source'] | null;
          school_id?: string | null;
          score?: number | null;
          skill_ability?: number | null;
          skill_id?: string | null;
          status?: Database['public']['Enums']['result_status'] | null;
          student_id?: string;
          subject_ability?: number | null;
          subject_id?: string | null;
          time_spent?: number | null;
          updated_at?: string | null;
          user_id?: string | null;
          wrong_moves?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_result_assignment_id_fkey';
            columns: ['assignment_id'];
            isOneToOne: false;
            referencedRelation: 'assignment';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_result_lesson_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_result_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_chapter_id_fkey';
            columns: ['chapter_id'];
            isOneToOne: false;
            referencedRelation: 'chapter';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'result_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'result_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'result_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'result_competency_id_fkey';
            columns: ['competency_id'];
            isOneToOne: false;
            referencedRelation: 'competency';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_domain_id_fkey';
            columns: ['domain_id'];
            isOneToOne: false;
            referencedRelation: 'domain';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_outcome_id_fkey';
            columns: ['outcome_id'];
            isOneToOne: false;
            referencedRelation: 'outcome';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_skill_id_fkey';
            columns: ['skill_id'];
            isOneToOne: false;
            referencedRelation: 'skill';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'result_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subject';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'result_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'result_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'result_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      reward: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          monthly: string | null;
          updated_at: string | null;
          weekly: string | null;
          weeklySticker: string | null;
          year: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          monthly?: string | null;
          updated_at?: string | null;
          weekly?: string | null;
          weeklySticker?: string | null;
          year: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          monthly?: string | null;
          updated_at?: string | null;
          weekly?: string | null;
          weeklySticker?: string | null;
          year?: number;
        };
        Relationships: [];
      };
      rive_reward: {
        Row: {
          accessory_name: string;
          animation_name: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          max_state_value: number;
          state_input_name: string | null;
          state_machine: string | null;
          state_number_input: number | null;
          type: Database['public']['Enums']['rive_type'];
          updated_at: string | null;
        };
        Insert: {
          accessory_name: string;
          animation_name: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          max_state_value?: number;
          state_input_name?: string | null;
          state_machine?: string | null;
          state_number_input?: number | null;
          type?: Database['public']['Enums']['rive_type'];
          updated_at?: string | null;
        };
        Update: {
          accessory_name?: string;
          animation_name?: string;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          max_state_value?: number;
          state_input_name?: string | null;
          state_machine?: string | null;
          state_number_input?: number | null;
          type?: Database['public']['Enums']['rive_type'];
          updated_at?: string | null;
        };
        Relationships: [];
      };
      saved_queries: {
        Row: {
          created_at: string | null;
          id: string;
          query: string;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          query: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          query?: string;
        };
        Relationships: [];
      };
      school: {
        Row: {
          academic_year: string | null;
          address: string | null;
          country: string | null;
          created_at: string;
          firebase_id: string | null;
          group1: string | null;
          group2: string | null;
          group3: string | null;
          group4: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          key_contacts: string | null;
          language: string | null;
          location_link: string | null;
          model: Database['public']['Enums']['program_model'] | null;
          name: string;
          ops_created_by: string | null;
          program_id: string | null;
          status: Database['public']['Enums']['status'] | null;
          student_login_type: Database['public']['Enums']['login_type'] | null;
          udise: string | null;
          updated_at: string | null;
          whatsapp_bot_number: string | null;
        };
        Insert: {
          academic_year?: string | null;
          address?: string | null;
          country?: string | null;
          created_at?: string;
          firebase_id?: string | null;
          group1?: string | null;
          group2?: string | null;
          group3?: string | null;
          group4?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          key_contacts?: string | null;
          language?: string | null;
          location_link?: string | null;
          model?: Database['public']['Enums']['program_model'] | null;
          name: string;
          ops_created_by?: string | null;
          program_id?: string | null;
          status?: Database['public']['Enums']['status'] | null;
          student_login_type?: Database['public']['Enums']['login_type'] | null;
          udise?: string | null;
          updated_at?: string | null;
          whatsapp_bot_number?: string | null;
        };
        Update: {
          academic_year?: string | null;
          address?: string | null;
          country?: string | null;
          created_at?: string;
          firebase_id?: string | null;
          group1?: string | null;
          group2?: string | null;
          group3?: string | null;
          group4?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          key_contacts?: string | null;
          language?: string | null;
          location_link?: string | null;
          model?: Database['public']['Enums']['program_model'] | null;
          name?: string;
          ops_created_by?: string | null;
          program_id?: string | null;
          status?: Database['public']['Enums']['status'] | null;
          student_login_type?: Database['public']['Enums']['login_type'] | null;
          udise?: string | null;
          updated_at?: string | null;
          whatsapp_bot_number?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'school_language_fkey';
            columns: ['language'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'school_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'school_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'school_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
        ];
      };
      school_course: {
        Row: {
          course_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          school_id: string;
          updated_at: string | null;
        };
        Insert: {
          course_id: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          school_id: string;
          updated_at?: string | null;
        };
        Update: {
          course_id?: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          school_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_school_course_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_school_course_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'school_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'school_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_course_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      school_data: {
        Row: {
          block: string | null;
          classes: string | null;
          cluster: string | null;
          country: string | null;
          created_at: string;
          district: string | null;
          head_teacher: string | null;
          head_teachers: string | null;
          id: string;
          instruction_medium: string | null;
          pre_primary_section_available: boolean | null;
          school_name: string | null;
          school_type: string | null;
          state: string | null;
          total_teachers: number | null;
          udise_code: string | null;
          updated_at: string | null;
          village: string | null;
        };
        Insert: {
          block?: string | null;
          classes?: string | null;
          cluster?: string | null;
          country?: string | null;
          created_at?: string;
          district?: string | null;
          head_teacher?: string | null;
          head_teachers?: string | null;
          id?: string;
          instruction_medium?: string | null;
          pre_primary_section_available?: boolean | null;
          school_name?: string | null;
          school_type?: string | null;
          state?: string | null;
          total_teachers?: number | null;
          udise_code?: string | null;
          updated_at?: string | null;
          village?: string | null;
        };
        Update: {
          block?: string | null;
          classes?: string | null;
          cluster?: string | null;
          country?: string | null;
          created_at?: string;
          district?: string | null;
          head_teacher?: string | null;
          head_teachers?: string | null;
          id?: string;
          instruction_medium?: string | null;
          pre_primary_section_available?: boolean | null;
          school_name?: string | null;
          school_type?: string | null;
          state?: string | null;
          total_teachers?: number | null;
          udise_code?: string | null;
          updated_at?: string | null;
          village?: string | null;
        };
        Relationships: [];
      };
      school_metrics: {
        Row: {
          activated_students: number | null;
          active_students: number | null;
          active_students_homework: number;
          active_students_learning_pathway: number;
          active_teachers: number | null;
          activated_teachers: number | null;
          activities_assigned: number | null;
          avg_activities_completed: number | null;
          avg_assignments_completed: number | null;
          avg_time_spent: number | null;
          block: string | null;
          cluster: string | null;
          community_parents_reached: number | null;
          community_visits: number | null;
          created_at: string | null;
          district: string | null;
          field_coordinators: string[] | null;
          grade_id: string | null;
          id: string;
          is_deleted: boolean;
          metric_window: string | null;
          onboarded_students: number | null;
          parents_in_group: number | null;
          parents_on_whatsapp: number | null;
          partners: string[] | null;
          program_id: string | null;
          program_managers: string[] | null;
          program_name: string | null;
          program_type: Database['public']['Enums']['program_type'] | null;
          school_id: string | null;
          school_model: Database['public']['Enums']['program_model'] | null;
          school_name: string | null;
          school_performance: string | null;
          school_visits: number | null;
          state: string | null;
          student_parent_calls: number | null;
          student_parent_inperson: number | null;
          teacher_hm_calls: number | null;
          total_teachers: number | null;
          udise: string | null;
          updated_at: string | null;
        };
        Insert: {
          activated_students?: number | null;
          active_students?: number | null;
          active_students_homework?: number;
          active_students_learning_pathway?: number;
          active_teachers?: number | null;
          activated_teachers?: number | null;
          activities_assigned?: number | null;
          avg_activities_completed?: number | null;
          avg_assignments_completed?: number | null;
          avg_time_spent?: number | null;
          block?: string | null;
          cluster?: string | null;
          community_parents_reached?: number | null;
          community_visits?: number | null;
          created_at?: string | null;
          district?: string | null;
          field_coordinators?: string[] | null;
          grade_id?: string | null;
          id?: string;
          is_deleted?: boolean;
          metric_window?: string | null;
          onboarded_students?: number | null;
          parents_in_group?: number | null;
          parents_on_whatsapp?: number | null;
          partners?: string[] | null;
          program_id?: string | null;
          program_managers?: string[] | null;
          program_name?: string | null;
          program_type?: Database['public']['Enums']['program_type'] | null;
          school_id?: string | null;
          school_model?: Database['public']['Enums']['program_model'] | null;
          school_name?: string | null;
          school_performance?: string | null;
          school_visits?: number | null;
          state?: string | null;
          student_parent_calls?: number | null;
          student_parent_inperson?: number | null;
          teacher_hm_calls?: number | null;
          total_teachers?: number | null;
          udise?: string | null;
          updated_at?: string | null;
        };
        Update: {
          activated_students?: number | null;
          active_students?: number | null;
          active_students_homework?: number;
          active_students_learning_pathway?: number;
          active_teachers?: number | null;
          activated_teachers?: number | null;
          activities_assigned?: number | null;
          avg_activities_completed?: number | null;
          avg_assignments_completed?: number | null;
          avg_time_spent?: number | null;
          block?: string | null;
          cluster?: string | null;
          community_parents_reached?: number | null;
          community_visits?: number | null;
          created_at?: string | null;
          district?: string | null;
          field_coordinators?: string[] | null;
          grade_id?: string | null;
          id?: string;
          is_deleted?: boolean;
          metric_window?: string | null;
          onboarded_students?: number | null;
          parents_in_group?: number | null;
          parents_on_whatsapp?: number | null;
          partners?: string[] | null;
          program_id?: string | null;
          program_managers?: string[] | null;
          program_name?: string | null;
          program_type?: Database['public']['Enums']['program_type'] | null;
          school_id?: string | null;
          school_model?: Database['public']['Enums']['program_model'] | null;
          school_name?: string | null;
          school_performance?: string | null;
          school_visits?: number | null;
          state?: string | null;
          student_parent_calls?: number | null;
          student_parent_inperson?: number | null;
          teacher_hm_calls?: number | null;
          total_teachers?: number | null;
          udise?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'school_metrics_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'school_metrics_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      school_user: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          role: Database['public']['Enums']['role'];
          school_id: string;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          role: Database['public']['Enums']['role'];
          school_id: string;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          ops_created_by?: string | null;
          role?: Database['public']['Enums']['role'];
          school_id?: string;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'school_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'school_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'school_user_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'school_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'school_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'school_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      skill: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          difficulty: number;
          id: string;
          is_deleted: boolean | null;
          name: string;
          outcome_id: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          difficulty: number;
          id?: string;
          is_deleted?: boolean | null;
          name: string;
          outcome_id: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          difficulty?: number;
          id?: string;
          is_deleted?: boolean | null;
          name?: string;
          outcome_id?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'skill_outcome_id_fkey';
            columns: ['outcome_id'];
            isOneToOne: false;
            referencedRelation: 'outcome';
            referencedColumns: ['id'];
          },
        ];
      };
      skill_lesson: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          language_id: string | null;
          lesson_id: string;
          locale_id: string | null;
          skill_id: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lesson_id: string;
          locale_id?: string | null;
          skill_id: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lesson_id?: string;
          locale_id?: string | null;
          skill_id?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'skill_lesson_language_id_fkey';
            columns: ['language_id'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'skill_lesson_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'skill_lesson_locale_id_fkey';
            columns: ['locale_id'];
            isOneToOne: false;
            referencedRelation: 'locale';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'skill_lesson_skill_id_fkey';
            columns: ['skill_id'];
            isOneToOne: false;
            referencedRelation: 'skill';
            referencedColumns: ['id'];
          },
        ];
      };
      skill_relation: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          source_skill_id: string;
          target_skill_id: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          source_skill_id: string;
          target_skill_id: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          source_skill_id?: string;
          target_skill_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'skill_relation_source_skill_id_fkey';
            columns: ['source_skill_id'];
            isOneToOne: false;
            referencedRelation: 'skill';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'skill_relation_target_skill_id_fkey';
            columns: ['target_skill_id'];
            isOneToOne: false;
            referencedRelation: 'skill';
            referencedColumns: ['id'];
          },
        ];
      };
      special_users: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          role: Database['public']['Enums']['special_roles'] | null;
          updated_at: string | null;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          role?: Database['public']['Enums']['special_roles'] | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          role?: Database['public']['Enums']['special_roles'] | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'special_users_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'special_users_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'special_users_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'special_users_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'special_users_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'special_users_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      sticker: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      sticker_book: {
        Row: {
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          sort_index: number;
          stickers_metadata: Json;
          svg_url: string;
          title: string;
          title_translations: Json | null;
          total_stickers: number;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          sort_index: number;
          stickers_metadata: Json;
          svg_url: string;
          title: string;
          title_translations?: Json | null;
          total_stickers: number;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          sort_index?: number;
          stickers_metadata?: Json;
          svg_url?: string;
          title?: string;
          title_translations?: Json | null;
          total_stickers?: number;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      subject: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          name?: string;
          sort_index?: number | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      subject_lesson: {
        Row: {
          created_at: string;
          framework_id: string | null;
          id: string;
          is_deleted: boolean | null;
          language_id: string | null;
          lesson_id: string;
          locale_id: string | null;
          set_number: number | null;
          sort_index: number | null;
          subject_id: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string;
          framework_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lesson_id: string;
          locale_id?: string | null;
          set_number?: number | null;
          sort_index?: number | null;
          subject_id: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          framework_id?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          language_id?: string | null;
          lesson_id?: string;
          locale_id?: string | null;
          set_number?: number | null;
          sort_index?: number | null;
          subject_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'subject_lesson_chaptersubject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subject';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subject_lesson_framework_id_fkey';
            columns: ['framework_id'];
            isOneToOne: false;
            referencedRelation: 'framework';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subject_lesson_language_id_fkey';
            columns: ['language_id'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subject_lesson_lesson_id_fkey';
            columns: ['lesson_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subject_lesson_locale_id_fkey';
            columns: ['locale_id'];
            isOneToOne: false;
            referencedRelation: 'locale';
            referencedColumns: ['id'];
          },
        ];
      };
      upload_queue: {
        Row: {
          batch_number: number | null;
          created_at: string | null;
          error: string | null;
          id: string;
          is_locked: boolean | null;
          locked_at: string | null;
          locked_by: string | null;
          locked_until: string | null;
          payload: Json;
          process_started_at: string | null;
          start_time: string | null;
          status: string | null;
          updated_at: string | null;
          uploading_user: string | null;
        };
        Insert: {
          batch_number?: number | null;
          created_at?: string | null;
          error?: string | null;
          id?: string;
          is_locked?: boolean | null;
          locked_at?: string | null;
          locked_by?: string | null;
          locked_until?: string | null;
          payload: Json;
          process_started_at?: string | null;
          start_time?: string | null;
          status?: string | null;
          updated_at?: string | null;
          uploading_user?: string | null;
        };
        Update: {
          batch_number?: number | null;
          created_at?: string | null;
          error?: string | null;
          id?: string;
          is_locked?: boolean | null;
          locked_at?: string | null;
          locked_by?: string | null;
          locked_until?: string | null;
          payload?: Json;
          process_started_at?: string | null;
          start_time?: string | null;
          status?: string | null;
          updated_at?: string | null;
          uploading_user?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'upload_queue_uploading_user_fkey';
            columns: ['uploading_user'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'upload_queue_uploading_user_fkey';
            columns: ['uploading_user'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'upload_queue_uploading_user_fkey';
            columns: ['uploading_user'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'upload_queue_uploading_user_fkey';
            columns: ['uploading_user'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'upload_queue_uploading_user_fkey';
            columns: ['uploading_user'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'upload_queue_uploading_user_fkey';
            columns: ['uploading_user'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      teacher_leaderboard: {
        Row: {
          active_teachers_in_block: number;
          block_name: string | null;
          final_score: number;
          homework_count: number;
          inactive_teachers_in_block: number;
          is_deleted: boolean;
          last_homework_at: string | null;
          score_date: string | null;
          score_updated_at: string | null;
          teacher_id: string;
          tier: string;
          total_teachers_in_block: number;
          updated_at: string;
        };
        Insert: {
          active_teachers_in_block?: number;
          block_name?: string | null;
          final_score?: number;
          homework_count?: number;
          inactive_teachers_in_block?: number;
          is_deleted?: boolean;
          last_homework_at?: string | null;
          score_date?: string | null;
          score_updated_at?: string | null;
          teacher_id: string;
          tier?: string;
          total_teachers_in_block?: number;
          updated_at?: string;
        };
        Update: {
          active_teachers_in_block?: number;
          block_name?: string | null;
          final_score?: number;
          homework_count?: number;
          inactive_teachers_in_block?: number;
          is_deleted?: boolean;
          last_homework_at?: string | null;
          score_date?: string | null;
          score_updated_at?: string | null;
          teacher_id?: string;
          tier?: string;
          total_teachers_in_block?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'teacher_leaderboard_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: true;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user: {
        Row: {
          age: number | null;
          avatar: string | null;
          created_at: string;
          curriculum_id: string | null;
          email: string | null;
          fcm_token: string | null;
          firebase_id: string | null;
          gender: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          is_tc_accepted: boolean | null;
          is_wa_contact: Database['public']['Enums']['wa_validate'] | null;
          language_id: string | null;
          learning_path: string | null;
          locale_id: string | null;
          music_off: boolean | null;
          name: string | null;
          ops_created_by: string | null;
          phone: string | null;
          reward: string | null;
          sfx_off: boolean | null;
          stars: number | null;
          student_id: string | null;
          student_connectivity?:
            | Database['public']['Enums']['student_connectivity_type']
            | null;
          tc_agreed_version: number;
          updated_at: string | null;
        };
        Insert: {
          age?: number | null;
          avatar?: string | null;
          created_at?: string;
          curriculum_id?: string | null;
          email?: string | null;
          fcm_token?: string | null;
          firebase_id?: string | null;
          gender?: string | null;
          grade_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          is_tc_accepted?: boolean | null;
          is_wa_contact?: Database['public']['Enums']['wa_validate'] | null;
          language_id?: string | null;
          learning_path?: string | null;
          locale_id?: string | null;
          music_off?: boolean | null;
          name?: string | null;
          ops_created_by?: string | null;
          phone?: string | null;
          reward?: string | null;
          sfx_off?: boolean | null;
          stars?: number | null;
          student_id?: string | null;
          student_connectivity?:
            | Database['public']['Enums']['student_connectivity_type']
            | null;
          tc_agreed_version?: number;
          updated_at?: string | null;
        };
        Update: {
          age?: number | null;
          avatar?: string | null;
          created_at?: string;
          curriculum_id?: string | null;
          email?: string | null;
          fcm_token?: string | null;
          firebase_id?: string | null;
          gender?: string | null;
          grade_id?: string | null;
          id?: string;
          image?: string | null;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_ops?: boolean | null;
          is_tc_accepted?: boolean | null;
          is_wa_contact?: Database['public']['Enums']['wa_validate'] | null;
          language_id?: string | null;
          learning_path?: string | null;
          locale_id?: string | null;
          music_off?: boolean | null;
          name?: string | null;
          ops_created_by?: string | null;
          phone?: string | null;
          reward?: string | null;
          sfx_off?: boolean | null;
          stars?: number | null;
          student_id?: string | null;
          student_connectivity?:
            | Database['public']['Enums']['student_connectivity_type']
            | null;
          tc_agreed_version?: number;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'public_user_curriculum_id_fkey';
            columns: ['curriculum_id'];
            isOneToOne: false;
            referencedRelation: 'curriculum';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_user_language_id_fkey';
            columns: ['language_id'];
            isOneToOne: false;
            referencedRelation: 'language';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_grade_id_fkey';
            columns: ['grade_id'];
            isOneToOne: false;
            referencedRelation: 'grade';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_locale_id_fkey';
            columns: ['locale_id'];
            isOneToOne: false;
            referencedRelation: 'locale';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_ops_created_by_fkey';
            columns: ['ops_created_by'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user_achievements: {
        Row: {
          class_id: string | null;
          coins: number;
          created_at: string | null;
          is_deleted: boolean | null;
          last_penalty_week: string | null;
          last_rewarded_week: string | null;
          program_id: string | null;
          school_id: string | null;
          streak: number;
          updated_at: string | null;
          user_id: string;
          id?: string;
        };
        Insert: {
          class_id?: string | null;
          coins?: number;
          created_at?: string | null;
          is_deleted?: boolean | null;
          last_penalty_week?: string | null;
          last_rewarded_week?: string | null;
          program_id?: string | null;
          school_id?: string | null;
          streak?: number;
          updated_at?: string | null;
          user_id: string;
          id?: string;
        };
        Update: {
          class_id?: string | null;
          coins?: number;
          created_at?: string | null;
          is_deleted?: boolean | null;
          last_penalty_week?: string | null;
          last_rewarded_week?: string | null;
          program_id?: string | null;
          school_id?: string | null;
          streak?: number;
          updated_at?: string | null;
          user_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_achievements_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_achievements_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'user_achievements_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'user_achievements_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'user_achievements_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'user_achievements_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'program';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_achievements_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user_badge: {
        Row: {
          badge_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_seen: boolean | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          badge_id: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_seen?: boolean | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          badge_id?: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_seen?: boolean | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'public_user_badge_badge_id_fkey';
            columns: ['badge_id'];
            isOneToOne: false;
            referencedRelation: 'badge';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_user_badge_parent_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_badge_parent_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_badge_parent_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'public_user_badge_parent_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_badge_parent_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_badge_parent_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user_badge_progress: {
        Row: {
          id: string;
          user_id: string;
          lessons_played_count: number;
          latest_badge_milestone: number;
          has_unseen_badge: boolean;
          created_at: string;
          updated_at: string | null;
          is_deleted: boolean | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          lessons_played_count?: number;
          latest_badge_milestone?: number;
          has_unseen_badge?: boolean;
          created_at?: string;
          updated_at?: string | null;
          is_deleted?: boolean | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          lessons_played_count?: number;
          latest_badge_milestone?: number;
          has_unseen_badge?: boolean;
          created_at?: string;
          updated_at?: string | null;
          is_deleted?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: 'user_badge_progress_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user_bonus: {
        Row: {
          bonus_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_seen: boolean | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          bonus_id: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_seen?: boolean | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          bonus_id?: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_seen?: boolean | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'public_user_bonus_bonus_id_fkey';
            columns: ['bonus_id'];
            isOneToOne: false;
            referencedRelation: 'lesson';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_user_bonus_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_bonus_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_bonus_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'public_user_bonus_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_bonus_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_bonus_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user_course: {
        Row: {
          course_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          course_id: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          course_id?: string;
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'public_user_course_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'course';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_user_course_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_course_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_course_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'public_user_course_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_course_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_course_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user_sticker: {
        Row: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_seen: boolean | null;
          sticker_id: string;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_seen?: boolean | null;
          sticker_id: string;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_deleted?: boolean | null;
          is_firebase?: boolean | null;
          is_seen?: boolean | null;
          sticker_id?: string;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'public_user_sticker_sticker_id_fkey';
            columns: ['sticker_id'];
            isOneToOne: false;
            referencedRelation: 'sticker';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_user_sticker_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_sticker_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_sticker_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'public_user_sticker_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_sticker_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'public_user_sticker_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      user_sticker_book: {
        Row: {
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_seen: boolean | null;
          status: string;
          sticker_book_id: string;
          stickers_collected: string[] | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_seen?: boolean | null;
          status?: string;
          sticker_book_id: string;
          stickers_collected?: string[] | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean | null;
          is_seen?: boolean | null;
          status?: string;
          sticker_book_id?: string;
          stickers_collected?: string[] | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_sticker_book_sticker_book_id_fkey';
            columns: ['sticker_book_id'];
            isOneToOne: false;
            referencedRelation: 'sticker_book';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_sticker_book_user_id_fkey1';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_sticker_book_user_id_fkey1';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_sticker_book_user_id_fkey1';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'user_sticker_book_user_id_fkey1';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_sticker_book_user_id_fkey1';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'user_sticker_book_user_id_fkey1';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
        ];
      };
      v_api_key: {
        Row: {
          decrypted_secret: string | null;
        };
        Insert: {
          decrypted_secret?: string | null;
        };
        Update: {
          decrypted_secret?: string | null;
        };
        Relationships: [];
      };
      v_base_url: {
        Row: {
          decrypted_secret: string | null;
        };
        Insert: {
          decrypted_secret?: string | null;
        };
        Update: {
          decrypted_secret?: string | null;
        };
        Relationships: [];
      };
      whatsapp_invite_logs: {
        Row: {
          bot_phone: string;
          class_id: string;
          error_message: string | null;
          group_id: string;
          id: string;
          is_deleted: boolean;
          phone: string;
          school_udise: string;
          sent_at: string | null;
          status: string;
          type: string | null;
        };
        Insert: {
          bot_phone: string;
          class_id: string;
          error_message?: string | null;
          group_id: string;
          id?: string;
          is_deleted?: boolean;
          phone: string;
          school_udise: string;
          sent_at?: string | null;
          status: string;
          type?: string | null;
        };
        Update: {
          bot_phone?: string;
          class_id?: string;
          error_message?: string | null;
          group_id?: string;
          id?: string;
          is_deleted?: boolean;
          phone?: string;
          school_udise?: string;
          sent_at?: string | null;
          status?: string;
          type?: string | null;
        };
        Relationships: [];
      };
      whatsapp_invite_school_status: {
        Row: {
          completed_at: string | null;
          created_at: string | null;
          id: string;
          is_deleted: boolean;
          school_udise: string;
          status: string;
          updated_at: string | null;
        };
        Insert: {
          completed_at?: string | null;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean;
          school_udise: string;
          status: string;
          updated_at?: string | null;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string | null;
          id?: string;
          is_deleted?: boolean;
          school_udise?: string;
          status?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      get_leaderboard_generic_data: {
        Row: {
          lessons_played: number | null;
          name: string | null;
          student_id: string | null;
          total_score: number | null;
          total_time_spent: number | null;
          type: string | null;
        };
        Relationships: [];
      };
      get_leaderboard_generic_data_test: {
        Row: {
          lessons_played: number | null;
          name: string | null;
          student_id: string | null;
          total_score: number | null;
          total_time_spent: number | null;
          type: string | null;
        };
        Relationships: [];
      };
      leaderboard_mv: {
        Row: {
          lessons_played: number | null;
          name: string | null;
          student_id: string | null;
          total_score: number | null;
          total_time_spent: number | null;
          type: string | null;
        };
        Relationships: [];
      };
      student_flat_view: {
        Row: {
          class_id: string | null;
          class_name: string | null;
          class_user_id: string | null;
          class_user_is_deleted: boolean | null;
          parent_email: string | null;
          parent_id: string | null;
          parent_name: string | null;
          role: Database['public']['Enums']['role'] | null;
          school_id: string | null;
          student_email: string | null;
          student_id: string | null;
          student_name: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_class_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      student_performance_mv: {
        Row: {
          class_id: string | null;
          class_name: string | null;
          created_at: string | null;
          is_deleted: boolean | null;
          performance:
            | Database['public']['Enums']['student_performance_metric']
            | null;
          student_id: string | null;
          student_name: string | null;
          time_spent_seconds_7d: number | null;
          updated_at: string | null;
        };
        Relationships: [];
      };
      student_sorted_view: {
        Row: {
          class_id: string | null;
          class_id_real: string | null;
          class_name: string | null;
          class_user_id: string | null;
          class_user_is_deleted: boolean | null;
          parent_email: string | null;
          parent_id: string | null;
          parent_id_real: string | null;
          parent_name: string | null;
          parent_phone: string | null;
          role: Database['public']['Enums']['role'] | null;
          school_id: string | null;
          student_created_at: string | null;
          student_email: string | null;
          student_id: string | null;
          student_name: string | null;
          student_phone: string | null;
          user_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'class';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['class_id_real'];
          },
          {
            foreignKeyName: 'class_user_class_id_fkey';
            columns: ['class_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['class_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'class_user_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_class_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
      student_sorted_view1: {
        Row: {
          class_id: string | null;
          class_name: string | null;
          class_user_id: string | null;
          class_user_is_deleted: boolean | null;
          parent_email: string | null;
          parent_id: string | null;
          parent_name: string | null;
          role: Database['public']['Enums']['role'] | null;
          school_id: string | null;
          student_email: string | null;
          student_id: string | null;
          student_name: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_flat_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_performance_mv';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['parent_id_real'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'student_sorted_view1';
            referencedColumns: ['student_id'];
          },
          {
            foreignKeyName: 'parent_user_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'user';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'public_class_school_id_fkey';
            columns: ['school_id'];
            isOneToOne: false;
            referencedRelation: 'school';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      add_parent_to_newclass: {
        Args: { _class_id: string; _student_id: string };
        Returns: undefined;
      };
      call_send_badges: { Args: never; Returns: undefined };
      call_send_bonuses: { Args: never; Returns: undefined };
      can_soft_delete_ops_request: {
        Args: {
          is_sponsor_enabled: boolean;
          p_class_id: string;
          p_user_id: string;
        };
        Returns: boolean;
      };
      calculate_campaign_student_performance: {
        Args: never;
        Returns: {
          processed_campaigns: number;
          upserted_rows: number;
        }[];
      };
      // Incremental campaign configuration RPC used by the offline sync service.
      get_active_campaigns: {
        Args: {
          p_last_fetch_timestamp?: string | null;
          p_student_id: string;
        };
        Returns: {
          change_type: string;
          campaign_id: string;
          campaign_name: string;
          title_translations: Json | null;
          objective: string | null;
          target_type: string | null;
          target_value: number | null;
          rules_json: Json;
          start_date: string;
          end_date: string;
          campaign_status: string;
          created_at: string | null;
          updated_at: string | null;
        }[];
      };
      check_class_exists_by_name_and_school: {
        Args: { class_name: string; input_school_udise_code: string };
        Returns: Json;
      };
      check_parent_and_student_in_class: {
        Args: {
          class_name: string;
          input_school_udise_code: string;
          phone_number: string;
          student_name: string;
        };
        Returns: Json;
      };
      check_student_duplicate_in_class_without_phone_number: {
        Args: {
          class_name: string;
          input_school_udise_code: string;
          student_name: string;
        };
        Returns: Json;
      };
      clear_assignment_info_queue: {
        Args: { p_class_id: string; p_school_id: string };
        Returns: undefined;
      };
      clear_queue_message: {
        Args: { msg_id: number; queue_name: string };
        Returns: boolean;
      };
      compute_school_metrics: {
        Args: { p_days: number; p_school_id?: string };
        Returns: undefined;
      };
      compute_campaign_school_metrics: { Args: {}; Returns: void };
      compute_program_metrics: {
        Args: { p_days: number; p_program_id?: string };
        Returns: undefined;
      };
      count_users_by_school: {
        Args: { p_school_id: string };
        Returns: {
          active_students: number;
          active_teachers: number;
          avg_time_spent: number;
          total_students: number;
          total_teachers: number;
        }[];
      };
      create_user: {
        Args: { phone_number: string };
        Returns: {
          id: string;
          phone: string;
        }[];
      };
      current_auto_user_school_id: { Args: never; Returns: string };
      delete_class_firebase_trigger: {
        Args: { input_firebase_id: string };
        Returns: string;
      };
      delete_group_assignment_message: {
        Args: { msg_id: number; queue_name: string };
        Returns: boolean;
      };
      delete_school_firebase_trigger: {
        Args: { input_firebase_id: string };
        Returns: string;
      };
      delete_student: { Args: { student_id: string }; Returns: undefined };
      delete_student_profile: {
        Args: { p_student_id: string };
        Returns: undefined;
      };
      delete_user: { Args: { uuid: string }; Returns: boolean };
      delete_user_from_class: {
        Args: { p_class_id: string; p_user_id: string };
        Returns: boolean;
      };
      dump_user_table_policies: { Args: never; Returns: string };
      enqueue_message: {
        Args: { delay_seconds?: number; payload: Json; queue_name: string };
        Returns: number;
      };
      execute_saved_query: { Args: { p_query_id: string }; Returns: Json };
      fetch_leaderboard_data: {
        Args: never;
        Returns: {
          lessons_played: number;
          name: string;
          student_id: string;
          total_score: number;
          total_time_spent: number;
          type: string;
        }[];
      };
      fetch_parent_whatsapp_msg91_report: {
        Args: { p_end_date: string; p_start_date: string };
        Returns: Json;
      };
      find_similar_lessons: {
        Args: { search_text: string };
        Returns: {
          cocos_chapter_code: string;
          cocos_lesson_id: string;
          cocos_subject_code: string;
          color: string;
          created_at: string;
          created_by: string;
          id: string;
          image: string;
          is_deleted: boolean;
          language_id: string;
          name: string;
          outcome: string;
          plugin_type: string;
          status: string;
          subject_id: string;
          target_age_from: number;
          target_age_to: number;
          updated_at: string;
        }[];
      };
      generate_custom_request_id: { Args: never; Returns: string };
      generate_unique_class_code: {
        Args: { class_id_input: string };
        Returns: number;
      };
      get_active_students_count_by_class: {
        Args: { p_class_id: string; p_days: number };
        Returns: number;
      };
      get_campaign_audience_summary: {
        Args: {
          p_grade_ids: string[];
          p_school_ids: string[];
        };
        Returns: {
          grades: {
            gradeId: string;
            gradeName: string;
            studentCount: number;
          }[];
          totalStudents: number;
        };
      };
      get_campaign_dashboard_metrics: {
        Args: {
          p_campaign_ids: string[];
          p_metric_window?: string;
          p_today?: string;
        };
        Returns: {
          active_students: number;
          average_weekly_engagement_time: number;
          campaign_id: string;
          campaign_name: string;
          is_all_grades: boolean;
          is_all_schools: boolean;
          participating_schools: number;
          program_id: string;
          target_audience_id: string;
          total_students: number;
        }[];
      };
      get_class_leaderboard: {
        Args: { current_class_id: string };
        Returns: {
          lessons_played: number;
          name: string;
          student_id: string;
          total_score: number;
          total_time_spent: number;
          type: string;
        }[];
      };
      get_classes_by_school_id: {
        Args: { school_id_input: string };
        Returns: {
          academic_year: string | null;
          created_at: string;
          firebase_id: string | null;
          grade_id: string | null;
          group_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          migrated_count: number | null;
          name: string;
          ops_created_by: string | null;
          school_id: string;
          standard: string | null;
          status: string | null;
          updated_at: string | null;
          whatsapp_invite_link: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'class';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_client_country_code: { Args: never; Returns: string };
      get_external_user_schools_dummy:
        | { Args: never; Returns: Json }
        | { Args: { filters?: Json; order_dir?: string }; Returns: Json };
      get_filtered_schools_with_optional_program: {
        Args: {
          _program_id?: string;
          filters?: Json;
          order_by?: string;
          order_dir?: string;
          page?: number;
          page_size?: number;
          search?: string;
        };
        Returns: Json;
      };
      get_geo_data: {
        Args: {
          p_block?: string;
          p_country?: string;
          p_district?: string;
          p_state?: string;
        };
        Returns: string[];
      };
      get_latest_results_by_student: {
        Args: { student_uuid: string };
        Returns: {
          activities_scores: string | null;
          assignment_id: string | null;
          chapter_id: string | null;
          class_id: string | null;
          competency_ability: number | null;
          competency_id: string | null;
          correct_moves: number | null;
          course_id: string | null;
          created_at: string;
          domain_ability: number | null;
          domain_id: string | null;
          firebase_id: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lesson_id: string | null;
          outcome_ability: number | null;
          outcome_id: string | null;
          source: Database['public']['Enums']['source'] | null;
          school_id: string | null;
          score: number | null;
          skill_ability: number | null;
          skill_id: string | null;
          status: Database['public']['Enums']['result_status'] | null;
          student_id: string;
          subject_ability: number | null;
          subject_id: string | null;
          time_spent: number | null;
          updated_at: string | null;
          user_id: string | null;
          wrong_moves: number | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'result';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_leaderboard: {
        Args: never;
        Returns: {
          lessons_played: number;
          name: string;
          student_id: string;
          total_score: number;
          total_time_spent: number;
          type: string;
        }[];
      };
      get_ops_requests: {
        Args: {
          p_limit?: number;
          p_order_by?: string;
          p_order_dir?: string;
          p_page?: number;
          p_request_status: string;
          p_request_types?: string[];
          p_school_ids?: string[];
          p_search_term?: string;
        };
        Returns: Json;
      };
      get_program_activity_stats: {
        Args: { p_program_id: string };
        Returns: Json;
      };
      get_program_filter_options: { Args: never; Returns: Json };
      get_program_filters: { Args: never; Returns: Json };
      get_program_for_user_v2: {
        Args: {
          _current_user_id: string;
          _filters: Json;
          _search_term: string;
          _tab: string;
        };
        Returns: {
          devices_count: number;
          id: string;
          institutes_count: number;
          manager_names: string;
          name: string;
          state: string;
          students_count: number;
        }[];
      };
      get_program_managers: {
        Args: never;
        Returns: {
          id: string;
          name: string;
        }[];
      };
      get_programs_for_user: {
        Args: {
          _current_user_id: string;
          _filters: Json;
          _limit?: number;
          _offset?: number;
          _order?: string;
          _order_by?: string;
          _search_term: string;
          _tab: string;
        };
        Returns: {
          devices_count: number;
          id: string;
          institutes_count: number;
          manager_names: string;
          name: string;
          state: string;
          students_count: number;
          total_count: number;
        }[];
      };
      get_query_data: { Args: { p_query_id: string }; Returns: Json };
      get_query_data_v2: {
        Args: { p_query: string; p_secret: string };
        Returns: Json;
      };
      get_query_metadata: { Args: { p_query_id: string }; Returns: Json };
      get_query_metadata_v2: {
        Args: { p_query: string; p_secret: string };
        Returns: Json;
      };
      get_results_by_assignment: {
        Args: { _assignment_id: string };
        Returns: {
          result_data: Database['public']['Tables']['result']['Row'][];
          user_data: Database['public']['Tables']['user']['Row'][];
        }[];
      };
      get_school_activity_stats: {
        Args: { p_school_id: string };
        Returns: Json;
      };
      get_school_filter_options: { Args: never; Returns: Json };
      get_school_filter_options_for_program: {
        Args: { input_program_id: string };
        Returns: Json;
      };
      get_schools_by_filters_with_program_id: {
        Args: { _program_id?: string; filters?: Json };
        Returns: {
          district: string;
          field_coordinators: string[];
          num_students: number;
          num_teachers: number;
          program_managers: string[];
          sch_id: string;
          school_name: string;
        }[];
      };
      get_schools_for_user: {
        Args: { in_page?: number; in_page_size?: number; in_user_id: string };
        Returns: {
          role: string;
          school: Json;
        }[];
      };
      get_schools_with_program_access:
        | {
            Args: {
              _academic_years?: string[];
              _filters?: Json;
              _order_by?: string;
              _order_dir?: string;
              _page?: number;
              _page_size?: number;
              _search?: string;
            };
            Returns: Json;
          }
        | {
            Args: {
              _academic_years?: string[];
              _filters?: Json;
              _include_migrated_counts?: boolean;
              _order_by?: string;
              _order_dir?: string;
              _page?: number;
              _page_size?: number;
              _search?: string;
            };
            Returns: Json;
          };
      get_schools_with_program_access2: {
        Args: {
          _academic_years?: string[];
          _filters?: Json;
          _include_migrated_counts?: boolean;
          _order_by?: string;
          _order_dir?: string;
          _page?: number;
          _page_size?: number;
          _search?: string;
        };
        Returns: Json;
      };
      get_sorted_students: {
        Args: { p_limit: number; p_offset: number; p_school_id: string };
        Returns: Json;
      };
      get_unique_geo_data: { Args: never; Returns: Json };
      get_user_by_email: {
        Args: { p_email: string };
        Returns: {
          age: number | null;
          avatar: string | null;
          created_at: string;
          curriculum_id: string | null;
          email: string | null;
          fcm_token: string | null;
          firebase_id: string | null;
          gender: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          is_tc_accepted: boolean | null;
          is_wa_contact: Database['public']['Enums']['wa_validate'] | null;
          language_id: string | null;
          learning_path: string | null;
          locale_id: string | null;
          music_off: boolean | null;
          name: string | null;
          ops_created_by: string | null;
          phone: string | null;
          reward: string | null;
          sfx_off: boolean | null;
          stars: number | null;
          student_id: string | null;
          tc_agreed_version: number;
          updated_at: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'user';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      get_user_by_phone: {
        Args: { phone_number: string };
        Returns: {
          id: string;
          phone: string;
        }[];
      };
      get_user_by_phonenumber: {
        Args: { p_phone: string };
        Returns: {
          age: number | null;
          avatar: string | null;
          created_at: string;
          curriculum_id: string | null;
          email: string | null;
          fcm_token: string | null;
          firebase_id: string | null;
          gender: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          is_tc_accepted: boolean | null;
          is_wa_contact: Database['public']['Enums']['wa_validate'] | null;
          language_id: string | null;
          learning_path: string | null;
          locale_id: string | null;
          music_off: boolean | null;
          name: string | null;
          ops_created_by: string | null;
          phone: string | null;
          reward: string | null;
          sfx_off: boolean | null;
          stars: number | null;
          student_id: string | null;
          tc_agreed_version: number;
          updated_at: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'user';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      get_users_for_parent_or_self_or_school: {
        Args: { p_uid: string; p_updated_at: string };
        Returns: {
          age: number | null;
          avatar: string | null;
          created_at: string;
          curriculum_id: string | null;
          email: string | null;
          fcm_token: string | null;
          firebase_id: string | null;
          gender: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          is_tc_accepted: boolean | null;
          is_wa_contact: Database['public']['Enums']['wa_validate'] | null;
          language_id: string | null;
          learning_path: string | null;
          locale_id: string | null;
          music_off: boolean | null;
          name: string | null;
          ops_created_by: string | null;
          phone: string | null;
          reward: string | null;
          sfx_off: boolean | null;
          stars: number | null;
          student_id: string | null;
          tc_agreed_version: number;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      getDataByInviteCode: { Args: { invite_code: number }; Returns: Json };
      getDataByInviteCodeNew: { Args: { invite_code: number }; Returns: Json };
      getfiltered_schools: {
        Args: { filters: Json };
        Returns: {
          field_coordinators: string[];
          num_students: number;
          num_teachers: number;
          program_managers: string[];
          sch_id: string;
          school_name: string;
        }[];
      };
      insert_firebase_assignment_trigger: {
        Args: {
          assign_type?: string;
          assigner_firebase_id: string;
          chapter_code: string;
          class_firebase_id: string;
          course_firebase_id: string;
          ends_at?: string;
          firebase_assignment_id: string;
          is_classwise?: boolean;
          lesson_chapter_code: string;
          lesson_id_text: string;
          lesson_subject_code: string;
          school_firebase_id: string;
          source?: string;
          starts_at?: string;
        };
        Returns: string;
      };
      insert_firebase_class_trigger: {
        Args: {
          p_class_name: string;
          p_course_firebase_ids: string[];
          p_firebase_class_id: string;
          p_image: string;
          p_school_firebase_id: string;
          p_status: string;
        };
        Returns: string;
      };
      insert_firebase_classconnection_trigger: {
        Args: {
          firebase_class_id: string;
          firebase_user_id: string;
          p_role: string;
          p_soft_delete?: boolean;
        };
        Returns: string;
      };
      insert_firebase_result_trigger: {
        Args: {
          chapter_code: string;
          correct_moves: number;
          firebase_assignment_id: string;
          firebase_class_id: string;
          firebase_course_id: string;
          firebase_result_id: string;
          firebase_school_id: string;
          firebase_user_id: string;
          lesson_code: string;
          score: number;
          subject_code: string;
          time_spent: number;
          wrong_moves: number;
        };
        Returns: string;
      };
      insert_firebase_school_trigger: {
        Args: {
          p_course_firebase_ids: string[];
          p_firebase_school_id: string;
          p_group1: string;
          p_group2: string;
          p_group3: string;
          p_image: string;
          p_school_name: string;
        };
        Returns: string;
      };
      insert_firebase_schoolconnection_trigger: {
        Args: {
          firebase_school_id: string;
          firebase_user_id: string;
          p_role: string;
          p_soft_delete?: boolean;
        };
        Returns: string;
      };
      insert_firebase_user_trigger: {
        Args: {
          age: string;
          avatar: string;
          email: string;
          fcm_token: string;
          firebase_curriculum_id: string;
          firebase_grade_id: string;
          firebase_id: string;
          firebase_language_id: string;
          gender: string;
          id: string;
          image: string;
          is_tc_accepted: string;
          music_off: string;
          name: string;
          phone: string;
          sfx_off: string;
          student_id: string;
        };
        Returns: string;
      };
      insert_student_firebase_trigger: {
        Args: {
          input_age: string;
          input_avatar: string;
          input_email: string;
          input_fcm_token: string;
          input_firebase_curriculum_id: string;
          input_firebase_grade_id: string;
          input_firebase_id: string;
          input_firebase_language_id: string;
          input_gender: string;
          input_image: string;
          input_is_parent_delete?: boolean;
          input_is_tc_accepted: string;
          input_music_off: string;
          input_name: string;
          input_p_course_firebase_ids: string[];
          input_parent_firebase_id: string;
          input_phone: string;
          input_sfx_off: string;
          input_student_id: string;
          input_supabase_student_id: string;
        };
        Returns: string;
      };
      invoke_common_cron_runner: { Args: never; Returns: undefined };
      invoke_master_checker_edge_function: { Args: never; Returns: undefined };
      is_auto_user: { Args: never; Returns: boolean };
      is_course_in_auto_user_school: {
        Args: { target_course_id: string };
        Returns: boolean;
      };
      is_external_user: { Args: never; Returns: boolean };
      is_program_admin_for_class: {
        Args: { p_class_id: string; p_user_id: string };
        Returns: boolean;
      };
      is_program_admin_for_class_user: {
        Args: { p_class_user_id: string; p_user_id: string };
        Returns: boolean;
      };
      is_program_admin_for_school: {
        Args: { p_school_id: string; p_user_id: string };
        Returns: boolean;
      };
      is_program_admin_for_school_user: {
        Args: { p_school_user_id: string; p_user_id: string };
        Returns: boolean;
      };
      is_program_manager_or_field_coordinator:
        | { Args: never; Returns: boolean }
        | { Args: { p_user_id: string }; Returns: boolean };
      is_special_or_program_user: { Args: never; Returns: boolean };
      is_special_user_privileged: { Args: never; Returns: boolean };
      is_student_already_in_class: {
        Args: { _class_id: string; _user_id: string };
        Returns: boolean;
      };
      is_super_admin_or_operational_director: {
        Args: { p_user_id: string };
        Returns: boolean;
      };
      is_user_in_auto_user_school: {
        Args: { target_user_id: string };
        Returns: boolean;
      };
      isUserExists: {
        Args: { user_email: string; user_phone: string };
        Returns: boolean;
      };
      join_live_quiz: {
        Args: { _assignment_id: string; _student_id: string };
        Returns: string;
      };
      linkStudent: {
        Args: { invite_code: number; student_id: string };
        Returns: boolean;
      };
      new_link_student: {
        Args: { invite_code: number; student_id: string };
        Returns: {
          class_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          role: Database['public']['Enums']['role'];
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'class_user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      parent_wa_get_group_details: {
        Args: { p_group_id: string };
        Returns: Json;
      };
      read_group_assignment_queue_v2: {
        Args: { qty: number; queue_name: string; vt: number };
        Returns: {
          enqueued_at: string;
          message: Json;
          msg_id: number;
          read_ct: number;
          visible_at: string;
        }[];
      };
      read_group_notification_queue: {
        Args: { queue_name: string; vt: number };
        Returns: {
          enqueued_at: string;
          message: Json;
          msg_id: number;
          read_ct: number;
          visible_at: string;
        }[];
      };
      read_queue_generic: {
        Args: { queue_name: string; read_limit?: number; vt_seconds?: number };
        Returns: {
          enqueued_at: string;
          message: Json;
          msg_id: number;
          read_ct: number;
        }[];
      };
      reading_queue: {
        Args: { qty: number; queue_name: string; vt: number };
        Returns: {
          enqueued_at: string;
          message: Json;
          msg_id: number;
          read_ct: number;
          visible_at: string;
        }[];
      };
      research_get_programs_for_user: {
        Args: {
          _current_user_id: string;
          _filters: Json;
          _limit?: number;
          _offset?: number;
          _order?: string;
          _order_by?: string;
          _search_term: string;
          _tab: string;
        };
        Returns: {
          devices_count: number;
          id: string;
          institutes_count: number;
          manager_names: string;
          name: string;
          state: string;
          students_count: number;
          total_count: number;
        }[];
      };
      resend_otp: { Args: { phone_number: string }; Returns: Json };
      run_both_notifications: { Args: never; Returns: undefined };
      search_schools: {
        Args: {
          p_block?: string;
          p_cluster?: string;
          p_country?: string;
          p_district?: string;
          p_page_limit?: number;
          p_page_offset?: number;
          p_search_text?: string;
          p_state?: string;
        };
        Returns: {
          schools: Json;
          total_count: number;
        }[];
      };
      search_students_in_school: {
        Args: {
          p_limit: number;
          p_page: number;
          p_school_id: string;
          p_search_term: string;
        };
        Returns: {
          class_id: string;
          class_name: string;
          id: string;
          name: string;
          parent_id: string;
          parent_name: string;
          phone: string;
          student_id: string;
        }[];
      };
      search_teachers_in_school: {
        Args: {
          p_limit: number;
          p_page: number;
          p_school_id: string;
          p_search_term: string;
        };
        Returns: {
          class_id: string;
          class_name: string;
          email: string;
          id: string;
          name: string;
          parent_id: string;
          parent_name: string;
          phone: string;
        }[];
      };
      send_otp_request: { Args: { input_data: Json }; Returns: Json };
      send_parent_whatsapp_msg91_invites: {
        Args: {
          p_batch_size?: number;
          p_invite_rows: Json;
          p_language_code: string;
        };
        Returns: Json;
      };
      send_parent_whatsapp_template_message: {
        Args: {
          p_media_id?: string;
          p_media_type?: string;
          p_message_type?: string;
          p_template_lang: string;
          p_template_name: string;
          p_to: string;
        };
        Returns: Json;
      };
      set_confirmation: {
        Args: { code: string; phone_number: string };
        Returns: string;
      };
      sql_get_assignment_cart: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lessons: string | null;
          source: Database['public']['Enums']['assignment_source'] | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'assignment_cart';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_assignment_users: {
        Args: { p_updated_at: string };
        Returns: {
          assignment_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'assignment_user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_assignments: {
        Args: { p_updated_at: string };
        Returns: {
          batch_id: string | null;
          chapter_id: string | null;
          class_id: string;
          course_id: string | null;
          created_at: string;
          created_by: string | null;
          ends_at: string | null;
          firebase_id: string | null;
          id: string;
          is_class_wise: boolean;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lesson_id: string;
          school_id: string;
          set_number: number | null;
          source: string | null;
          starts_at: string;
          type: string | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'assignment';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_badge: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string | null;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'badge';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_chapter: {
        Args: { p_updated_at?: string };
        Returns: {
          course_id: string | null;
          created_at: string;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string | null;
          sort_index: number | null;
          sub_topics: string | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'chapter';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_chapter_lesson: {
        Args: { p_updated_at?: string };
        Returns: {
          chapter_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          language_id: string | null;
          lesson_id: string;
          locale_id: string | null;
          sort_index: number | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'chapter_lesson';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_class: {
        Args: { p_updated_at: string };
        Returns: {
          academic_year: string | null;
          created_at: string;
          firebase_id: string | null;
          grade_id: string | null;
          group_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          migrated_count: number | null;
          name: string;
          ops_created_by: string | null;
          school_id: string;
          standard: string | null;
          status: string | null;
          updated_at: string | null;
          whatsapp_invite_link: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'class';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_class_course: {
        Args: { p_updated_at: string };
        Returns: {
          class_id: string;
          course_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'class_course';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_class_invite_codes: {
        Args: { p_updated_at: string };
        Returns: {
          class_id: string;
          code: number;
          created_at: string;
          expires_at: string;
          id: string;
          is_class_code: boolean | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'class_invite_code';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_class_user: {
        Args: { p_updated_at?: string };
        Returns: {
          class_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          role: Database['public']['Enums']['role'];
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'class_user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_course: {
        Args: { p_updated_at?: string };
        Returns: {
          code: string | null;
          color: string | null;
          created_at: string;
          curriculum_id: string | null;
          description: string | null;
          firebase_id: string | null;
          framework_id: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          subject_id: string | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'course';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_curriculum: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string;
          description: string | null;
          firebase_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'curriculum';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_favorite_lessons: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lesson_id: string;
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'favorite_lesson';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_grade: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string;
          description: string | null;
          firebase_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          test: string | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'grade';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_language: {
        Args: { p_updated_at?: string };
        Returns: {
          code: string | null;
          created_at: string;
          description: string | null;
          firebase_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'language';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_lessons: {
        Args: { p_updated_at?: string };
        Returns: {
          cocos_chapter_code: string | null;
          cocos_lesson_id: string | null;
          cocos_subject_code: string | null;
          color: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          language_id: string | null;
          lido_lesson_id: string | null;
          metadata: string | null;
          name: string | null;
          outcome: string | null;
          plugin_type: string | null;
          status: string | null;
          subject_id: string | null;
          target_age_from: number | null;
          target_age_to: number | null;
          updated_at: string | null;
          version: number | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'lesson';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_live_quiz_rooms: {
        Args: { p_updated_at?: string };
        Returns: {
          assignment_id: string;
          class_id: string;
          course_id: string;
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          lesson_id: string;
          participants: string[] | null;
          results: Json | null;
          school_id: string;
          starts_at: string;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'live_quiz_room';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_ops_requests: {
        Args: { p_updated_at?: string };
        Returns: {
          class_id: string | null;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          rejected_reason_description: string | null;
          rejected_reason_type: string | null;
          request_ends_at: string | null;
          request_id: string | null;
          request_status:
            | Database['public']['Enums']['ops_request_status']
            | null;
          request_type: Database['public']['Enums']['ops_request_type'] | null;
          requested_by: string | null;
          requested_to: string | null;
          responded_by: string | null;
          school_id: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'ops_requests';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_parent_users: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          parent_id: string;
          student_id: string;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'parent_user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_results: {
        Args: { p_updated_at: string };
        Returns: {
          activities_scores: string | null;
          assignment_id: string | null;
          chapter_id: string | null;
          class_id: string | null;
          competency_ability: number | null;
          competency_id: string | null;
          correct_moves: number | null;
          course_id: string | null;
          created_at: string;
          domain_ability: number | null;
          domain_id: string | null;
          firebase_id: string | null;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          lesson_id: string | null;
          outcome_ability: number | null;
          outcome_id: string | null;
          source: Database['public']['Enums']['source'] | null;
          school_id: string | null;
          score: number | null;
          skill_ability: number | null;
          skill_id: string | null;
          status: Database['public']['Enums']['result_status'] | null;
          student_id: string;
          subject_ability: number | null;
          subject_id: string | null;
          time_spent: number | null;
          updated_at: string | null;
          user_id: string | null;
          wrong_moves: number | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'result';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_reward: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          monthly: string | null;
          updated_at: string | null;
          weekly: string | null;
          weeklySticker: string | null;
          year: number;
        }[];
        SetofOptions: {
          from: '*';
          to: 'reward';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_school_courses: {
        Args: { p_updated_at: string };
        Returns: {
          course_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          school_id: string;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'school_course';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_school_user: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          ops_created_by: string | null;
          role: Database['public']['Enums']['role'];
          school_id: string;
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'school_user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_schools: {
        Args: { p_updated_at: string };
        Returns: {
          academic_year: string | null;
          address: string | null;
          country: string | null;
          created_at: string;
          firebase_id: string | null;
          group1: string | null;
          group2: string | null;
          group3: string | null;
          group4: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          key_contacts: string | null;
          language: string | null;
          location_link: string | null;
          model: Database['public']['Enums']['program_model'] | null;
          name: string;
          ops_created_by: string | null;
          program_id: string | null;
          status: Database['public']['Enums']['status'] | null;
          student_login_type: Database['public']['Enums']['login_type'] | null;
          udise: string | null;
          updated_at: string | null;
          whatsapp_bot_number: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'school';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_sticker: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'sticker';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_subject: {
        Args: { p_updated_at?: string };
        Returns: {
          created_at: string;
          description: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          name: string;
          sort_index: number | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'subject';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_user_badges: {
        Args: { p_updated_at: string };
        Returns: {
          badge_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_seen: boolean | null;
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'user_badge';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_user_bonus: {
        Args: { p_updated_at: string };
        Returns: {
          bonus_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_seen: boolean | null;
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'user_bonus';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_user_courses: {
        Args: { p_updated_at: string };
        Returns: {
          course_id: string;
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'user_course';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_user_stickers: {
        Args: { p_updated_at: string };
        Returns: {
          created_at: string;
          id: string;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_seen: boolean | null;
          sticker_id: string;
          updated_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'user_sticker';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_users: {
        Args: { p_updated_at: string };
        Returns: {
          age: number | null;
          avatar: string | null;
          created_at: string;
          curriculum_id: string | null;
          email: string | null;
          fcm_token: string | null;
          firebase_id: string | null;
          gender: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          is_tc_accepted: boolean | null;
          is_wa_contact: Database['public']['Enums']['wa_validate'] | null;
          language_id: string | null;
          learning_path: string | null;
          locale_id: string | null;
          music_off: boolean | null;
          name: string | null;
          ops_created_by: string | null;
          phone: string | null;
          reward: string | null;
          sfx_off: boolean | null;
          stars: number | null;
          student_id: string | null;
          tc_agreed_version: number;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_get_users_test: {
        Args: { p_updated_at: string };
        Returns: {
          age: number | null;
          avatar: string | null;
          created_at: string;
          curriculum_id: string | null;
          email: string | null;
          fcm_token: string | null;
          firebase_id: string | null;
          gender: string | null;
          grade_id: string | null;
          id: string;
          image: string | null;
          is_deleted: boolean | null;
          is_firebase: boolean | null;
          is_ops: boolean | null;
          is_tc_accepted: boolean | null;
          is_wa_contact: Database['public']['Enums']['wa_validate'] | null;
          language_id: string | null;
          learning_path: string | null;
          locale_id: string | null;
          music_off: boolean | null;
          name: string | null;
          ops_created_by: string | null;
          phone: string | null;
          reward: string | null;
          sfx_off: boolean | null;
          stars: number | null;
          student_id: string | null;
          tc_agreed_version: number;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'user';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sql_sync_all: {
        Args: {
          p_is_first_time?: boolean;
          p_tables?: string[];
          p_updated_at?: Json;
        };
        Returns: Json;
      };
      sql_sync_all_2: {
        Args: { p_tables?: string[]; p_updated_at?: Json };
        Returns: Json;
      };
      sql_sync_all_reserarc: {
        Args: {
          p_is_first_time?: boolean;
          p_tables?: string[];
          p_updated_at?: Json;
        };
        Returns: Json;
      };
      sql_sync_all2: {
        Args: {
          p_is_first_time?: boolean;
          p_tables?: string[];
          p_updated_at?: Json;
        };
        Returns: Json;
      };
      get_campaign_assignments: {
        Args: {
          p_campaign_id: string;
          p_grade_ids?: string[] | null;
          p_subject_ids?: string[] | null;
          p_page?: number;
          p_page_size?: number;
        };
        Returns: {
          assignment_id: string;
          assignment_date: string;
          grade_id: string;
          grade_name: string;
          subject_id: string;
          subject_name: string;
          lesson_id: string;
          lesson_name: string;
          unique_subjects: {
            subject_id: string;
            subject_name: string;
          }[];
          total_count: number;
        }[];
      };
      get_campaign_assignments_report: {
        Args: {
          p_campaign_id: string;
          p_total_students?: number | null;
        };
        Returns: {
          rows: {
            completionPercent: number;
            lessonsAssigned: number;
            subjectId: string;
            subjectName: string;
          }[];
          summary: {
            activeStudents: number;
            assignedStudents: number;
            averageAssignmentsCompletion: number;
            totalAssignments: number;
          };
        };
      };
      update_class_firebase_trigger: {
        Args: {
          p_course_firebase_ids: string[];
          p_firebase_class_id: string;
          p_name: string;
          p_status: string;
        };
        Returns: undefined;
      };
      update_live_quiz: {
        Args: {
          question_id: string;
          room_id: string;
          score: number;
          student_id: string;
          time_spent: number;
        };
        Returns: undefined;
      };
      update_queue_visibility_time: {
        Args: { interval_days?: number; msg_id: number; queue_name: string };
        Returns: undefined;
      };
      update_school_firebase_trigger: {
        Args: {
          p_course_firebase_ids: string[];
          p_firebase_school_id: string;
          p_group1: string;
          p_group2: string;
          p_group3: string;
          p_image: string;
          p_name: string;
        };
        Returns: undefined;
      };
      update_student_firebase_trigger: {
        Args: {
          input_age: string;
          input_avatar: string;
          input_course_firebase_ids: string[];
          input_curriculum_id: string;
          input_gender: string;
          input_grade_id: string;
          input_image: string;
          input_language_id: string;
          input_name: string;
          input_new_badge_id: string;
          input_new_bonus_id: string;
          input_new_sticker_id: string;
          input_user_id: string;
        };
        Returns: string;
      };
      upload_parent_whatsapp_media: {
        Args: { p_file_b64: string; p_filename: string; p_mime_type?: string };
        Returns: Json;
      };
      user_exists: { Args: { user_id: string }; Returns: boolean };
      validate_class_existence_rpc: {
        Args: {
          input_class_name: string;
          input_school_id: string;
          input_student_name?: string;
        };
        Returns: Json;
      };
      validate_program_name: {
        Args: { input_program_name: string };
        Returns: Json;
      };
      validate_school_data_rpc: {
        Args: { input_school_id: string; input_school_name: string };
        Returns: Json;
      };
      validate_school_udise_code: {
        Args: { input_school_udise_code: string };
        Returns: Json;
      };
      validate_user_contacts_rpc: {
        Args: {
          field_coordinator_contact?: string;
          program_manager_contact: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      assignment_source: 'manual' | 'recommended' | 'qr_code' | 'chatbot';
      campaign_status: 'active' | 'inactive';
      campaign_reward_status: 'won' | 'missed' | 'in_progress';
      fc_call_result: 'call_picked' | 'call_later' | 'call_not_reachable';
      fc_contact_method: 'call' | 'in_person';
      fc_engagement_target:
        | 'student'
        | 'teacher'
        | 'principal'
        | 'parent'
        | 'school'
        | 'class';
      fc_questions_status: 'active' | 'in_active';
      fc_support_level:
        | 'need_help'
        | 'still_learning'
        | 'doing_good'
        | 'not_tracked'
        | 'not_assigning'
        | 'once_to_two'
        | 'three_to_four'
        | 'four_plus';
      login_type: 'student_id' | 'parent_phone_number';
      ops_request_status:
        | 'requested'
        | 'rejected'
        | 'approved'
        | 'merged'
        | 'flagged';
      ops_request_type: 'student' | 'teacher' | 'principal' | 'school';
      program_model: 'hybrid' | 'at_home' | 'at_school';
      program_type: 'government' | 'private' | 'learning_centers';
      source:
        | 'initial_assessment'
        | 'learning_pathway_home_no_pal'
        | 'learning_pathway_home_pal'
        | 'learning_pathway_homework'
        | 'live_quiz_room'
        | 'no_learning_pathway_homework'
        | 'subject_page'
        | 'teacher_mode';
      result_status:
        | 'user_exit'
        | 'system_exit'
        | 'completed'
        | 'assessment_terminated';
      rive_type: 'idle' | 'normal' | 'celebrating';
      notification_target_type: 'all' | 'inactive_7days' | 'active_7days';
      role:
        | 'coordinator'
        | 'principal'
        | 'sponsor'
        | 'teacher'
        | 'parent'
        | 'student'
        | 'autouser'
        | 'program_manager'
        | 'operational_director'
        | 'field_coordinator'
        | 'super_admin'
        | 'external_user';
      school_visit_type:
        | 'teacher_training_meeting'
        | 'parents_teacher_meeting'
        | 'regular_visit'
        | 'community_visit'
        | 'work_from_home';
      special_roles:
        | 'super_admin'
        | 'operational_director'
        | 'program_manager'
        | 'field_coordinator'
        | 'external_user';
      status: 'active' | 'rejected' | 'requested' | 'migrated' | 'in_active';
      student_connectivity_type:
        | 'keypad_phone'
        | 'no_phone'
        | 'parents_outside'
        | 'jio_phone'
        | 'otp_not_coming'
        | 'classcode_incorrect'
        | 'phone_not_working'
        | 'blank_screen_issue'
        | 'app_uninstalled'
        | 'no_recharge'
        | 'no_internet_recharge'
        | 'dropout';
      student_performance_metric:
        | 'grey_band'
        | 'red_band'
        | 'green_band'
        | 'yellow_band';
      target_type: 'number_of_lessons' | 'percentage_completion';
      wa_validate: 'yes' | 'no';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  pgmq_public: {
    Enums: {},
  },
  public: {
    Enums: {
      assignment_source: ['manual', 'recommended', 'qr_code', 'chatbot'],
      campaign_status: ['active', 'inactive'],
      campaign_reward_status: ['won', 'missed', 'in_progress'],
      fc_call_result: ['call_picked', 'call_later', 'call_not_reachable'],
      fc_contact_method: ['call', 'in_person'],
      fc_engagement_target: [
        'student',
        'teacher',
        'principal',
        'parent',
        'school',
        'class',
      ],
      fc_questions_status: ['active', 'in_active'],
      fc_support_level: [
        'need_help',
        'still_learning',
        'doing_good',
        'not_tracked',
        'not_assigning',
        'once_to_two',
        'three_to_four',
        'four_plus',
      ],
      login_type: ['student_id', 'parent_phone_number'],
      ops_request_status: [
        'requested',
        'rejected',
        'approved',
        'flagged',
        'merged',
      ],
      ops_request_type: ['student', 'teacher', 'principal', 'school'],
      program_model: ['hybrid', 'at_home', 'at_school'],
      program_type: ['government', 'private', 'learning_centers'],
      source: [
        'initial_assessment',
        'learning_pathway_home_no_pal',
        'learning_pathway_home_pal',
        'learning_pathway_homework',
        'live_quiz_room',
        'no_learning_pathway_homework',
        'subject_page',
        'teacher_mode',
      ],
      result_status: [
        'user_exit',
        'system_exit',
        'completed',
        'assessment_terminated',
      ],
      rive_type: ['idle', 'normal', 'celebrating'],
      role: [
        'coordinator',
        'principal',
        'sponsor',
        'teacher',
        'parent',
        'student',
        'autouser',
        'program_manager',
        'operational_director',
        'field_coordinator',
        'super_admin',
        'external_user',
      ],
      school_visit_type: [
        'teacher_training_meeting',
        'parents_teacher_meeting',
        'regular_visit',
        'community_visit',
        'work_from_home',
      ],
      special_roles: [
        'super_admin',
        'operational_director',
        'program_manager',
        'field_coordinator',
        'external_user',
      ],
      status: ['active', 'rejected', 'requested', 'migrated', 'in_active'],
      student_performance_metric: [
        'grey_band',
        'red_band',
        'green_band',
        'yellow_band',
      ],
      target_type: ['number_of_lessons', 'percentage_completion'],
      notification_target_type: ['all', 'inactive_7days', 'active_7days'],
      wa_validate: ['yes', 'no'],
    },
  },
} as const;
