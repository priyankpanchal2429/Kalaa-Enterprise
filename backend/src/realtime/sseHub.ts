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

  closeUserConnections(userId: string): void {
    for (const [id, client] of this.clients.entries()) {
      if (client.userId === userId) {
        try {
          client.res.end();
        } catch {
          // Ignore closed socket
        }
        this.clients.delete(id);
      }
    }
  }

  private safeWrite(client: SseClient, chunk: string): void {
    if (client.res.writableEnded || client.res.destroyed) {
      this.clients.delete(client.id);
      return;
    }
    try {
      client.res.write(chunk);
    } catch {
      this.clients.delete(client.id);
    }
  }

  emitToAdmins(event: string, payload: unknown): void {
    const chunk = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients.values()) {
      if (client.role === 'SUPER_ADMIN') {
        this.safeWrite(client, chunk);
      }
    }
  }

  emitToCustomer(customerId: string, event: string, payload: unknown): void {
    const chunk = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients.values()) {
      if (client.role === 'CUSTOMER' && client.userId === customerId) {
        this.safeWrite(client, chunk);
      }
    }
  }
}

export const sseHub = new SseHub();
