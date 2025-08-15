import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// In-memory storage for the rollback state (in production, you'd want to use a proper database)
let rollbackState: {
  nurses: Array<{ visits: unknown[]; schedules: unknown[]; [key: string]: unknown }>
  visits: unknown[]
  schedules: unknown[]
  timestamp: Date
} | null = null

export async function POST(request: NextRequest) {
  try {
    let body
    try {
      body = await request.json()
    } catch {
      // If no body is provided, default to status check
      body = { action: 'status' }
    }
    const { action } = body

    if (action === 'save') {
      // Save current state for rollback
      const [nurses, visits, schedules] = await Promise.all([
        prisma.nurse.findMany({
          include: {
            visits: true,
            schedules: true,
          },
        }),
        prisma.visit.findMany(),
        prisma.schedule.findMany(),
      ])

      rollbackState = {
        nurses,
        visits,
        schedules,
        timestamp: new Date(),
      }

      return NextResponse.json({
        message: 'Current state saved for rollback',
        timestamp: rollbackState.timestamp,
        counts: {
          nurses: nurses.length,
          visits: visits.length,
          schedules: schedules.length,
        },
      })
    }

    if (action === 'restore') {
      if (!rollbackState) {
        return NextResponse.json(
          { error: 'No rollback state available. Please save state first.' },
          { status: 400 }
        )
      }

      // Clear current data
      await prisma.visit.deleteMany()
      await prisma.schedule.deleteMany()
      await prisma.nurse.deleteMany()

      // Restore nurses first (they have foreign key relationships)
      for (const nurse of rollbackState.nurses) {
        const { visits: _visits, schedules: _schedules, ...nurseData } = nurse as any
        await prisma.nurse.create({
          data: nurseData as any,
        })
      }

      // Restore schedules
      for (const schedule of rollbackState.schedules) {
        await prisma.schedule.create({
          data: schedule as any,
        })
      }

      // Restore visits
      for (const visit of rollbackState.visits) {
        await prisma.visit.create({
          data: visit as any,
        })
      }

      return NextResponse.json({
        message: 'Database rolled back successfully',
        restoredFrom: rollbackState.timestamp,
        counts: {
          nurses: rollbackState.nurses.length,
          visits: rollbackState.visits.length,
          schedules: rollbackState.schedules.length,
        },
      })
    }

    if (action === 'status') {
      return NextResponse.json({
        hasRollbackState: !!rollbackState,
        timestamp: rollbackState?.timestamp || null,
        counts: rollbackState ? {
          nurses: rollbackState.nurses.length,
          visits: rollbackState.visits.length,
          schedules: rollbackState.schedules.length,
        } : null,
      })
    }

    return NextResponse.json(
      { error: 'Invalid action. Use "save", "restore", or "status"' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Rollback error:', error)
    return NextResponse.json(
      { error: 'Failed to perform rollback operation' },
      { status: 500 }
    )
  }
}
