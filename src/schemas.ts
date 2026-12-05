import { z } from 'zod';

export const messageSchema = z.object({
  key: z.string().min(1, 'key is required'),
  id: z.string().min(1, 'id is required'),
  payload: z.unknown(),
});

export type Message<Payload = unknown> = {
  key: string;
  id: string;
  payload: Payload;
};
