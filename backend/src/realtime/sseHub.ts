import type { Response } from 'express';
import type { Role } from '@kalaa/shared';

interface SseClient {
  id: string;
  userId: string;
  role: Role;
  res: Response;
}

class SseHub {
  private clients = new Map<string, SseClient>();

  addClient(client: SseClient): void {
    this.clients.set(client.id, client);
  }

  removeClient(id: string): void {
    this.clients.delete(id);
  }

  emitToAdmins(event: string, payload: unknown): void {
    const chunk = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients.values()) {
      if (client.role === 'SUPER_ADMIN') {
        try {
          client.res.write(chunk);
        } catch {
          this.clients.delete(client.id);
        }
      }
    }
  }

  emitToCustomer(customerId: string, event: string, payload: unknown): void {
    const chunk = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients.values()) {
      if (client.role === 'CUSTOMER' && client.userId === customerId) {
        try {
          client.res.write(chunk);
        } catch {
          this.clients.delete(client.id);
        }
      }
    }
  }

  heartbeat(): void {
    for (const client of this.clients.values()) {
      try {
        client.res.write(': ping\n\n');
      } catch {
        this.clients.delete(client.id);
      }
    }
  }
}

export const sseHub = new SseHub();
