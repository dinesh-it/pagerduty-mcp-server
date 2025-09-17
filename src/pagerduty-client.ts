import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  PagerDutyService,
  PagerDutyIncident,
  PagerDutyOnCall,
  PagerDutySchedule,
  CreateIncidentRequest,
  UpdateIncidentRequest,
  PagerDutyApiResponse,
  PagerDutyApiError
} from './types.js';

export class PagerDutyClient {
  private client: AxiosInstance;
  private apiUrl: string;

  constructor(apiToken: string, apiUrl: string = 'https://api.pagerduty.com') {
    this.apiUrl = apiUrl;
    this.client = axios.create({
      baseURL: this.apiUrl,
      headers: {
        'Authorization': `Token token=${apiToken}`,
        'Accept': 'application/vnd.pagerduty+json;version=2',
        'Content-Type': 'application/json',
      },
    });
  }

  private async handleRequest<T>(requestFn: () => Promise<any>): Promise<T> {
    try {
      const response = await requestFn();
      return response.data;
    } catch (error) {
      if (error instanceof AxiosError) {
        const pdError: PagerDutyApiError = {
          error: {
            message: error.response?.data?.error?.message || error.message,
            code: error.response?.status || 500,
            errors: error.response?.data?.error?.errors || []
          }
        };
        throw new Error(`PagerDuty API Error: ${pdError.error.message} (${pdError.error.code})`);
      }
      throw error;
    }
  }

  async listServices(limit: number = 25, offset: number = 0, query?: string): Promise<PagerDutyApiResponse<PagerDutyService>> {
    return this.handleRequest(() =>
      this.client.get('/services', {
        params: {
          limit,
          offset,
          query,
          include: ['teams', 'escalation_policies']
        }
      })
    );
  }

  async listIncidents(options: {
    limit?: number;
    offset?: number;
    statuses?: string[];
    service_ids?: string[];
    user_ids?: string[];
    priority_ids?: string[];
    urgencies?: string[];
    sort_by?: 'incident_number' | 'created_at' | 'updated_at';
    since?: string;
    until?: string;
  } = {}): Promise<PagerDutyApiResponse<PagerDutyIncident>> {
    const params: any = {
      limit: options.limit || 25,
      offset: options.offset || 0,
      include: ['services', 'assignments', 'first_trigger_log_entries', 'priorities']
    };

    if (options.statuses?.length) params['statuses[]'] = options.statuses;
    if (options.service_ids?.length) params['service_ids[]'] = options.service_ids;
    if (options.user_ids?.length) params['user_ids[]'] = options.user_ids;
    if (options.priority_ids?.length) params['priority_ids[]'] = options.priority_ids;
    if (options.urgencies?.length) params['urgencies[]'] = options.urgencies;
    if (options.sort_by) params.sort_by = options.sort_by;
    if (options.since) params.since = options.since;
    if (options.until) params.until = options.until;

    return this.handleRequest(() =>
      this.client.get('/incidents', { params })
    );
  }

  async createIncident(incident: CreateIncidentRequest, from: string): Promise<{ incident: PagerDutyIncident }> {
    return this.handleRequest(() =>
      this.client.post('/incidents',
        { incident },
        { headers: { 'From': from } }
      )
    );
  }

  async updateIncident(incidentId: string, incident: UpdateIncidentRequest, from: string): Promise<{ incident: PagerDutyIncident }> {
    return this.handleRequest(() =>
      this.client.put(`/incidents/${incidentId}`,
        { incident },
        { headers: { 'From': from } }
      )
    );
  }

  async getIncident(incidentId: string): Promise<{ incident: PagerDutyIncident }> {
    return this.handleRequest(() =>
      this.client.get(`/incidents/${incidentId}`, {
        params: {
          include: ['services', 'assignments', 'first_trigger_log_entries', 'priorities']
        }
      })
    );
  }

  async listOnCalls(options: {
    schedule_ids?: string[];
    user_ids?: string[];
    escalation_policy_ids?: string[];
    since?: string;
    until?: string;
  } = {}): Promise<PagerDutyApiResponse<PagerDutyOnCall>> {
    const params: any = {
      include: ['users', 'schedules', 'escalation_policies']
    };

    if (options.schedule_ids?.length) params['schedule_ids[]'] = options.schedule_ids;
    if (options.user_ids?.length) params['user_ids[]'] = options.user_ids;
    if (options.escalation_policy_ids?.length) params['escalation_policy_ids[]'] = options.escalation_policy_ids;
    if (options.since) params.since = options.since;
    if (options.until) params.until = options.until;

    return this.handleRequest(() =>
      this.client.get('/oncalls', { params })
    );
  }

  async listSchedules(limit: number = 25, offset: number = 0, query?: string): Promise<PagerDutyApiResponse<PagerDutySchedule>> {
    return this.handleRequest(() =>
      this.client.get('/schedules', {
        params: {
          limit,
          offset,
          query,
          include: ['escalation_policies', 'users']
        }
      })
    );
  }

  async addResponders(incidentId: string, responderRequests: Array<{
    requester_id: string;
    message: string;
    responder_request_targets: Array<{
      responder_request_target: {
        id: string;
        type: 'user_reference' | 'escalation_policy_reference';
      };
    }>;
  }>, from: string): Promise<any> {
    return this.handleRequest(() =>
      this.client.post(`/incidents/${incidentId}/responder_requests`,
        { responder_requests: responderRequests },
        { headers: { 'From': from } }
      )
    );
  }
}