export interface PagerDutyService {
  id: string;
  type: string;
  summary: string;
  self: string;
  html_url: string;
  name: string;
  description: string;
  auto_resolve_timeout: number | null;
  acknowledgement_timeout: number | null;
  created_at: string;
  status: 'active' | 'warning' | 'critical' | 'maintenance' | 'disabled';
  escalation_policy: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  };
  teams: Array<{
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  }>;
}

export interface PagerDutyIncident {
  id: string;
  type: string;
  summary: string;
  self: string;
  html_url: string;
  incident_number: number;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
  status: 'triggered' | 'acknowledged' | 'resolved';
  incident_key: string;
  priority: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
    name: string;
    description: string;
  } | null;
  service: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  };
  assignments: Array<{
    at: string;
    assignee: {
      id: string;
      type: string;
      summary: string;
      self: string;
      html_url: string;
    };
  }>;
  last_status_change_at: string;
  first_trigger_log_entry: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  };
  escalation_policy: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  };
}

export interface PagerDutyUser {
  id: string;
  type: string;
  summary: string;
  self: string;
  html_url: string;
  name: string;
  email: string;
}

export interface PagerDutyOnCall {
  escalation_policy: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  };
  escalation_level: number;
  schedule: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  } | null;
  user: {
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  };
  start: string;
  end: string;
}

export interface PagerDutySchedule {
  id: string;
  type: string;
  summary: string;
  self: string;
  html_url: string;
  name: string;
  description: string;
  time_zone: string;
  escalation_policies: Array<{
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  }>;
  users: Array<{
    id: string;
    type: string;
    summary: string;
    self: string;
    html_url: string;
  }>;
}

export interface CreateIncidentRequest {
  type: 'incident';
  title: string;
  service: {
    id: string;
    type: 'service_reference';
  };
  priority?: {
    id: string;
    type: 'priority_reference';
  };
  urgency?: 'high' | 'low';
  incident_key?: string;
  body?: {
    type: 'incident_body';
    details: string;
  };
}

export interface UpdateIncidentRequest {
  type: 'incident';
  status?: 'acknowledged' | 'resolved';
  priority?: {
    id: string;
    type: 'priority_reference';
  };
  assignments?: Array<{
    assignee: {
      id: string;
      type: 'user_reference';
    };
  }>;
  escalation_policy?: {
    id: string;
    type: 'escalation_policy_reference';
  };
}

export interface PagerDutyApiResponse<T> {
  [key: string]: T[] | number | boolean | null;
  limit: number;
  offset: number;
  total: number | null;
  more: boolean;
}

export interface PagerDutyApiError {
  error: {
    message: string;
    code: number;
    errors?: string[];
  };
}