export interface ApiConfiguration {
  id: string;
  configuration_id: number;
  centre_id: string;
  sync_mode: 'Manual' | 'Automatic';
  redo_test_enabled: boolean;
  auto_close: boolean;
  auto_close_time?: string | null;
  payment_mandatory: boolean;
  working_hours_start?: string | null;
  working_hours_end?: string | null;
  status: string;
  created_at: string;
  updated_at?: string;
  centre?: { id: string; name: string; code: string };
}

export interface UpsertConfigurationPayload {
  centre_id: string;
  sync_mode?: 'Manual' | 'Automatic';
  redo_test_enabled?: boolean;
  auto_close?: boolean;
  auto_close_time?: string;
  payment_mandatory?: boolean;
  working_hours_start?: string;
  working_hours_end?: string;
}

export interface ConfigurationFormState {
  sync_mode: 'Manual' | 'Automatic';
  redo_test_enabled: boolean;
  auto_close: boolean;
  auto_close_time: string;
  payment_mandatory: boolean;
  working_hours_start: string;
  working_hours_end: string;
}

export const emptyConfigurationForm = (): ConfigurationFormState => ({
  sync_mode: 'Manual',
  redo_test_enabled: true,
  auto_close: false,
  auto_close_time: '',
  payment_mandatory: true,
  working_hours_start: '',
  working_hours_end: '',
});
