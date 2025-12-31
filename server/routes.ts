import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { db } from "./db";
import { workouts, insertWorkoutSchema } from "@shared/schema";
import { desc, eq } from "drizzle-orm";

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/workouts", async (req, res) => {
    try {
      const body = req.body;
      const workoutData = {
        startTime: new Date(body.startTime),
        endTime: new Date(body.endTime),
        totalReps: body.totalReps,
        totalDuration: body.totalDuration,
        totalSets: body.totalSets,
        exercises: body.exercises,
      };

      const result = insertWorkoutSchema.safeParse(workoutData);
      if (!result.success) {
        return res.status(400).json({ error: "Invalid workout data", details: result.error.errors });
      }

      const [workout] = await db.insert(workouts).values(workoutData).returning();
      res.status(201).json(workout);
    } catch (error) {
      console.error("Error saving workout:", error);
      res.status(500).json({ error: "Failed to save workout" });
    }
  });

  app.get("/api/workouts", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const results = await db
        .select()
        .from(workouts)
        .orderBy(desc(workouts.startTime))
        .limit(limit)
        .offset(offset);

      res.json(results);
    } catch (error) {
      console.error("Error fetching workouts:", error);
      res.status(500).json({ error: "Failed to fetch workouts" });
    }
  });

  app.get("/api/workouts/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [workout] = await db
        .select()
        .from(workouts)
        .where(eq(workouts.id, id));

      if (!workout) {
        return res.status(404).json({ error: "Workout not found" });
      }

      res.json(workout);
    } catch (error) {
      console.error("Error fetching workout:", error);
      res.status(500).json({ error: "Failed to fetch workout" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
