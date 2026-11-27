import {
  Injectable,
  OnDestroy,
} from '@angular/core';

import { Subject } from 'rxjs';

export type AuthSyncEvent =
  'LOGIN' |
  'LOGOUT' |
  'LOGOUT_ALL' |
  'PASSWORD_CHANGED' |
  'SESSION_REVOKED' |
  'SESSION_EXPIRED';

export interface AuthSyncMessage {
  type: AuthSyncEvent;
  sessionId: string | null;
  timestamp: number;
}

@Injectable({
  providedIn: 'root',
})
export class AuthSyncService implements OnDestroy {

  private readonly channelName =
    'mashal-academy-auth-v1';

  private readonly lockName =
    'mashal-academy-auth-lock-v1';

  private readonly storageKey =
    'mashal-academy-auth-event';

  private readonly subject =
    new Subject<AuthSyncMessage>();

  readonly events$ =
    this.subject.asObservable();

  private channel: BroadcastChannel | null = null;

  constructor() {

    if (typeof window === 'undefined') return;

    if (typeof BroadcastChannel !== 'undefined') {

      this.channel =
        new BroadcastChannel(this.channelName);

      this.channel.onmessage = event => {

        this.receive(event.data);

      };

    } else {

      window.addEventListener(
        'storage',
        this.handleStorage,
      );
    }
  }

  publish(
    type: AuthSyncEvent,
    sessionId: string | null = null,
  ): void {

    const message: AuthSyncMessage = {
      type,
      sessionId,
      timestamp: Date.now(),
    };

    if (this.channel) {

      this.channel.postMessage(message);

      return;
    }

    if (typeof window !== 'undefined') {

      try {

        localStorage.setItem(
          this.storageKey,
          JSON.stringify(message),
        );

        localStorage.removeItem(
          this.storageKey,
        );

      } catch {
        // Storage may be unavailable.
      }
    }
  }

  private receive(value: unknown): void {

    if (!value || typeof value !== 'object') {
      return;
    }

    const message =
      value as Partial<AuthSyncMessage>;

    const allowedEvents: AuthSyncEvent[] = [
      'LOGIN',
      'LOGOUT',
      'LOGOUT_ALL',
      'PASSWORD_CHANGED',
      'SESSION_REVOKED',
      'SESSION_EXPIRED',
    ];

    if (
      !message.type ||
      !allowedEvents.includes(message.type) ||
      typeof message.timestamp !== 'number' ||
      !Number.isFinite(message.timestamp) ||
      (
        message.sessionId !== null &&
        typeof message.sessionId !== 'string'
      )
    ) {
      return;
    }

    this.subject.next(
      message as AuthSyncMessage,
    );
  }

  private readonly handleStorage = (
    event: StorageEvent,
  ): void => {

    if (
      event.key !== this.storageKey ||
      !event.newValue
    ) {
      return;
    }

    try {

      this.receive(
        JSON.parse(event.newValue),
      );

    } catch {
      // Ignore invalid messages.
    }
  };

  async withAuthLock<T>(
    operation: () => Promise<T>,
  ): Promise<T> {

    if (
      typeof navigator === 'undefined' ||
      !navigator.locks
    ) {

      throw new Error(
        'Secure cross-tab authentication requires Web Locks support.',
      );
    }

    return navigator.locks.request(
      this.lockName,
      {
        mode: 'exclusive',
      },
      async () => operation(),
    );
  }

  ngOnDestroy(): void {

    this.channel?.close();

    if (typeof window !== 'undefined') {

      window.removeEventListener(
        'storage',
        this.handleStorage,
      );
    }

    this.subject.complete();
  }
}