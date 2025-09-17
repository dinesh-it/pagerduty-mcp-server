#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ErrorCode,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { PagerDutyClient } from './pagerduty-client.js';
import { loadConfig } from './config.js';

class PagerDutyMCPServer {
  private server: Server;
  private pagerdutyClient: PagerDutyClient;

  constructor() {
    const config = loadConfig();

    this.server = new Server(
      {
        name: 'pagerduty-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.pagerdutyClient = new PagerDutyClient(
      config.pagerdutyApiToken,
      config.pagerdutyApiUrl
    );

    this.setupToolHandlers();
    this.setupErrorHandling();
  }

  private setupErrorHandling(): void {
    this.server.onerror = (error) => {
      // Error handling - don't write to stderr as it interferes with JSON-RPC
    };

    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  private setupToolHandlers(): void {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'list_services',
            description: 'List PagerDuty services with optional filtering',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Maximum number of services to return (default: 25)',
                  minimum: 1,
                  maximum: 100,
                },
                offset: {
                  type: 'number',
                  description: 'Number of services to skip (default: 0)',
                  minimum: 0,
                },
                query: {
                  type: 'string',
                  description: 'Filter services by name or description',
                },
              },
            },
          },
          {
            name: 'list_incidents',
            description: 'List PagerDuty incidents with filtering options',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Maximum number of incidents to return (default: 25)',
                  minimum: 1,
                  maximum: 100,
                },
                offset: {
                  type: 'number',
                  description: 'Number of incidents to skip (default: 0)',
                  minimum: 0,
                },
                statuses: {
                  type: 'array',
                  items: {
                    type: 'string',
                    enum: ['triggered', 'acknowledged', 'resolved'],
                  },
                  description: 'Filter by incident status',
                },
                service_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Filter by service IDs',
                },
                user_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Filter by assigned user IDs',
                },
                priority_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Filter by priority IDs',
                },
                urgencies: {
                  type: 'array',
                  items: {
                    type: 'string',
                    enum: ['high', 'low'],
                  },
                  description: 'Filter by urgency',
                },
                sort_by: {
                  type: 'string',
                  enum: ['incident_number', 'created_at', 'updated_at'],
                  description: 'Sort incidents by field',
                },
                since: {
                  type: 'string',
                  description: 'Show incidents created after this ISO 8601 date',
                },
                until: {
                  type: 'string',
                  description: 'Show incidents created before this ISO 8601 date',
                },
              },
            },
          },
          {
            name: 'create_incident',
            description: 'Create a new PagerDuty incident',
            inputSchema: {
              type: 'object',
              properties: {
                title: {
                  type: 'string',
                  description: 'Incident title',
                },
                service_id: {
                  type: 'string',
                  description: 'ID of the service to create incident for',
                },
                priority_id: {
                  type: 'string',
                  description: 'Priority ID (optional)',
                },
                urgency: {
                  type: 'string',
                  enum: ['high', 'low'],
                  description: 'Incident urgency (optional)',
                },
                incident_key: {
                  type: 'string',
                  description: 'Unique incident key for deduplication (optional)',
                },
                details: {
                  type: 'string',
                  description: 'Incident body/details (optional)',
                },
                from: {
                  type: 'string',
                  description: 'Email of the user creating the incident',
                },
              },
              required: ['title', 'service_id', 'from'],
            },
          },
          {
            name: 'update_incident',
            description: 'Update an existing PagerDuty incident (close, acknowledge, change priority, etc.)',
            inputSchema: {
              type: 'object',
              properties: {
                incident_id: {
                  type: 'string',
                  description: 'ID of the incident to update',
                },
                status: {
                  type: 'string',
                  enum: ['acknowledged', 'resolved'],
                  description: 'New status for the incident',
                },
                priority_id: {
                  type: 'string',
                  description: 'New priority ID',
                },
                assignee_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'User IDs to assign to the incident',
                },
                escalation_policy_id: {
                  type: 'string',
                  description: 'New escalation policy ID',
                },
                from: {
                  type: 'string',
                  description: 'Email of the user making the update',
                },
              },
              required: ['incident_id', 'from'],
            },
          },
          {
            name: 'list_oncalls',
            description: 'List current on-call schedules and users',
            inputSchema: {
              type: 'object',
              properties: {
                schedule_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Filter by schedule IDs',
                },
                user_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Filter by user IDs',
                },
                escalation_policy_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Filter by escalation policy IDs',
                },
                since: {
                  type: 'string',
                  description: 'Show on-calls since this ISO 8601 date',
                },
                until: {
                  type: 'string',
                  description: 'Show on-calls until this ISO 8601 date',
                },
              },
            },
          },
          {
            name: 'list_schedules',
            description: 'List PagerDuty schedules',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Maximum number of schedules to return (default: 25)',
                  minimum: 1,
                  maximum: 100,
                },
                offset: {
                  type: 'number',
                  description: 'Number of schedules to skip (default: 0)',
                  minimum: 0,
                },
                query: {
                  type: 'string',
                  description: 'Filter schedules by name',
                },
              },
            },
          },
          {
            name: 'add_responders',
            description: 'Add responders to an existing incident',
            inputSchema: {
              type: 'object',
              properties: {
                incident_id: {
                  type: 'string',
                  description: 'ID of the incident to add responders to',
                },
                message: {
                  type: 'string',
                  description: 'Message to send to responders',
                },
                responder_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'User IDs to add as responders',
                },
                escalation_policy_ids: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Escalation policy IDs to add as responders',
                },
                from: {
                  type: 'string',
                  description: 'Email of the user adding responders',
                },
                requester_id: {
                  type: 'string',
                  description: 'ID of the user requesting responders',
                },
              },
              required: ['incident_id', 'message', 'from', 'requester_id'],
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'list_services':
            return await this.handleListServices(args);
          case 'list_incidents':
            return await this.handleListIncidents(args);
          case 'create_incident':
            return await this.handleCreateIncident(args);
          case 'update_incident':
            return await this.handleUpdateIncident(args);
          case 'list_oncalls':
            return await this.handleListOnCalls(args);
          case 'list_schedules':
            return await this.handleListSchedules(args);
          case 'add_responders':
            return await this.handleAddResponders(args);
          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }
        throw new McpError(
          ErrorCode.InternalError,
          `Error executing ${name}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    });
  }

  private async handleListServices(args: any) {
    const { limit = 25, offset = 0, query } = args;
    const response = await this.pagerdutyClient.listServices(limit, offset, query);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            services: response.services || [],
            pagination: {
              limit: response.limit,
              offset: response.offset,
              total: response.total,
              more: response.more,
            },
          }, null, 2),
        },
      ],
    };
  }

  private async handleListIncidents(args: any) {
    const response = await this.pagerdutyClient.listIncidents(args);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            incidents: response.incidents || [],
            pagination: {
              limit: response.limit,
              offset: response.offset,
              total: response.total,
              more: response.more,
            },
          }, null, 2),
        },
      ],
    };
  }

  private async handleCreateIncident(args: any) {
    const { title, service_id, priority_id, urgency, incident_key, details, from } = args;

    const incident: any = {
      type: 'incident',
      title,
      service: {
        id: service_id,
        type: 'service_reference',
      },
    };

    if (priority_id) {
      incident.priority = {
        id: priority_id,
        type: 'priority_reference',
      };
    }

    if (urgency) {
      incident.urgency = urgency;
    }

    if (incident_key) {
      incident.incident_key = incident_key;
    }

    if (details) {
      incident.body = {
        type: 'incident_body',
        details,
      };
    }

    const response = await this.pagerdutyClient.createIncident(incident, from);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(response, null, 2),
        },
      ],
    };
  }

  private async handleUpdateIncident(args: any) {
    const { incident_id, status, priority_id, assignee_ids, escalation_policy_id, from } = args;

    const update: any = {
      type: 'incident',
    };

    if (status) {
      update.status = status;
    }

    if (priority_id) {
      update.priority = {
        id: priority_id,
        type: 'priority_reference',
      };
    }

    if (assignee_ids && assignee_ids.length > 0) {
      update.assignments = assignee_ids.map((id: string) => ({
        assignee: {
          id,
          type: 'user_reference',
        },
      }));
    }

    if (escalation_policy_id) {
      update.escalation_policy = {
        id: escalation_policy_id,
        type: 'escalation_policy_reference',
      };
    }

    const response = await this.pagerdutyClient.updateIncident(incident_id, update, from);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(response, null, 2),
        },
      ],
    };
  }

  private async handleListOnCalls(args: any) {
    const response = await this.pagerdutyClient.listOnCalls(args);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            oncalls: response.oncalls || [],
            pagination: {
              limit: response.limit,
              offset: response.offset,
              total: response.total,
              more: response.more,
            },
          }, null, 2),
        },
      ],
    };
  }

  private async handleListSchedules(args: any) {
    const { limit = 25, offset = 0, query } = args;
    const response = await this.pagerdutyClient.listSchedules(limit, offset, query);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            schedules: response.schedules || [],
            pagination: {
              limit: response.limit,
              offset: response.offset,
              total: response.total,
              more: response.more,
            },
          }, null, 2),
        },
      ],
    };
  }

  private async handleAddResponders(args: any) {
    const { incident_id, message, responder_ids = [], escalation_policy_ids = [], from, requester_id } = args;

    const targets = [
      ...responder_ids.map((id: string) => ({
        responder_request_target: {
          id,
          type: 'user_reference' as const,
        },
      })),
      ...escalation_policy_ids.map((id: string) => ({
        responder_request_target: {
          id,
          type: 'escalation_policy_reference' as const,
        },
      })),
    ];

    if (targets.length === 0) {
      throw new McpError(
        ErrorCode.InvalidParams,
        'At least one responder_id or escalation_policy_id must be provided'
      );
    }

    const responderRequests = [{
      requester_id,
      message,
      responder_request_targets: targets,
    }];

    const response = await this.pagerdutyClient.addResponders(incident_id, responderRequests, from);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(response, null, 2),
        },
      ],
    };
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    // Server is now running - no console output as it interferes with JSON-RPC
  }
}

const server = new PagerDutyMCPServer();
server.run().catch((error) => {
  // Server startup error - exit silently to avoid JSON-RPC interference
  process.exit(1);
});