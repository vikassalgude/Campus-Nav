import { Router, Request, Response } from 'express';
import { prisma } from '../db';
import { floorIdParamSchema } from '../validation/floorSchemas';

export const floorsRouter = Router();

// GET /api/floors/:floorId
floorsRouter.get('/:floorId', async (req: Request, res: Response) => {
  const parsed = floorIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid floor ID format', details: parsed.error.issues });
    return;
  }

  const { floorId } = parsed.data;

  try {
    const floor = await prisma.floor.findUnique({
      where: { id: floorId },
      include: {
        rooms: true,
        building: true,
      },
    });

    if (!floor) {
      res.status(404).json({ error: `Floor '${floorId}' not found` });
      return;
    }

    res.status(200).json(floor);
  } catch (error) {
    console.error(`[Error fetching floor ${floorId}]:`, error);
    res.status(500).json({ error: 'Internal server error while fetching floor' });
  }
});

// GET /api/floors/:floorId/graph
floorsRouter.get('/:floorId/graph', async (req: Request, res: Response) => {
  const parsed = floorIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid floor ID format', details: parsed.error.issues });
    return;
  }

  const { floorId } = parsed.data;

  try {
    const floor = await prisma.floor.findUnique({
      where: { id: floorId },
      select: { id: true },
    });

    if (!floor) {
      res.status(404).json({ error: `Floor '${floorId}' not found` });
      return;
    }

    const [nodes, edges] = await Promise.all([
      prisma.node.findMany({
        where: { floorId },
      }),
      prisma.edge.findMany({
        where: { floorId },
      }),
    ]);

    res.status(200).json({ nodes, edges });
  } catch (error) {
    console.error(`[Error fetching graph for floor ${floorId}]:`, error);
    res.status(500).json({ error: 'Internal server error while fetching floor graph' });
  }
});
