import { z } from 'zod';

export const floorIdParamSchema = z.object({
  floorId: z.string().min(1, 'floorId must not be empty'),
});

export type FloorIdParam = z.infer<typeof floorIdParamSchema>;
